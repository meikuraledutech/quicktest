//! macOS: kiosk presentation options, and one window on every desktop.

use super::is_locked;
use block2::RcBlock;
use objc2::MainThreadMarker;
use objc2_app_kit::{
    NSApplication, NSApplicationPresentationOptions as Options, NSEvent, NSEventMask,
    NSEventModifierFlags as Keys, NSScreenSaverWindowLevel, NSWindow,
    NSWindowCollectionBehavior as Behavior, NSWindowLevel,
};
use std::ptr::{NonNull, null_mut};
use tauri::{AppHandle, WebviewWindow};

/// The window as it was, to put back.
pub struct Before {
    level: NSWindowLevel,
    behavior: Behavior,
}

fn text(e: impl ToString) -> String {
    e.to_string()
}

pub fn lock(window: &WebviewWindow) -> Result<Before, String> {
    let main = MainThreadMarker::new().ok_or("Not on the main thread")?;
    // macOS full screen gets its own desktop, which can't be locked. The page tries again.
    if window.is_fullscreen().map_err(text)? {
        window.set_fullscreen(false).map_err(text)?;
        return Err("Leaving full screen first".into());
    }
    let ns = ns_window(window)?;
    let before = Before { level: ns.level(), behavior: ns.collectionBehavior() };

    // First, because it sets presentation options of its own.
    window.set_simple_fullscreen(true).map_err(text)?;
    window.set_content_protected(true).map_err(text)?;
    NSApplication::sharedApplication(main).setPresentationOptions(
        Options::HideDock
            | Options::HideMenuBar
            | Options::DisableAppleMenu
            | Options::DisableProcessSwitching
            | Options::DisableForceQuit
            | Options::DisableSessionTermination
            | Options::DisableHideApplication,
    );
    // On every desktop and above every app, so a trackpad swipe still lands on the test.
    ns.setCollectionBehavior(
        Behavior::CanJoinAllSpaces
            | Behavior::Stationary
            | Behavior::FullScreenAuxiliary
            | Behavior::IgnoresCycle,
    );
    ns.setLevel(NSScreenSaverWindowLevel);
    window.set_focus().map_err(text)?;
    Ok(before)
}

pub fn unlock(window: &WebviewWindow, before: Before) -> Result<(), String> {
    let main = MainThreadMarker::new().ok_or("Not on the main thread")?;
    // Nothing here returns early: a failed step mustn't leave the rest locked.
    let fullscreen = window.set_simple_fullscreen(false);
    let protected = window.set_content_protected(false);
    NSApplication::sharedApplication(main).setPresentationOptions(Options::empty());
    let ns = ns_window(window)?;
    ns.setLevel(before.level);
    ns.setCollectionBehavior(before.behavior);
    fullscreen.and(protected).map_err(text)
}

fn ns_window(window: &WebviewWindow) -> Result<&NSWindow, String> {
    let pointer = window.ns_window().map_err(text)? as *const NSWindow;
    // SAFETY: Tauri keeps the NSWindow alive as long as its window.
    unsafe { pointer.as_ref() }.ok_or_else(|| "No window".into())
}

/// Sees keys before the menu and the page do. While locked, drops the ones that would close,
/// quit, hide or minimise. In debug builds, Cmd+Option+Shift+U is a way out even if the page hangs.
pub fn watch_keys(app: &AppHandle) {
    let app = app.clone();
    let handler = RcBlock::new(move |event: NonNull<NSEvent>| -> *mut NSEvent {
        // SAFETY: AppKit passes a valid event.
        let ns_event = unsafe { event.as_ref() };
        let keys = ns_event.modifierFlags();
        if !keys.contains(Keys::Command) || !is_locked(&app) {
            return event.as_ptr();
        }
        let key = ns_event
            .charactersIgnoringModifiers()
            .map(|s| s.to_string().to_lowercase())
            .unwrap_or_default();
        #[cfg(debug_assertions)]
        if key == "u" && keys.contains(Keys::Option | Keys::Shift) {
            use tauri::Emitter;
            super::release_from_rust(&app);
            let _ = app.emit("lockdown-released", ());
            return null_mut();
        }
        let blocked = matches!(key.as_str(), "q" | "w" | "h" | "m")
            || (key == "f" && keys.contains(Keys::Control));
        if blocked { null_mut() } else { event.as_ptr() }
    });
    // SAFETY: the handler returns the event it was given, or null to drop it.
    let monitor =
        unsafe { NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::KeyDown, &handler) };
    std::mem::forget(monitor); // for as long as the app runs
}

pub fn has_focus(window: &WebviewWindow) -> bool {
    window.is_focused().unwrap_or(true)
}
