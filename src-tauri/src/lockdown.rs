//! Keeps the student in the test window: no app switching, quitting or closing until it's released.
//! The page decides when to lock. Rust also releases the lock at the deadline, in case the page hangs.

#[cfg(any(windows, test))]
mod keys;
#[cfg(target_os = "macos")]
#[path = "lockdown/macos.rs"]
mod platform;
#[cfg(windows)]
#[path = "lockdown/windows.rs"]
mod platform;
#[cfg(not(any(target_os = "macos", windows)))]
#[path = "lockdown/other.rs"]
mod platform;

pub use platform::watch_keys;

use std::sync::Mutex;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

const CHECK_EVERY: Duration = Duration::from_millis(250);
/// Lets the page submit first when time runs out.
const GRACE_MS: u64 = 5_000;

#[derive(Default)]
pub struct Lockdown(Mutex<State>);

#[derive(Default)]
struct State {
    /// Set while locked.
    active: Option<Active>,
    /// Goes up with each lock, so an old watcher stops.
    round: u64,
}

struct Active {
    /// Milliseconds since 1970.
    ends_at: u64,
    before: platform::Before,
}

pub fn is_locked<R: Runtime>(app: &impl Manager<R>) -> bool {
    app.state::<Lockdown>().0.lock().unwrap().active.is_some()
}

/// Safe to repeat: locking again only changes the deadline. Not async, so Tauri runs it on the
/// main thread, which AppKit needs.
#[tauri::command]
pub fn set_lockdown(window: WebviewWindow, locked: bool, ends_at: u64, saved: String) -> Result<(), String> {
    // Time's up already: the page is about to submit.
    let locked = locked && now_ms() < ends_at;
    save_state(window.app_handle().clone(), saved)?;
    #[cfg(windows)]
    crate::exam_desktop::move_if_needed(locked);
    if !locked {
        return unlock(&window);
    }
    lock(&window, ends_at)?;
    #[cfg(windows)]
    crate::exam_desktop::report_ready();
    Ok(())
}

/// Only Windows needs it, where the exam runs in another process. Elsewhere the page's own storage is enough.
#[tauri::command]
#[cfg_attr(not(windows), allow(unused_variables))]
pub fn save_state(app: AppHandle, saved: String) -> Result<(), String> {
    #[cfg(windows)]
    crate::exam_desktop::save(&app, &saved)?;
    Ok(())
}

fn lock(window: &WebviewWindow, ends_at: u64) -> Result<(), String> {
    let lockdown = window.state::<Lockdown>();
    if let Some(active) = &mut lockdown.0.lock().unwrap().active {
        active.ends_at = ends_at;
        return Ok(());
    }
    // The mutex is free here: the system can call back into the window events, which read it.
    let before = platform::lock(window)?;
    let round = {
        let mut state = lockdown.0.lock().unwrap();
        state.active = Some(Active { ends_at, before });
        state.round += 1;
        state.round
    };
    watch(window.clone(), round);
    Ok(())
}

fn unlock(window: &WebviewWindow) -> Result<(), String> {
    let active = window.state::<Lockdown>().0.lock().unwrap().active.take();
    match active {
        Some(active) => platform::unlock(window, active.before),
        None => Ok(()),
    }
}

/// Until released: takes the focus back if it's lost, and unlocks at the deadline.
fn watch(window: WebviewWindow, round: u64) {
    thread::spawn(move || {
        loop {
            thread::sleep(CHECK_EVERY);
            let ends_at = {
                let lockdown = window.state::<Lockdown>();
                let state = lockdown.0.lock().unwrap();
                match &state.active {
                    Some(active) if state.round == round => active.ends_at,
                    _ => return,
                }
            };
            if now_ms() >= ends_at.saturating_add(GRACE_MS) {
                #[cfg(windows)]
                crate::exam_desktop::force_leave(false);
                release_from_rust(window.app_handle());
                return;
            }
            if window.is_minimized().unwrap_or(false) {
                let _ = window.unminimize();
            }
            if !platform::has_focus(&window) {
                let _ = window.set_focus();
            }
        }
    });
}

fn release_from_rust(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(window) = handle.get_webview_window("main")
            && let Err(e) = unlock(&window)
        {
            eprintln!("Couldn't unlock: {e}");
        }
    });
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}
