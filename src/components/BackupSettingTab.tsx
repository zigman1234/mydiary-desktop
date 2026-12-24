import React, { useState, useEffect, useRef } from 'react';
import { Database } from '../database/Database';
import { GoogleDriveService } from '../services/GoogleDriveService';
import {
  HardDrive,
  Download,
  Upload,
  Database as DbIcon,
  Users,
  BookOpen,
  Calendar,
  CheckCircle,
  AlertTriangle,
  Info,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  LogIn,
  RefreshCw,
  Sparkles,
  RotateCcw,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { showToast, showConfirm, focusAppWindow } from '../utils/dialog';
import type {
  AuthError,
  GoogleAuthState,
  ImportMode,
  RollbackSnapshot,
} from '../types/domain';

type ProcessingAction = 'login' | 'download' | 'upload' | 'import' | 'seed' | 'repair' | 'rollback' | null;

interface StatusMessage {
  type: 'info' | 'success' | 'error';
  text: string;
}

const getErrorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

const asAuthError = (err: unknown): Partial<AuthError> =>
  err && typeof err === 'object' ? (err as Partial<AuthError>) : {};

const isConfigKeyError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const authErr = err as Partial<AuthError>;
  if (
    authErr.errorCode &&
    ['missing_config', 'invalid_client', 'unauthorized_client'].includes(authErr.errorCode)
  ) {
    return true;
  }
  const msg = String(authErr.message || '');
  return msg.includes('.env') || msg.includes('GOOGLE_CLIENT') || msg.includes('플레이스홀더');
};

