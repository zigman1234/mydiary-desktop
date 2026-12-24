# MyDiary Desktop (v0.9.0)

선생님들을 위한 스마트 수업 일지 및 학생 성장 기록 관리 크로스 플랫폼 데스크톱 애플리케이션입니다.  
기존 스마트폰용 MyDiary 모바일 앱의 핵심 편의성과 데이터 호환성을 100% 계승하면서, **Tauri v2 (Rust) 초경량 네이티브 런타임**, 넓은 PC 모니터 화면에 특화된 와이드 시간표 매트릭스, 3단 마스터-디테일 에디터, 공문서 표준 한글(HWPX)/워드(DOCX) 및 Typst A4 PDF 조판/인앱 미리보기, **스마트폰과 PC 간 구글 드라이브 원클릭 클라우드 데이터 동기화**, 그리고 **OS 자동 연동을 지원하는 6대 다중 테마 시스템**을 제공합니다.

<p align="center">
  <img src="public/guide/guide_weekly.png" alt="MyDiary Desktop 주간 시간표 매트릭스 메인 화면" width="860" />
</p>

---

## 📌 프로젝트 정보

- **버전**: `v0.9.0`
- **기획 및 개발자**: 성백진 (Sung Baekjin) <sbjwin4271@gmail.com>
- **지원 운영체제**: Windows 10/11, macOS, Linux (3대 OS 완벽 지원)
- **핵심 기술 스택**: Tauri v2 (Rust), React 19, TypeScript, Vite, Typst (네이티브 PDF 조판), pdfjs-dist, Lucide-React, Pretendard Variable(로컬 번들), JSZip (HWPX OWPML 파서), Google OAuth 2.0 PKCE Loopback
- **개인정보처리방침**: [PRIVACY.md](./PRIVACY.md)

---

## 🖥️ 핵심 화면 및 주요 기능 소개

### 1. ▦ 주간 시간표 매트릭스 & 대시보드 (Weekly Schedule)
<p align="center">
  <img src="public/guide/guide_weekly.png" alt="주간 시간표 매트릭스 화면" width="820" />
</p>

- **마우스 드래그 앤 드롭 일정 이동 (HTML5 Drag & Drop)**:
  - 시간표 상의 수업 카드를 마우스로 끌어놓아 원하는 요일이나 다른 교시로 즉시 재배치
- **시간대별 주간 전체 표 (PDF 서식)**:
  - 세로 시간 축(오전 9시 ~ 저녁 8시)과 가로 7개 요일(월~일)을 한눈에 조망하는 와이드 매트릭스
  - **12:00 ~ 13:00 즐거운 점심 시간**: 가로 전체 병합 배너(🍱☕) 자동 표시
  - 오늘 날짜(Today) 강조 및 토/일 컬럼 색상 구분
- **원클릭 수업 등록(+) & 일지 양방향 연동**:
  - 빈 칸의 [+] 버튼을 누르면 요일과 시간이 자동 세팅되며 학생 선택 시 과목·연락처·주소가 자동 채워집니다.
  - 작성 완료된 수업 카드를 누르고 [수업 일지 작성]을 클릭하면 기존에 작성된 일지 내용을 자동으로 탐색하여 즉시 수정 모드로 연결됩니다.
- **다중 포맷 원클릭 내보내기 & 툴바 드롭다운**:
  - 상단 툴바의 `[시간표 관리 ▾]`, `[문서 내보내기 ▾]` 드롭다운을 통해 **A4 인쇄**, **PDF 저장**, **공문서 표준 한글(*.hwpx)** 및 **워드(*.docx)** 파일로 즉시 출력
- **데스크톱 전역 단축키**:
  - `Ctrl+1~4`(탭 전환), `Ctrl+S`(저장), `Ctrl+N`(새 일지), `Ctrl+F`(검색창 포커스) 단축키 지원

---

### 2. 📝 3단 와이드 워크스테이션 수업 일지 (Class Diary)
<p align="center">
  <img src="public/guide/guide_diary.png" alt="수업 일지 에디터 화면" width="820" />
</p>

