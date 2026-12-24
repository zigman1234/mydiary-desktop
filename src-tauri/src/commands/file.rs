use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

use crate::types::{SaveFileRequest, SaveFileResult};

#[tauri::command]
pub async fn save_file_dialog(app: AppHandle, request: SaveFileRequest) -> SaveFileResult {
    let default_file_name = request.default_file_name.clone();
    let filter_type = request.filter_type.unwrap_or_else(|| "all".to_string());
    let app_for_dialog = app.clone();

    let picked = tokio::task::spawn_blocking(move || {
        let mut builder = app_for_dialog
            .dialog()
            .file()
            .set_title("파일 저장")
            .set_file_name(&default_file_name);

        match filter_type.as_str() {
            "hwpx" => {
                builder = builder.add_filter("한글 문서 (*.hwpx)", &["hwpx"]);
            }
            "docx" => {
                builder = builder.add_filter("워드 문서 (*.docx)", &["docx"]);
            }
            "pdf" => {
                builder = builder.add_filter("PDF 문서 (*.pdf)", &["pdf"]);
            }
            "json" => {
                builder = builder.add_filter("JSON 백업 파일 (*.json)", &["json"]);
            }
            _ => {}
        }
        builder = builder.add_filter("모든 파일 (*.*)", &["*"]);
        builder.blocking_save_file()
    })
    .await;

    let result = match picked {
        Ok(Some(file_path)) => match file_path.into_path() {
            Ok(std_path) => match BASE64_STANDARD.decode(request.base64_data.as_bytes()) {
                Ok(bytes) => match std::fs::write(&std_path, bytes) {
                    Ok(()) => SaveFileResult {
                        success: true,
                        file_path: Some(std_path.to_string_lossy().to_string()),
                        file_name: std_path
                            .file_name()
                            .map(|n| n.to_string_lossy().to_string()),
                        canceled: None,
                        error: None,
                    },
                    Err(e) => SaveFileResult {
                        success: false,
                        file_path: None,
                        file_name: None,
                        canceled: None,
                        error: Some(e.to_string()),
                    },
                },
                Err(e) => SaveFileResult {
                    success: false,
                    file_path: None,
                    file_name: None,
                    canceled: None,
                    error: Some(format!("Base64 디코딩 실패: {e}")),
                },
            },
            Err(e) => SaveFileResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some(e.to_string()),
            },
        },
        Ok(None) => SaveFileResult {
            success: false,
            file_path: None,
            file_name: None,
            canceled: Some(true),
            error: None,
        },
        Err(e) => SaveFileResult {
            success: false,
            file_path: None,
            file_name: None,
            canceled: None,
            error: Some(e.to_string()),
        },
    };

    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.set_focus();
    }

    result
}
