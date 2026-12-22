mod connection;
mod exam_desktop;
mod lockdown;
#[cfg(any(windows, test))]
mod saved;

use tauri::WebviewWindowBuilder;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    exam_desktop::supervise();
    tauri::Builder::default()
        // Tauri's own raw keyboard listener can stop the Windows key hook while our window has focus.
        .device_event_filter(tauri::DeviceEventFilter::Always)
        .plugin(tauri_plugin_opener::init())
        .manage(lockdown::Lockdown::default())
        .invoke_handler(tauri::generate_handler![connection::connection_kind, lockdown::set_lockdown, lockdown::save_state])
        .setup(|app| {
            lockdown::watch_keys(app.handle());
            // Made here, not from the config, so Windows can choose its storage.
            let window = WebviewWindowBuilder::from_config(app.handle(), &app.config().app.windows[0])?;
            #[cfg(windows)]
            let window = exam_desktop::prepare(app.handle(), window)?;
            window.build()?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event
                && lockdown::is_locked(window)
            {
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
