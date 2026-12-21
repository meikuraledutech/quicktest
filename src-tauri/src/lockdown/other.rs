use tauri::{AppHandle, WebviewWindow};

pub struct Before;

pub fn lock(_: &WebviewWindow) -> Result<Before, String> {
    Err("Screen lock only works on macOS and Windows".into())
}
pub fn unlock(_: &WebviewWindow, _: Before) -> Result<(), String> {
    Ok(())
}
pub fn watch_keys(_: &AppHandle) {}
pub fn has_focus(_: &WebviewWindow) -> bool {
    true
}
