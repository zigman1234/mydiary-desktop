use std::path::PathBuf;

use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

use crate::types::{LegacyElectronDataInfo, SimpleIpcResult};

const ALLOWED_EXTERNAL_SCHEMES: &[&str] = &["http", "https", "mailto"];

pub fn is_allowed_external_url(raw_url: &str) -> Result<String, String> {
    let parsed = url::Url::parse(raw_url).map_err(|e| e.to_string())?;
    let scheme = parsed.scheme();
    if !ALLOWED_EXTERNAL_SCHEMES.contains(&scheme) {
        return Err(format!("보안상 허용되지 않는 프로토콜입니다: {scheme}:"));
    }
    Ok(parsed.to_string())
}

#[tauri::command]
pub fn open_external(app: AppHandle, url: String) -> SimpleIpcResult {
    match is_allowed_external_url(&url) {
        Ok(valid_url) => match app.opener().open_url(&valid_url, None::<&str>) {
            Ok(()) => SimpleIpcResult {
                success: true,
                error: None,
            },
            Err(e) => SimpleIpcResult {
                success: false,
                error: Some(e.to_string()),
            },
        },
        Err(err_msg) => SimpleIpcResult {
            success: false,
            error: Some(err_msg),
        },
    }
}

#[tauri::command]
pub fn focus_window(app: AppHandle) -> bool {
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        let _ = main_win.set_focus();
        return true;
    }
    false
}

#[tauri::command]
pub fn app_restart(app: AppHandle) {
    app.restart();
}

fn legacy_electron_candidate_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();

    #[cfg(target_os = "windows")]
    if let Ok(appdata) = std::env::var("APPDATA") {
        dirs.push(PathBuf::from(appdata).join("mydiary-desktop"));
    }

    #[cfg(target_os = "macos")]
    if let Ok(home) = std::env::var("HOME") {
        dirs.push(
            PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("mydiary-desktop"),
        );
    }

    #[cfg(target_os = "linux")]
    if let Ok(xdg) = std::env::var("XDG_CONFIG_HOME") {
        dirs.push(PathBuf::from(xdg).join("mydiary-desktop"));
    } else if let Ok(home) = std::env::var("HOME") {
        dirs.push(PathBuf::from(home).join(".config").join("mydiary-desktop"));
    }

    dirs
}

#[tauri::command]
pub fn detect_legacy_electron_data() -> LegacyElectronDataInfo {
    for dir in legacy_electron_candidate_dirs() {
        let leveldb_dir = dir.join("Local Storage").join("leveldb");
        if leveldb_dir.is_dir() {
            return LegacyElectronDataInfo {
                found: true,
                user_data_path: Some(dir.to_string_lossy().to_string()),
            };
        }
    }
    LegacyElectronDataInfo {
        found: false,
        user_data_path: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn external_url_whitelist_allows_safe_schemes_and_blocks_dangerous_ones() {
        assert!(is_allowed_external_url("https://accounts.google.com/o/oauth2/v2/auth").is_ok());
        assert!(is_allowed_external_url("mailto:sbjwin4271@gmail.com").is_ok());
        assert!(is_allowed_external_url("file:///C:/Windows/System32/calc.exe").is_err());
        assert!(is_allowed_external_url("javascript:alert(1)").is_err());
    }
}
