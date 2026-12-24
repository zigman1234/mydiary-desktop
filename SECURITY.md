# 보안 정책 (Security Policy)

MyDiary Desktop은 학생들의 민감한 관찰 일지, 상담 내역, 성장 데이터를 로컬 PC에서 안전하게 처리하는 데스크톱 애플리케이션입니다.  
본 프로젝트는 데이터 프라이버시 보호와 안전한 런타임 환경 유지를 최우선 과제로 삼습니다.

---

## 1. 취약점 제보 절차 (Reporting a Vulnerability)

보안 결함이나 취약점을 발견하신 경우, 공개 이슈(GitHub Issues)에 세부 공격 코드나 익스플로잇을 공개하지 마시고 프로젝트 총괄 책임자에게 직접 연락해 주시기 바랍니다.

- **보안 제보 담당자**: 성백진 (`Sung Baekjin`)
- **이메일**: `sbjwin4271@gmail.com`
- **제보 시 권장 포함 정보**:
  - 영향받는 MyDiary Desktop 버전 및 OS 환경 (Windows, macOS, Linux)
  - 취약점의 유형 및 예상되는 보안 영향 (로컬 데이터 탈취, 권한 상승, 임의 코드 실행 등)
  - 재현 절차 (Step-by-step reproduction guide)
  - 개념 증명(PoC) 또는 로그 (개인식별정보 및 민감 데이터는 제거)

제보를 접수하면 영업일 기준 3일 이내에 초기 확인 및 조치 계획을 회신하며, 패치가 준비될 때까지 비공개로 조율됩니다.

---

## 2. 런타임 보안 아키텍처 (Security Architecture)

### 1) Tauri v2 Capabilities 기반 최소 권한 격리
- **최소 권한 Capabilities**: WebView는 `src-tauri/capabilities/main.json`에 정의된 최소 권한만 보유하며, 프런트엔드에 `fs:*`, `http:*`, `opener:*` 플러그인 권한을 직접 노출하지 않습니다.
- **Rust 커맨드 화이트리스트 & URL 검증**: 모든 파일 저장, OAuth 루프백, Google Drive 통신, 외부 링크 실행(`http`/`https`/`mailto` 스킴 검증)은 Rust 커맨드 경계를 통과하며, UI 계층은 `getDesktopBridge()` 단일 추상화만 사용합니다.
- **CSP 및 빌드 타임 비밀 보호**: `tauri.conf.json`의 엄격한 CSP(`default-src 'self'`, `worker-src 'self' blob:`)로 비인가 스크립트를 차단하고, Google OAuth 클라이언트 비밀은 빌드 타임 XOR 난독화(`build.rs`)를 거쳐 바이너리에 격리됩니다.

### 2) 로컬 스토리지 & 파일시스템 데이터 보호
- 학생 데이터와 일지 기록은 사용자의 로컬 머신에 안전하게 저장되며, 명시적인 사용자 요청(구글 드라이브 동기화)이 없는 한 외부 서버로 전송되지 않습니다.
- 백업 파일 내보내기/불러오기 시 파일 형식 검증을 수행하여 비정상 페이로드가 앱 상태를 오염시키는 것을 방어합니다.

### 3) XML Injection 방어 (HWPX / DOCX)
- HWPX(OWPML) 및 DOCX 파일 생성 시 사용자 입력 텍스트(이름, 메모, 본문)의 특수문자(`&`, `<`, `>`, `"`, `'`)를 철저히 이스케이프하여, 악의적인 XML 구조 변조 및 인젝션 공격을 방지합니다.

### 4) 클라우드 인증 토큰 관리
- Google Drive 연동 시 사용되는 OAuth 리프레시 토큰은 시스템 안전 영역에 격리 저장되며, 로그 파일이나 화면에 평문으로 노출되지 않습니다.
- 로컬 개발 시에는 GCP 인증 키가 없어도 안전하게 동작하는 Zero-Config Mock 폴백 스토리지를 사용합니다.

---

## 5. 악성 테스트 데이터 취급 주의사항
- 테스트나 이슈 보고 시 실제 학생의 개인식별정보(주민등록번호, 실명, 연락처, 주소 등)가 포함된 실제 데이터를 절대 첨부하지 마십시오.
- 항상 `Database.ts`의 `seedMockData`를 통해 생성된 가상 샘플 데이터를 활용해 주십시오.