- **3단 와이드 레이아웃 (좌: 목록 - 중: 에디터 - 우: 학생 프로필 & 참조 레일)**:
  - 데스크톱 와이드 화면(1360px+)을 극대화하여 과거 기록 확인과 새 일지 작성을 한 화면에서 처리
- **기간별 복합 검색 & 상태 필터**:
  - 학생 필터와 함께 [전체], [이번 주], [이번 달], [직접 선택] 기간 버튼 및 작성 완료/임시저장 칩을 조합한 정밀 검색
- **직전 수업 과제 원클릭 참조 & 자주 쓰는 상용구 칩**:
  - 우측 참조 패널에 직전 수업의 진도·과제가 자동 표시되어 `[+ 본문에 삽입]`으로 숙제 확인란에 원클릭 반영
  - "숙제 검사 완료", "집중도 우수" 등 원클릭 피드백 상용구 칩 제공
- **공문서 표준 HWPX 3종 양식 프리셋 & 다건 일괄 저장**:
  - **표준 서식**, **기관 제출용 결재란(담당/원장/학부모 서명) 서식**, **학부모 공유용 요약 서식** 3종 양식 지원
  - 선택된 학생의 전체 일지를 단일 통합 HWPX 문서로 원클릭 일괄 저장 지원
- **데이터 보호, 자동 저장 & 스플릿 패널 리사이즈**:
  - 1.2초 디바운스 자동 저장(커서 튐 없는 백그라운드 저장) 및 `Ctrl+S` 즉시 저장 지원
  - 학생 레일·일지 목록·학생 목록 경계선 드래그 리사이즈 및 `localStorage` 폭 기억 지원
  - 미저장 변경사항이 있을 때 다른 탭이나 기록으로 이동 시 인앱 확인 모달로 데이터 유실 방어

---

### 3. 👥 학생 및 수강 차수 관리 (Student Management)
<p align="center">
  <img src="public/guide/guide_students.png" alt="학생 정보 등록 및 관리 화면" width="820" />
</p>

- **재원생 / 휴회생 탭 분리**: 상태별 맞춤형 목록 분류 및 실시간 이름 검색 지원
- **최근 6개월 월별 수업 추이 바 차트**:
  - 학생 선택 시 하단에 최근 6개월 동안의 월별 수업 횟수를 시각적 막대 그래프로 한눈에 파악
- **최근 일지 5건 타임라인 바로가기**:
  - 최근 수업 일지 5건의 과목, 일자, 핵심 내용을 카드 타임라인으로 확인하고 클릭 시 해당 일지로 즉시 이동
- **연락처 정규화**: 학생 및 학부모 전화번호 자동 정규화 `(본)010-XXXX`, `(모)010-XXXX`
- **정규 수업 기본 시간표 등록**:
  - 학생 프로필에 요일, 시작 시간, 수업 시간을 등록해 두면 매주 주간 시간표에 해당 학생의 수업 일정이 자동 스케줄링
- **수강 차수(Term) 이력 관리**:
  - 수강 기간별 1차, 2차 등 차수 시작일과 종료일, 해당 차수 동안 작성된 수업 일지 건수를 한눈에 확인하고 새 차수 시작

---

### 4. ☁️ 백업 및 설정 & 구글 드라이브 클라우드 동기화 (Backup & Settings)
<p align="center">
  <img src="public/guide/guide_backup.png" alt="데이터 백업 및 클라우드 연동 화면" width="820" />
</p>

- **스마트 병합(Merge) 복원 정책 (데이터 유실 방지)**:
  - 모바일 백업 복원 시 기존 데스크톱 데이터를 무작정 덮어쓰지 않고, 고유 식별자 기준으로 기존 데이터를 안전하게 보존하며 최신 기록을 스마트하게 병합
- **자동 안전 롤백 스냅샷 & 1클릭 복구**:
  - 복원 실행 직전의 전체 DB 상태를 안전 스냅샷(`@mydiary:rollback_snapshot`)으로 자동 보관하며, 이상 발생 시 `[직전 복원 취소 (롤백)]` 버튼으로 즉시 원상 복구
- **구글 드라이브 원클릭 클라우드 연동 (스마트폰 MyDiary 동기화)**:
  - 구글 계정으로 로그인한 뒤, 스마트폰 앱이 업로드한 `mydiary_backup.json`을 데스크톱으로 원클릭 복원하거나 데스크톱 데이터를 클라우드에 백업
