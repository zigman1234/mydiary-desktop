/**
 * @file verify-package-env.cjs
 * @description MyDiary Desktop 패키징 배포 전 .env 무결성 사전 검증 하네스
 * 템플릿 플레이스홀더(your_google_...)가 번들에 포함되어 배포되는 실수를 원천 방어합니다.
 * (GitHub Actions CI/CD 환경에서는 패키징 빌드 무결성 검증 모드로 자동 호환)
 */

const fs = require('fs');
const path = require('path');

/**
 * 외부 dotenv 패키지 없이 .env 파일을 파싱하는 Node 내장 경량 파서
 */
function parseEnvContent(raw) {
  const result = {};
  const lines = String(raw || '').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIndex = normalized.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = normalized.slice(0, eqIndex).trim();
    let value = normalized.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

const isCI = process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';
const requireRealEnv = process.env.REQUIRE_REAL_ENV === 'true';
const envPath = path.resolve(__dirname, '../.env');

console.log('🔍 [Pre-package Check] 패키징 배포 환경 변수(.env) 무결성 검증을 시작합니다...');

// 일반 PR/브랜치 CI 환경에서는 무키 검증 통과, 정식 릴리즈(REQUIRE_REAL_ENV=true)에서는 실제 키 필수
if (isCI && !requireRealEnv) {
  console.log('ℹ️ [CI 환경 감지] GitHub Actions 자동 패키징 무결성 검증 모드로 정상 통과합니다.\n');
  process.exit(0);
}

if (!fs.existsSync(envPath)) {
  console.error('\n❌ [배포 차단] 프로젝트 루트에 .env 파일이 존재하지 않습니다!');
  console.error('👉 실제 Google OAuth 클라이언트 키가 설정된 .env 파일이 필요합니다.');
  process.exit(1);
}

const envConfig = parseEnvContent(fs.readFileSync(envPath, 'utf8'));
const clientId = (envConfig.GOOGLE_CLIENT_ID || '').trim();
const clientSecret = (envConfig.GOOGLE_CLIENT_SECRET || '').trim();

if (!clientId || !clientSecret) {
  console.error('\n❌ [배포 차단] .env 파일에 GOOGLE_CLIENT_ID 또는 GOOGLE_CLIENT_SECRET이 누락되었습니다!');
  process.exit(1);
}

if (clientId.includes('your_google') || clientId.includes('example') || clientSecret.includes('your_google')) {
  console.error('\n❌ [배포 차단] .env에 예시 템플릿(your_google_...) 값이 감지되었습니다!');
  console.error(`👉 감지된 Client ID: ${clientId}`);
  console.error('👉 Google Cloud Console에서 실제 발급받은 데스크톱 클라이언트 키를 .env에 입력한 후 다시 패키징하세요.\n');
  process.exit(1);
}

console.log(`✅ [검증 통과] 유효한 Google OAuth 클라이언트 ID가 확인되었습니다. (${clientId.slice(0, 15)}...)\n`);
