use std::path::{Path, PathBuf};

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime};
use typst::layout::PagedDocument;
use typst::syntax::{FileId, Source, VirtualPath};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, World};
use typst_pdf::PdfOptions;

use crate::types::{
    ClassRecordsPdfDto, OpenTempPdfRequest, RenderPdfBytesResult, SaveFileResult, SimpleIpcResult,
    StudentProfilePdfDto, WeeklyReportPdfDto,
};

static FONT_REGULAR_BYTES: &[u8] = include_bytes!(env!("MYDIARY_FONT_REGULAR"));
static FONT_BOLD_BYTES: &[u8] = include_bytes!(env!("MYDIARY_FONT_BOLD"));

static TEMPLATE_WEEKLY_REPORT: &str = include_str!("../../templates/weekly_report.typ");
static TEMPLATE_STUDENT_PROFILE: &str = include_str!("../../templates/student_profile.typ");
static TEMPLATE_CLASS_RECORDS: &str = include_str!("../../templates/class_records.typ");

/// Pretendard OTF에 없는 이모지 글리프(□ 깨짐 원인)를 안전한 텍스트/기호로 치환합니다.
pub fn sanitize_for_typst_pdf(input: &str) -> String {
    let replaced = input.replace('☕', "[점심]");
    let mut out = String::with_capacity(replaced.len());
    for ch in replaced.chars() {
        let code = ch as u32;
        if (0x1F000..=0x1FFFF).contains(&code) || code == 0xFE0F || code == 0xFE0E || code == 0x200D
        {
            continue;
        }
        out.push(ch);
    }
    out
}

fn sanitize_json_value(value: &mut serde_json::Value) {
    match value {
        serde_json::Value::String(s) => {
            *s = sanitize_for_typst_pdf(s);
        }
        serde_json::Value::Array(arr) => {
            for item in arr {
                sanitize_json_value(item);
            }
        }
        serde_json::Value::Object(map) => {
            for (_, v) in map.iter_mut() {
                sanitize_json_value(v);
            }
        }
        _ => {}
    }
}

struct InMemoryTypstWorld {
    library: LazyHash<Library>,
    book: LazyHash<FontBook>,
    fonts: Vec<Font>,
    source: Source,
    data_json_bytes: Bytes,
}

impl InMemoryTypstWorld {
    fn new(template_source: &str, data_json_bytes: Vec<u8>) -> Self {
        let mut fonts = Vec::new();
        fonts.extend(Font::iter(Bytes::new(FONT_REGULAR_BYTES)));
        fonts.extend(Font::iter(Bytes::new(FONT_BOLD_BYTES)));

        let book = FontBook::from_fonts(&fonts);
        let library = Library::default();
        let file_id = FileId::new(None, VirtualPath::new("main.typ"));
        let source = Source::new(file_id, template_source.to_string());

        Self {
            library: LazyHash::new(library),
            book: LazyHash::new(book),
            fonts,
            source,
            data_json_bytes: Bytes::new(data_json_bytes),
        }
    }
}

impl World for InMemoryTypstWorld {
    fn library(&self) -> &LazyHash<Library> {
        &self.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        &self.book
    }

    fn main(&self) -> FileId {
        self.source.id()
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.source.id() {
            Ok(self.source.clone())
        } else {
            Err(FileError::NotFound(PathBuf::from("source not found")))
        }
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        if id.vpath().as_rootless_path() == Path::new("data.json") {
            Ok(self.data_json_bytes.clone())
        } else {
            Err(FileError::NotFound(
                id.vpath().as_rootless_path().to_path_buf(),
            ))
        }
    }

    fn font(&self, index: usize) -> Option<Font> {
        self.fonts.get(index).cloned()
    }

    fn today(&self, _offset: Option<i64>) -> Option<Datetime> {
        Datetime::from_ymd(2026, 12, 14)
    }
}