- **PC 로컬 백업 파일 생성 및 복원 (.json)**:
  - 인터넷 연결 없이도 현재 등록된 모든 학생 정보, 수업 일지, 주간 계획을 PC 로컬 JSON 파일로 안전하게 다운로드 및 즉시 복원
- **헤더 선생님 및 기관명 프로필 영속화**:
  - 헤더 우측의 설정을 통해 선생님 성함과 소속 교육기관명을 저장하고 한글(HWPX) 문서 출력 시 자동 반영
- **6가지 프리셋 컬러 테마 시스템 (OS 시스템 다크모드 자동 연동)**:
  - 오션 블루, 포레스트 세이지, 로열 라벤더, 웜 선셋, 미드나잇 다크, **시스템 설정 따름** 지원 및 네이티브 `color-scheme` 연동

---

## v0.9.0 주요 신규 기능 및 기술 개선 사항

### 1. 🦀 Tauri v2 (Rust Thin Shell) 전면 전환 & 초경량 네이티브 아키텍처
- **레거시 Electron 런타임 제거 & 3대 OS 네이티브 창 분기**:
  - Windows(커스텀 52px 슬림 타이틀바 + Win11 Snap Layout 호버 지원), macOS(트래픽 라이트 오버레이 + 네이티브 편집/도움말 메뉴), Linux(네이티브 프레임 + WebKitGTK 호환) 런타임으로 경량화했습니다.
  - `tauri-plugin-single-instance`, `tauri-plugin-window-state`, 최소 권한 Capabilities(`fs:`/`http:`/`opener:` 미노출) 및 빌드 타임 환경변수 XOR 난독화를 적용했습니다.
- **기존 Electron 사용자 보호 온보딩 & 한글 IME 가드**:
  - 기존 Electron 버전 데이터 폴더가 감지되면 Tauri 최초 실행 시 더미 데이터 자동 덮어쓰기를 차단하고 JSON/구글 드라이브 복원 온보딩 모달을 표시합니다.
  - Windows/macOS/Linux 한글 IME 조합 중(`isImeComposing`) 단축키·엔터·ESC 오동작을 전역 가드로 차단합니다.

### 2. 📄 Typst 기반 3종 A4 PDF 조판 엔진 & `pdfjs-dist` 인앱 PDF 미리보기
- **Rust 내장 Typst 엔진으로 즉시 A4 PDF 생성**:
  - 주간 업무 보고서(과밀 일정 자동 1페이지 압축·이모지 정제), 학생 관리 카드, 수업 일지 기록 3종 서식을 로컬 번들 `Pretendard` OTF 폰트와 함께 고속 조판합니다.
  - `pdfjs-dist` 기반 인앱 HiDPI 미리보기 모달(`PdfPreviewModal`)에서 즉시 검토·A4 인쇄·파일 저장·외부 뷰어 열기를 지원하며 임시 파일(`temp-print/`)을 자동 정리합니다.

### 3. ☁️ Rust `reqwest` 구글 드라이브 동기화 & 데스크톱 설정 클라우드 백업
- Rust `reqwest`(`rustls-tls`) 기반으로 Google Drive `appDataFolder` 업로드(`multipart/related`)·다운로드·`401` 자동 재시도를 이관해 CSP/CORS 제약을 원천 해소했습니다.
- 백업 JSON(`desktopSettings`)에 교사명·소속 기관·선택 테마를 함께 보존하며 기존 모바일 앱 JSON과의 1:1 하위 호환성을 100% 유지합니다.

---

## v0.8.0 주요 신규 기능 및 기술 개선 사항

### 1. 🔷 렌더러 코드 전체 TypeScript (`strict`, `erasableSyntaxOnly`) 전면 전환
- **전 소스 파일 100% TypeScript 전환**:
  - `src/` 하위 29개 소스 파일(`.ts`/`.tsx`)을 `strict: true` 및 `erasableSyntaxOnly: true` 기준으로 무결점 전환했습니다 (`any` 사용 0건).
  - 모바일 앱 및 Google Drive(`mydiary_backup.json`)와 1:1 호환되는 도메인 스키마 SSOT(`src/types/domain.ts`)와 Electron Preload IPC 17종 강타입 계약(`src/types/electron.ts`), 전역 커스텀 이벤트 타입(`src/types/global.d.ts`)을 확립했습니다.

