//! Whether the internet comes over a cable or Wi-Fi, for the icon at the top of the test.

#[cfg(target_os = "macos")]
#[path = "connection/macos.rs"]
mod platform;
#[cfg(windows)]
#[path = "connection/windows.rs"]
mod platform;
#[cfg(not(any(target_os = "macos", windows)))]
mod platform {
    pub fn kind() -> Option<super::Kind> {
        None
    }
}

#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Ethernet,
    Wifi,
}

/// The connection in use now, even if others are plugged in. None: not connected, or something else, such
/// as a VPN. Async, so a slow answer doesn't hold up the window.
#[tauri::command(async)]
pub fn connection_kind() -> Option<Kind> {
    platform::kind()
}
