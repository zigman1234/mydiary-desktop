use serde::{Deserialize, Serialize};

use crate::types::{DriveDownloadResult, DriveFileInfo, DriveUploadResult};

const BACKUP_FILE_NAME: &str = "mydiary_backup.json";
const MULTIPART_BOUNDARY: &str = "mydiary_desktop_backup_boundary";

#[derive(Debug, Deserialize)]
struct DriveApiErrorBody {
    error: Option<DriveApiErrorDetail>,
}

#[derive(Debug, Deserialize)]
struct DriveApiErrorDetail {
    message: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct DriveFilesListResponse {
    files: Option<Vec<DriveFileInfo>>,
    error: Option<DriveApiErrorDetail>,
}

#[derive(Debug, Deserialize)]
struct DriveUploadApiResponse {
    id: Option<String>,
    name: Option<String>,
    error: Option<DriveApiErrorDetail>,
}

#[derive(Debug, Serialize)]
struct DriveUploadMetadata<'a> {
    name: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    parents: Option<[&'a str; 1]>,
}

/// RFC 2046 multipart/related 본문을 바이트 버퍼로 안전하게 조립합니다.
pub fn build_multipart_related_body(
    metadata_json: &str,
    backup_json: &str,
    boundary: &str,
) -> Vec<u8> {
    let mut body = Vec::with_capacity(metadata_json.len() + backup_json.len() + 256);
    body.extend_from_slice(format!("--{boundary}\r\n").as_bytes());
    body.extend_from_slice(b"Content-Type: application/json; charset=UTF-8\r\n\r\n");
    body.extend_from_slice(metadata_json.as_bytes());
    body.extend_from_slice(format!("\r\n--{boundary}\r\n").as_bytes());
    body.extend_from_slice(b"Content-Type: application/json; charset=UTF-8\r\n\r\n");
    body.extend_from_slice(backup_json.as_bytes());
    body.extend_from_slice(format!("\r\n--{boundary}--").as_bytes());
    body
}

pub fn build_drive_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(concat!("MyDiary-Desktop/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| e.to_string())
}

async fn search_backup_file(
    client: &reqwest::Client,
    access_token: &str,
    fields: &str,
) -> Result<Vec<DriveFileInfo>, (Option<u16>, String, String)> {
    let q = format!("name='{BACKUP_FILE_NAME}' and trashed=false");
    let res = client
        .get("https://www.googleapis.com/drive/v3/files")
        .bearer_auth(access_token)
        .query(&[
            ("spaces", "appDataFolder"),
            ("q", q.as_str()),
            ("fields", fields),
        ])
        .send()
        .await
        .map_err(|e| (None, "network_error".to_string(), e.to_string()))?;

    let status = res.status().as_u16();
    if status == 401 {
        return Err((
            Some(401),
            "unauthorized".to_string(),
            "구글 인증이 만료되었습니다.".to_string(),
        ));
    }

    let text = res
        .text()
        .await
        .map_err(|e| (Some(status), "network_error".to_string(), e.to_string()))?;

    let parsed: DriveFilesListResponse = serde_json::from_str(&text)
        .map_err(|e| (Some(status), "parse_error".to_string(), e.to_string()))?;

    if let Some(err) = parsed.error {
        let msg = err.message.unwrap_or_else(|| format!("상태 코드 {status}"));
        return Err((
            Some(status),
            "google_api_error".to_string(),
            format!("Google API 오류: {msg}"),
        ));
    }

    if !(200..300).contains(&status) {
        return Err((
            Some(status),
            "google_api_error".to_string(),
            format!("Google API 오류 (상태 코드: {status})"),
        ));
    }

    Ok(parsed.files.unwrap_or_default())
}

#[tauri::command]
pub async fn drive_download_backup(access_token: String) -> DriveDownloadResult {
    let client = match build_drive_client() {
        Ok(c) => c,
        Err(e) => {
            return DriveDownloadResult {
                success: false,
                file_info: None,
                content: None,
                not_found: None,
                status: None,
                error_code: Some("network_error".to_string()),
                error: Some(e),
            }
        }
    };

    let files = match search_backup_file(&client, &access_token, "files(id,name,size,modifiedTime)")
        .await
    {
        Ok(list) => list,
        Err((status, error_code, error)) => {
            return DriveDownloadResult {
                success: false,
                file_info: None,
                content: None,
                not_found: None,
                status,
                error_code: Some(error_code),
                error: Some(error),
            }
        }
    };

    let Some(backup_file) = files.into_iter().next() else {
        return DriveDownloadResult {
            success: false,
            file_info: None,
            content: None,
            not_found: Some(true),
            status: None,
            error_code: Some("not_found".to_string()),
            error: Some(
                "구글 드라이브(appDataFolder)에 백업 파일(mydiary_backup.json)이 존재하지 않습니다.\n스마트폰 MyDiary 앱에서 먼저 [구글 드라이브 백업]을 진행하셨는지 확인해 주세요.".to_string(),
            ),
        };
    };

    let download_url = format!(
        "https://www.googleapis.com/drive/v3/files/{}?alt=media",
        backup_file.id
    );
    let download_res = match client
        .get(&download_url)
        .bearer_auth(&access_token)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return DriveDownloadResult {
                success: false,
                file_info: None,
                content: None,
                not_found: None,
                status: None,
                error_code: Some("network_error".to_string()),
                error: Some(e.to_string()),
            }
        }
    };