### 2. 🧪 Node 24 네이티브 Type Stripping 테스트 및 품질 게이트 고도화
- **`typecheck` 정적 검증 게이트 및 CI/CD Node 24 통일**:
  - `npm run typecheck`(`tsc --noEmit`)를 필수 품질 게이트 및 GitHub Actions CI/Release 워크플로우에 편입하고 실행 환경을 Node 24로 통일했습니다.
  - `scripts/test-integrity.cjs`가 외부 트랜스파일러 없이 Node 24 네이티브 Type Stripping으로 `.ts` 코어 모듈을 직접 검증하며, `scripts/run-code-audit.cjs`에 11번째 감사 항목(잔존 JS/JSX 차단)을 신설했습니다.

### 3. 🛠️ Electron 메인 프로세스 안정화
- `electron/main.js`에서 존재하지 않는 핸들러 맵을 참조하던 레거시 `save-hwpx-file` 죽은 코드를 제거하고, `repair-google-auth`의 하드코딩 로컬 경로를 `path.join(__dirname, '../.env')` 기반 상대 경로로 안전화했습니다.

---

## v0.7.0 주요 신규 기능 및 기술 개선 사항

### 1. Google OAuth 토큰 갱신 안정화 및 로그인 UX 개선
- **일시적 오류 시 세션 보존 & `401` 자동 재시도**:
  - 네트워크 오류 등으로 토큰 갱신이 1회 실패해도 `refreshToken`을 삭제하지 않고 보존하며, 영구 만료(`invalid_grant`)일 때만 세션을 정리합니다.
  - Drive API 호출 중 `401` 응답 시 강제 토큰 갱신 후 1회 자동 재시도(`fetchWithGoogleAuth`)하여 불필요한 로그아웃을 방지합니다.
- **로그인 대기 취소 & 복구 도구 노출 정교화**:
  - 브라우저 인증 대기 중 즉시 중단할 수 있는 `[취소]` 버튼(`google-auth-cancel` IPC)을 추가하고, 실제 키 설정 오류일 때만 자동 복구 도구 패널을 노출하도록 개선했습니다.

### 2. 데스크톱 UI 현대화 1~3단계 (Quiet UI · 생산성 · 접근성 완비)
- **슬림 통합 타이틀바 & 오프라인 로컬 폰트**:
  - Windows `titleBarOverlay`(52px) · `autoHideMenuBar: true` 적용 및 테마별 창 제어 버튼 색상 실시간 동기화(`sync-titlebar-theme`)로 수직 작업 공간을 확대했습니다.
  - `Pretendard Variable` 폰트를 앱 내부에 로컬 번들링하여 오프라인·폐쇄망에서도 동일한 가독성을 유지합니다.
- **`Ctrl+K` 커맨드 팔레트, 자동 저장 & 스플릿 패널 리사이즈**:
  - `Ctrl+K` 빠른 명령 팔레트(`CommandPalette`)로 학생 검색, 화면 이동, 새 일지, 테마 전환을 키보드만으로 즉시 실행합니다.
  - 수업 일지 1.2초 디바운스 자동 저장(커서 튐 없음)과 드래그 가능한 스플릿 패널 리사이저(`useResizablePane`)를 도입했습니다.
- **시맨틱 토큰, `@container` 반화면 대응 & 포커스 트랩**:
  - 상태·아이콘·서피스 시맨틱 디자인 토큰 통합, `@container` 쿼리 반화면(960px) 대응, 전 모달 `useFocusTrap` 및 `aria-*`/`role`·`:focus-visible`·`prefers-reduced-motion` 접근성 표준을 완비했습니다.

---

## 🌟 v0.6.2 이전 주요 기능 이력

### 1. 🌙 다크 모드·확인 모달 가독성 복구 및 KST 타임존 정합성 확보
- **미드나잇 다크 테마 & `ConfirmModal` 전면 정상화**:
  - 미정의 CSS 변수(`--bg-modal`, `--bg-panel`, `--bg-card-header`, `--bg-card-footer`, `--text-secondary`)와 하드코딩 배경을 토큰화하여 라이트/다크 전 테마에서 확인 모달 및 모든 카드·입력창의 대비와 가독성을 복구했습니다.
