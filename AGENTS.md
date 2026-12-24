# AGENTS.md: AI 에이전트 & 기여자를 위한 가이드 (Guide for AI Agents & Contributors)

MyDiary Desktop은 학생 성장 일지 및 일과 관리를 위한 크로스플랫폼(Windows, macOS, Linux) 데스크톱 애플리케이션입니다.  
**Tauri v2 (Rust) + React 19 + Vite + TypeScript** 기술 스택 기반으로 구축되어 있습니다.

본 리포지토리는 특정 AI 도구(Claude, Antigravity, Cursor 등)에 종속되지 않는 **도구 중립적(Tool-Agnostic) 협력적 에이전트 하네스**로 운영됩니다. 모든 AI 에이전트와 인간 기여자는 동등한 엔지니어로서 본 가이드와 `docs/`의 원칙을 준수해야 합니다.

작업 전 본 파일(`AGENTS.md`)을 가장 먼저 읽고, 세부 사항은 `docs/`를 참조하십시오.

---

## 1. 5분 오리엔테이션 (5-Minute Orientation)

| 문서 | 목적 및 핵심 내용 |
|---|---|
| [docs/INDEX.md](file:///d:/development/mydiary-desktop/docs/INDEX.md) | 전체 문서 허브, 사이트맵 및 계층 구조 |
| [ROADMAP.md](file:///d:/development/mydiary-desktop/ROADMAP.md) | 현재 버전 단계, 거시적 완성도(%), 에이전트 공수 추정치 및 현 집중 과제 |
| [docs/gaps.md](file:///d:/development/mydiary-desktop/docs/gaps.md) | 모바일 앱 패리티 체크리스트, 잔여 기능 격차 랭킹(G1~G5) 및 정량적 스코어카드 |
| [docs/MYDIARY_PROJECT_MASTER_PLAN.md](file:///d:/development/mydiary-desktop/docs/MYDIARY_PROJECT_MASTER_PLAN.md) | 전체 아키텍처, Tauri v2 생명주기, Rust 커맨드/Capabilities, 스토리지 스펙 |
| [docs/coding-standards.md](file:///d:/development/mydiary-desktop/docs/coding-standards.md) | TypeScript (`strict`, `erasableSyntaxOnly`), React 19, Tauri Capabilities, HWPX XML 방어 |
| [docs/database-integrity.md](file:///d:/development/mydiary-desktop/docs/database-integrity.md) | 모바일 백업 JSON 1:1 완벽 호환, Cascade Delete, 데이터 유실 방지 |
| [docs/ui-design.md](file:///d:/development/mydiary-desktop/docs/ui-design.md) | 와이드 데스크톱 3단 그리드, `src/theme.js` 디자인 토큰 및 인터랙션 |
| [docs/COLLABORATION_AND_MOCK_GUIDE.md](file:///d:/development/mydiary-desktop/docs/COLLABORATION_AND_MOCK_GUIDE.md) | GCP 키 없는 Zero-Config Mock 환경, GitHub 4대 업적 연계 Git 하네스 |
| [docs/release-versioning.md](file:///d:/development/mydiary-desktop/docs/release-versioning.md) | 릴리즈 4대 일괄 동기화(package, README, HelpModal, 빌드 검증), Windows SAC 방어 |
| [ATTRIBUTION.md](file:///d:/development/mydiary-desktop/ATTRIBUTION.md) | 번들 에셋, 폰트, 아이콘 라이선스 및 인간/AI 공식 기여자 명시 |
| [SECURITY.md](file:///d:/development/mydiary-desktop/SECURITY.md) | 취약점 보고 절차, 로컬 스토리지 격리, Electron IPC 보안 지침 |

---

## 2. 워크스페이스 구조 맵 (Workspace Map)

```text
mydiary-desktop/
├── src-tauri/                 # Tauri v2 Rust 백엔드 (런타임 셸 · Typst PDF · Drive · OAuth)
│   ├── src/
│   │   ├── commands/          # env, auth, drive, file, pdf, system Tauri 커맨드
│   │   ├── lib.rs             # 앱 초기화, OS별 타이틀바, 플러그인 & temp-print 정리
│   │   ├── menu.rs            # macOS 전용 네이티브 메뉴 및 단축키
│   │   └── types.rs           # 프런트엔드 DesktopBridge와 공유되는 강타입 DTO
│   ├── capabilities/          # 최소 권한 Capabilities (main.json, desktop-chrome.json)
│   ├── templates/             # Typst (.typ) A4 PDF 조판 템플릿 3종
│   └── tauri.conf.json        # Tauri v2 앱/창/번들/CSP 설정
├── src/                       # React 19 + TypeScript 렌더러 프런트엔드
│   ├── components/            # UI 컴포넌트 (모달, 에디터, PDF 미리보기, 창 제어, .tsx)
│   ├── database/              # 로컬 스토리지 & 모바일 호환 DB 레이어 (Database.ts)
│   ├── platform/              # 플랫폼 브릿지 추상화 (desktopBridge.ts, tauriAdapter.ts)
│   ├── services/              # 코어 비즈니스 서비스 (Hwpx, Docx, Print, GoogleDrive, .ts)
│   ├── types/                 # 도메인 스키마 & DesktopBridge DTO SSOT (domain.ts, desktop.ts)
│   ├── utils/                 # 단일 진실 공급원(SSOT) 공통 헬퍼 (date, phone, ime, profile, .ts)
│   ├── styles/                # 바닐라 CSS 토큰 및 전역 스타일
│   └── theme.ts               # 색상 팔레트 및 디자인 토큰 SSOT
├── scripts/                   # 자동화 및 CI/CD CLI 하네스
│   ├── test-integrity.cjs     # 초경량 코어 무결성 및 호환성 회귀 테스트 (npm test)
│   ├── run-code-audit.cjs     # 10대 정기 코드 감사 및 계층 무결성 검증 (npm run audit)
│   ├── git-achievement.js     # GitHub 4대 업적 연계 & 100% 한국어 커밋 하네스
│   └── sync-readme-version.js # 릴리즈 버전 일괄 동기화 스크립트
├── docs/                      # 단일 진실 공급원(SSOT) 공통 기술 문서 허브
├── log/                       # [Gitignored] 에이전트 간 세션 인계 데브로그 (devlog.md)
├── plan/                      # [Gitignored] 에이전트 작업 분석 및 조사 메모
├── AGENTS.md                  # [본 파일] AI 에이전트 & 기여자 마스터 행동 헌장
├── ROADMAP.md                 # 프로젝트 단계, 준비도 및 거시적 로드맵
├── ATTRIBUTION.md             # 에셋 출처, 라이선스, 인간 및 AI 기여자 크레딧
└── SECURITY.md                # 보안 정책 및 취약점 대응 지침
```

---

## 3. 골든 룰 (Golden Rules)

### Rule 1. 데이터 무결성 최우선 (Data Integrity Outranks Everything)
사용자의 관찰 일지와 성장 기록은 절대 유실되어서는 안 됩니다.
- 모바일 앱(`mydiary`) 백업 JSON과의 **1:1 양방향 호환성**을 상시 유지합니다.
- 학생 삭제 시 하위 일지와 계획표가 안전하게 정리되는 **Cascade Delete**를 보장합니다.
- 데이터베이스 키 표준(`@mydiary:*`)을 엄격히 준수합니다.

### Rule 2. 절대 크래시 금지 (Never Crash on Input / IPC)
잘못된 백업 파일, 비정상 IPC 호출, 빈 값 입력, 손상된 환경 변수로 인해 앱이 패닉하거나 하얗게 멈춰서는 안 됩니다.
- 모든 IPC 수신부 및 서비스 함수는 철저한 입력 유효성 검증과 `try-catch` 방어 코드를 갖추어야 합니다.
- 시스템 에러 발생 시 크래시 대신 사용자 친화적 인앱 안내를 제공합니다.

### Rule 3. TypeScript (`strict`, `erasableSyntaxOnly`) & Rust 표준 유지
- 렌더러(`src/`) 전체는 **TypeScript (`strict: true`, `erasableSyntaxOnly: true`) + React 19 JSX (`.ts`/`.tsx`)** 표준을 유지하며, 백엔드(`src-tauri/`)는 **Rust (`cargo fmt`, `clippy -D warnings`)** 표준을 유지합니다.
- `any` 남용을 금지하고 `unknown` + 타입 가드 또는 `src/types/domain.ts`·`src/types/desktop.ts`의 SSOT 타입을 사용합니다.
- `enum`, `namespace`, 생성자 파라미터 프로퍼티 대신 `as const` 리터럴 유니온을 사용하며, Node 네이티브 Type Stripping(`npm test`) 호환을 위해 코어 `.ts` 모듈 간 상대 import에는 `.ts` 확장자를 명시하고 타입 전용 import에는 반드시 `import type`을 사용합니다.

### Rule 4. Zero-Config Mock 환경 및 공동개발자 보존
- 로컬에 구글 클라우드(GCP) API 키가 없더라도 앱이 크래시 없이 즉시 실행·테스트될 수 있도록 Mock 폴백 구조(`GoogleDriveService.ts`, `src-tauri/src/commands/env.rs`)를 절대 훼손하지 않습니다.
- 원클릭 샘플 데이터 생성기(`seedMockData`) 로직을 항상 보존합니다.

### Rule 5. 100% 순수 한국어 Git 커밋 & 유연한 협업자 태그
- 모든 Git 커밋 메시지는 **예외 없이 100% 명확한 한국어**로만 작성합니다 (`feat: 학생 통계 차트 신규 추가` 등).
- 실제로 페어 프로그래밍이나 공동 작업을 진행한 협업자가 있을 경우에 한하여 선택적으로 `Co-authored-by: 이름 <이메일>` 태그를 적용합니다 (특정 계정 자동 하드코딩 금지).
- `scripts/git-achievement.js` 하네스를 통해 GitHub 업적 뱃지 및 PR 워크플로우를 유연하게 지원합니다.

### Rule 6. 서킷 브레이커 (Circuit Breaker)
- 빌드/린트/테스트 검증 실패 시 동일한 원인에 대한 자동 자가 수정 시도는 **최대 2회**로 제한합니다.
- 무한 자가 수정 루프를 금지하며, 해결되지 않는 이슈는 즉시 원인을 분석하여 사용자에게 보고 후 승인을 받습니다.

### Rule 7. UI 변경 시 시각적 회귀 검증 (Verify UI Changes Visually)
- 와이드 데스크톱 레이아웃이나 컴포넌트 UI를 수정한 경우, `npm run build` 성공에만 안주하지 말고 브라우저 프리뷰(`cmd /c npm run preview`) 또는 개발 서버(`cmd /c npm run dev`)를 통해 와이드 화면(1360x880+) 및 다크/라이트 테마에서 레이아웃 깨짐이나 오버플로우가 없는지 시각적으로 확인합니다.

---

## 4. 작업 선정 절차 (Picking Work)

에이전트가 새로운 작업을 시작할 때의 4단계 우선순위 가이드:

1. **[ROADMAP.md](file:///d:/development/mydiary-desktop/ROADMAP.md) 확인**: 현재 마일스톤 단계(v0.5.1 $\rightarrow$ v1.0.0)와 **Current Focus** 파악.
2. **[docs/gaps.md](file:///d:/development/mydiary-desktop/docs/gaps.md) 확인**: 우선순위 랭킹(G1~G5) 및 모바일 패리티 체크리스트에서 `Missing` 또는 `Partial` 상태의 구체적 작업 항목 선정.
3. **[log/devlog.md](file:///d:/development/mydiary-desktop/log/devlog.md) 확인**: 직전 에이전트/개발자가 남긴 `Still open` 항목 우선 인수.
4. **회귀 방어 검증**: 코드 수정 전 `cmd /c npm test`를 1회 실행하여 베이스라인이 녹색(Green)인지 확인 후 착수.

---

## 5. 작업 완료 전 필수 게이트 (Before You Finish a Task)

작업을 완료했다고 보고하기 전에 반드시 다음 5대 무결성 검증을 전원 통과해야 합니다:

```sh
# 1. TypeScript 정적 타입 검증 (에러 0건)
cmd /c npm run typecheck

# 2. 코어 무결성 및 모바일 호환 회귀 테스트 (초경량 node:test 검증)
cmd /c npm test

# 3. 프로덕션 번들링 무결성 검증 (Vite 빌드 에러 및 문법 결함 방어)
cmd /c npm run build

# 4. 정기 코드 감사 및 계층 무결성 검증 (브릿지 격리, Tauri 무결성, 레이어 분리)
cmd /c npm run audit

# 5. Rust 백엔드 포맷 · Clippy · 단위 테스트 검증
cmd /c "cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test"
```

검증이 완료되면:
1. 작업으로 인해 격차가 해소된 경우 [docs/gaps.md](file:///d:/development/mydiary-desktop/docs/gaps.md)의 상태(Status)를 갱신합니다.
2. [log/devlog.md](file:///d:/development/mydiary-desktop/log/devlog.md) 하단에 완료 내용과 열려 있는 항목(`Still open`)을 간결하게 추가합니다.
3. 사용자에게 명확한 작업 결과와 한국어 커밋 제안을 보고합니다.

---

## 6. 병렬 및 다중 에이전트 협업 수칙 (Parallel & Multi-Agents)

- 여러 AI 에이전트(또는 인간 개발자와 AI)가 동시에 작업할 때는 **외과적 최소 수정(Surgical Edit)**을 수행합니다.
- 공유 파일(`src-tauri/src/lib.rs`, `src/App.tsx`, `src/database/Database.ts`) 수정 시 기존 코드를 함부로 재정렬하거나 광범위하게 덮어쓰지 않습니다.
- 새 기능이 대규모인 경우 새 모듈/컴포넌트로 분리하여 파일 충돌을 사전에 방어합니다.

---

## 7. 주요 정보 추적 체계 (Where Things Are Tracked)

프로젝트의 모든 상태와 설계 지식은 다음 위치에서 분할 관리됩니다:

- **거시적 마일스톤 & 준비도**: [ROADMAP.md](file:///d:/development/mydiary-desktop/ROADMAP.md) (현재 단계, 차원별 %, 집중 과제)
- **세부 기능 격차 & 랭킹**: [docs/gaps.md](file:///d:/development/mydiary-desktop/docs/gaps.md) (모바일 패리티 체크리스트, 잔여 작업 G1~G5)
- **배포 & 릴리즈 동기화**: [docs/release-versioning.md](file:///d:/development/mydiary-desktop/docs/release-versioning.md) (버전 4대 일괄 동기화 절차)
- **세션 인계 데브로그**: [log/devlog.md](file:///d:/development/mydiary-desktop/log/devlog.md) (`[Gitignored]` 직전 작업 내역 및 Still open 항목)
- **장기 분석 및 조사 메모**: `plan/` (`[Gitignored]` 복잡한 기능 설계 시 로컬 연구 메모)

---

## 8. 세션 연속성 및 인계 프로토콜 (Session Hand-off)

LLM 세션은 컨텍스트 용량 제한이나 네트워크 타임아웃으로 예기치 않게 종료될 수 있습니다.  
따라서 각 세션이 끝날 때마다 **`log/devlog.md`**에 작업 일지를 기록하여, 다음에 참여하는 어떤 AI(또는 인간)라도 지체 없이 작업을 이어받을 수 있도록 합니다.

---

## 9. 기여자 크레딧 (Contributor Credits)

- **총괄 설계 및 개발 (Lead Maintainer)**: 성백진 (`Sung Baekjin` / `sbjwin4271@gmail.com`)
- **오픈소스 기여자 (Open Source Contributors)**: 전 세계 오픈소스 기여자 (상세 명단 및 등록은 [ATTRIBUTION.md](file:///d:/development/mydiary-desktop/ATTRIBUTION.md) 참조)
- **공인 AI 에이전트 기여자 (AI Contributors)**: Google Antigravity Agent (Gemini Flash/Pro), Anthropic Claude Code, OpenAI Codex 등
- 상세한 라이선스 및 에셋 귀속은 [ATTRIBUTION.md](file:///d:/development/mydiary-desktop/ATTRIBUTION.md)를 참조하십시오.
