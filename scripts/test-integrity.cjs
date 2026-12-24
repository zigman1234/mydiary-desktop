/**
 * MyDiary Desktop 코어 무결성 자동 테스트 러너 (Lightweight Test Suite)
 * Node.js 내장 node:test 및 node:assert 모듈을 활용하여 무거운 외부 의존성 없이
 * 데이터베이스 1:1 호환, Cascade Delete, XML 방어, 유틸리티 함수의 무결성을 1초 내에 검증합니다.
 */

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Mock localStorage 구현 (In-Memory Map 기반)
class MockLocalStorage {
  constructor() {
    this.store = new Map();
  }
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  }
  setItem(key, value) {
    this.store.set(key, String(value));
  }
  removeItem(key) {
    this.store.delete(key);
  }
  clear() {
    this.store.clear();
  }
}

// Node 전역에 Mock localStorage 및 window 환경 설정
global.localStorage = new MockLocalStorage();
if (typeof global.window === 'undefined') {
  global.window = {
    focus: () => {},
    dispatchEvent: () => {},
  };
}

describe('MyDiary Desktop 코어 무결성 검증 (Core Integrity Test Suite)', async () => {
  // 모듈 동적 로드 (ESM)
  const fileUtils = await import('../src/utils/fileUtils.ts');
  const phoneUtils = await import('../src/utils/phoneUtils.ts');
  const dateUtils = await import('../src/utils/dateUtils.ts');
  const { isImeComposing } = await import('../src/utils/imeUtils.ts');
  const { getTeacherProfile, saveTeacherProfile, TEACHER_PROFILE_KEY } = await import('../src/utils/profileUtils.ts');
  const { getDesktopBridge, setDesktopBridgeForTest, createWebFallbackBridge } = await import(
    '../src/platform/desktopBridge.ts'
  );
  const dbModule = await import('../src/database/Database.ts');
  const { Database, normalizeStudent } = dbModule;
  const { GoogleDriveService } = await import('../src/services/GoogleDriveService.ts');
  const { THEME_PRESETS, THEME_STORAGE_KEY, getStoredTheme, resolveEffectiveTheme } = await import('../src/theme.ts');

  describe('1. 텍스트 및 XML 방어 이스케이프 (fileUtils)', () => {
    it('HWPX/DOCX XML 특수문자 5종(&, <, >, ", \')을 올바르게 이스케이프해야 한다', () => {
      const input = '<div class="student" data-note=\'A&B\'>홍길동 & 김철수</div>';
      const escaped = fileUtils.escapeXml(input);
      assert.strictEqual(
        escaped,
        '&lt;div class=&quot;student&quot; data-note=&apos;A&amp;B&apos;&gt;홍길동 &amp; 김철수&lt;/div&gt;'
      );
    });

    it('null 또는 undefined 입력 시 크래시 없이 빈 문자열을 반환해야 한다', () => {
      assert.strictEqual(fileUtils.escapeXml(null), '');
      assert.strictEqual(fileUtils.escapeXml(undefined), '');
      assert.strictEqual(fileUtils.escapeHtml(null), '');
      assert.strictEqual(fileUtils.escapeHtml(undefined), '');
    });
  });

  describe('2. 전화번호 및 날짜 유틸리티 무결성 (phoneUtils & dateUtils)', () => {
    it('formatPhoneInfo가 유효한 입력에 대해 문자열을 보존해야 한다', () => {
      assert.strictEqual(phoneUtils.formatPhoneInfo('010-1234-5678'), '010-1234-5678');
      assert.strictEqual(phoneUtils.formatPhoneInfo(null), '');
      assert.strictEqual(phoneUtils.formatPhoneInfo(undefined), '');
    });

    it('getMondayOfWeek가 특정 일자의 월요일(YYYY-MM-DD)을 정확히 계산해야 한다', () => {
      // 2026년 10월 21일 수요일 -> 월요일은 2026-10-19
      const monday = dateUtils.getMondayOfWeek('2026-10-21');
      assert.strictEqual(monday, '2026-10-19');

      // 일요일(2026-10-25)의 월요일도 2026-10-19여야 함
      const mondayFromSunday = dateUtils.getMondayOfWeek('2026-10-25');
      assert.strictEqual(mondayFromSunday, '2026-10-19');
    });

    it('getTodayDateString이 YYYY-MM-DD 규격을 준수해야 한다', () => {
      const today = dateUtils.getTodayDateString();
      assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe('3. 데이터베이스 정규화 및 모바일 하위 호환성 (Database)', () => {
    beforeEach(() => {
      global.localStorage.clear();
    });

    it('terms가 누락된 구버전 학생 데이터를 1차 수강으로 정상 정규화해야 한다', () => {
      const legacyStudent = {
        id: 'legacy-1',
        name: '구버전학생',
        created_at: '2026-03-01T09:00:00Z',
      };
      const mockRecords = [
        { student_id: 'legacy-1', class_date: '2026-03-15' },
        { student_id: 'legacy-1', class_date: '2026-03-05' },
      ];

      const normalized = normalizeStudent(legacyStudent, mockRecords);
      assert.strictEqual(normalized.current_term_number, 1);
      assert.strictEqual(normalized.first_enrolled_date, '2026-03-05'); // 첫 수업일 기준 추론
      assert.strictEqual(normalized.status, 'active');
      assert.strictEqual(Array.isArray(normalized.terms), true);
      assert.strictEqual(normalized.terms.length, 1);
      assert.strictEqual(normalized.terms[0].term_number, 1);
      assert.strictEqual(normalized.terms[0].start_date, '2026-03-05');
    });

    it('모바일 백업 JSON 1:1 완벽 왕복(Round-Trip) 가져오기 및 내보내기 검증', async () => {
      const mobileBackupSample = {
        students: [
          {
            id: 'stu-001',
            name: '김모바일',
            phone: '010-1111-2222',
            status: 'active',
            terms: [{ term_number: 1, start_date: '2026-09-01', status: 'active' }],
          },
        ],
        records: [
          {
            id: 'rec-001',
            student_id: 'stu-001',
            class_date: '2026-09-02',
            class_time: '14:00',
            content: '모바일 연동 수업 테스트',
          },
        ],
        weeklyPlans: {
          '2026-09-01': {
            scheduleItems: [
              { date: '2026-09-02', time: '14:00', studentId: 'stu-001' },
            ],
          },
        },
      };

      // 1. 가져오기
      await Database.importAllData(mobileBackupSample);

      // 2. 개별 조회 검증
      const loadedStudents = await Database.getAllStudents();
      assert.strictEqual(loadedStudents.length, 1);
      assert.strictEqual(loadedStudents[0].name, '김모바일');

      const loadedRecords = await Database.getAllRecords();
      assert.strictEqual(loadedRecords.length, 1);
      assert.strictEqual(loadedRecords[0].content, '모바일 연동 수업 테스트');

      // 3. 내보내기 검증
      const exportedJsonStr = await Database.exportAllData();
      const parsedExport = JSON.parse(exportedJsonStr);
      assert.strictEqual(parsedExport.students.length, 1);
      assert.strictEqual(parsedExport.students[0].id, 'stu-001');
      assert.strictEqual(parsedExport.records.length, 1);
      assert.strictEqual(parsedExport.records[0].id, 'rec-001');
      assert.ok(parsedExport.timestamp, '타임스탬프 필드 포함 여부');
    });

    it('학생 삭제 시 하위 일지도 함께 삭제되는 Cascade Delete를 보장해야 한다', async () => {
      const testData = {
        students: [
          { id: 'target-stu', name: '삭제대상학생', terms: [{ term_number: 1, start_date: '2026-10-01' }] },
          { id: 'remain-stu', name: '보존학생', terms: [{ term_number: 1, start_date: '2026-10-01' }] },
        ],
        records: [
          { id: 'rec-1', student_id: 'target-stu', class_date: '2026-10-02' },
          { id: 'rec-2', student_id: 'target-stu', class_date: '2026-10-05' },
          { id: 'rec-3', student_id: 'remain-stu', class_date: '2026-10-02' },
        ],
        weeklyPlans: {},
      };

      await Database.importAllData(testData);

      // target-stu 학생 삭제 실행
      await Database.deleteStudent('target-stu');

      // 검증: 학생 목록에서 target-stu 제거 확인
      const remainingStudents = await Database.getAllStudents();
      assert.strictEqual(remainingStudents.length, 1);
      assert.strictEqual(remainingStudents[0].id, 'remain-stu');

      // 검증: records 목록에서 target-stu의 일지 rec-1, rec-2가 Cascade 삭제되고 rec-3만 보존됨을 확인
      const remainingRecords = await Database.getAllRecords();
      assert.strictEqual(remainingRecords.length, 1);
      assert.strictEqual(remainingRecords[0].id, 'rec-3');
      assert.strictEqual(remainingRecords[0].student_id, 'remain-stu');
    });

    it('desktopSettings(교사 프로필·테마)를 백업·복원하고 미포함 모바일 JSON도 안전하게 처리해야 한다', async () => {
      saveTeacherProfile({ teacherName: '김선생', orgName: '행복교실' });
      global.localStorage.setItem(THEME_STORAGE_KEY, 'lavender');

      const exported = JSON.parse(await Database.exportAllData());
      assert.deepStrictEqual(exported.desktopSettings, {
        teacherProfile: { teacherName: '김선생', orgName: '행복교실' },
        themeId: 'lavender',
      });

      global.localStorage.clear();
      await Database.importAllData(exported);
      assert.deepStrictEqual(getTeacherProfile(), { teacherName: '김선생', orgName: '행복교실' });
      assert.strictEqual(getStoredTheme(), 'lavender');

      // desktopSettings가 없는 모바일 백업 JSON 복원 시에도 기존 설정/동작이 깨지지 않아야 함
      const mobileOnlyPayload = {
        students: [{ id: 'm1', name: '이모바일', terms: [{ term_number: 1, start_date: '2026-10-01' }] }],
        records: [],
        weeklyPlans: {},
      };
      await Database.importAllData(mobileOnlyPayload, { mode: 'replace' });
      assert.strictEqual((await Database.getAllStudents()).length, 1);
      assert.strictEqual(global.localStorage.getItem(TEACHER_PROFILE_KEY) !== null, true);
    });
  });

  describe('4. 구글 OAuth 토큰 갱신 및 401 자동 재시도 무결성 (GoogleDriveService)', () => {
    const GOOGLE_AUTH_KEY = '@mydiary:google_auth';

    beforeEach(() => {
      global.localStorage.clear();
    });

    it('일시적 네트워크 오류로 토큰 갱신 실패 시 refreshToken을 삭제하지 않고 보존해야 한다', async () => {
      const savedAuth = {
        accessToken: 'expired_access_token',
        refreshToken: 'valid_refresh_token',
        expiresIn: 3600,
        savedAt: new Date(Date.now() - 7200 * 1000).toISOString(),
        isMock: false,
      };
      global.localStorage.setItem(GOOGLE_AUTH_KEY, JSON.stringify(savedAuth));

      const createMockDesktopBridge = (overrides = {}) => ({
        ...createWebFallbackBridge(),
        runtime: 'tauri',
        isDesktop: true,
        platform: 'win32',
        ...overrides,
      });

      setDesktopBridgeForTest(
        createMockDesktopBridge({
          googleLogin: async () => ({ success: false }),
          googleRefresh: async () => ({
            success: false,
            errorCode: 'network_error',
            error: 'fetch failed',
          }),
        })
      );

      try {
        await assert.rejects(
          () => GoogleDriveService.getValidAccessToken(),
          (err) => err.isTransient === true && err.errorCode === 'network_error'
        );

        const persisted = JSON.parse(global.localStorage.getItem(GOOGLE_AUTH_KEY));
        assert.strictEqual(persisted.refreshToken, 'valid_refresh_token');
        assert.strictEqual(GoogleDriveService.getAuthState().isLoggedIn, true);
      } finally {
        setDesktopBridgeForTest(null);
      }
    });

    it('영구 토큰 만료(invalid_grant) 시 인증 상태를 정리하고 requiresReauth 에러를 반환해야 한다', async () => {
      const savedAuth = {
        accessToken: 'expired_access_token',
        refreshToken: 'revoked_refresh_token',
        expiresIn: 3600,
        savedAt: new Date(Date.now() - 7200 * 1000).toISOString(),
        isMock: false,
      };
      global.localStorage.setItem(GOOGLE_AUTH_KEY, JSON.stringify(savedAuth));

      setDesktopBridgeForTest({
        ...createWebFallbackBridge(),
        runtime: 'tauri',
        isDesktop: true,
        platform: 'win32',
        googleLogin: async () => ({ success: false }),
        googleRefresh: async () => ({
          success: false,
          errorCode: 'invalid_grant',
          error: 'Token has been expired or revoked.',
        }),
      });

      try {
        await assert.rejects(
          () => GoogleDriveService.getValidAccessToken(),
          (err) => err.requiresReauth === true && err.errorCode === 'invalid_grant'
        );

        assert.strictEqual(global.localStorage.getItem(GOOGLE_AUTH_KEY), null);
        assert.strictEqual(GoogleDriveService.getAuthState().isLoggedIn, false);
      } finally {
        setDesktopBridgeForTest(null);
      }
    });

    it('토큰 갱신 성공 시 새 accessToken과 회전 발급된 새 refreshToken을 함께 저장해야 한다', async () => {
      const savedAuth = {
        accessToken: 'old_access_token',
        refreshToken: 'old_refresh_token',
        expiresIn: 3600,
        savedAt: new Date(Date.now() - 7200 * 1000).toISOString(),
        isMock: false,
      };
      global.localStorage.setItem(GOOGLE_AUTH_KEY, JSON.stringify(savedAuth));

      setDesktopBridgeForTest({
        ...createWebFallbackBridge(),
        runtime: 'tauri',
        isDesktop: true,
        platform: 'win32',
        googleLogin: async () => ({ success: false }),
        googleRefresh: async () => ({
          success: true,
          accessToken: 'new_access_token',
          refreshToken: 'rotated_refresh_token',
          expiresIn: 3600,
        }),
      });

      try {
        const token = await GoogleDriveService.getValidAccessToken();
        assert.strictEqual(token, 'new_access_token');

        const persisted = JSON.parse(global.localStorage.getItem(GOOGLE_AUTH_KEY));
        assert.strictEqual(persisted.accessToken, 'new_access_token');
        assert.strictEqual(persisted.refreshToken, 'rotated_refresh_token');
      } finally {
        setDesktopBridgeForTest(null);
      }
    });

    it('Drive API가 401을 반환하면 토큰을 강제 갱신한 뒤 1회 자동 재시도하여 복구해야 한다', async () => {
      const savedAuth = {
        accessToken: 'stale_access_token',
        refreshToken: 'valid_refresh_token',
        expiresIn: 3600,
        savedAt: new Date().toISOString(),
        isMock: false,
      };
      global.localStorage.setItem(GOOGLE_AUTH_KEY, JSON.stringify(savedAuth));

      const prevFetch = global.fetch;
      let refreshCalls = 0;
      let searchCalls = 0;

      setDesktopBridgeForTest({
        ...createWebFallbackBridge(),
        runtime: 'tauri',
        isDesktop: true,
        platform: 'win32',
        googleLogin: async () => ({ success: false }),
        googleRefresh: async () => {
          refreshCalls++;
          return {
            success: true,
            accessToken: 'refreshed_access_token',
            expiresIn: 3600,
          };
        },
      });

      global.fetch = async (url, opts = {}) => {
        if (String(url).includes('/drive/v3/files?')) {
          searchCalls++;
          if (searchCalls === 1) {
            assert.strictEqual(opts.headers?.Authorization, 'Bearer stale_access_token');
            return {
              status: 401,
              ok: false,
              json: async () => ({ error: { code: 401, message: 'Invalid Credentials' } }),
            };
          }
          assert.strictEqual(opts.headers?.Authorization, 'Bearer refreshed_access_token');
          return {
            status: 200,
            ok: true,
            json: async () => ({ files: [{ id: 'file-1', name: 'mydiary_backup.json' }] }),
          };
        }

        if (String(url).includes('/drive/v3/files/file-1?alt=media')) {
          assert.strictEqual(opts.headers?.Authorization, 'Bearer refreshed_access_token');
          return {
            status: 200,
            ok: true,
            text: async () =>
              JSON.stringify({
                students: [{ id: 's1', name: '김테스트' }],
                records: [],
                weeklyPlans: {},
                timestamp: '2026-12-04T00:00:00.000Z',
              }),
          };
        }

        throw new Error(`Unexpected fetch URL: ${url}`);
      };

      try {
        const result = await GoogleDriveService.downloadCloudBackup();
        assert.strictEqual(result.success, true);
        assert.strictEqual(result.studentsCount, 1);
        assert.strictEqual(refreshCalls, 1);
        assert.strictEqual(searchCalls, 2);
        assert.strictEqual(GoogleDriveService.getAuthState().accessToken, 'refreshed_access_token');
      } finally {
        setDesktopBridgeForTest(null);
        global.fetch = prevFetch;
      }
    });

    it('Tauri Rust Drive 커맨드(driveDownloadBackup/driveUploadBackup) 위임 및 401 재시도가 정상 동작해야 한다', async () => {
      const savedAuth = {
        accessToken: 'stale_tauri_token',
        refreshToken: 'valid_tauri_refresh',
        expiresIn: 3600,
        savedAt: new Date().toISOString(),
        isMock: false,
      };
      global.localStorage.setItem(GOOGLE_AUTH_KEY, JSON.stringify(savedAuth));

      let downloadCalls = 0;
      let uploadCalls = 0;

      setDesktopBridgeForTest({
        ...createWebFallbackBridge(),
        runtime: 'tauri',
        isDesktop: true,
        platform: 'win32',
        googleLogin: async () => ({ success: false }),
        googleRefresh: async () => ({
          success: true,
          accessToken: 'refreshed_tauri_token',
          expiresIn: 3600,
        }),
        driveDownloadBackup: async (token) => {
          downloadCalls++;
          if (downloadCalls === 1) {
            assert.strictEqual(token, 'stale_tauri_token');
            return { success: false, status: 401, errorCode: 'unauthorized', error: '401' };
          }
          assert.strictEqual(token, 'refreshed_tauri_token');
          return {
            success: true,
            fileInfo: { id: 'rust-file-1', name: 'mydiary_backup.json' },
            content: JSON.stringify({
              students: [{ id: 't1', name: '박타우리' }],
              records: [],
              weeklyPlans: {},
              timestamp: '2026-12-14T12:00:00.000Z',
            }),
          };
        },
        driveUploadBackup: async (token, backupJson) => {
          uploadCalls++;
          assert.strictEqual(token, 'refreshed_tauri_token');
          const parsed = JSON.parse(backupJson);
          assert.strictEqual(parsed.students[0].name, '박타우리');
          return { success: true, fileId: 'rust-file-1', name: 'mydiary_backup.json' };
        },
      });

      try {
        const dlRes = await GoogleDriveService.downloadCloudBackup();
        assert.strictEqual(dlRes.success, true);
        assert.strictEqual(dlRes.studentsCount, 1);
        assert.strictEqual(downloadCalls, 2);

        const upRes = await GoogleDriveService.uploadCloudBackup();
        assert.strictEqual(upRes.success, true);
        assert.strictEqual(upRes.fileId, 'rust-file-1');
        assert.strictEqual(uploadCalls, 1);
      } finally {
        setDesktopBridgeForTest(null);
      }
    });
  });

  describe('5. 테마 프리셋 및 시스템 다크모드 해석 무결성 (theme)', () => {
    it('THEME_PRESETS에 기본 5종과 system 프리셋 총 6종이 모두 포함되어야 한다', () => {
      const ids = THEME_PRESETS.map((t) => t.id);
      assert.deepStrictEqual(ids, ['ocean', 'sage', 'lavender', 'sunset', 'dark', 'system']);
    });

    it('resolveEffectiveTheme가 OS 다크모드 여부와 폴백 테마를 정확히 해석해야 한다', () => {
      const prevMatchMedia = global.window.matchMedia;
      try {
        global.window.matchMedia = () => ({ matches: true });
        assert.strictEqual(resolveEffectiveTheme('system'), 'dark');

        global.window.matchMedia = () => ({ matches: false });
        assert.strictEqual(resolveEffectiveTheme('system'), 'ocean');

        assert.strictEqual(resolveEffectiveTheme('lavender'), 'lavender');
        assert.strictEqual(resolveEffectiveTheme('unknown-theme'), 'ocean');
      } finally {
        global.window.matchMedia = prevMatchMedia;
      }
    });
  });

  describe('6. 한글 IME 조합 판별 및 DesktopBridge DI (imeUtils & desktopBridge)', () => {
    it('isImeComposing이 조합 중 이벤트(isComposing, nativeEvent, keyCode 229)를 정확히 판별해야 한다', () => {
      assert.strictEqual(isImeComposing({ isComposing: true }), true);
      assert.strictEqual(isImeComposing({ nativeEvent: { isComposing: true } }), true);
      assert.strictEqual(isImeComposing({ keyCode: 229 }), true);
      assert.strictEqual(isImeComposing({ isComposing: false, keyCode: 13 }), false);
    });

    it('기본 웹 폴백 브릿지는 isDesktop=false를 반환해야 한다', () => {
      setDesktopBridgeForTest(null);
      const bridge = getDesktopBridge();
      assert.strictEqual(bridge.isDesktop, false);
      assert.strictEqual(bridge.runtime, 'web');
    });

    it('공유 DTO 스키마 fixture(tests/fixtures/bridge_dto.json)가 camelCase 계약을 준수해야 한다', () => {
      const fixturePath = path.resolve(__dirname, '../tests/fixtures/bridge_dto.json');
      const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
      assert.strictEqual(fixture.saveFileResult.success, true);
      assert.strictEqual(typeof fixture.saveFileResult.filePath, 'string');
      assert.strictEqual(fixture.googleAuthResult.user.id, 'mock_teacher_01');
      assert.strictEqual(fixture.driveDownloadResult.fileInfo.name, 'mydiary_backup.json');
      assert.strictEqual(fixture.driveUploadResult.fileId, 'drive_file_1');
      assert.strictEqual(fixture.legacyElectronDataInfo.found, false);
    });
  });
});
