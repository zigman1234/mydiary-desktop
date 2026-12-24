# 개인정보처리방침 (Privacy Policy) — MyDiary

최종 업데이트: 2026-12-04  
적용 대상: **MyDiary Desktop** 및 **MyDiary Mobile**  
개발자 및 문의처: **성백진 (Sung Baekjin)** · `sbjwin4271@gmail.com`

---

## 1. 개인정보 수집 및 저장 원칙 (Zero External Server)
MyDiary는 교사 및 교육자가 학생의 수업 일지와 주간 일정을 안전하게 기록하기 위한 **오프라인 우선(Offline-First) 독립형 애플리케이션**입니다.
- **개발자 외부 서버 미보유**: 본 애플리케이션은 개발자가 운영하는 별도의 데이터베이스나 클라우드 서버로 사용자의 학생 정보, 수업 일지, 연락처, 학업 기록을 수집·전송·저장하지 않습니다.
- **로컬 및 개인 드라이브 전용 저장**: 모든 데이터는 사용자의 PC 로컬 저장소와 사용자 본인이 직접 로그인한 개인 Google 계정의 숨김 앱 폴더(`appDataFolder`)에만 저장됩니다.

---

## 2. Google 사용자 데이터(Google OAuth 2.0) 접근 및 이용 목적
사용자가 PC와 스마트폰 앱 간 백업 동기화 기능을 사용하기 위해 Google 계정 로그인을 진행하는 경우, 본 앱은 아래의 최소 권한(Scope)만을 요청합니다.

| 요청 권한 (Scope) | 이용 목적 | 보관 및 공유 여부 |
| :--- | :--- | :--- |
| `https://www.googleapis.com/auth/userinfo.email` | 앱 화면에 현재 연결된 Google 계정 이메일 표시 | 로컬 세션에만 보관, 외부 전송 없음 |
| `https://www.googleapis.com/auth/userinfo.profile` | 앱 화면에 사용자 이름 및 프로필 이미지 표시 | 로컬 세션에만 보관, 외부 전송 없음 |
| `https://www.googleapis.com/auth/drive.appdata` | 사용자 개인 Google Drive 내 앱 전용 숨김 폴더(`appDataFolder`)에 `mydiary_backup.json` 백업 파일 저장 및 복원 | 사용자 본인 드라이브에만 저장, 일반 드라이브 파일 미접근 |

- 본 앱은 사용자의 일반 Google Drive 파일 목록이나 타 앱의 데이터에 일절 접근하지 않습니다.
- Google API로부터 획득한 사용자 데이터는 제3자에게 판매, 임대, 공유되지 않으며 광고·프로파일링 목적으로 사용되지 않습니다.
- 본 앱의 Google API 데이터 이용은 [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)(Limited Use 요구사항 포함)를 준수합니다.

---

## 3. 데이터 보관 기간 및 권한 철회(삭제) 방법
- **앱 내 연결 해제**: `[백업 및 복원]` 탭에서 `[해제]` 버튼을 클릭하면 로컬 기기에 저장된 OAuth 액세스/리프레시 토큰이 즉시 삭제됩니다.
- **Google 계정 권한 철회**: 언제든 [Google 계정 권한 관리 페이지](https://myaccount.google.com/permissions)에서 MyDiary 앱의 액세스 권한을 철회할 수 있으며, Google Drive 설정의 앱 관리 메뉴에서 `appDataFolder`에 저장된 백업 데이터를 영구 삭제할 수 있습니다.

---

## 4. English Summary
MyDiary (Desktop & Mobile) is an offline-first application developed by **Sung Baekjin (`sbjwin4271@gmail.com`)**.
- **No Developer Backend**: We do not collect, transmit, or store any student records, diaries, or personal data on external developer servers.
- **Google OAuth Scopes**: When cloud backup is explicitly triggered by the user, MyDiary requests only `userinfo.email`, `userinfo.profile`, and `drive.appdata` solely to display the signed-in account and store/restore `mydiary_backup.json` inside the user's private Google Drive `appDataFolder`.
- **Limited Use & Revocation**: Data is never sold or shared with third parties. Users can disconnect their account inside the app or revoke access anytime via [Google Account Permissions](https://myaccount.google.com/permissions).