- **한국 표준시(KST) 날짜 통일 & 토스트 시야 개선**:
  - `toISOString()` UTC 기준 날짜 비교를 로컬 `getTodayDateString()`으로 통일하고, 토스트 알림을 화면 하단 중앙으로 배치해 에디터 시야 가림을 해소했습니다.

### 2. 🛡️ 미저장 변경 보호 보강 및 팝오버·모달 UX 일관성 통일
- **학생/일지 전환 데이터 유실 방어**:
  - `StudentManageTab`·`ClassDiaryTab`에서 수정 중인 내용을 저장하지 않고 다른 학생/일지나 탭으로 이동할 때 확인 모달(`isDirty` 보호)이 표시되도록 보강했습니다.
- **공통 훅(`useClickOutside`, `useEscapeKey`) & 폰트·반응형 정비**:
  - 헤더 프로필/테마 팝오버, HWPX 드롭다운, 툴바 드롭다운 및 휴회/재수강 모달의 바깥 클릭·`ESC` 닫기를 통일하고, `Pretendard Variable` 공식 CDN 연동과 1180px 이하 좁은 창 반응형 레이아웃을 적용했습니다.

### 3. ⚡ Dead CSS 제거 및 컴포넌트 SSOT·렌더링 성능 최적화
- **CSS 경량화 및 중복 통합**:
  - 미사용 Dead CSS 62개 클래스 제거, 충돌 셀렉터(`.stat-info`, `.stat-label`) 스코프 분리, 중복 `@keyframes`(`fadeIn`, `modalScaleIn`) 및 공통 UI 규칙 통합으로 스타일시트를 경량화했습니다.
- **렌더링·데이터 로딩 최적화**:
  - 주간 시간표 `Promise.all` 병렬 조회 및 `slotItemsMap`/`studentMap`/`recordCountMap` `useMemo` O(1) 조회, `useRef` 기반 전역 단축키 1회 바인딩, `extractHour`·`WEEKDAYS`·`getStudentPrimaryCourse`·`focusAppWindow` SSOT 통합을 완료했습니다.

---

## 🌟 v0.6.1 이전 주요 기능 이력

### 1. 🎨 헤더 퀵 테마 팔레트 최적화 & 깔끔한 미니멀 네비게이션 UX
- **직관적인 원클릭 퀵 테마 팔레트 집중**:
  - 불필요하고 복잡한 설정 모달을 배제하고, 상단 헤더의 **[🎨 테마]** 버튼을 통해 5대 컬러 테마(오션 블루, 포레스트 세이지, 로열 라벤더, 웜 선셋, 미드나잇 다크)를 즉시 전환할 수 있는 경량 팝오버 팔레트 고도화
  - 수업 준비와 일지 작성에만 온전히 집중할 수 있도록 헤더 액션 영역을 심플하고 직관적으로 정돈


### 2. 👥 학생 관리 카드 및 수강 차수/정규 시간표 시스템 완성도 고도화
- **수강 차수(Term) 라이프사이클 관리**:
  - 학생별 1차, 2차 재수강, 휴회 등 기간별 수강 히스토리와 누적 일지 작성 건수 관리
- **정규 기본 시간표 자동 연동**:
  - 학생별 요일/시간/과목 기본 일정을 등록하여 매주 주간 시간표에 원클릭 자동 스케줄링

### 3. 🧩 핵심 유틸리티 모듈 분리 및 아키텍처 리팩토링 (Code Architecture)
- **공통 유틸리티 3종 신설**:
  - `src/utils/dateUtils.js`: 주차 계산, 월요일 오프셋, 디지털 시간 정규화 등 날짜/시간 로직 집약
  - `src/utils/phoneUtils.js`: 50줄 분량의 중복 정규식 전화번호 정규화(`formatPhoneInfo`)를 단일 모듈화
  - `src/utils/fileUtils.js`: HWPX, DOCX, 백업 다운로드 공통 파일 저장(`saveOrDownloadFile`) 및 XML/HTML 이스케이프 통합
