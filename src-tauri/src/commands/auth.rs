use std::sync::{Arc, Mutex};
use std::time::Duration;

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::RngCore;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_opener::OpenerExt;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;
use tokio::sync::oneshot;

use crate::commands::env::get_google_auth_config;
use crate::types::{CancelGoogleLoginResult, GoogleAuthResult, GoogleRefreshResult, GoogleUser};

const GOOGLE_SCOPES: &str = "https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile openid";

struct ActiveAuthEntry {
    id: u64,
    cancel_tx: oneshot::Sender<String>,
}

#[derive(Default)]
pub struct AuthState {
    active: Arc<Mutex<Option<ActiveAuthEntry>>>,
    next_id: Arc<Mutex<u64>>,
}

impl AuthState {
    fn register_new(&self) -> (u64, oneshot::Receiver<String>) {
        let prev = {
            let mut guard = self.active.lock().unwrap();
            guard.take()
        };
        if let Some(old) = prev {
            let _ = old
                .cancel_tx
                .send("새로운 로그인 요청으로 이전 인증이 취소되었습니다.".to_string());
        }

        let id = {
            let mut counter = self.next_id.lock().unwrap();
            *counter += 1;
            *counter
        };
        let (tx, rx) = oneshot::channel();
        {
            let mut guard = self.active.lock().unwrap();
            *guard = Some(ActiveAuthEntry { id, cancel_tx: tx });
        }
        (id, rx)
    }

    fn clear_if_matches(&self, id: u64) {
        let mut guard = self.active.lock().unwrap();
        if guard.as_ref().is_some_and(|entry| entry.id == id) {
            *guard = None;
        }
    }

    fn cancel_current(&self, reason: &str) -> bool {
        let prev = {
            let mut guard = self.active.lock().unwrap();
            guard.take()
        };
        if let Some(entry) = prev {
            let _ = entry.cancel_tx.send(reason.to_string());
            true
        } else {
            false
        }
    }
}

