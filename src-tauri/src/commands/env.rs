use std::collections::HashMap;
use std::path::Path;

use tauri::{AppHandle, Manager};

use crate::types::{EnvStatusResult, RepairGoogleAuthResult};

const XOR_KEY: &[u8] = b"MyDiaryDesktopV2Key";

#[derive(Debug, Clone)]
pub struct GoogleAuthConfig {
    pub client_id: String,
    pub client_secret: String,
    pub is_mock: bool,
    pub is_dev: bool,
    pub env_loaded: bool,
}

fn is_flag_enabled(val: &str) -> bool {
    val == "1" || val.eq_ignore_ascii_case("true")
}

pub fn xor_hex_decode(encoded: &str) -> Result<String, String> {
    if !encoded.len().is_multiple_of(2) {
        return Err("Invalid hex length".to_string());
    }
    let mut bytes = Vec::with_capacity(encoded.len() / 2);
    for idx in 0..(encoded.len() / 2) {
        let pair = &encoded[idx * 2..idx * 2 + 2];
        let byte = u8::from_str_radix(pair, 16).map_err(|e| e.to_string())?;
        bytes.push(byte ^ XOR_KEY[idx % XOR_KEY.len()]);
    }
    String::from_utf8(bytes).map_err(|e| e.to_string())
}

pub fn is_placeholder_or_empty(val: &str) -> bool {
    let trimmed = val.trim();
    trimmed.is_empty() || trimmed.contains("your_google") || trimmed.contains("example")
}

pub fn resolve_mock_mode(
    client_id: &str,
    client_secret: &str,
    require_real_env: bool,
    explicit_mock: bool,
) -> bool {
    if explicit_mock {
        return true;
    }
    if require_real_env {
        return false;
    }
    is_placeholder_or_empty(client_id) || is_placeholder_or_empty(client_secret)
}

fn read_override_env_file(env_path: &Path) -> Option<HashMap<String, String>> {
    if !env_path.exists() {
        return None;
    }
    let iter = dotenvy::from_path_iter(env_path).ok()?;
    let mut map = HashMap::new();
    for (k, v) in iter.flatten() {
        map.insert(k, v.trim().to_string());
    }
    Some(map)
}

pub fn get_google_auth_config(app: &AppHandle) -> GoogleAuthConfig {
    let mut client_id = xor_hex_decode(env!("MYDIARY_ENC_ID")).unwrap_or_default();
    let mut client_secret = xor_hex_decode(env!("MYDIARY_ENC_SECRET")).unwrap_or_default();
    let mut explicit_mock = is_flag_enabled(env!("MYDIARY_COMPILE_MOCK"));
    let require_real_env = is_flag_enabled(env!("MYDIARY_REQUIRE_REAL_ENV"));
    let mut env_loaded = !client_id.is_empty() || !client_secret.is_empty();

    if let Ok(config_dir) = app.path().app_config_dir() {
        let override_path = config_dir.join(".env");
        if let Some(map) = read_override_env_file(&override_path) {
            env_loaded = true;
            if let Some(id) = map.get("GOOGLE_CLIENT_ID").filter(|s| !s.is_empty()) {
                client_id = id.clone();
            }
            if let Some(secret) = map.get("GOOGLE_CLIENT_SECRET").filter(|s| !s.is_empty()) {
                client_secret = secret.clone();
            }
            if map
                .get("VITE_USE_MOCK_GOOGLE")
                .is_some_and(|v| is_flag_enabled(v))
                || map.get("MOCK_GOOGLE").is_some_and(|v| is_flag_enabled(v))
            {
                explicit_mock = true;
            }
        }
    }

    if is_placeholder_or_empty(&client_id) {
        client_id.clear();
    }
    if is_placeholder_or_empty(&client_secret) {
        client_secret.clear();
    }

    let is_mock = resolve_mock_mode(&client_id, &client_secret, require_real_env, explicit_mock);

    GoogleAuthConfig {
        client_id,
        client_secret,
        is_mock,
        is_dev: cfg!(debug_assertions),
        env_loaded,
    }
}

#[tauri::command]
pub fn reload_env(app: AppHandle) -> EnvStatusResult {
    let conf = get_google_auth_config(&app);
    EnvStatusResult {
        success: true,
        loaded: Some(conf.env_loaded),
        has_client_id: Some(!conf.client_id.is_empty()),
        has_client_secret: Some(!conf.client_secret.is_empty()),
        is_mock: Some(conf.is_mock),
        is_dev: Some(conf.is_dev),
    }
}

#[tauri::command]
pub fn repair_google_auth(app: AppHandle) -> RepairGoogleAuthResult {
    if let Ok(config_dir) = app.path().app_config_dir() {
        let _ = std::fs::create_dir_all(&config_dir);
    }
    let conf = get_google_auth_config(&app);
    let has_key = !conf.client_id.is_empty() && !conf.client_secret.is_empty();
    RepairGoogleAuthResult {
        success: true,
        repaired: Some(has_key),
        has_key: Some(has_key),
        error: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn xor_hex_encode(input: &str) -> String {
        let mut out = String::with_capacity(input.len() * 2);
        for (idx, b) in input.as_bytes().iter().enumerate() {
            out.push_str(&format!("{:02x}", b ^ XOR_KEY[idx % XOR_KEY.len()]));
        }
        out
    }

    #[test]
    fn xor_round_trip_preserves_utf8_and_ascii() {
        let sample = "877273732682-test-client.apps.googleusercontent.com";
        let encoded = xor_hex_encode(sample);
        assert_ne!(encoded, sample);
        assert!(!encoded.contains("googleusercontent"));
        assert_eq!(xor_hex_decode(&encoded).unwrap(), sample);
    }

    #[test]
    fn mock_mode_enables_for_missing_or_placeholder_when_not_required() {
        assert!(resolve_mock_mode("", "", false, false));
        assert!(resolve_mock_mode("your_google_id", "secret", false, false));
        assert!(resolve_mock_mode("real-id", "real-secret", false, true));
        assert!(!resolve_mock_mode("real-id", "real-secret", false, false));
        assert!(!resolve_mock_mode("", "", true, false));
    }
}
