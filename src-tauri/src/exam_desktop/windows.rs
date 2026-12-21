use super::policy::{ENTER, FIRST, LEAVE, Launch, Mode, RELEASED, next};
use crate::saved;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use std::{env, process, thread};
use tauri::{AppHandle, Manager, Runtime, WebviewWindowBuilder};
use windows::Win32::Foundation::{CloseHandle, GENERIC_ALL, HANDLE, WAIT_EVENT, WAIT_OBJECT_0};
use windows::Win32::System::StationsAndDesktops::{
    CloseDesktop, CreateDesktopW, DESKTOP_CONTROL_FLAGS, DESKTOP_READOBJECTS, DESKTOP_SWITCHDESKTOP,
    GetUserObjectInformationW, HDESK, OpenDesktopW, OpenInputDesktop, SwitchDesktop, UOI_NAME,
};
use windows::Win32::System::Threading::{
    CreateEventW, CreateProcessW, EVENT_MODIFY_STATE, GetExitCodeProcess, INFINITE, OpenEventW, OpenProcess,
    PROCESS_CREATION_FLAGS, PROCESS_INFORMATION, PROCESS_SYNCHRONIZE, ResetEvent, STARTUPINFOW, SetEvent,
    TerminateProcess, WaitForMultipleObjects, WaitForSingleObject,
};
use windows::core::{HSTRING, PCWSTR, PWSTR};

const EXAM: &str = "QuickTestExam";
const DEFAULT: &str = "Default";
const CHECK_MS: u32 = 500;
/// The page must load and lock within this, or the exam desktop counts as not working.
const READY_WITHIN: Duration = Duration::from_secs(30);

type Result<T> = std::result::Result<T, String>;

fn text(e: impl ToString) -> String {
    e.to_string()
}

fn ready_event(supervisor: u32) -> HSTRING {
    HSTRING::from(format!("Local\\QuickTestReady-{supervisor}"))
}

// ---------- Desktops ----------

struct Desktop(HDESK);

impl Desktop {
    fn create_exam() -> Result<Self> {
        // SAFETY: plain values. Opens the desktop if it already exists.
        unsafe {
            CreateDesktopW(&HSTRING::from(EXAM), PCWSTR::null(), None, DESKTOP_CONTROL_FLAGS(0), GENERIC_ALL.0, None)
        }
        .map(Self)
        .map_err(text)
    }

    fn open(name: &str) -> Result<Self> {
        // SAFETY: plain values.
        unsafe { OpenDesktopW(&HSTRING::from(name), DESKTOP_CONTROL_FLAGS(0), false, DESKTOP_SWITCHDESKTOP.0) }
            .map(Self)
            .map_err(text)
    }

    /// The name of the desktop on screen. None on the lock and Ctrl+Alt+Del screens, which are Windows' own.
    fn on_screen() -> Option<String> {
        // SAFETY: the buffer and its size match, and the handle is ours.
        unsafe {
            let desktop = Self(OpenInputDesktop(DESKTOP_CONTROL_FLAGS(0), false, DESKTOP_READOBJECTS).ok()?);
            let mut name = [0u16; 128];
            GetUserObjectInformationW(
                HANDLE(desktop.0.0),
                UOI_NAME,
                Some(name.as_mut_ptr().cast()),
                size_of_val(&name) as u32,
                None,
            )
            .ok()?;
            let end = name.iter().position(|&c| c == 0).unwrap_or(name.len());
            Some(String::from_utf16_lossy(&name[..end]))
        }
    }
}

impl Drop for Desktop {
    fn drop(&mut self) {
        // SAFETY: the handle is ours, and closed once.
        let _ = unsafe { CloseDesktop(self.0) };
    }
}

/// Returns whether that desktop is on screen now.
fn show(name: &str) -> bool {
    match Desktop::on_screen() {
        Some(current) if current.eq_ignore_ascii_case(name) => true,
        Some(_) => {
            // SAFETY: the handle is valid while `desktop` lives.
            Desktop::open(name).is_ok_and(|desktop| unsafe { SwitchDesktop(desktop.0) }.is_ok())
        }
        None => false,
    }
}

// ---------- Supervisor ----------

/// The first process: runs until the app is closed. Returns at once in the window process.
pub fn supervise() {
    if ui().is_some() {
        return;
    }
    let code = Supervisor::run().unwrap_or_else(|e| {
        eprintln!("Quick Test couldn't start: {e}");
        1
    });
    process::exit(code);
}