pub fn compile_template_to_pdf<T: Serialize>(
    template_source: &str,
    dto: &T,
) -> Result<(Vec<u8>, usize), String> {
    let mut json_val = serde_json::to_value(dto).map_err(|e| e.to_string())?;
    sanitize_json_value(&mut json_val);
    let json_bytes = serde_json::to_vec(&json_val).map_err(|e| e.to_string())?;

    let world = InMemoryTypstWorld::new(template_source, json_bytes);
    let compilation = typst::compile::<PagedDocument>(&world);

    let doc = compilation.output.map_err(|errors| {
        errors
            .iter()
            .map(|e| e.message.to_string())
            .collect::<Vec<_>>()
            .join("; ")
    })?;

    let page_count = doc.pages.len();
    let pdf_bytes = typst_pdf::pdf(&doc, &PdfOptions::default()).map_err(|errors| {
        errors
            .iter()
            .map(|e| e.message.to_string())
            .collect::<Vec<_>>()
            .join("; ")
    })?;

    Ok((pdf_bytes, page_count))
}

fn to_render_result(res: Result<(Vec<u8>, usize), String>) -> RenderPdfBytesResult {
    match res {
        Ok((bytes, page_count)) => RenderPdfBytesResult {
            success: true,
            base64_pdf: Some(BASE64_STANDARD.encode(bytes)),
            page_count: Some(page_count),
            error: None,
        },
        Err(err) => RenderPdfBytesResult {
            success: false,
            base64_pdf: None,
            page_count: None,
            error: Some(err),
        },
    }
}

