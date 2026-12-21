//! Windows: runs the exam on a desktop of its own, with no taskbar and no other apps, so there is
//! nothing to swipe or switch to, on any monitor.
//!
//! A window can't change desktops, so the app is two processes. The supervisor, started first, has no
//! window. It starts the window process on the right desktop, and starts it again on the other one when
//! asked to (by exit code). It also brings the student's desktop back if the window process fails.

#[cfg(any(windows, test))]
mod policy;
#[cfg(windows)]
#[path = "exam_desktop/windows.rs"]
mod platform;
#[cfg(windows)]
pub use platform::*;
