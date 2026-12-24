# MyDiary Desktop UI 디자인 시스템 & 레이아웃 표준 (UI Design)

이 문서는 MyDiary Desktop의 와이드 데스크톱 레이아웃, 시맨틱 디자인 토큰, 현대적 인터랙션 및 접근성 표준을 정의하는 단일 진실 공급원(SSOT)입니다.

---

## 1. 데스크톱 워크스테이션 레이아웃 및 통합 타이틀바
- **슬림 통합 타이틀바**: `autoHideMenuBar: true` 및 플랫폼별 커스텀 타이틀바(`win32`: `titleBarStyle: 'hidden'` + `titleBarOverlay` 52px / `darwin`: `hiddenInset`)를 적용해 수직 작업 공간을 극대화합니다.
- **Quiet UI 원칙**: 버튼·배지·헤더 등 UI 컨트롤에는 이모지를 사용하지 않고 `lucide-react` 벡터 아이콘으로 단일화하며, 불필요한 그림자와 중첩 테두리를 절제합니다.
- **리사이즈 가능 다단 그리드 (`useResizablePane`)**:
  - **수업 일지 탭**: 1열 학생 빠른 선택 레일(150~280px) | 2열 일지 타임라인(240~460px) | 3열 정밀 에디터 패널(가변)
  - **학생 관리 탭**: 좌측 학생 목록(240~440px) | 우측 상세 프로필 및 성장 차트 패널(가변)
  - 경계 드래그로 너비를 조절(더블클릭 시 기본값 복원)하며 설정은 `localStorage`에 영속 저장됩니다.
- **CSS Container Queries (`@container`) 반화면 대응**:
  - `.diary-editor-panel`, `.student-detail-panel`, `.backup-setting-tab`에 컨테이너 쿼리를 적용해 Windows Snap 반화면(960px)이나 사이드바 확장 시에도 내부 폼·통계 카드가 찌그러지지 않고 자동 재배치됩니다.

---

## 2. 시맨틱 디자인 토큰 및 6종 테마 (`src/theme.js`, `src/styles/index.css`)
- **6종 테마 프리셋 (`THEME_PRESETS`)**:
  1. `ocean` (오션 블루, 기본 `#0284c7`)
  2. `sage` (포레스트 세이지 `#0d9488`)
  3. `lavender` (로열 라벤더 `#7c3aed`)
  4. `sunset` (웜 선셋 `#ea580c`)
  5. `dark` (미드나잇 다크 `#38bdf8`)
  6. `system` (시스템 설정 따름 — `prefers-color-scheme` 실시간 구독 자동 전환)
- **네이티브 `color-scheme` 연동**: `applyTheme()` 실행 시 `document.documentElement.style.colorScheme`과 Electron `sync-titlebar-theme` IPC를 동시에 갱신합니다.
- **시맨틱 토큰 계층 (`src/styles/index.css`)**:
  - 브랜드·표면: `--primary`, `--primary-hover`, `--primary-light`, `--primary-dark`, `--surface-on-primary`, `--bg-main`, `--bg-card`, `--bg-panel`, `--bg-modal`, `--bg-input`, `--border-color`, `--border-strong`
  - 상태 토큰: `--status-success-*`, `--status-warning-*`, `--status-danger-*`, `--status-info-*`
  - 아이콘·시각화 토큰: `--icon-blue-*`, `--icon-green-*`, `--icon-orange-*`, `--icon-purple-*`, `--lunch-*`, `--today-tint`, `--bar-track-bg`, `--bar-fill-idle`
- **타이포그래피 (오프라인 완비)**:
  - `pretendard` 패키지의 `Pretendard Variable` 서브셋을 Vite 번들에 직접 내장(`src/main.jsx`)하여 오프라인·폐쇄망 환경에서도 동일한 가독성을 보장합니다.

---

## 3. 현대적 생산성 UX & 접근성(A11y) 표준
- **명령 팔레트 (`Ctrl + K`)**: [CommandPalette.jsx](file:///d:/development/mydiary-desktop/src/components/CommandPalette.jsx)를 통해 학생 검색·일지 열기·화면 이동·새 일지·테마 전환을 키보드만으로 즉시 실행합니다.
- **디바운스 자동 저장 (Auto-save)**: [ClassDiaryTab.jsx](file:///d:/development/mydiary-desktop/src/components/ClassDiaryTab.jsx) 입력 후 1.2초 유휴 시 입력 포커스/커서를 유지한 채 백그라운드 저장하며, 에디터 상단에 `자동 저장 중...` / `자동 저장됨 HH:MM:SS` 상태를 표시합니다.
- **키보드 단축키**: `Ctrl + S`(즉시 저장), `Ctrl + N`(새 일지/일정), `Ctrl + F`(검색 포커스), `Ctrl + 1~4`(탭 전환), `F1`(도움말), `Esc`(모달/팝오버 닫기).
- **모달 포커스 트랩 & 접근성**:
  - 모든 모달(`ConfirmModal`, `CommandPalette`, `HelpModal`, `ScheduleModal`)은 [useFocusTrap.js](file:///d:/development/mydiary-desktop/src/hooks/useFocusTrap.js)로 `Tab`/`Shift+Tab` 포커스를 내부에 유지하고 닫힘 시 원래 요소로 포커스를 복원합니다.
  - 전역 `:focus-visible` 포커스 링, `@media (prefers-reduced-motion: reduce)` 지원, `role="dialog"` / `role="tablist"` / `role="status"` ARIA 시맨틱 및 클릭 카드 키보드(`Enter`/`Space`) 탐색을 준수합니다.