- **서비스 계층 최적화 & 사장 코드 정리**:
  - `Database.js`, `HwpxExportService.js`, `DocxExportService.js`, `PrintService.js`의 중복 코드 전수 제거 및 100% 하위 호환 re-export
  - 미사용 레거시 파일(`StorageService.js`) 안전 삭제 및 클라우드 백업 메타데이터 버전 동기화

### 4. 🛡️ 전역 인앱 알림/확인 다이얼로그 시스템 완전 단일화
- 각 탭 컴포넌트(`ClassDiaryTab`, `BackupSettingTab`)에서 개별 관리하던 토스트/타이머/모달 코드를 전역 이벤트 기반의 `src/utils/dialog.js`(`showToast`, `showConfirm`)로 단일화하여 코드 복잡도 대폭 감소 및 안정성 극대화

---

## 🌟 v0.6.0 이전 주요 기능 및 기술 이력

### 1. 🔄 클라우드 백업/복원 버튼별 독립 로딩 분리 및 피드백 안정화
- **로딩 상태 상호 간섭 결함 해결**:
  - 스마트폰 백업 복원(다운로드) 실행 시 클라우드 백업(업로드) 버튼까지 동시 로딩으로 표시되던 현상을 `processingAction` 개별 상태 머신으로 분리하여 완전 해소
  - 작업 진행 중에는 타 작업 버튼 클릭만 안전하게 비활성화(`disabled`)하고 고유 문구와 아이콘은 온전히 유지

### 2. 🪟 데스크톱 단일 인스턴스 락 & 창 크기/위치 상태 기억
- **중복 실행 방지(Single Instance Lock)**:
  - 앱이 이미 실행 중일 때 중복 프로세스 생성을 차단하고 기존 창을 최상위로 활성화
- **창 위치 및 크기 복원**:
  - 마지막 종료 시점의 창 크기 및 위치 좌표를 안전하게 저장하고 다음 실행 시 자동 복원

### 3. ⚡ Vite 번들 청크 분할 최적화 (Code Splitting)
- 대형 라이브러리(React, Lucide 아이콘, OWPML/Docx 문서 파서)를 별도 벤더 청크(`vendor-react`, `vendor-icons`, `vendor-docs`)로 분할하여 초기 렌더링 속도 향상 및 캐시 효율 극대화

### 4. 🚀 GitHub Actions 기반 3대 OS(Windows/macOS/Linux) CI/CD 자동화 구축
- **지속적 통합(CI) 품질 검증 파이프라인**:
  - `main` 브랜치 Push 및 PR 시 가상 러너에서 자동으로 번들링 및 문법 결함을 사전 검증
- **크로스플랫폼 자동 릴리즈(CD) 파이프라인**:
  - 버전 태그(`v*`) 푸시 시 Windows, macOS, Ubuntu 3대 OS 러너가 병렬로 패키징을 수행
  - 생성된 설치 파일(`.exe`, `.dmg`, `.AppImage`, `.deb`)을 GitHub Releases에 단일 트랜잭션으로 자동 첨부 및 배포

### 2. 🛡️ 프로젝트 전반 네이티브 다이얼로그 전수 제거 및 전역 인앱 다이얼로그 시스템 구축 (Zero Native Dialogs)
- **Windows Electron 포커스 잠김 및 키보드 입력 차단 결함 영구 근절**:
  - 브라우저 네이티브 `window.confirm()` 및 `alert()`로 인해 Chromium 렌더러 창이 키보드 입력 포커스를 잃어버리던 결함을 해결하기 위해 6개 파일 총 41건의 네이티브 팝업 전수 제거
- **인앱 확인 모달(`ConfirmModal.jsx`) & 전역 다이얼로그 유틸리티(`dialog.js`) 신규 도입**:
  - 비차단 방식으로 안전하게 알림 및 사용자 확인을 수행하는 감성 인앱 다이얼로그 구축
- **Electron Main & Preload 레벨 윈도우 포커스 보장 메커니즘**:
  - `focus-window` IPC 핸들러를 등록하여 모달 닫힘 후 OS 차원에서 메인 윈도우 포커스를 즉각 강제 복구

