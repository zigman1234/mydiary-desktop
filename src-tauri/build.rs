use std::collections::HashMap;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};

const XOR_KEY: &[u8] = b"MyDiaryDesktopV2Key";

fn xor_hex_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 2);
    for (idx, b) in input.as_bytes().iter().enumerate() {
        let xored = b ^ XOR_KEY[idx % XOR_KEY.len()];
        out.push_str(&format!("{:02x}", xored));
    }
    out
}

fn clean_windows_path(p: PathBuf) -> String {
    let s = p.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
}

fn load_env_map(env_path: &Path) -> HashMap<String, String> {
    let mut map = HashMap::new();
    if env_path.exists() {
        if let Ok(iter) = dotenvy::from_path_iter(env_path) {
            for item in iter.flatten() {
                map.insert(item.0, item.1);
            }
        }
    }
    map
}

fn resolve_env_value(key: &str, file_map: &HashMap<String, String>) -> String {
    if let Ok(val) = env::var(key) {
        let trimmed = val.trim().to_string();
        if !trimmed.is_empty() {
            return trimmed;
        }
    }
    file_map
        .get(key)
        .map(|v| v.trim().to_string())
        .unwrap_or_default()
}

fn main() {
    println!("cargo:rerun-if-changed=../.env");
    println!("cargo:rerun-if-env-changed=GOOGLE_CLIENT_ID");
    println!("cargo:rerun-if-env-changed=GOOGLE_CLIENT_SECRET");
    println!("cargo:rerun-if-env-changed=MYDIARY_REQUIRE_REAL_ENV");
    println!("cargo:rerun-if-env-changed=VITE_USE_MOCK_GOOGLE");
    println!("cargo:rerun-if-env-changed=MOCK_GOOGLE");

    let manifest_dir =
        PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR missing"));
    let root_dir = manifest_dir.parent().expect("workspace root missing");

    let file_map = load_env_map(&root_dir.join(".env"));
    let client_id = resolve_env_value("GOOGLE_CLIENT_ID", &file_map);
    let client_secret = resolve_env_value("GOOGLE_CLIENT_SECRET", &file_map);
    let require_real_env = resolve_env_value("MYDIARY_REQUIRE_REAL_ENV", &file_map);
    let vite_mock = resolve_env_value("VITE_USE_MOCK_GOOGLE", &file_map);
    let mock_google = resolve_env_value("MOCK_GOOGLE", &file_map);

    println!(
        "cargo:rustc-env=MYDIARY_ENC_ID={}",
        xor_hex_encode(&client_id)
    );
    println!(
        "cargo:rustc-env=MYDIARY_ENC_SECRET={}",
        xor_hex_encode(&client_secret)
    );
    println!("cargo:rustc-env=MYDIARY_REQUIRE_REAL_ENV={require_real_env}");
    println!(
        "cargo:rustc-env=MYDIARY_COMPILE_MOCK={}",
        if vite_mock == "true" || mock_google == "true" {
            "1"
        } else {
            "0"
        }
    );

    let fonts_dir = root_dir
        .join("node_modules")
        .join("pretendard")
        .join("dist")
        .join("public")
        .join("static");

    let regular_path = fs::canonicalize(fonts_dir.join("Pretendard-Regular.otf"))
        .expect("Pretendard-Regular.otf not found in node_modules/pretendard");
    let bold_path = fs::canonicalize(fonts_dir.join("Pretendard-Bold.otf"))
        .expect("Pretendard-Bold.otf not found in node_modules/pretendard");

    println!(
        "cargo:rerun-if-changed={}",
        clean_windows_path(regular_path.clone())
    );
    println!(
        "cargo:rerun-if-changed={}",
        clean_windows_path(bold_path.clone())
    );
    println!(
        "cargo:rustc-env=MYDIARY_FONT_REGULAR={}",
        clean_windows_path(regular_path)
    );
    println!(
        "cargo:rustc-env=MYDIARY_FONT_BOLD={}",
        clean_windows_path(bold_path)
    );

    tauri_build::build();
}
