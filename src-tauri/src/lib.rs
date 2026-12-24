mod commands;
mod menu;
mod types;

use tauri::Manager;
#[cfg(target_os = "macos")]
use tauri_plugin_decorum::WebviewWindowExt;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(commands::auth::AuthState::default());

    #[cfg(not(target_os = "linux"))]
    let builder = builder.plugin(tauri_plugin_decorum::init());

    let app = builder
        .invoke_handler(tauri::generate_handler![
            commands::file::save_file_dialog,
            commands::auth::google_auth_login,
            commands::auth::google_auth_cancel,
            commands::auth::google_auth_refresh,
            commands::env::reload_env,
            commands::env::repair_google_auth,
            commands::drive::drive_download_backup,
            commands::drive::drive_upload_backup,
            commands::system::open_external,
            commands::system::focus_window,
            commands::system::app_restart,
            commands::system::detect_legacy_electron_data,
            commands::pdf::render_weekly_report_pdf,
            commands::pdf::render_student_profile_pdf,
            commands::pdf::render_class_records_pdf,
            commands::pdf::export_weekly_report_pdf,
            commands::pdf::export_student_profile_pdf,
            commands::pdf::export_class_records_pdf,
            commands::pdf::open_temp_pdf,
        ])
        .setup(|app| {
            commands::pdf::cleanup_temp_print_dir(app.handle());
            menu::install(app)?;

            if let Some(main_win) = app.get_webview_window("main") {
                #[cfg(target_os = "macos")]
                {
                    let _ = main_win.create_overlay_titlebar();
                    let _ = main_win.set_traffic_lights_inset(14.0, 18.0);
                }
                #[cfg(target_os = "windows")]
                {
                    let _ = main_win.set_decorations(false);
                }

                let _ = main_win.show();
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("MyDiary 초기화 중 치명적 오류");

    app.run(|app_handle, event| {
        if let tauri::RunEvent::Exit = event {
            commands::pdf::cleanup_temp_print_dir(app_handle);
        }
    });
}
