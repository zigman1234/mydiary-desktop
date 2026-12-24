# MyDiary Desktop 로드맵 (Roadmap)

**Stage: v0.9.0 (Tauri v2 Release)** · next: v1.0.0 (Production Stable) · 잔여 공수 추정치: ~10–20 에이전트-시간 (Agent Wall-Clock Hours)

> **최종 갱신일:** 2026-12-14  
> **총괄 관리자:** 성백진 (`Sung Baekjin` / `sbjwin4271@gmail.com`)  
> **기준 환경:** Tauri v2 (Rust), React 19, TypeScript 5.8+, Vite 6, Typst 0.13, Node.js 24+

MyDiary Desktop은 스마트폰 앱(`mydiary`)의 검증된 일지 관리 철학을 데스크톱 와이드 화면과 국가 표준 한글 문서(HWPX) 환경으로 완벽하게 확장하는 크로스플랫폼 프로젝트입니다.

---

## 1. 핵심 지표 요약 (Headline Numbers)

| 지표 항목 | 달성도 | 상태 및 비고 |
|---|---:|---|
| **기능 완성도 (Feature Breadth)** | **~98%** | 학생 관리, 3단 일지 워크스테이션, 드래그앤드롭 시간표, HWPX 3종 양식, 스마트 병합 복원 |
| **실무 현장 투입 준비도 (Ready for Production)** | **~96%** | 교육 현장 및 교사/강사 실무 기준 완비 |
| **데이터 무결성 & 모바일 호환** | **100%** | 모바일 백업 JSON 1:1 완벽 호환, Cascade Delete, 롤백 스냅샷 보장 |
| **Zero-Config 협업 Mock 환경** | **100%** | GCP API 키 없이 원클릭 Seeder로 즉시 UI/UX 테스트 가능 |
| **Windows 패키징 & SAC 안정성** | **100%** | 무서명 인스톨러 표준으로 Smart App Control 영구 차단 결함 완벽 방어 |
| **잔여 에이전트 공수 (to v1.0.0)** | **~10–20 h** | 크로스플랫폼 클라우드 릴리즈 자동화 및 실사용 피드백 수렴 |

---

## 2. 차원별 완성도 매트릭스 (Readiness by Dimension)

