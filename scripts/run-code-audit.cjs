/**
 * MyDiary Desktop 정기 코드 감사 자동화 스크립트 (Audit Harness)
 * 프로젝트 전반의 안티패턴, 코드 중복, 네이티브 팝업 잔존 여부, 버전 일치성 등을 정적 검사합니다.
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');

let issueCount = 0;
let warningCount = 0;

function logHeader(title) {
  console.log(`\n========================================`);
  console.log(`🔍 [검사항목] ${title}`);
  console.log(`========================================`);
}

function logPass(msg) {
  console.log(`  ✅ 통과: ${msg}`);
}

function logWarn(msg) {
  warningCount++;
  console.log(`  ⚠️ 경고: ${msg}`);
}

function logFail(msg) {
  issueCount++;
  console.log(`  ❌ 결함: ${msg}`);
}

// 재귀 파일 탐색 헬퍼
function getAllFiles(dir, exts = ['.ts', '.tsx', '.js', '.jsx']) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, exts));
    } else if (exts.includes(path.extname(file))) {
      results.push(fullPath);
    }
  }
  return results;
}

const allSrcFiles = getAllFiles(srcDir);

// 1. Zero Native Dialogs 검사 (alert, confirm, prompt 직접 호출 차단)
logHeader('1. 네이티브 다이얼로그 전수 차단 검사 (Zero Native Dialogs)');
let nativeDialogIssues = 0;
for (const file of allSrcFiles) {
  // dialog.ts 자체는 래퍼이므로 제외
  if (file.endsWith('dialog.ts') || file.endsWith('dialog.js')) continue;

  const content = fs.readFileSync(file, 'utf8');
  const relPath = path.relative(rootDir, file);

  const alertMatch = content.match(/(?<![a-zA-Z0-9_.])alert\s*\(/g);
  const confirmMatch = content.match(/(?<![a-zA-Z0-9_.])confirm\s*\(/g);
  const promptMatch = content.match(/(?<![a-zA-Z0-9_.])prompt\s*\(/g);

  if (alertMatch || confirmMatch || promptMatch) {
    logFail(`${relPath} 파일에서 네이티브 alert/confirm/prompt 호출 감지됨 (전역 dialog.ts 사용 필수)`);
    nativeDialogIssues++;
  }
}
if (nativeDialogIssues === 0) {
  logPass('모든 소스 파일에서 브라우저 네이티브 다이얼로그 호출 없음 (100% 인앱 다이얼로그 사용)');
}

// 2. 단일 진실 공급원(SSOT) 공통 유틸리티 모듈 검사
logHeader('2. 단일 진실 공급원(SSOT) 유틸리티 구조 검사');
const requiredUtils = [
  { file: 'src/utils/dateUtils.ts', exports: ['getMondayOfWeek', 'getTodayDateString', 'formatDisplayTime'] },
  { file: 'src/utils/phoneUtils.ts', exports: ['formatPhoneInfo'] },
  { file: 'src/utils/fileUtils.ts', exports: ['saveOrDownloadFile', 'escapeXml', 'escapeHtml'] },
  { file: 'src/utils/dialog.ts', exports: ['showToast', 'showConfirm', 'focusAppWindow'] },
  { file: 'src/utils/imeUtils.ts', exports: ['isImeComposing'] },
  { file: 'src/utils/profileUtils.ts', exports: ['getTeacherProfile', 'saveTeacherProfile'] },
];

for (const util of requiredUtils) {
  const fullPath = path.join(rootDir, util.file);
  if (!fs.existsSync(fullPath)) {
    logFail(`필수 공통 유틸 파일 누락: ${util.file}`);
  } else {
    const code = fs.readFileSync(fullPath, 'utf8');
    const missingExports = util.exports.filter((exp) => !code.includes(`export const ${exp}`) && !code.includes(`export function ${exp}`));
    if (missingExports.length > 0) {
      logFail(`${util.file}에서 필수 내보내기 함수 누락: ${missingExports.join(', ')}`);
    } else {
      logPass(`${util.file} 및 핵심 함수 정상 배치됨`);
    }
  }
}

// 3. 서비스 계층 중복 구현 검사 (Hwpx/Docx에서 formatPhoneInfo 자체 정의 방지)
logHeader('3. 서비스 계층 중복 로직 방어 검사');
const hwpxPath = path.join(srcDir, 'services', 'HwpxExportService.ts');
if (fs.existsSync(hwpxPath)) {
  const hwpxCode = fs.readFileSync(hwpxPath, 'utf8');
  if (hwpxCode.includes('phoneInfo.split(')) {
    logFail('HwpxExportService.ts에 formatPhoneInfo 자체 로직이 재도입됨 (phoneUtils.ts import 사용 필수)');
  } else {
    logPass('HwpxExportService.ts 공통 phoneUtils 활용 준수');
  }
}

// 4. 버전 동기화 일치성 검사
logHeader('4. 전체 프로젝트 버전 일관성 검사');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const currentVersion = pkg.version;
console.log(`  ℹ️ 기준 버전 (package.json): v${currentVersion}`);

const filesToCheckVersion = [
  { file: 'README.md', regex: new RegExp(`v${currentVersion}`) },
  { file: 'src/components/Header.tsx', regex: new RegExp(`v${currentVersion}`) },
  { file: 'src/components/HelpModal.tsx', regex: new RegExp(`v${currentVersion}`) },
  { file: 'src/components/BackupSettingTab.tsx', regex: new RegExp(`v${currentVersion}`) },
  { file: 'src/services/GoogleDriveService.ts', regex: new RegExp(`version:\\s*['"]${currentVersion}['"]`) },
  { file: 'src-tauri/Cargo.toml', regex: new RegExp(`\\[package\\][\\s\\S]*?^version\\s*=\\s*"${currentVersion}"`, 'm') },
];

for (const check of filesToCheckVersion) {
  const fullPath = path.join(rootDir, check.file);
  if (fs.existsSync(fullPath)) {
    const code = fs.readFileSync(fullPath, 'utf8');
    if (check.regex.test(code)) {
      logPass(`${check.file} 버전 동기화 일치 (v${currentVersion})`);
    } else {
      logFail(`${check.file} 버전 불일치 감지 (npm run sync-version 필요)`);
    }
  }
}

// 5. 사장 파일(Dead Files) 검사 (미사용 파일)
logHeader('5. 사장 코드(Dead Code) 잔존 여부 검사');
const deadStorageService = path.join(srcDir, 'services', 'StorageService.js');
if (fs.existsSync(deadStorageService)) {
  logFail('삭제 대상 사장 파일(StorageService.js)이 다시 생성됨');
} else {
  logPass('레거시 사장 파일(StorageService.js) 없음');
}

// 6. Windows 패키징 및 스마트 앱 컨트롤(SAC) 방어 검사
logHeader('6. Windows 패키징 및 스마트 앱 컨트롤(SAC) 방어 검사');
const scripts = pkg.scripts || {};
if (scripts['package:win:signed']) {
  logFail('자체 서명 패키징 스크립트(package:win:signed)가 잔존함 (Windows 11 스마트 앱 컨트롤 차단 원인)');
} else {
  logPass('자체 서명 패키징 스크립트 없음 (SAC 차단 위험 방어)');
}

if (!scripts['package:win'] || !scripts['package:win'].includes('tauri build')) {
  logFail('표준 무서명 Windows 패키징 스크립트(package:win) 누락 또는 오설정 (tauri build 필요)');
} else {
  logPass('표준 무서명 Tauri v2 Windows 패키징 스크립트 정상 배치됨 (SmartScreen 통과 호환)');
}

// 7. Zero-Config Mock 폴백 및 키 안전성 검사 (Mock Fallback Integrity)
logHeader('7. Zero-Config Mock 폴백 및 키 안전성 검사');
const tauriEnvRsPath = path.join(rootDir, 'src-tauri', 'src', 'commands', 'env.rs');
const driveServicePath = path.join(srcDir, 'services', 'GoogleDriveService.ts');
const backupTabPath = path.join(srcDir, 'components', 'BackupSettingTab.tsx');

if (fs.existsSync(tauriEnvRsPath)) {
  const envRsCode = fs.readFileSync(tauriEnvRsPath, 'utf8');
  if (envRsCode.includes('resolve_mock_mode') && envRsCode.includes('MYDIARY_REQUIRE_REAL_ENV')) {
    logPass('src-tauri/src/commands/env.rs GCP 키 부재 시 자동 Mock 로그인 폴백 및 릴리즈 강제 검증 보존됨');
  } else {
    logFail('src-tauri/src/commands/env.rs에서 resolve_mock_mode 또는 MYDIARY_REQUIRE_REAL_ENV 검증 로직이 누락됨');
  }
} else {
  logFail('src-tauri/src/commands/env.rs 파일 누락');
}

if (fs.existsSync(driveServicePath)) {
  const driveServiceCode = fs.readFileSync(driveServicePath, 'utf8');
  if (driveServiceCode.includes('isMockMode') && driveServiceCode.includes('seedMockData') && driveServiceCode.includes('@mydiary:mock_cloud_storage')) {
    logPass('GoogleDriveService.ts 가상 스토리지 및 Seeder 하네스 정상 보존됨');
  } else {
    logFail('GoogleDriveService.ts에서 Mock 모드 또는 Seeder 로직이 누락됨');
  }
}

if (fs.existsSync(backupTabPath)) {
  const backupTabCode = fs.readFileSync(backupTabPath, 'utf8');
  if (backupTabCode.includes('handleSeedMockData') && backupTabCode.includes('isMock')) {
    logPass('BackupSettingTab.tsx Mock 배지 및 샘플 데이터 Seeder UI 연동 보존됨');
  } else {
    logFail('BackupSettingTab.tsx에서 Mock 배지 또는 Seeder 버튼 연동이 누락됨');
  }
}

// 8. 데스크톱 런타임 수명주기 검사 (단일 인스턴스 락 & 창 상태 기억)
logHeader('8. 데스크톱 런타임 수명주기 검사 (Single Instance Lock & Window State)');
const tauriLibRsPath = path.join(rootDir, 'src-tauri', 'src', 'lib.rs');
if (fs.existsSync(tauriLibRsPath)) {
  const libRsCode = fs.readFileSync(tauriLibRsPath, 'utf8');
  if (libRsCode.includes('tauri_plugin_single_instance')) {
    logPass('src-tauri/src/lib.rs 단일 인스턴스 락(tauri_plugin_single_instance) 중복 실행 방어 보존됨');
  } else {
    logFail('src-tauri/src/lib.rs 단일 인스턴스 락 누락 (중복 실행 시 로컬스토리지 충돌 위험)');
  }

  if (libRsCode.includes('tauri_plugin_window_state')) {
    logPass('src-tauri/src/lib.rs 창 크기/위치 상태 영속화(tauri_plugin_window_state) 정상 적용됨');
  } else {
    logFail('src-tauri/src/lib.rs 창 상태 영속화 로직 누락');
  }
} else {
  logFail('src-tauri/src/lib.rs 파일 누락');
}

// 9. 루트 마스터 거버넌스 및 문서 SSOT 검사
logHeader('9. 루트 마스터 거버넌스 및 문서 SSOT 무결성 검사');
const governanceFiles = ['AGENTS.md', 'ROADMAP.md', 'ATTRIBUTION.md', 'SECURITY.md', 'docs/INDEX.md', 'docs/gaps.md'];
for (const gFile of governanceFiles) {
  const gPath = path.join(rootDir, gFile);
  if (fs.existsSync(gPath)) {
    logPass(`${gFile} 마스터 거버넌스 문서 정상 배치됨`);
  } else {
    logFail(`필수 마스터 거버넌스 문서 누락: ${gFile}`);
  }
}

// 10. 아키텍처 계층화 및 비즈니스 로직 역참조 방어 검사 (Layering & Dependency Isolation)
logHeader('10. 아키텍처 계층화 및 비즈니스 로직 역참조 방어 검사');
const coreDirs = [path.join(srcDir, 'services'), path.join(srcDir, 'database')];
let layeringViolations = 0;
for (const dir of coreDirs) {
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') || f.endsWith('.js'));
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const code = fs.readFileSync(fullPath, 'utf8');
    const relPath = path.relative(rootDir, fullPath);
    if (code.includes('components/')) {
      logFail(`${relPath}에서 UI 컴포넌트(components/) 역참조 감지됨 (비즈니스 로직 격리 원칙 위반)`);
      layeringViolations++;
    }
  }
}
if (layeringViolations === 0) {
  logPass('모든 코어 비즈니스 로직(services, database)에서 UI 컴포넌트 역참조 없음 (계층 분리 완벽 준수)');
}

// 11. TypeScript 전환 무결성 검사 (src/ 내 잔존 .js/.jsx 파일 차단)
logHeader('11. TypeScript 전환 무결성 검사 (src/ 내 잔존 JS/JSX 없음)');
const remainingJsFiles = getAllFiles(srcDir, ['.js', '.jsx']);
if (remainingJsFiles.length > 0) {
  for (const file of remainingJsFiles) {
    logFail(`TypeScript 미전환 잔존 파일 감지: ${path.relative(rootDir, file)}`);
  }
} else {
  logPass('src/ 내 모든 소스 파일이 TypeScript(.ts/.tsx)로 전환됨');
}

// 12. 플랫폼 브릿지 격리 검사 (src/platform/, src/types/ 외부의 직접 런타임 참조 차단)
logHeader('12. 플랫폼 브릿지 격리 검사 (window.electronAPI / @tauri-apps 직접 참조 차단)');
let bridgeViolations = 0;
for (const file of allSrcFiles) {
  const relPath = path.relative(rootDir, file).replace(/\\/g, '/');
  if (relPath.startsWith('src/platform/') || relPath.startsWith('src/types/')) continue;

  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('window.electronAPI') || content.includes('@tauri-apps/')) {
    logFail(`${relPath}에서 플랫폼 API 직접 참조 감지됨 (getDesktopBridge() 사용 필수)`);
    bridgeViolations++;
  }
}
if (bridgeViolations === 0) {
  logPass('모든 소비처가 getDesktopBridge() 단일 진입점만 사용함');
}
if (fs.existsSync(path.join(rootDir, 'electron'))) {
  logFail('레거시 electron/ 디렉터리가 잔존함 (Tauri v2 단독 전환 완료 필요)');
} else {
  logPass('레거시 electron/ 디렉터리 제거 완료');
}

// 13. Tauri v2 아키텍처 무결성 검사 (스토리지·보안·DnD·Mock·레거시 보호)
logHeader('13. Tauri v2 아키텍처 무결성 검사');
const tauriConfPath = path.join(rootDir, 'src-tauri', 'tauri.conf.json');
const tauriCapPath = path.join(rootDir, 'src-tauri', 'capabilities', 'main.json');
const cargoTomlPath = path.join(rootDir, 'src-tauri', 'Cargo.toml');
const rustEnvPath = path.join(rootDir, 'src-tauri', 'src', 'commands', 'env.rs');
const rustSysPath = path.join(rootDir, 'src-tauri', 'src', 'commands', 'system.rs');

if (fs.existsSync(tauriConfPath)) {
  const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
  const mainWin = (tauriConf.app?.windows || [])[0] || {};
  if (tauriConf.identifier === 'com.sbjwin.mydiary.desktop') {
    logPass('tauri.conf.json identifier 고정 일치 (com.sbjwin.mydiary.desktop)');
  } else {
    logFail('tauri.conf.json identifier가 com.sbjwin.mydiary.desktop가 아님 (로컬 캐시 분리 위험)');
  }
  if (mainWin.useHttpsScheme === false && mainWin.dragDropEnabled === false && mainWin.visible === false && Number(mainWin.minWidth) <= 860) {
    logPass('tauri.conf.json 창 설정 검증 통과 (useHttpsScheme:false, dragDropEnabled:false, visible:false, minWidth<=860)');
  } else {
    logFail('tauri.conf.json 창 설정 누락 또는 오설정 (useHttpsScheme/dragDropEnabled/visible/minWidth)');
  }
} else {
  logFail('src-tauri/tauri.conf.json 파일 누락');
}

if (fs.existsSync(tauriCapPath)) {
  const capText = fs.readFileSync(tauriCapPath, 'utf8');
  if (capText.includes('fs:') || capText.includes('http:') || capText.includes('opener:')) {
    logFail('capabilities/main.json에 fs:/http:/opener: 권한 직접 노출 감지됨');
  } else {
    logPass('capabilities/main.json 최소 권한 원칙(fs/http/opener 미노출) 준수');
  }
} else {
  logFail('src-tauri/capabilities/main.json 파일 누락');
}

if (fs.existsSync(cargoTomlPath)) {
  const cargoText = fs.readFileSync(cargoTomlPath, 'utf8');
  if (cargoText.includes('tauri-plugin-single-instance') && cargoText.includes('tauri-plugin-window-state') && cargoText.includes('typst')) {
    logPass('Cargo.toml 필수 런타임 플러그인(single-instance, window-state, typst) 정상 등록됨');
  } else {
    logFail('Cargo.toml에 single-instance / window-state / typst 중 누락된 의존성 있음');
  }
}

if (fs.existsSync(rustEnvPath) && fs.readFileSync(rustEnvPath, 'utf8').includes('resolve_mock_mode')) {
  logPass('src-tauri/src/commands/env.rs Zero-Config Mock 폴백 보존됨');
} else {
  logFail('src-tauri/src/commands/env.rs Mock 폴백 로직 누락');
}

if (fs.existsSync(rustSysPath) && fs.readFileSync(rustSysPath, 'utf8').includes('detect_legacy_electron_data')) {
  logPass('src-tauri/src/commands/system.rs 레거시 Electron 데이터 감지 보존됨');
} else {
  logFail('src-tauri/src/commands/system.rs 레거시 Electron 데이터 감지 누락');
}

// 종합 결론
console.log(`\n========================================`);
console.log(`📊 [감사 결과 요약] 결함: ${issueCount}건 | 경고: ${warningCount}건`);
console.log(`========================================`);

if (issueCount > 0) {
  console.log(`❌ 정기 코드 감사 실패! 발견된 ${issueCount}건의 결함을 해결하십시오.\n`);
  process.exit(1);
} else {
  console.log(`✨ 정기 코드 감사 통과! 프로젝트 아키텍처 및 무결성이 최상 상태로 유지되고 있습니다.\n`);
  process.exit(0);
}