#[derive(Debug, Deserialize)]
struct TokenExchangeResponse {
    access_token: Option<String>,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

#[derive(Debug, Deserialize)]
struct GoogleUserInfoResponse {
    id: Option<String>,
    email: Option<String>,
    name: Option<String>,
    picture: Option<String>,
}

pub fn generate_pkce_pair() -> (String, String) {
    let mut verifier_bytes = [0u8; 32];
    rand::rngs::OsRng.fill_bytes(&mut verifier_bytes);
    let code_verifier = URL_SAFE_NO_PAD.encode(verifier_bytes);
    let digest = Sha256::digest(code_verifier.as_bytes());
    let code_challenge = URL_SAFE_NO_PAD.encode(digest);
    (code_verifier, code_challenge)
}

pub fn generate_oauth_state() -> String {
    let mut state_bytes = [0u8; 16];
    rand::rngs::OsRng.fill_bytes(&mut state_bytes);
    let mut out = String::with_capacity(32);
    for b in state_bytes {
        out.push_str(&format!("{:02x}", b));
    }
    out
}

pub fn parse_http_request_target(raw_req: &str) -> Option<(&str, &str)> {
    let first_line = raw_req.lines().next()?;
    let mut parts = first_line.split_whitespace();
    let method = parts.next()?;
    let target = parts.next()?;
    Some((method, target))
}

async fn write_http_response(
    socket: &mut tokio::net::TcpStream,
    status_line: &str,
    content_type: Option<&str>,
    body: &str,
) {
    let mut resp = format!("HTTP/1.1 {status_line}\r\nConnection: close\r\n");
    if let Some(ct) = content_type {
        resp.push_str(&format!("Content-Type: {ct}\r\n"));
    }
    resp.push_str(&format!("Content-Length: {}\r\n\r\n", body.len()));
    let _ = socket.write_all(resp.as_bytes()).await;
    if !body.is_empty() {
        let _ = socket.write_all(body.as_bytes()).await;
    }
    let _ = socket.flush().await;
}

fn focus_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

fn auth_error_result(code: &str, message: &str, canceled: bool) -> GoogleAuthResult {
    GoogleAuthResult {
        success: false,
        is_mock: None,
        canceled: if canceled { Some(true) } else { None },
        access_token: None,
        refresh_token: None,
        expires_in: None,
        user: None,
        error_code: Some(code.to_string()),
        error: Some(message.to_string()),
    }
}

#[tauri::command]
pub fn google_auth_cancel(state: State<'_, AuthState>) -> CancelGoogleLoginResult {
    let canceled = state.cancel_current("구글 로그인이 취소되었습니다.");
    CancelGoogleLoginResult {
        success: true,
        canceled,
    }
}

#[tauri::command]
pub async fn google_auth_login(
    app: AppHandle,
    state: State<'_, AuthState>,
) -> Result<GoogleAuthResult, String> {
    let (session_id, mut cancel_rx) = state.register_new();
    let conf = get_google_auth_config(&app);

    if conf.is_mock {
        state.clear_if_matches(session_id);
        let now_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        focus_main_window(&app);
        return Ok(GoogleAuthResult {
            success: true,
            is_mock: Some(true),
            canceled: None,
            access_token: Some(format!("mock_access_token_{now_ms}")),
            refresh_token: Some(format!("mock_refresh_token_{now_ms}")),
            expires_in: Some(3600),
            user: Some(GoogleUser {
                id: Some("mock_teacher_01".to_string()),
                email: Some("teacher.mock@mydiary.test".to_string()),
                name: Some("홍길동 선생님 (Mock)".to_string()),
                photo: None,
            }),
            error_code: None,
            error: None,
        });
    }

    if conf.client_id.is_empty() || conf.client_secret.is_empty() {
        state.clear_if_matches(session_id);
        focus_main_window(&app);
        return Ok(auth_error_result(
            "missing_config",
            ".env 파일에 유효한 GOOGLE_CLIENT_ID 또는 GOOGLE_CLIENT_SECRET이 설정되어 있지 않습니다. (템플릿 플레이스홀더 감지됨)",
            false,
        ));
    }

    let listener = match TcpListener::bind("127.0.0.1:0").await {
        Ok(l) => l,
        Err(e) => {
            state.clear_if_matches(session_id);
            focus_main_window(&app);
            return Ok(auth_error_result("network_error", &e.to_string(), false));
        }
    };

    let port = match listener.local_addr() {
        Ok(addr) => addr.port(),
        Err(e) => {
            state.clear_if_matches(session_id);
            focus_main_window(&app);
            return Ok(auth_error_result("network_error", &e.to_string(), false));
        }
    };

    let redirect_uri = format!("http://127.0.0.1:{port}");
    let (code_verifier, code_challenge) = generate_pkce_pair();
    let oauth_state = generate_oauth_state();

    let auth_url = url::Url::parse_with_params(
        "https://accounts.google.com/o/oauth2/v2/auth",
        &[
            ("client_id", conf.client_id.as_str()),
            ("redirect_uri", redirect_uri.as_str()),
            ("response_type", "code"),
            ("scope", GOOGLE_SCOPES),
            ("code_challenge", code_challenge.as_str()),
            ("code_challenge_method", "S256"),
            ("state", oauth_state.as_str()),
            ("access_type", "offline"),
            ("prompt", "consent"),
        ],
    )
    .map_err(|e| e.to_string())?;

    if let Err(e) = app.opener().open_url(auth_url.as_str(), None::<&str>) {
        state.clear_if_matches(session_id);
        focus_main_window(&app);
        return Ok(auth_error_result("network_error", &e.to_string(), false));
    }

    let timeout = tokio::time::sleep(Duration::from_secs(300));
    tokio::pin!(timeout);

    let outcome = loop {
        tokio::select! {
            reason = &mut cancel_rx => {
                let msg = reason.unwrap_or_else(|_| "구글 로그인이 취소되었습니다.".to_string());
                break auth_error_result("user_canceled", &msg, true);
            }
            _ = &mut timeout => {
                break auth_error_result("timeout", "로그인 시간이 초과되었습니다 (타임아웃).", false);
            }
            accepted = listener.accept() => {
                let (mut socket, _) = match accepted {
                    Ok(pair) => pair,
                    Err(e) => break auth_error_result("network_error", &e.to_string(), false),
                };

                let mut buf = vec![0u8; 8192];
                let n = match socket.read(&mut buf).await {
                    Ok(n) if n > 0 => n,
                    _ => continue,
                };
                let raw_req = String::from_utf8_lossy(&buf[..n]);
                let Some((method, target)) = parse_http_request_target(&raw_req) else {
                    write_http_response(&mut socket, "400 Bad Request", None, "").await;
                    continue;
                };

                if method != "GET" || target.starts_with("/favicon.ico") {
                    write_http_response(&mut socket, "204 No Content", None, "").await;
                    continue;
                }

                let Ok(req_url) = url::Url::parse(&format!("http://127.0.0.1:{port}{target}")) else {
                    write_http_response(&mut socket, "400 Bad Request", None, "").await;
                    continue;
                };

                let mut auth_code: Option<String> = None;
                let mut auth_error: Option<String> = None;
                let mut returned_state: Option<String> = None;

                for (k, v) in req_url.query_pairs() {
                    match k.as_ref() {
                        "code" => auth_code = Some(v.into_owned()),
                        "error" => auth_error = Some(v.into_owned()),
                        "state" => returned_state = Some(v.into_owned()),
                        _ => {}
                    }
                }

                if auth_code.is_none() && auth_error.is_none() {
                    write_http_response(&mut socket, "404 Not Found", None, "").await;
                    continue;
                }

                if let Some(err) = auth_error {
                    let html = format!(
                        r#"<!DOCTYPE html><html><head><meta charset="UTF-8"><title>로그인 취소</title><style>body{{font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}}.card{{background:#1e293b;padding:40px;border-radius:16px;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.5);}}h2{{color:#f87171;}}p{{color:#94a3b8;}}</style></head><body><div class="card"><h2>❌ 로그인 취소 또는 오류</h2><p>{err}</p></div></body></html>"#
                    );
                    write_http_response(&mut socket, "200 OK", Some("text/html; charset=UTF-8"), &html).await;
                    if err == "access_denied" {
                        break auth_error_result("access_denied", "구글 로그인이 취소되었습니다.", true);
                    }
                    break auth_error_result(&err, &err, false);
                }

                if returned_state.as_deref().is_some_and(|s| s != oauth_state) {
                    let html = r#"<!DOCTYPE html><html><head><meta charset="UTF-8"><title>보안 오류</title><style>body{font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}.card{background:#1e293b;padding:40px;border-radius:16px;text-align:center;}h2{color:#f87171;}p{color:#94a3b8;}</style></head><body><div class="card"><h2>⚠️ 보안 검증 실패</h2><p>OAuth CSRF 보안 토큰이 일치하지 않습니다.</p></div></body></html>"#;
                    write_http_response(&mut socket, "400 Bad Request", Some("text/html; charset=UTF-8"), html).await;
                    break auth_error_result("state_mismatch", "OAuth CSRF state 검증에 실패했습니다.", false);
                }

                if let Some(code) = auth_code {
                    let html = r#"<!DOCTYPE html><html><head><meta charset="UTF-8"><title>MyDiary 로그인 성공</title><style>body{font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}.card{background:#1e293b;padding:40px;border-radius:16px;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.5);}h2{color:#38bdf8;margin-bottom:12px;}p{color:#94a3b8;line-height:1.6;}</style></head><body><div class="card"><h2>✅ MyDiary 로그인 성공</h2><p>구글 계정 인증이 완료되었습니다.<br>이 창을 닫고 <strong>MyDiary 데스크톱 앱</strong>으로 돌아가세요.</p></div><script>setTimeout(() => window.close(), 3000);</script></body></html>"#;
                    write_http_response(&mut socket, "200 OK", Some("text/html; charset=UTF-8"), html).await;

                    let client = match reqwest::Client::builder().build() {
                        Ok(c) => c,
                        Err(e) => break auth_error_result("network_error", &e.to_string(), false),
                    };

                    let token_res = client
                        .post("https://oauth2.googleapis.com/token")
                        .form(&[
                            ("client_id", conf.client_id.as_str()),
                            ("client_secret", conf.client_secret.as_str()),
                            ("code", code.as_str()),
                            ("code_verifier", code_verifier.as_str()),
                            ("grant_type", "authorization_code"),
                            ("redirect_uri", redirect_uri.as_str()),
                        ])
                        .send()
                        .await;

                    let token_data: TokenExchangeResponse = match token_res {
                        Ok(resp) => match resp.json().await {
                            Ok(parsed) => parsed,
                            Err(e) => break auth_error_result("network_error", &e.to_string(), false),
                        },
                        Err(e) => break auth_error_result("network_error", &e.to_string(), false),
                    };

                    if let Some(err) = token_data.error {
                        let desc = token_data.error_description.unwrap_or_else(|| err.clone());
                        break auth_error_result(&err, &desc, false);
                    }

                    let access_token = match token_data.access_token {
                        Some(t) => t,
                        None => break auth_error_result("missing_token", "액세스 토큰을 받지 못했습니다.", false),
                    };

                    let mut user_info: Option<GoogleUser> = None;
                    if let Ok(user_resp) = client
                        .get("https://www.googleapis.com/oauth2/v2/userinfo")
                        .bearer_auth(&access_token)
                        .send()
                        .await
                    {
                        if let Ok(info) = user_resp.json::<GoogleUserInfoResponse>().await {
                            user_info = Some(GoogleUser {
                                id: info.id,
                                email: info.email,
                                name: info.name,
                                photo: info.picture,
                            });
                        }
                    }

                    break GoogleAuthResult {
                        success: true,
                        is_mock: None,
                        canceled: None,
                        access_token: Some(access_token),
                        refresh_token: token_data.refresh_token,
                        expires_in: token_data.expires_in,
                        user: user_info,
                        error_code: None,
                        error: None,
                    };
                }
            }
        }
    };

    state.clear_if_matches(session_id);
    focus_main_window(&app);
    Ok(outcome)
}

#[tauri::command]
pub async fn google_auth_refresh(
    app: AppHandle,
    refresh_token: String,
) -> Result<GoogleRefreshResult, String> {
    let conf = get_google_auth_config(&app);

    if conf.is_mock || refresh_token.starts_with("mock_") {
        let now_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        return Ok(GoogleRefreshResult {
            success: true,
            is_mock: Some(true),
            access_token: Some(format!("mock_access_token_{now_ms}")),
            refresh_token: None,
            expires_in: Some(3600),
            error_code: None,
            error: None,
        });
    }

    if conf.client_id.is_empty() || conf.client_secret.is_empty() {
        return Ok(GoogleRefreshResult {
            success: false,
            is_mock: None,
            access_token: None,
            refresh_token: None,
            expires_in: None,
            error_code: Some("missing_config".to_string()),
            error: Some(
                "GOOGLE_CLIENT_ID 또는 GOOGLE_CLIENT_SECRET 설정이 누락되었습니다.".to_string(),
            ),
        });
    }

    if refresh_token.trim().is_empty() {
        return Ok(GoogleRefreshResult {
            success: false,
            is_mock: None,
            access_token: None,
            refresh_token: None,
            expires_in: None,
            error_code: Some("missing_refresh_token".to_string()),
            error: Some("리프레시 토큰이 없습니다.".to_string()),
        });
    }

    let client = match reqwest::Client::builder().build() {
        Ok(c) => c,
        Err(e) => {
            return Ok(GoogleRefreshResult {
                success: false,
                is_mock: None,
                access_token: None,
                refresh_token: None,
                expires_in: None,
                error_code: Some("network_error".to_string()),
                error: Some(e.to_string()),
            })
        }
    };

    let res = client
        .post("https://oauth2.googleapis.com/token")
        .form(&[
            ("client_id", conf.client_id.as_str()),
            ("client_secret", conf.client_secret.as_str()),
            ("refresh_token", refresh_token.as_str()),
            ("grant_type", "refresh_token"),
        ])
        .send()
        .await;

    let data: TokenExchangeResponse = match res {
        Ok(resp) => match resp.json().await {
            Ok(parsed) => parsed,
            Err(e) => {
                return Ok(GoogleRefreshResult {
                    success: false,
                    is_mock: None,
                    access_token: None,
                    refresh_token: None,
                    expires_in: None,
                    error_code: Some("network_error".to_string()),
                    error: Some(e.to_string()),
                })
            }
        },
        Err(e) => {
            return Ok(GoogleRefreshResult {
                success: false,
                is_mock: None,
                access_token: None,
                refresh_token: None,
                expires_in: None,
                error_code: Some("network_error".to_string()),
                error: Some(e.to_string()),
            })
        }
    };

    if let Some(err) = data.error {
        return Ok(GoogleRefreshResult {
            success: false,
            is_mock: None,
            access_token: None,
            refresh_token: None,
            expires_in: None,
            error_code: Some(err.clone()),
            error: Some(data.error_description.unwrap_or(err)),
        });
    }

    Ok(GoogleRefreshResult {
        success: true,
        is_mock: None,
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_in: data.expires_in,
        error_code: None,
        error: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pkce_pair_and_state_meet_rfc_lengths() {
        let (verifier, challenge) = generate_pkce_pair();
        assert_eq!(verifier.len(), 43);
        assert_eq!(challenge.len(), 43);
        assert_ne!(verifier, challenge);
        assert!(!verifier.contains('='));
        assert!(!challenge.contains('='));

        let state = generate_oauth_state();
        assert_eq!(state.len(), 32);
    }

    #[test]
    fn http_request_target_parser_handles_get_callback() {
        let raw = "GET /?code=abc123&state=deadbeef HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n";
        assert_eq!(
            parse_http_request_target(raw),
            Some(("GET", "/?code=abc123&state=deadbeef"))
        );
    }
}