struct Supervisor {
    ready: HANDLE,
    /// Held during the exam: Windows removes a desktop nobody holds.
    exam: Option<Desktop>,
}

struct Ended {
    code: u32,
    ready: bool,
}

impl Supervisor {
    fn run() -> Result<i32> {
        // SAFETY: plain values. Reset by hand, so it stays set once the page is ready.
        let ready = unsafe { CreateEventW(None, true, false, &ready_event(process::id())) }.map_err(text)?;
        let mut supervisor = Self { ready, exam: None };
        let mut launch = FIRST;
        let mut crashes = 0;
        loop {
            let ended = match supervisor.run_window(launch) {
                Ok(ended) => ended,
                // The exam desktop or its process couldn't be made.
                Err(e) if launch.mode == Mode::Exam => {
                    eprintln!("Exam desktop: {e}");
                    Ended { code: 1, ready: false }
                }
                Err(e) => return Err(e),
            };
            let Some(following) = next(launch.mode, ended.code, ended.ready, crashes) else {
                return Ok(ended.code as i32);
            };
            if launch.mode == Mode::Exam && following.mode == Mode::Exam {
                crashes += 1;
            } else {
                crashes = 0;
            }
            launch = following;
        }
    }

    /// Starts the window process, shows its desktop, and waits for the process to end.
    fn run_window(&mut self, launch: Launch) -> Result<Ended> {
        let on_exam = launch.mode == Mode::Exam;
        if on_exam && self.exam.is_none() {
            self.exam = Some(Desktop::create_exam()?);
        }
        let desktop = if on_exam { EXAM } else { DEFAULT };
        // SAFETY: the event is ours.
        unsafe { ResetEvent(self.ready) }.map_err(text)?;
        let started = Instant::now();
        let window = start_window(launch, desktop);
        let window = match window {
            Ok(window) => window,
            Err(e) => {
                show(DEFAULT);
                return Err(e);
            }
        };

        let mut shown = false;
        let mut ready = false;
        loop {
            // During the exam, always: unlocking the computer can bring back the usual desktop.
            if on_exam || !shown {
                shown = show(desktop);
                if shown && !on_exam {
                    self.exam = None;
                }
            }
            // SAFETY: both handles are open.
            let event = unsafe {
                if ready {
                    WaitForSingleObject(window.0, CHECK_MS)
                } else {
                    WaitForMultipleObjects(&[window.0, self.ready], false, CHECK_MS)
                }
            };
            if event == WAIT_OBJECT_0 {
                let mut code = 1;
                // SAFETY: the process handle is open, and `code` outlives the call.
                let _ = unsafe { GetExitCodeProcess(window.0, &mut code) };
                return Ok(Ended { code, ready });
            }
            if event == WAIT_EVENT(WAIT_OBJECT_0.0 + 1) {
                ready = true;
            }
            if on_exam && !ready && started.elapsed() > READY_WITHIN {
                // SAFETY: the process handle is open. Waits so its files are free again.
                unsafe {
                    let _ = TerminateProcess(window.0, 1);
                    WaitForSingleObject(window.0, 5_000);
                }
                return Ok(Ended { code: 1, ready });
            }
        }
    }
}

/// An open process handle.
struct Process(HANDLE);

impl Drop for Process {
    fn drop(&mut self) {
        // SAFETY: the handle is ours, and closed once.
        let _ = unsafe { CloseHandle(self.0) };
    }
}

fn start_window(launch: Launch, desktop: &str) -> Result<Process> {
    let program = env::current_exe().map_err(text)?;
    let mode = match launch.mode {
        Mode::Normal => "normal",
        Mode::Exam => "exam",
        Mode::InPlace => "in-place",
    };
    let line = format!(
        "\"{}\" --window {} {mode} {} {}",
        program.display(),
        process::id(),
        launch.moved,
        launch.exam_off
    );
    let mut line: Vec<u16> = line.encode_utf16().chain([0]).collect();
    let mut desktop: Vec<u16> = format!("WinSta0\\{desktop}").encode_utf16().chain([0]).collect();
    let startup = STARTUPINFOW {
        cb: size_of::<STARTUPINFOW>() as u32,
        lpDesktop: PWSTR(desktop.as_mut_ptr()),
        ..Default::default()
    };
    let mut made = PROCESS_INFORMATION::default();
    // SAFETY: the strings end in 0 and outlive the call.
    unsafe {
        CreateProcessW(
            &HSTRING::from(program.as_path()),
            Some(PWSTR(line.as_mut_ptr())),
            None,
            None,
            false,
            PROCESS_CREATION_FLAGS(0),
            None,
            PCWSTR::null(),
            &startup,
            &mut made,
        )
        .map_err(text)?;
        let _ = CloseHandle(made.hThread);
    }
    Ok(Process(made.hProcess))
}

