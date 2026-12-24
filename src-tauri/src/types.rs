use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveFileRequest {
    pub default_file_name: String,
    pub base64_data: String,
    #[serde(default)]
    pub filter_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveFileResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub canceled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SimpleIpcResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CancelGoogleLoginResult {
    pub success: bool,
    pub canceled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleUser {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default)]
    pub photo: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleAuthResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mock: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub canceled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub access_token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub refresh_token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expires_in: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user: Option<GoogleUser>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleRefreshResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mock: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub access_token: Option<String>,
    #[serde(default)]
    pub refresh_token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expires_in: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvStatusResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub loaded: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_client_id: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_client_secret: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mock: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_dev: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RepairGoogleAuthResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub repaired: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_key: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveFileInfo {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub modified_time: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveDownloadResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_info: Option<DriveFileInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub content: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub not_found: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub status: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveUploadResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub status: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LegacyElectronDataInfo {
    pub found: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_data_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeeklyScheduleCardDto {
    pub day_of_week: u8,
    pub start_time: String,
    pub student_name: String,
    pub subject: String,
    pub address: String,
    pub phone_lines: Vec<String>,
    pub status_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeeklyReportPdfDto {
    pub start_date: String,
    pub title: String,
    pub teacher_name: String,
    pub day_labels: Vec<String>,
    pub sunday_label: String,
    pub main_notes: Vec<String>,
    pub prev_absent_notes: Vec<String>,
    pub special_notes: Vec<String>,
    pub schedule_items: Vec<WeeklyScheduleCardDto>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StudentTermDto {
    pub term_number: u32,
    pub start_date: String,
    pub end_date: String,
    pub status: String,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StudentProfilePdfDto {
    pub printed_date: String,
    pub teacher_name: String,
    pub name: String,
    pub school_grade: String,
    pub status_label: String,
    pub is_paused: bool,
    pub enrolled_date: String,
    pub resident_number: String,
    pub study_method: String,
    pub mobile_phone: String,
    pub phone_number: String,
    pub email: String,
    pub address: String,
    pub parent_name: String,
    pub parent_mobile_phone: String,
    pub notes: String,
    pub terms: Vec<StudentTermDto>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassRecordItemDto {
    pub round_number: usize,
    pub class_date: String,
    pub class_time: String,
    pub course: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassRecordsPdfDto {
    pub teacher_name: String,
    pub student_name: String,
    pub school_grade: String,
    pub period_title: String,
    pub total_count: usize,
    pub records: Vec<ClassRecordItemDto>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderPdfBytesResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub base64_pdf: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub page_count: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenTempPdfRequest {
    pub default_file_name: String,
    pub base64_pdf: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Debug, Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct BridgeDtoFixture {
        save_file_result: SaveFileResult,
        google_auth_result: GoogleAuthResult,
        google_refresh_result: GoogleRefreshResult,
        env_status_result: EnvStatusResult,
        drive_download_result: DriveDownloadResult,
        drive_upload_result: DriveUploadResult,
        legacy_electron_data_info: LegacyElectronDataInfo,
    }

    #[test]
    fn shared_bridge_dto_fixture_round_trips_cleanly() {
        let raw = include_str!("../../tests/fixtures/bridge_dto.json");
        let parsed: BridgeDtoFixture =
            serde_json::from_str(raw).expect("bridge_dto.json must deserialize cleanly");

        assert!(parsed.save_file_result.success);
        assert_eq!(parsed.google_auth_result.is_mock, Some(true));
        assert_eq!(parsed.google_refresh_result.expires_in, Some(3600));
        assert_eq!(parsed.env_status_result.is_mock, Some(true));
        assert_eq!(
            parsed
                .drive_download_result
                .file_info
                .as_ref()
                .map(|f| f.name.as_str()),
            Some("mydiary_backup.json")
        );
        assert_eq!(
            parsed.drive_upload_result.file_id.as_deref(),
            Some("drive_file_1")
        );
        assert!(!parsed.legacy_electron_data_info.found);

        let re_encoded = serde_json::to_value(&parsed.google_auth_result).unwrap();
        assert_eq!(re_encoded["accessToken"], "mock_access_token_123");
    }
}