export const BackupSettingTab: React.FC = () => {
  const [stats, setStats] = useState({
    studentsCount: 0,
    recordsCount: 0,
    plansCount: 0,
  });

  const [auth, setAuth] = useState<GoogleAuthState>({
    isLoggedIn: false,
    user: null,
    accessToken: null,
    isMock: false,
  });

  const [processingAction, setProcessingAction] = useState<ProcessingAction>(null);
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null);
  const [restoreMode, setRestoreMode] = useState<ImportMode>('merge');
  const [rollbackSnapshot, setRollbackSnapshot] = useState<RollbackSnapshot | null>(null);
  const [, setLastLoginError] = useState<string | null>(null);
  const [showRecoveryTools, setShowRecoveryTools] = useState(false);
  const loginInProgressRef = useRef(false);

  const isBusy = !!processingAction;
  const isMock = auth.isMock || GoogleDriveService.isMockMode();

  const loadStats = async () => {
    try {
      const students = await Database.getAllStudents();
      const records = await Database.getAllRecords();
      const plansMap = await Database.getAllWeeklyPlansMap();
      setStats({
        studentsCount: students.length,
        recordsCount: records.length,
        plansCount: Object.keys(plansMap).length,
      });

      const snap = await GoogleDriveService.getRollbackInfo();
      setRollbackSnapshot(snap);
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  };

  const checkAuth = () => {
    const currentAuth = GoogleDriveService.getAuthState();
    setAuth(currentAuth);
  };

  useEffect(() => {
    loadStats();
    checkAuth();
    return () => {
      if (loginInProgressRef.current) {
        GoogleDriveService.cancelSignIn();
      }
    };
  }, []);

  // 1. 구글 로그인
  const handleGoogleLogin = async () => {
    loginInProgressRef.current = true;
    setProcessingAction('login');
    setShowRecoveryTools(false);
    setLastLoginError(null);
    setStatusMessage({ type: 'info', text: '웹 브라우저에서 구글 로그인을 진행하는 중입니다...' });
    try {
      const authData = await GoogleDriveService.signIn();
      setAuth({
        isLoggedIn: true,
        user: authData.user || null,
        accessToken: authData.accessToken || null,
        isMock: !!authData.isMock,
      });
      const modeText = authData.isMock ? ' (Mock 개발 모드)' : '';
      setStatusMessage({ type: 'success', text: `구글 드라이브 계정(${authData.user?.email || '인증됨'})${modeText}이 연결되었습니다.` });
      showToast(`구글 드라이브 계정이 연결되었습니다.${modeText}`, 'success');
      setLastLoginError(null);
      setShowRecoveryTools(false);
    } catch (err) {
      const authErr = asAuthError(err);
      const errMsg = getErrorMessage(err);
      if (authErr.canceled || authErr.errorCode === 'access_denied' || authErr.errorCode === 'user_canceled') {
        setStatusMessage({ type: 'info', text: '구글 로그인이 취소되었습니다.' });
        showToast('구글 로그인이 취소되었습니다.', 'info');
        setLastLoginError(null);
        setShowRecoveryTools(false);
      } else if (authErr.errorCode === 'timeout') {
        const timeoutMsg = '구글 로그인 대기 시간이 초과되었습니다. 브라우저에서 [계속] 버튼을 눌러 인증을 완료해 주세요.';
        setLastLoginError(timeoutMsg);
        setShowRecoveryTools(false);
        setStatusMessage({ type: 'error', text: timeoutMsg });
        showToast(timeoutMsg, 'error');
      } else {
        console.error('Login failed:', err);
        setLastLoginError(errMsg);
        setShowRecoveryTools(isConfigKeyError(err));
        setStatusMessage({ type: 'error', text: `구글 로그인 실패: ${errMsg}` });
        showToast(`구글 로그인 실패: ${errMsg}`, 'error');
      }
    } finally {
      loginInProgressRef.current = false;
      setProcessingAction(null);
    }
  };

  // 1-0-a. 진행 중인 구글 로그인 대기 취소
  const handleCancelGoogleLogin = async () => {
    await GoogleDriveService.cancelSignIn();
  };

  // 1-0. 인증 오류 자가 복구 & 재연결
  const handleAutoRepairAndRetry = async () => {
    setProcessingAction('repair');
    setStatusMessage({ type: 'info', text: '인증 키를 자동 복구하고 최신 설정을 동기화하는 중입니다...' });
    try {
      const repairRes = await GoogleDriveService.repairGoogleAuth();
      if (repairRes.success) {
        showToast('인증 키가 정상 복구되었습니다. 다시 로그인을 시도합니다.', 'success');
        setLastLoginError(null);
        await handleGoogleLogin();
      } else {
        throw new Error(repairRes.error || '자동 복구에 실패했습니다.');
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setStatusMessage({ type: 'error', text: `복구 실패: ${msg}` });
      showToast(`복구 실패: ${msg}`, 'error');
    } finally {
      setProcessingAction(null);
    }
  };

  // 1-0-1. 앱 원클릭 재시작
  const handleRestartApp = () => {
    showConfirm({
      title: '애플리케이션 재시작',
      message: '최신 환경 설정(.env)을 완전히 적용하기 위해 MyDiary 앱을 지금 재시작하시겠습니까?',
      type: 'primary',
      confirmText: '앱 재시작',
      cancelText: '취소',
      onConfirm: async () => {
        await GoogleDriveService.restartApp();
      },
    });
  };

  // 1-0-2. 가상(Mock) 모드로 즉시 전환
  const handleForceMockMode = async () => {
    setProcessingAction('login');
    setStatusMessage({ type: 'info', text: '가상(Mock) 개발 모드로 즉시 전환하여 로그인합니다...' });
    try {
      await GoogleDriveService.seedMockData();
      await loadStats();
      setAuth({
        isLoggedIn: true,
        user: { name: '홍길동 선생님 (Mock)', email: 'teacher.mock@mydiary.test' },
        accessToken: 'mock_token',
        isMock: true,
      });
      setLastLoginError(null);
      setStatusMessage({ type: 'success', text: '가상(Mock) 개발 모드로 연결되었습니다.' });
      showToast('가상(Mock) 모드로 전환되었습니다. 모든 기능을 테스트할 수 있습니다.', 'success');
    } catch (err) {
      setStatusMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setProcessingAction(null);
    }
  };

  // 1-1. 개발자/공동협업자용 테스트 샘플 데이터 자동 생성 (Seeder)
  const handleSeedMockData = () => {
    showConfirm({
      title: '테스트용 샘플 데이터 생성',
      message: '공동개발 및 빠른 기능 테스트를 위해 샘플 학생(4명), 일지 기록(4건), 주간 계획 및 가상 클라우드 백업 데이터를 자동으로 생성하시겠습니까?\n\n※ 기존 로컬 데이터가 샘플 데이터로 갱신됩니다.',
      type: 'primary',
      confirmText: '샘플 데이터 생성',
      cancelText: '취소',
      onConfirm: async () => {
        setProcessingAction('seed');
        setStatusMessage({ type: 'info', text: '테스트용 샘플 데이터 및 가상 클라우드 백업을 생성하는 중입니다...' });
        try {
          const res = await GoogleDriveService.seedMockData();
          await loadStats();
          setStatusMessage({
            type: 'success',
            text: `샘플 데이터 생성 완료: 학생 ${res.studentsCount}명, 일지 ${res.recordsCount}건, 주간계획 ${res.plansCount}건 및 가상 클라우드 백업이 준비되었습니다.`,
          });
          showToast('테스트용 샘플 데이터 및 가상 클라우드 백업이 생성되었습니다.', 'success');
        } catch (err) {
          console.error('Seed mock data failed:', err);
          const msg = getErrorMessage(err);
          setStatusMessage({ type: 'error', text: `샘플 데이터 생성 실패: ${msg}` });
          showToast(`샘플 데이터 생성 실패: ${msg}`, 'error');
        } finally {
          setProcessingAction(null);
        }
      },
    });
  };

  // 2. 구글 로그아웃 (인앱 모달 적용)
  const handleGoogleLogout = () => {
    showConfirm({
      title: '구글 계정 연동 해제',
      message: '구글 드라이브 계정 연동을 해제하시겠습니까?\n해제 시 클라우드 동기화가 중단됩니다.',
      type: 'warning',
      confirmText: '연동 해제',
      cancelText: '취소',
      onConfirm: async () => {
        await GoogleDriveService.signOut();
        setAuth({ isLoggedIn: false, user: null, accessToken: null, isMock: false });
        setStatusMessage({ type: 'info', text: '구글 드라이브 연결이 해제되었습니다.' });
        showToast('구글 드라이브 연결이 해제되었습니다.', 'info');
        focusAppWindow();
      },
    });
  };

  // 롤백(직전 복원 취소) 핸들러
  const handleRollback = () => {
    if (!rollbackSnapshot) return;
    const timeStr = rollbackSnapshot.snapshotCreatedAt
      ? rollbackSnapshot.snapshotCreatedAt.replace('T', ' ').slice(0, 19)
      : '';
    showConfirm({
      title: '직전 복원 실행 취소 (스냅샷 롤백)',
      message: `복원 직전에 자동으로 보관된 안전 스냅샷(${timeStr})으로 모든 데이터를 되돌리시겠습니까?\n\n※ 롤백 대상: 학생 ${rollbackSnapshot.studentsCount}명, 수업 일지 ${rollbackSnapshot.recordsCount}건, 주간 계획 ${rollbackSnapshot.plansCount}주차`,
      type: 'warning',
      confirmText: '이전 상태로 롤백',
      cancelText: '취소',
      onConfirm: async () => {
        setProcessingAction('rollback');
        setStatusMessage({ type: 'info', text: '이전 안전 스냅샷으로 데이터를 롤백 복구하는 중입니다...' });
        try {
          const res = await GoogleDriveService.rollbackLastRestore();
          await loadStats();
          setStatusMessage({
            type: 'success',
            text: `롤백 성공: 복원 직전 상태로 복구되었습니다. (학생 ${res.studentsCount}명, 일지 ${res.recordsCount}건)`,
          });
          showToast('복원 직전 안전 상태로 성공적으로 롤백되었습니다.', 'success');
        } catch (err) {
          console.error('Rollback failed:', err);
          const msg = getErrorMessage(err);
          setStatusMessage({ type: 'error', text: `롤백 실패: ${msg}` });
          showToast(`롤백 실패: ${msg}`, 'error');
        } finally {
          setProcessingAction(null);
        }
      },
    });
  };

  // 3. 스마트폰 구글 드라이브 백업 가져와 복원 (인앱 모달 및 토스트 적용)
  const handleDownloadCloudBackup = () => {
    showConfirm({
      title: '스마트폰 백업 데이터 복원',
      message: `구글 드라이브(스마트폰 백업)에서 데이터를 다운로드하여 현재 데스크톱에 복원하시겠습니까?\n\n선택된 복원 모드: [${restoreMode === 'merge' ? '스마트 병합 (권장)' : '전체 덮어쓰기'}]\n※ 복원 직전 안전 롤백 스냅샷이 자동 생성됩니다.`,
      type: 'primary',
      confirmText: '복원 실행',
      cancelText: '취소',
      onConfirm: async () => {
        setProcessingAction('download');
        setStatusMessage({ type: 'info', text: '구글 드라이브(appDataFolder)에서 백업 파일을 탐색하고 다운로드하는 중입니다...' });

        try {
          const result = await GoogleDriveService.downloadCloudBackup({ mode: restoreMode });
          setStatusMessage({
            type: 'success',
            text: `성공적으로 복원되었습니다! (학생 ${result.studentsCount}명, 수업 일지 ${result.recordsCount}건, 주간 계획 ${result.plansCount}주차)`,
          });
          await loadStats();
          showToast(`스마트폰 백업 복원 성공 (학생 ${result.studentsCount}명, 일지 ${result.recordsCount}건)`, 'success');
        } catch (err) {
          console.error('Restore error:', err);
          checkAuth();
          setShowRecoveryTools(isConfigKeyError(err));
          const msg = getErrorMessage(err);
          setStatusMessage({ type: 'error', text: msg });
          showToast(`클라우드 복원 실패: ${msg}`, 'error');
        } finally {
          setProcessingAction(null);
        }
      },
    });
  };

  // 4. 현재 데스크톱 데이터를 구글 드라이브에 백업 (인앱 모달 및 토스트 적용)
  const handleUploadCloudBackup = () => {
    showConfirm({
      title: '구글 드라이브 클라우드 백업',
      message: '현재 데스크톱에 등록된 모든 데이터를 구글 드라이브(appDataFolder)에 백업하시겠습니까?\n\n※ 스마트폰 MyDiary 앱에서도 이 백업 데이터를 복원할 수 있습니다.',
      type: 'primary',
      confirmText: '백업 저장',
      cancelText: '취소',
      onConfirm: async () => {
        setProcessingAction('upload');
        setStatusMessage({ type: 'info', text: '구글 드라이브로 백업 데이터를 업로드하는 중입니다...' });

        try {
          await GoogleDriveService.uploadCloudBackup();
          setStatusMessage({
            type: 'success',
            text: '현재 데스크톱 데이터가 구글 드라이브(mydiary_backup.json)에 안전하게 백업되었습니다.',
          });
          showToast('구글 드라이브 백업이 성공적으로 완료되었습니다.', 'success');
        } catch (err) {
          console.error('Upload error:', err);
          checkAuth();
          setShowRecoveryTools(isConfigKeyError(err));
          const msg = getErrorMessage(err);
          setStatusMessage({ type: 'error', text: msg });
          showToast(`클라우드 백업 실패: ${msg}`, 'error');
        } finally {
          setProcessingAction(null);
        }
      },
    });
  };

  // 5. PC 로컬 파일 백업
  const handleExportBackup = async () => {
    try {
      const res = await GoogleDriveService.exportLocalBackup();
      if (res && res.success) {
        showToast(res.filePath ? `백업 파일이 저장되었습니다: ${res.filePath}` : '백업 파일이 안전하게 다운로드되었습니다.', 'success');
      }
    } catch (err) {
      showToast(`백업 파일 생성 실패: ${getErrorMessage(err)}`, 'error');
    }
  };

  // 6. PC 로컬 파일 복원 (인앱 모달 적용)
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    showConfirm({
      title: '로컬 백업 파일 불러오기',
      message: `선택한 파일(${file.name})로 복원하시겠습니까?\n\n선택된 복원 모드: [${restoreMode === 'merge' ? '스마트 병합 (권장)' : '전체 덮어쓰기'}]\n※ 복원 직전 안전 롤백 스냅샷이 자동 생성됩니다.`,
      type: 'warning',
      confirmText: '복원 실행',
      cancelText: '취소',
      onConfirm: async () => {
        setProcessingAction('import');
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const content = event.target?.result;
            if (typeof content === 'string' && content) {
              const res = await GoogleDriveService.importLocalBackup(content, { mode: restoreMode });
              await loadStats();
              showToast(`성공적으로 복원되었습니다 (학생 ${res.studentsCount}명, 일지 ${res.recordsCount}건)`, 'success');
            }
          } catch (err) {
            showToast(`백업 복원 실패: ${getErrorMessage(err)}`, 'error');
          } finally {
            setProcessingAction(null);
          }
        };
        reader.readAsText(file);
      },
    });
    e.target.value = '';
  };

  return (
    <div className="tab-container backup-setting-tab">
      <div className="backup-content-max">
        {/* 상단 타이틀 */}
        <div className="section-header-banner">
          <div className="banner-icon-box">
            <HardDrive size={24} color="#ffffff" />
          </div>
          <div>
            <h2>데이터 백업 및 복원</h2>
            <p>스마트폰 MyDiary(구글 드라이브)와의 클라우드 동기화 및 PC 로컬 백업을 관리하세요.</p>
          </div>
        </div>

        {/* 현재 보관 데이터 요약 통계 */}
        <div className="stats-cards-grid">
          <div className="stat-card">
            <div className="stat-icon-wrap blue">
              <Users size={20} />
            </div>
            <div className="stat-info">
              <span className="stat-label">등록된 학생 수</span>
              <strong className="stat-val">{stats.studentsCount}명</strong>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrap green">
              <BookOpen size={20} />
            </div>
            <div className="stat-info">
              <span className="stat-label">작성된 수업 일지</span>
              <strong className="stat-val">{stats.recordsCount}건</strong>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrap purple">
              <Calendar size={20} />
            </div>
            <div className="stat-info">
              <span className="stat-label">관리 중인 주간 계획</span>
              <strong className="stat-val">{stats.plansCount}주차</strong>
            </div>
          </div>
        </div>

        {/* 상태/진행 안내 메시지 배너 */}
        {statusMessage && (
          <div className={`sync-status-banner ${statusMessage.type}`} role="status" aria-live="polite">
            {statusMessage.type === 'success' && <CheckCircle size={18} className="text-success" />}
            {statusMessage.type === 'error' && <AlertTriangle size={18} className="text-danger" />}
            {statusMessage.type === 'info' && <Info size={18} className="text-primary" />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* 인증 키 설정 오류 발생 시 원클릭 자동 복구 도구 패널 */}
        {showRecoveryTools && (
          <div className="auth-recovery-box">
            <div className="auth-recovery-header">
              <Wrench size={20} className="text-warning flex-shrink-0" />
              <div>
                <strong>인증 오류 원클릭 자동 복구 도구</strong>
                <p>설치된 앱의 키가 올바르지 않거나 변경되었을 때, 아래 버튼으로 터미널 없이 즉시 복구할 수 있습니다.</p>
              </div>
            </div>
            <div className="auth-recovery-btn-group">
              <button
                type="button"
                className="btn-recovery-primary"
                onClick={handleAutoRepairAndRetry}
                disabled={isBusy}
                title="유효한 .env 키를 감지하여 패키지 리소스로 동기화하고 즉시 다시 로그인합니다."
              >
                <RotateCcw size={14} /> 원클릭 자동 복구 & 재연결
              </button>
              <button
                type="button"
                className="btn-recovery-secondary"
                onClick={handleRestartApp}
                disabled={isBusy}
                title="터미널 없이 앱 프로세스를 완전히 자체 재기동합니다."
              >
                <RefreshCw size={14} /> 앱 원클릭 재시작
              </button>
              <button
                type="button"
                className="btn-recovery-secondary"
                onClick={handleForceMockMode}
                disabled={isBusy}
                title="GCP 키 문제 해결 전까지 임시로 Mock 계정으로 즉시 전환하여 작업합니다."
              >
                <Sparkles size={14} /> Mock 모드로 전환
              </button>
            </div>
          </div>
        )}

        {/* 복원 옵션 정책 및 안전 롤백 스냅샷 컨트롤러 */}
        <div className="restore-policy-card">
          <div className="restore-policy-left">
            <div className="restore-policy-title">
              <ShieldCheck size={18} className="text-primary" />
              <span>복원 시 데이터 반영 방식</span>
            </div>
            <div className="restore-mode-toggle-group">
              <button
                type="button"
                aria-pressed={restoreMode === 'merge'}
                className={`restore-mode-btn ${restoreMode === 'merge' ? 'active' : ''}`}
                onClick={() => setRestoreMode('merge')}
              >
                <Sparkles size={14} />
                <span>스마트 병합 (Merge 권장)</span>
              </button>
              <button
                type="button"
                aria-pressed={restoreMode === 'replace'}
                className={`restore-mode-btn ${restoreMode === 'replace' ? 'active' : ''}`}
                onClick={() => setRestoreMode('replace')}
              >
                <AlertTriangle size={14} />
                <span>전체 덮어쓰기 (Replace)</span>
              </button>
            </div>
            <p className="restore-policy-desc">
              {restoreMode === 'merge'
                ? '기존에 작성된 데스크톱 일지와 학생 데이터를 안전하게 보존하면서 백업 파일의 최신 기록을 지능적으로 합칩니다.'
                : '현재 데스크톱 데이터를 모두 비우고 선택한 백업 파일의 상태로 완전히 교체합니다.'}
            </p>
          </div>

          {rollbackSnapshot && (
            <div className="restore-rollback-action">
              <div className="rollback-meta">
                <span className="rollback-tag">
                  <ShieldCheck size={13} /> 안전 롤백 스냅샷 보관 중
                </span>
                <span className="rollback-time">
                  {rollbackSnapshot.snapshotCreatedAt ? rollbackSnapshot.snapshotCreatedAt.replace('T', ' ').slice(0, 19) : ''}
                </span>
              </div>
              <button
                type="button"
                className="btn-warning sm btn-rollback"
                onClick={handleRollback}
                disabled={isBusy}
                title="직전 복원 실행 이전의 안전 상태로 데이터를 즉시 되돌립니다."
              >
                {processingAction === 'rollback' ? (
                  <>
                    <RefreshCw size={13} className="spin-icon" /> 롤백 진행 중...
                  </>
                ) : (
                  <>
                    <RotateCcw size={13} /> 직전 복원 실행 취소(롤백)
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* 구글 드라이브(스마트폰 연동) 클라우드 동기화 카드 */}
        <div className="cloud-sync-card">
          <div className="cloud-card-header">
            <div className="cloud-title-group">
              <div className="cloud-icon-badge">
                <Cloud size={20} color="#0284c7" />
              </div>
              <div>
                <div className="cloud-title-with-badge">
                  <h3>구글 드라이브 클라우드 연동 (스마트폰 MyDiary 동기화)</h3>
                  {isMock && (
                    <span className="mock-badge" title="GCP 키 없이 가상 구글 드라이브(로컬 스토리지)로 동작 중입니다.">
                      <Wrench size={12} /> Mock 개발 모드
                    </span>
                  )}
                </div>
                <p className="cloud-subtitle">
                  스마트폰 앱과 동일한 구글 계정으로 로그인하여 <strong>appDataFolder</strong>에 보관된 백업을 즉시 가져오거나 올립니다.
                  {isMock && <span className="mock-sub-info"> (GCP 키 없이 로컬 가상 스토리지로 안전하게 동작 중)</span>}
                </p>
              </div>
            </div>

            {auth.isLoggedIn ? (
              <div className="cloud-user-box">
                {auth.user?.photo ? (
                  <img src={auth.user.photo} alt="User Avatar" className="cloud-user-avatar" />
                ) : (
                  <div className="cloud-user-avatar-placeholder">
                    {auth.user?.name ? auth.user.name.charAt(0) : 'U'}
                  </div>
                )}
                <div className="cloud-user-meta">
                  <span className="cloud-user-name">{auth.user?.name || '구글 사용자'}</span>
                  <span className="cloud-user-email">{auth.user?.email || '연결됨'}</span>
                </div>
                <button
                  className="btn-outline-sm btn-logout"
                  onClick={handleGoogleLogout}
                  disabled={isBusy}
                  title="구글 계정 연동 해제"
                >
                  <LogOut size={14} /> 해제
                </button>
              </div>
            ) : processingAction === 'login' ? (
              <div className="cloud-login-action-group">
                <button className="btn-google-login" disabled>
                  <RefreshCw size={16} className="spin-icon" /> 인증 대기 중...
                </button>
                <button
                  type="button"
                  className="btn-google-cancel"
                  onClick={handleCancelGoogleLogin}
                  title="진행 중인 구글 로그인 대기를 즉시 취소합니다."
                >
                  <X size={15} /> 취소
                </button>
              </div>
            ) : (
              <button
                className="btn-google-login"
                onClick={handleGoogleLogin}
                disabled={isBusy}
              >
                <LogIn size={16} /> 구글 드라이브 연결 및 로그인
              </button>
            )}
          </div>

          {auth.isLoggedIn ? (
            <div className="cloud-actions-grid">
              {/* 클라우드 복원 */}
              <div className="cloud-action-subbox">
                <div className="action-box-title">
                  <CloudDownload size={18} className="text-primary" />
                  <h4>스마트폰 백업 가져와 복원</h4>
                </div>
                <p className="action-box-desc">
                  스마트폰 MyDiary 앱이 구글 드라이브에 올려둔 <strong>mydiary_backup.json</strong>을 다운로드하여 현재 데스크톱에 복원합니다.
                </p>
                <button
                  className="btn-primary"
                  onClick={handleDownloadCloudBackup}
                  disabled={isBusy}
                >
                  {processingAction === 'download' ? (
                    <>
                      <RefreshCw size={16} className="spin-icon" /> 다운로드 중...
                    </>
                  ) : (
                    <>
                      <CloudDownload size={16} /> 스마트폰 백업 복원 실행
                    </>
                  )}
                </button>
              </div>

              {/* 클라우드 백업 */}
              <div className="cloud-action-subbox">
                <div className="action-box-title">
                  <CloudUpload size={18} className="text-success" />
                  <h4>현재 데이터 클라우드 백업</h4>
                </div>
                <p className="action-box-desc">
                  현재 데스크톱의 모든 데이터를 구글 드라이브에 백업하여 스마트폰 MyDiary 앱에서도 복원할 수 있도록 업로드합니다.
                </p>
                <button
                  className="btn-secondary"
                  onClick={handleUploadCloudBackup}
                  disabled={isBusy}
                >
                  {processingAction === 'upload' ? (
                    <>
                      <RefreshCw size={16} className="spin-icon" /> 업로드 중...
                    </>
                  ) : (
                    <>
                      <CloudUpload size={16} /> 구글 드라이브에 백업 저장
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="cloud-login-prompt">
              <p>
                <Info size={15} className="inline-icon text-primary" />
                <span>
                  {processingAction === 'login'
                    ? '웹 브라우저에서 구글 계정을 선택하고 [계속] 버튼을 눌러 인증을 완료해 주세요. 창을 닫았다면 우측 [취소] 버튼을 눌러 바로 다시 시도할 수 있습니다.'
                    : '상단의 [구글 드라이브 연결 및 로그인] 버튼을 누르면 기본 웹 브라우저에서 안전하게 구글 로그인을 진행할 수 있습니다.'}
                </span>
              </p>
            </div>
          )}

          {/* 개발자/협업자용 Mock 도우미 배너 및 원클릭 샘플 데이터 생성 */}
          {isMock && (
            <div className="mock-helper-banner">
              <div className="mock-helper-info">
                <Sparkles size={18} className="text-warning flex-shrink-0" />
                <div>
                  <span className="mock-helper-title">공동개발 및 빠른 테스트를 위한 Mock 환경 안내</span>
                  <p className="mock-helper-desc">
                    GCP 키 발급 없이도 로컬 가상 구글 드라이브로 구글 로그인, 백업 및 복원 기능을 100% 동일하게 검증할 수 있습니다.
                  </p>
                </div>
              </div>
              <button
                className="btn-seed-data"
                onClick={handleSeedMockData}
                disabled={isBusy}
                title="학생 4명, 일지 4건, 주간계획 및 가상 클라우드 백업을 일괄 생성합니다."
              >
                {processingAction === 'seed' ? (
                  <>
                    <RefreshCw size={14} className="spin-icon" /> 데이터 생성 중...
                  </>
                ) : (
                  <>
                    <Sparkles size={14} /> 테스트용 샘플 데이터 생성
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* PC 로컬 백업 / 복원 카드 그리드 */}
        <div className="backup-action-grid">
          {/* 로컬 백업 내보내기 */}
          <div className="action-box-card">
            <div className="action-box-title">
              <Download size={18} className="text-primary" />
              <h3>PC 로컬 백업 파일 생성 (.json)</h3>
            </div>
            <p className="action-box-desc">
              현재 등록된 모든 학생 정보, 수업 일지, 주간 계획을 하나의 안전한 JSON 파일로 컴퓨터에 다운로드합니다.
            </p>
            <button className="btn-primary" onClick={handleExportBackup}>
              <Download size={16} /> 원클릭 백업 파일 저장
            </button>
          </div>

          {/* 로컬 백업 복원하기 */}
          <div className="action-box-card">
            <div className="action-box-title">
              <Upload size={18} className="text-warning" />
              <h3>로컬 백업 파일 불러오기 (.json)</h3>
            </div>
            <p className="action-box-desc">
              이전에 백업해둔 JSON 파일(모바일 MyDiary 백업 파일 포함)을 직접 선택하여 데이터를 복원합니다.
            </p>
            <label className="btn-secondary file-upload-label">
              <Upload size={16} /> 백업 파일 선택 (.json)
              <input
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleFileImport}
              />
            </label>
          </div>
        </div>

        {/* 앱 및 개발자 정보 */}
        <div className="app-info-card">
          <div className="info-row">
            <Info size={16} className="text-muted" />
            <span>애플리케이션: <strong>MyDiary Desktop</strong> (학생 일지 및 성장 기록 관리 앱)</span>
          </div>
          <div className="info-row">
            <DbIcon size={16} className="text-muted" />
            <span>엔진 버전: <strong>v0.9.0</strong> | 크로스 플랫폼 (Windows, macOS, Linux 지원)</span>
          </div>
          <div className="info-row">
            <Users size={16} className="text-muted" />
            <span>개발자: <strong>성백진 (Sung Baekjin)</strong> | 문의: sbjwin4271@gmail.com</span>
          </div>
        </div>
      </div>
    </div>
  );
};