    let status = download_res.status().as_u16();
    if status == 401 {
        return DriveDownloadResult {
            success: false,
            file_info: None,
            content: None,
            not_found: None,
            status: Some(401),
            error_code: Some("unauthorized".to_string()),
            error: Some("구글 인증이 만료되었습니다.".to_string()),
        };
    }

    if !(200..300).contains(&status) {
        return DriveDownloadResult {
            success: false,
            file_info: None,
            content: None,
            not_found: None,
            status: Some(status),
            error_code: Some("download_failed".to_string()),
            error: Some(format!("백업 파일 다운로드 실패 (상태 코드: {status})")),
        };
    }

    match download_res.text().await {
        Ok(content) => DriveDownloadResult {
            success: true,
            file_info: Some(backup_file),
            content: Some(content),
            not_found: None,
            status: Some(status),
            error_code: None,
            error: None,
        },
        Err(e) => DriveDownloadResult {
            success: false,
            file_info: None,
            content: None,
            not_found: None,
            status: Some(status),
            error_code: Some("network_error".to_string()),
            error: Some(e.to_string()),
        },
    }
}

#[tauri::command]
pub async fn drive_upload_backup(access_token: String, backup_json: String) -> DriveUploadResult {
    let client = match build_drive_client() {
        Ok(c) => c,
        Err(e) => {
            return DriveUploadResult {
                success: false,
                file_id: None,
                name: None,
                status: None,
                error_code: Some("network_error".to_string()),
                error: Some(e),
            }
        }
    };

    let files = match search_backup_file(&client, &access_token, "files(id,name)").await {
        Ok(list) => list,
        Err((status, error_code, error)) => {
            return DriveUploadResult {
                success: false,
                file_id: None,
                name: None,
                status,
                error_code: Some(error_code),
                error: Some(error),
            }
        }
    };

    let existing_id = files.into_iter().next().map(|f| f.id);
    let (method, upload_url, metadata) = if let Some(file_id) = existing_id {
        (
            reqwest::Method::PATCH,
            format!(
                "https://www.googleapis.com/upload/drive/v3/files/{file_id}?uploadType=multipart"
            ),
            DriveUploadMetadata {
                name: BACKUP_FILE_NAME,
                parents: None,
            },
        )
    } else {
        (
            reqwest::Method::POST,
            "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart".to_string(),
            DriveUploadMetadata {
                name: BACKUP_FILE_NAME,
                parents: Some(["appDataFolder"]),
            },
        )
    };

    let metadata_json = match serde_json::to_string(&metadata) {
        Ok(s) => s,
        Err(e) => {
            return DriveUploadResult {
                success: false,
                file_id: None,
                name: None,
                status: None,
                error_code: Some("serialize_error".to_string()),
                error: Some(e.to_string()),
            }
        }
    };

    let body = build_multipart_related_body(&metadata_json, &backup_json, MULTIPART_BOUNDARY);
    let content_type = format!("multipart/related; boundary={MULTIPART_BOUNDARY}");

    let upload_res = match client
        .request(method, &upload_url)
        .bearer_auth(&access_token)
        .header(reqwest::header::CONTENT_TYPE, content_type)
        .body(body)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return DriveUploadResult {
                success: false,
                file_id: None,
                name: None,
                status: None,
                error_code: Some("network_error".to_string()),
                error: Some(e.to_string()),
            }
        }
    };

    let status = upload_res.status().as_u16();
    if status == 401 {
        return DriveUploadResult {
            success: false,
            file_id: None,
            name: None,
            status: Some(401),
            error_code: Some("unauthorized".to_string()),
            error: Some("구글 인증이 만료되었습니다.".to_string()),
        };
    }

    let raw_text = match upload_res.text().await {
        Ok(t) => t,
        Err(e) => {
            return DriveUploadResult {
                success: false,
                file_id: None,
                name: None,
                status: Some(status),
                error_code: Some("network_error".to_string()),
                error: Some(e.to_string()),
            }
        }
    };

    if !(200..300).contains(&status) {
        let mut detail = format!("상태 코드 {status}");
        if let Ok(err_body) = serde_json::from_str::<DriveApiErrorBody>(&raw_text) {
            if let Some(msg) = err_body.error.and_then(|e| e.message) {
                detail = msg;
            }
        } else if !raw_text.is_empty() {
            detail = raw_text.chars().take(100).collect();
        }
        return DriveUploadResult {
            success: false,
            file_id: None,
            name: None,
            status: Some(status),
            error_code: Some("upload_failed".to_string()),
            error: Some(format!("클라우드 백업 업로드 실패: {detail}")),
        };
    }

    let upload_data: DriveUploadApiResponse = match serde_json::from_str(&raw_text) {
        Ok(parsed) => parsed,
        Err(e) => {
            return DriveUploadResult {
                success: false,
                file_id: None,
                name: None,
                status: Some(status),
                error_code: Some("parse_error".to_string()),
                error: Some(e.to_string()),
            }
        }
    };

    if let Some(err) = upload_data.error {
        return DriveUploadResult {
            success: false,
            file_id: None,
            name: None,
            status: Some(status),
            error_code: Some("upload_failed".to_string()),
            error: Some(format!(
                "클라우드 업로드 오류: {}",
                err.message.unwrap_or_else(|| "알 수 없는 오류".to_string())
            )),
        };
    }

    DriveUploadResult {
        success: true,
        file_id: upload_data.id,
        name: upload_data.name,
        status: Some(status),
        error_code: None,
        error: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn multipart_related_follows_rfc2046_and_preserves_korean_utf8() {
        let boundary = "mydiary_desktop_backup_boundary";
        let meta = r#"{"name":"mydiary_backup.json","parents":["appDataFolder"]}"#;
        let payload = r#"{"students":[{"name":"김민준"}],"records":[],"weeklyPlans":{}}"#;

        let raw = build_multipart_related_body(meta, payload, boundary);
        let text = String::from_utf8(raw).expect("multipart body must be valid UTF-8");

        assert!(text.starts_with("--mydiary_desktop_backup_boundary\r\n"));
        assert!(text.contains("Content-Type: application/json; charset=UTF-8\r\n\r\n"));
        assert!(text.contains("김민준"));
        assert!(text.ends_with("--mydiary_desktop_backup_boundary--"));
    }

    #[test]
    fn reqwest_rustls_client_initializes() {
        assert!(build_drive_client().is_ok());
    }
}