// ---------- Window process ----------

struct Ui {
    supervisor: u32,
    launch: Launch,
}

/// Set in the window process: how the supervisor started it.
fn ui() -> Option<&'static Ui> {
    static UI: OnceLock<Option<Ui>> = OnceLock::new();
    UI.get_or_init(|| {
        let args: Vec<String> = env::args().skip(1).collect();
        let [flag, supervisor, mode, moved, exam_off] = args.as_slice() else { return None };
        if flag != "--window" {
            return None;
        }
        let mode = match mode.as_str() {
            "exam" => Mode::Exam,
            "in-place" => Mode::InPlace,
            _ => Mode::Normal,
        };
        let launch = Launch { mode, moved: moved == "true", exam_off: exam_off == "true" };
        Some(Ui { supervisor: supervisor.parse().ok()?, launch })
    })
    .as_ref()
}

fn mode() -> Mode {
    ui().map_or(Mode::InPlace, |ui| ui.launch.mode)
}

fn saved_path(app: &AppHandle) -> Result<PathBuf> {
    Ok(app.path().app_local_data_dir().map_err(text)?.join("state.json"))
}

pub fn save(app: &AppHandle, saved: &str) -> Result<()> {
    saved::write(&saved_path(app)?, saved)
}

/// Gives the page its saved data. The exam desktop gets browser storage of its own, because two
/// desktops can't share one browser process.
pub fn prepare<'a, R: Runtime, M: Manager<R>>(
    app: &AppHandle,
    window: WebviewWindowBuilder<'a, R, M>,
) -> Result<WebviewWindowBuilder<'a, R, M>> {
    let Some(ui) = ui() else { return Ok(window) };
    watch_supervisor(ui.supervisor);
    let script = saved::page_script(&saved_path(app)?, ui.launch.moved, ui.launch.exam_off);
    let window = window.initialization_script(script);
    Ok(if ui.launch.mode == Mode::Exam {
        window.data_directory(app.path().app_local_data_dir().map_err(text)?.join("exam-webview"))
    } else {
        window
    })
}

/// Moves to the other desktop if this is the wrong one: then the process ends here.
pub fn move_if_needed(locked: bool) {
    match (mode(), locked) {
        (Mode::Normal, true) => process::exit(ENTER as i32),
        (Mode::Exam, false) => process::exit(LEAVE as i32),
        _ => {}
    }
}

/// Tells the supervisor that the page works and is locked.
pub fn report_ready() {
    let Some(ui) = ui() else { return };
    // SAFETY: plain values, and the handle is closed once.
    unsafe {
        if let Ok(event) = OpenEventW(EVENT_MODIFY_STATE, false, &ready_event(ui.supervisor)) {
            let _ = SetEvent(event);
            let _ = CloseHandle(event);
        }
    }
}

/// Leaves the exam desktop without asking the page, in case it hangs. Does nothing elsewhere.
pub fn force_leave(switch_exam_mode_off: bool) {
    if mode() == Mode::Exam {
        process::exit(if switch_exam_mode_off { RELEASED } else { LEAVE } as i32);
    }
}

/// If the supervisor is gone, nothing else would bring the student's desktop back.
fn watch_supervisor(supervisor: u32) {
    thread::spawn(move || {
        // SAFETY: plain values, and the handle stays open while waiting.
        unsafe {
            if let Ok(handle) = OpenProcess(PROCESS_SYNCHRONIZE, false, supervisor) {
                WaitForSingleObject(handle, INFINITE);
            }
        }
        if mode() == Mode::Exam {
            // Can't switch while Windows shows its own screen, such as Ctrl+Alt+Del.
            while !show(DEFAULT) {
                thread::sleep(Duration::from_millis(CHECK_MS.into()));
            }
        }
        process::exit(1);
    });
}