| 차원 (Dimension) | 준비도 (%) | 잔여 공수 | 관련 가이드 및 상태 |
|---|---:|---:|---|
| **1. 데이터 무결성 & 스토리지** | **100%** | 0 h | [database-integrity.md](file:///d:/development/mydiary-desktop/docs/database-integrity.md) · 스마트 병합 및 롤백 스냅샷 완비 |
| **2. Zero-Config Mock & 협업** | **100%** | 0 h | [COLLABORATION_AND_MOCK_GUIDE.md](file:///d:/development/mydiary-desktop/docs/COLLABORATION_AND_MOCK_GUIDE.md) · 모의 클라우드 스토리지 완성 |
| **3. 와이드 데스크톱 UI/UX** | **100%** | 0 h | [ui-design.md](file:///d:/development/mydiary-desktop/docs/ui-design.md) · 통합 타이틀바, `Ctrl+K` 팔레트, 자동 저장, 스플릿 리사이저, 시맨틱 토큰 & 접근성 완비 |
| **4. 국가 표준 HWPX / 서식 엔진** | **100%** | 0 h | `HwpxExportService.ts` · KS X 6101 OWPML 3종 양식 및 다건 일괄 저장 완비 |
| **5. 3대 OS 바이너리 패키징** | **96%** | 2–4 h | [release-versioning.md](file:///d:/development/mydiary-desktop/docs/release-versioning.md) · Win/Mac/Linux CI 자동 매트릭스 패키징 검증 완비 |
| **6. 에이전트 하네스 & 코드 감사** | **100%** | 0 h | [AGENTS.md](file:///d:/development/mydiary-desktop/AGENTS.md) · GitHub 4대 업적 연계 하네스 및 10대 무결성 감사 완비 |

---

## 3. 현재 집중 과제 (Current Focus)

에이전트가 새 작업을 선택할 때 우선적으로 고려해야 할 영역:

1. **macOS DMG 및 Linux AppImage 배포 파이프라인 검증**:
   - `package.json`의 `package:mac`, `package:linux` 패키징 빌드 프로파일 무결성 확인 및 GitHub Actions 워크플로우 최적화.
2. **HWPX 커스텀 표 서식 프리셋 확장**:
   - 교육청 및 복지관 등 기관별 양식 요구에 맞춘 복수 HWPX 레이아웃 템플릿 선택 기능.
3. **학생별 성장 추이 시각화 통계**:
   - 누적된 수업 일지와 관찰 기록을 시각적으로 조망할 수 있는 와이드 대시보드 차트 컴포넌트 고도화.

---

## 4. 마일스톤 이력 (Milestone History)

- **v0.1.0 ~ v0.3.0**: Electron + React 19 기본 골격 구축, 모바일 JSON 백업 복원 호환성 확보.
- **v0.4.0**: 와이드 데스크톱 UI 개편, Zero-Config Mock 구글 드라이브 스토리지 및 Seeder 신설, Windows SmartScreen 무서명 표준 배포 체계 수립.
- **v0.5.0**: HWPX 표준 서식 엔진 안정화, GitHub 4대 업적 연계 Git 하네스 도입, 범용 도구 중립적 에이전트 거버넌스(Collaborative Harness) 확립.
- **v0.5.1**: 클라우드 백업/복원 독립 로딩 분리 및 UI 안정화, 데스크톱 단일 인스턴스 락 및 창 상태 기억, Vite 번들 청크 최적화.
- **v0.6.0 ~ v0.6.1**: 주간 시간표 드래그 앤 드롭 & 단축키, 3단 와이드 일지 워크스테이션 & 기간별 검색, 6개월 성장 차트, HWPX 3종 양식, 스마트 병합 복원 & 안전 롤백 스냅샷, OAuth 자동 복구 하네스 완비.
- **v0.6.2**: 다크모드·확인 모달 가독성 복구, KST 날짜 오류 수정, 학생/일지 미저장 보호 보강, 공통 훅 기반 팝오버·모달 닫기 통일, Dead CSS 정리 및 컴포넌트 SSOT·렌더링 성능 최적화.
- **v0.7.0**: Google OAuth 토큰 갱신 안정화(`401` 1회 자동 재시도·로그인 취소), UI 현대화 1~3단계 완료(로컬 `Pretendard Variable`, 시스템 다크모드, 이모지 제거·Lucide 단일화, 52px 통합 타이틀바, `Ctrl+K` 커맨드 팔레트, 일지 1.2초 자동 저장, 스플릿 패널 리사이즈, 시맨틱 토큰 & `@container` 반화면 대응, 모달 포커스 트랩 및 ARIA 완비).
- **v0.8.0**: `src/` 29개 소스 파일 전체 TypeScript(`strict: true`, `erasableSyntaxOnly: true`) 전환, 도메인/Electron IPC 타입 SSOT(`src/types/`) 구축, Node 24 네이티브 Type Stripping 테스트 및 `typecheck` 품질 게이트·11대 코드 감사·CI 파이프라인 편입, `electron/main.js` 부수 결함 2건 정리.
- **v0.9.0 (현재)**: 레거시 Electron 런타임 전면 제거 및 **Tauri v2 (Rust Thin Shell)** 단독 전환 완료 (`src-tauri/`, `DesktopBridge` 플랫폼 추상화, Typst 3종 A4 PDF 조판 및 `pdfjs-dist` 인앱 미리보기, Rust `reqwest` Google Drive 동기화, OS별 커스텀 타이틀바/Snap Layout/네이티브 메뉴, 한글 IME 가드, `desktopSettings` 백업 확장, 13대 코드 감사 및 CI/Release 파이프라인 전환).
- **v1.0.0 (Next Target)**: 3대 OS Tauri v2 실배포 피드백 반영 및 공식 프로덕션 릴리즈.