async fn save_pdf_bytes_with_dialog(
    app: AppHandle,
    default_file_name: String,
    pdf_bytes: Vec<u8>,
) -> SaveFileResult {
    let app_for_dialog = app.clone();
    let picked = tokio::task::spawn_blocking(move || {
        app_for_dialog
            .dialog()
            .file()
            .set_title("PDF 문서로 저장")
            .set_file_name(&default_file_name)
            .add_filter("PDF 문서 (*.pdf)", &["pdf"])
            .add_filter("모든 파일 (*.*)", &["*"])
            .blocking_save_file()
    })
    .await;

    let result = match picked {
        Ok(Some(file_path)) => match file_path.into_path() {
            Ok(std_path) => match std::fs::write(&std_path, pdf_bytes) {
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

pub fn cleanup_temp_print_dir_at(cache_dir: &Path) {
    let temp_dir = cache_dir.join("temp-print");
    if temp_dir.exists() {
        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}

pub fn cleanup_temp_print_dir(app: &AppHandle) {
    if let Ok(cache_dir) = app.path().app_cache_dir() {
        cleanup_temp_print_dir_at(&cache_dir);
    }
}

fn sanitize_safe_filename(raw: &str) -> String {
    let base = raw
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect::<String>();
    let trimmed = base.trim();
    if trimmed.is_empty() {
        "document.pdf".to_string()
    } else if trimmed.to_lowercase().ends_with(".pdf") {
        trimmed.to_string()
    } else {
        format!("{trimmed}.pdf")
    }
}

#[tauri::command]
pub fn render_weekly_report_pdf(dto: WeeklyReportPdfDto) -> RenderPdfBytesResult {
    to_render_result(compile_template_to_pdf(TEMPLATE_WEEKLY_REPORT, &dto))
}

#[tauri::command]
pub fn render_student_profile_pdf(dto: StudentProfilePdfDto) -> RenderPdfBytesResult {
    to_render_result(compile_template_to_pdf(TEMPLATE_STUDENT_PROFILE, &dto))
}

#[tauri::command]
pub fn render_class_records_pdf(dto: ClassRecordsPdfDto) -> RenderPdfBytesResult {
    to_render_result(compile_template_to_pdf(TEMPLATE_CLASS_RECORDS, &dto))
}

#[tauri::command]
pub async fn export_weekly_report_pdf(
    app: AppHandle,
    dto: WeeklyReportPdfDto,
    default_file_name: String,
) -> SaveFileResult {
    match compile_template_to_pdf(TEMPLATE_WEEKLY_REPORT, &dto) {
        Ok((bytes, _)) => save_pdf_bytes_with_dialog(app, default_file_name, bytes).await,
        Err(err) => SaveFileResult {
            success: false,
            file_path: None,
            file_name: None,
            canceled: None,
            error: Some(err),
        },
    }
}

#[tauri::command]
pub async fn export_student_profile_pdf(
    app: AppHandle,
    dto: StudentProfilePdfDto,
    default_file_name: String,
) -> SaveFileResult {
    match compile_template_to_pdf(TEMPLATE_STUDENT_PROFILE, &dto) {
        Ok((bytes, _)) => save_pdf_bytes_with_dialog(app, default_file_name, bytes).await,
        Err(err) => SaveFileResult {
            success: false,
            file_path: None,
            file_name: None,
            canceled: None,
            error: Some(err),
        },
    }
}

#[tauri::command]
pub async fn export_class_records_pdf(
    app: AppHandle,
    dto: ClassRecordsPdfDto,
    default_file_name: String,
) -> SaveFileResult {
    match compile_template_to_pdf(TEMPLATE_CLASS_RECORDS, &dto) {
        Ok((bytes, _)) => save_pdf_bytes_with_dialog(app, default_file_name, bytes).await,
        Err(err) => SaveFileResult {
            success: false,
            file_path: None,
            file_name: None,
            canceled: None,
            error: Some(err),
        },
    }
}

#[tauri::command]
pub fn open_temp_pdf(app: AppHandle, request: OpenTempPdfRequest) -> SimpleIpcResult {
    let cache_dir = match app.path().app_cache_dir() {
        Ok(dir) => dir,
        Err(e) => {
            return SimpleIpcResult {
                success: false,
                error: Some(e.to_string()),
            }
        }
    };
    let temp_dir = cache_dir.join("temp-print");
    if let Err(e) = std::fs::create_dir_all(&temp_dir) {
        return SimpleIpcResult {
            success: false,
            error: Some(e.to_string()),
        };
    }

    let bytes = match BASE64_STANDARD.decode(request.base64_pdf.as_bytes()) {
        Ok(b) => b,
        Err(e) => {
            return SimpleIpcResult {
                success: false,
                error: Some(format!("PDF 디코딩 실패: {e}")),
            }
        }
    };

    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let safe_name = sanitize_safe_filename(&request.default_file_name);
    let target_path = temp_dir.join(format!("{stamp}_{safe_name}"));

    if let Err(e) = std::fs::write(&target_path, bytes) {
        return SimpleIpcResult {
            success: false,
            error: Some(e.to_string()),
        };
    }

    match app
        .opener()
        .open_path(target_path.to_string_lossy().to_string(), None::<&str>)
    {
        Ok(()) => SimpleIpcResult {
            success: true,
            error: None,
        },
        Err(e) => SimpleIpcResult {
            success: false,
            error: Some(e.to_string()),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::{ClassRecordItemDto, StudentTermDto, WeeklyScheduleCardDto};

    #[test]
    fn sanitize_replaces_coffee_emoji_and_strips_unsupported_emojis() {
        let raw = "☕ 12:00 ~ 13:00 점심 및 이동 시간 🎉🚀 ■ 참고 #1 $test <tag>";
        let cleaned = sanitize_for_typst_pdf(raw);
        assert!(cleaned.contains("[점심]"));
        assert!(!cleaned.contains('☕'));
        assert!(!cleaned.contains('🎉'));
        assert!(!cleaned.contains('🚀'));
        assert!(cleaned.contains('■'));
    }

    #[test]
    fn weekly_report_handles_empty_special_chars_and_dense_single_page_overflow() {
        // 1. 빈 데이터 테스트
        let empty_dto = WeeklyReportPdfDto {
            start_date: "2026-12-14".to_string(),
            title: "2026년 12월 14일 주간의 성백진 업무 보고서".to_string(),
            teacher_name: "성백진".to_string(),
            day_labels: vec![
                "월 (12/14)".into(),
                "화 (12/15)".into(),
                "수 (12/16)".into(),
                "목 (12/17)".into(),
                "금 (12/18)".into(),
                "토 (12/19)".into(),
            ],
            sunday_label: "■ 일요일 (12/20) 시간표".to_string(),
            main_notes: vec![],
            prev_absent_notes: vec![],
            special_notes: vec![],
            schedule_items: vec![],
        };
        let (empty_pdf, empty_pages) =
            compile_template_to_pdf(TEMPLATE_WEEKLY_REPORT, &empty_dto).expect("empty weekly pdf");
        assert!(empty_pdf.starts_with(b"%PDF-"));
        assert_eq!(empty_pages, 1);

        // 2. 시간대당 3건 이상 과밀 데이터 + 특수문자 + 이모지 테스트 (A4 1장 유지 필수)
        let mut dense_items = Vec::new();
        for day in 1..=6u8 {
            for idx in 0..5u8 {
                dense_items.push(WeeklyScheduleCardDto {
                    day_of_week: day,
                    start_time: format!("{}:00", 14 + (idx % 2)),
                    student_name: format!("학생{day}_{idx} #1 $a @b <c>"),
                    subject: "초등 심화 수학 ☕ 🎉".to_string(),
                    address: "서울시 강남구 테헤란로 123번길 45".to_string(),
                    phone_lines: vec!["(모)010-1234-5678".to_string()],
                    status_note: "시간변경 & 보강 체크".to_string(),
                });
            }
        }
        let dense_dto = WeeklyReportPdfDto {
            schedule_items: dense_items,
            main_notes: vec![
                "개학 후 시간변동 체크 #1 $100 @김민준 <확인>".to_string(),
                "☕ 점심시간 이동 동선 점검 🚀".to_string(),
            ],
            prev_absent_notes: vec!["개인사정 결석 2건 보강".to_string()],
            special_notes: vec!["공지사항 확인 및 학부모 상담".to_string()],
            ..empty_dto
        };

        let (dense_pdf, dense_pages) =
            compile_template_to_pdf(TEMPLATE_WEEKLY_REPORT, &dense_dto).expect("dense weekly pdf");
        assert!(dense_pdf.starts_with(b"%PDF-"));
        assert_eq!(
            dense_pages, 1,
            "과밀 주간표도 반드시 A4 1페이지에 수납되어야 합니다"
        );
    }

    #[test]
    fn student_profile_and_class_records_render_valid_pdf() {
        let profile = StudentProfilePdfDto {
            printed_date: "2026-12-14".to_string(),
            teacher_name: "성백진".to_string(),
            name: "김민준".to_string(),
            school_grade: "중앙초 5학년".to_string(),
            status_label: "2차 수강중".to_string(),
            is_paused: false,
            enrolled_date: "2026-03-02".to_string(),
            resident_number: "160302-3******".to_string(),
            study_method: "방문지도".to_string(),
            mobile_phone: "010-1234-5678".to_string(),
            phone_number: "-".to_string(),
            email: "student@example.com".to_string(),
            address: "서울시 강남구 테헤란로 123".to_string(),
            parent_name: "이수진 (모)".to_string(),
            parent_mobile_phone: "010-9876-5432".to_string(),
            notes: "특수문자 # $ @ < > & 이모지 🎉 포함 테스트".to_string(),
            terms: vec![StudentTermDto {
                term_number: 1,
                start_date: "2026-03-02".to_string(),
                end_date: "진행중".to_string(),
                status: "active".to_string(),
                reason: "최초 등록".to_string(),
            }],
        };

        let (prof_pdf, prof_pages) =
            compile_template_to_pdf(TEMPLATE_STUDENT_PROFILE, &profile).expect("profile pdf");
        assert!(prof_pdf.starts_with(b"%PDF-"));
        assert_eq!(prof_pages, 1);

        let records = ClassRecordsPdfDto {
            teacher_name: "성백진".to_string(),
            student_name: "김민준".to_string(),
            school_grade: "(중앙초 5학년)".to_string(),
            period_title: "전체 기간".to_string(),
            total_count: 1,
            records: vec![ClassRecordItemDto {
                round_number: 1,
                class_date: "2026-12-14".to_string(),
                class_time: "14:00".to_string(),
                course: "초등 수학 5-2".to_string(),
                content: "• 4단원 심화 문제 풀이 #1 $100 @테스트 <완료> 🎉".to_string(),
            }],
        };

        let (rec_pdf, rec_pages) =
            compile_template_to_pdf(TEMPLATE_CLASS_RECORDS, &records).expect("class records pdf");
        assert!(rec_pdf.starts_with(b"%PDF-"));
        assert_eq!(rec_pages, 1);
    }

    #[test]
    fn temp_print_cleanup_removes_all_residual_pdfs() {
        let base =
            std::env::temp_dir().join(format!("mydiary_temp_print_test_{}", std::process::id()));
        let temp_print = base.join("temp-print");
        std::fs::create_dir_all(&temp_print).unwrap();
        let sample_pdf = temp_print.join("sensitive_profile.pdf");
        std::fs::write(&sample_pdf, b"%PDF-1.7 test").unwrap();
        assert!(sample_pdf.exists());

        cleanup_temp_print_dir_at(&base);
        assert!(!temp_print.exists());
        let _ = std::fs::remove_dir_all(&base);
    }
}
