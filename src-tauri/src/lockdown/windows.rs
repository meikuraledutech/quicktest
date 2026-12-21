//! Windows: a full screen window above everything, and a low-level keyboard hook.
//! Ctrl+Alt+Del can't be blocked by an app.

use super::keys::{Action, Held, action};
use std::sync::{OnceLock, mpsc};
use std::thread;
use tauri::{AppHandle, Emitter, WebviewWindow};
use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_CONTROL, VK_SHIFT};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, GetForegroundWindow, GetMessageW, HC_ACTION, KBDLLHOOKSTRUCT, LLKHF_ALTDOWN, MSG,
    PM_NOREMOVE, PeekMessageW, PostThreadMessageW, SetWindowsHookExW, UnhookWindowsHookEx, WH_KEYBOARD_LL,
    WM_KEYDOWN, WM_QUIT, WM_SYSKEYDOWN,
};

/// The hook is a plain function, so it finds the app here.
static APP: OnceLock<AppHandle> = OnceLock::new();

/// The window as it was, to put back. Dropping it removes the keyboard hook.
pub struct Before {
    fullscreen: bool,
    on_top: bool,
    _hook: KeyHook,
}

fn text(e: impl ToString) -> String {
    e.to_string()
}

pub fn lock(window: &WebviewWindow) -> Result<Before, String> {
    let before = Before {
        fullscreen: window.is_fullscreen().map_err(text)?,
        on_top: window.is_always_on_top().map_err(text)?,
        _hook: KeyHook::start()?, // before the window changes, so failing leaves it as it was
    };
    let locked = window
        .set_fullscreen(true)
        .and_then(|_| window.set_always_on_top(true))
        .and_then(|_| window.set_content_protected(true))
        .and_then(|_| window.set_focus());
    match locked {
        Ok(()) => Ok(before),
        Err(e) => {
            let _ = unlock(window, before);
            Err(text(e))
        }
    }
}

pub fn unlock(window: &WebviewWindow, before: Before) -> Result<(), String> {
    // Every step runs, even if one fails.
    let protected = window.set_content_protected(false);
    let on_top = window.set_always_on_top(before.on_top);
    let fullscreen = window.set_fullscreen(before.fullscreen);
    protected.and(on_top).and(fullscreen).map_err(text)
}

/// Asks Windows, because Tauri can report no focus while the page inside the window has it.
pub fn has_focus(window: &WebviewWindow) -> bool {
    // SAFETY: takes no arguments and only reads.
    window.hwnd().map_or(true, |ours| ours == unsafe { GetForegroundWindow() })
}

pub fn watch_keys(app: &AppHandle) {
    let _ = APP.set(app.clone());
}

/// Runs on its own thread: Windows drops a hook whose thread is slow to answer.
struct KeyHook {
    thread_id: u32,
}

impl KeyHook {
    fn start() -> Result<Self, String> {
        let (tell, told) = mpsc::channel();
        thread::spawn(move || {
            let mut message = MSG::default();
            // SAFETY: the hook is made, served and removed on this thread.
            unsafe {
                // Makes this thread's message queue, so WM_QUIT can't arrive too early.
                let _ = PeekMessageW(&mut message, None, 0, 0, PM_NOREMOVE);
                let hook = GetModuleHandleW(None)
                    .and_then(|module| SetWindowsHookExW(WH_KEYBOARD_LL, Some(on_key), Some(module.into()), 0));
                let hook = match hook {
                    Ok(hook) => hook,
                    Err(e) => {
                        let _ = tell.send(Err(text(e)));
                        return;
                    }
                };
                let _ = tell.send(Ok(GetCurrentThreadId()));
                // 0 is WM_QUIT, -1 an error.
                while GetMessageW(&mut message, None, 0, 0).0 > 0 {}
                let _ = UnhookWindowsHookEx(hook);
            }
        });
        let thread_id = told.recv().map_err(text)??;
        Ok(Self { thread_id })
    }
}

impl Drop for KeyHook {
    fn drop(&mut self) {
        // SAFETY: only posts a message to our own thread.
        let _ = unsafe { PostThreadMessageW(self.thread_id, WM_QUIT, WPARAM(0), LPARAM(0)) };
    }
}

unsafe extern "system" fn on_key(code: i32, kind: WPARAM, data: LPARAM) -> LRESULT {
    // Releases always pass, so a key held down before the lock doesn't get stuck.
    if code == HC_ACTION as i32 && matches!(kind.0 as u32, WM_KEYDOWN | WM_SYSKEYDOWN) {
        // SAFETY: for HC_ACTION, Windows passes a valid KBDLLHOOKSTRUCT.
        let event = unsafe { &*(data.0 as *const KBDLLHOOKSTRUCT) };
        // SAFETY: only reads the key's state. The top bit means held.
        let is_held = |key: u16| unsafe { GetAsyncKeyState(key.into()) } < 0;
        let held = Held {
            alt: event.flags.contains(LLKHF_ALTDOWN),
            ctrl: is_held(VK_CONTROL.0),
            shift: is_held(VK_SHIFT.0),
        };
        match action(event.vkCode, held) {
            Action::Pass => {}
            Action::Block => return LRESULT(1),
            Action::Release => {
                // Elsewhere, because the hook must answer quickly.
                thread::spawn(|| {
                    crate::exam_desktop::force_leave(true);
                    if let Some(app) = APP.get() {
                        super::release_from_rust(app);
                        let _ = app.emit("lockdown-released", ());
                    }
                });
                return LRESULT(1);
            }
        }
    }
    // SAFETY: passes on exactly what Windows gave us.
    unsafe { CallNextHookEx(None, code, kind, data) }
}