### 2. 📝 수업 일지 에디터 포커스 안정화 & 인라인 토스트 알림 도입
- **연속 타이핑 포커스 자동 복원**:
  - 저장 후 직전에 편집하던 입력 필드로 커서를 자동 복원하여 손을 뗄 필요 없는 연속 입력 지원
- **실시간 저장 마이크로 인터랙션**:
  - 저장 버튼 클릭 시 즉각적인 `✓ 저장 완료!` 피드백 애니메이션 및 토스트 알림 제공

### 3. 🎨 다중 감성 테마 시스템 & 2중 선택 GUI
- 5가지 프리셋 컬러 테마(오션 블루, 포레스트 세이지, 로열 라벤더, 웜 선셋, 미드나잇 다크) 및 실시간 CSS 변수 트랜지션 적용
- 헤더 퀵 팔레트 및 설정 탭 미니 창 프리뷰 카드를 통한 직관적 테마 변경

### 4. 🛡️ Windows 스마트 앱 컨트롤(SAC) 방어 & 무서명 표준 패키징
- Windows 11 Smart App Control 영구 차단 결함을 유발하는 자체 서명 대신, 순수 무서명 표준 인스톨러 빌드 파이프라인 채택
- SmartScreen 화면에서 `[추가 정보]` ➔ `[실행]`을 통해 누구나 안전하고 원활하게 설치 가능

---

## ⌨️ 단축키 안내

| 단축키 | 기능 |
| :--- | :--- |
| **`Ctrl + K`** | 빠른 검색 및 명령 팔레트 열기 (학생·화면·테마 즉시 이동) |
| **`Ctrl + 1 ~ 4`** | 주간 시간표 / 수업 일지 / 학생 관리 / 백업 탭 전환 |
| **`Ctrl + S`** | 현재 일지 / 학생 정보 즉시 저장 |
| **`Ctrl + N`** | 새 수업 일지 / 새 일정 작성 |
| **`Ctrl + F`** | 목록 검색창 포커스 |
| **`F1`** | 시각적 도움말 가이드 열기 |
| **`ESC`** | 열려 있는 모달 (수업 일정, 도움말, 팔레트 등) 닫기 |
| **`Ctrl + P`** | 현재 화면 / 주간 보고서 인쇄 및 PDF 저장 |

---

## 🚀 개발 환경 실행 (제로 컨피그 Mock 환경 지원)

> 💡 **공동 개발자 및 기여자 안내**:  
> 본 프로젝트는 GCP(Google Cloud Platform) 키가 없는 공동개발자도 저장소 클론 즉시 전체 기능을 테스트할 수 있도록 **Zero-Config Mock 환경**을 제공합니다.  
> 별도의 GCP 키 없이도 가상 구글 로그인, 로컬 가상 드라이브 백업/복원, 그리고 원클릭 샘플 데이터 생성이 정상 지원됩니다.

```bash
# 1. 패키지 설치
npm install

# 2. 웹 브라우저 개발 서버 실행 (http://localhost:5173/)
npm run dev

# 3. Tauri v2 데스크톱 앱으로 실행
npm run dev:desktop
```

---

## 📦 OS별 데스크톱 앱 패키징 (.exe / .msi / .dmg / .AppImage)

```bash
# Windows 표준 빌드 (NSIS 설치 파일, MSI, 독립 실행 .exe)
npm run package:win

# macOS (Universal .dmg)
npm run package:mac

# Linux (.AppImage 및 .deb)
npm run package:linux
```

> 💡 **Windows 설치 및 SmartScreen / WebView2 안내**:  
> - Windows 10 구버전에서 처음 실행 시 Microsoft Edge WebView2 런타임이 자동 안내/설치됩니다(Windows 11 기본 내장).  
> - 공인 상용 인증서가 없는 오픈소스/개인 배포 앱의 특성상 처음 설치/실행 시 Windows의 PC 보호(SmartScreen) 파란색 안내창이 나타날 수 있습니다. **`[추가 정보]` 클릭 후 `[실행]` 버튼**을 누르시면 정상적으로 즉시 설치 및 실행됩니다.

---

## 📄 라이선스 및 저작권

Copyright © 2026 **Sung Baekjin (성백진)** <sbjwin4271@gmail.com>. All rights reserved.
