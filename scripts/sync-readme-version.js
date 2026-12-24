const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const packageJsonPath = path.join(rootDir, 'package.json');
const readmePath = path.join(rootDir, 'README.md');
const helpModalPath = path.join(rootDir, 'src', 'components', 'HelpModal.tsx');
const headerPath = path.join(rootDir, 'src', 'components', 'Header.tsx');

if (!fs.existsSync(packageJsonPath)) {
  console.error('[sync-version] package.json을 찾을 수 없습니다.');
  process.exit(0);
}

const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
const currentVersion = pkg.version;

if (!currentVersion) {
  console.error('[sync-version] package.json에 version 필드가 없습니다.');
  process.exit(0);
}

// 1. README.md 동기화
if (fs.existsSync(readmePath)) {
  let readme = fs.readFileSync(readmePath, 'utf8');

  // # MyDiary Desktop (vX.Y.Z)
  readme = readme.replace(/(#\s*MyDiary\s*Desktop\s*\([^)]*v?)\d+\.\d+\.\d+(\))/gi, `$1${currentVersion}$2`);

  // - **버전**: `vX.Y.Z`
  readme = readme.replace(/(-\s*\*\*버전\*\*:\s*`?v?)\d+\.\d+\.\d+(`?)/gi, `$1${currentVersion}$2`);

  // ## 🌟 vX.Y.Z 주요 신규 기능 및 개선 사항
  readme = readme.replace(/(##\s*🌟?\s*v)\d+\.\d+\.\d+(\s*주요)/gi, `$1${currentVersion}$2`);

  fs.writeFileSync(readmePath, readme, 'utf8');
  console.log(`[sync-version] README.md 버전이 v${currentVersion}(으)로 동기화되었습니다.`);
}

// 2. src/components/HelpModal.tsx 동기화
if (fs.existsSync(helpModalPath)) {
  let modal = fs.readFileSync(helpModalPath, 'utf8');
  modal = modal.replace(/(Desktop\s+v)\d+\.\d+\.\d+/g, `$1${currentVersion}`);
  fs.writeFileSync(helpModalPath, modal, 'utf8');
  console.log(`[sync-version] HelpModal.tsx 버전이 Desktop v${currentVersion}(으)로 동기화되었습니다.`);
}

// 3. src/components/Header.tsx 동기화
if (fs.existsSync(headerPath)) {
  let header = fs.readFileSync(headerPath, 'utf8');
  header = header.replace(/(Desktop\s+v)\d+\.\d+\.\d+/g, `$1${currentVersion}`);
  fs.writeFileSync(headerPath, header, 'utf8');
  console.log(`[sync-version] Header.tsx 버전이 Desktop v${currentVersion}(으)로 동기화되었습니다.`);
}


// 5. src/components/BackupSettingTab.tsx 동기화
const backupSettingTabPath = path.join(rootDir, 'src', 'components', 'BackupSettingTab.tsx');
if (fs.existsSync(backupSettingTabPath)) {
  let backupSettingTab = fs.readFileSync(backupSettingTabPath, 'utf8');
  backupSettingTab = backupSettingTab.replace(/(엔진 버전:\s*<strong>v)\d+\.\d+\.\d+/g, `$1${currentVersion}`);
  fs.writeFileSync(backupSettingTabPath, backupSettingTab, 'utf8');
  console.log(`[sync-version] BackupSettingTab.tsx 버전이 v${currentVersion}(으)로 동기화되었습니다.`);
}

// 6. src/services/GoogleDriveService.ts 동기화
const googleDriveServicePath = path.join(rootDir, 'src', 'services', 'GoogleDriveService.ts');
if (fs.existsSync(googleDriveServicePath)) {
  let googleDriveService = fs.readFileSync(googleDriveServicePath, 'utf8');
  googleDriveService = googleDriveService.replace(/(version:\s*['"])\d+\.\d+\.\d+(['"])/g, `$1${currentVersion}$2`);
  fs.writeFileSync(googleDriveServicePath, googleDriveService, 'utf8');
  console.log(`[sync-version] GoogleDriveService.ts 버전이 v${currentVersion}(으)로 동기화되었습니다.`);
}

// 7. src-tauri/Cargo.toml 동기화
const cargoTomlPath = path.join(rootDir, 'src-tauri', 'Cargo.toml');
if (fs.existsSync(cargoTomlPath)) {
  let cargoToml = fs.readFileSync(cargoTomlPath, 'utf8');
  cargoToml = cargoToml.replace(
    /(\[package\][\s\S]*?^version\s*=\s*")\d+\.\d+\.\d+(")/m,
    `$1${currentVersion}$2`
  );
  fs.writeFileSync(cargoTomlPath, cargoToml, 'utf8');
  console.log(`[sync-version] src-tauri/Cargo.toml 버전이 ${currentVersion}(으)로 동기화되었습니다.`);
}


