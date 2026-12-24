import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { WeeklyScheduleTab } from './components/WeeklyScheduleTab';
import { ClassDiaryTab } from './components/ClassDiaryTab';
import { StudentManageTab } from './components/StudentManageTab';
import { BackupSettingTab } from './components/BackupSettingTab';
import { HelpModal } from './components/HelpModal';
import { ConfirmModal } from './components/ConfirmModal';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { TabErrorBoundary } from './components/TabErrorBoundary';
import { CommandPalette } from './components/CommandPalette';
import { CheckCircle, AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { Database, getTodayDateString } from './database/Database';
import { getStoredTheme, applyTheme, subscribeSystemTheme } from './theme';
import { getDesktopBridge } from './platform/desktopBridge';
import { isImeComposing } from './utils/imeUtils';
import './styles/app.css';
import './styles/modern-ui.css';
import type {
  ConfirmType,
  DiaryNavigateParams,
  TabId,
  ThemeId,
  ToastType,
} from './types/domain';
import type { HelpTab } from './types/desktop';

interface GlobalToastState {
  message: string;
  type: ToastType;
}

interface GlobalConfirmState {
  isOpen: boolean;
  title: string;
  message: string;
  type: ConfirmType;
  confirmText: string;
  cancelText: string;
  isAlertOnly: boolean;
  onConfirm: (() => void | Promise<void>) | null;
  onCancel: (() => void | Promise<void>) | null;
}

export function App(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<TabId>('weekly');
  const [diaryParams, setDiaryParams] = useState<DiaryNavigateParams | null>(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [helpInitialTab, setHelpInitialTab] = useState<HelpTab>('guide');
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => getStoredTheme());
  const [isEditorDirty, setIsEditorDirty] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [selectedStudentManageId, setSelectedStudentManageId] = useState<string | null>(null);
  const [onboardingModal, setOnboardingModal] = useState<{
    isOpen: boolean;
    legacyPath?: string;
  }>({ isOpen: false });
  const [pdfPreview, setPdfPreview] = useState<{
    isOpen: boolean;
    title: string;
    defaultFileName: string;
    base64Pdf: string;
  }>({
    isOpen: false,
    title: '',
    defaultFileName: 'document.pdf',
    base64Pdf: '',
  });

  // 전역 토스트 및 확인 모달 상태 (Electron 네이티브 팝업 포커스 단절 원천 방어)
  const [globalToast, setGlobalToast] = useState<GlobalToastState | null>(null);
  const [globalConfirm, setGlobalConfirm] = useState<GlobalConfirmState>({
    isOpen: false,
    title: '',
    message: '',
    type: 'primary',
    confirmText: '확인',
    cancelText: '취소',
    isAlertOnly: false,
    onConfirm: null,
    onCancel: null,
  });

  // 전역 다이얼로그 & 토스트 커스텀 이벤트 리스너
  useEffect(() => {
    let toastTimer: ReturnType<typeof setTimeout> | null = null;
    const handleToastEvent = (e: WindowEventMap['mydiary:toast']) => {
      const { message, type = 'success' } = e.detail || {};
      setGlobalToast({ message, type });
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        setGlobalToast(null);
      }, 3000);
    };

    const handleConfirmEvent = (e: WindowEventMap['mydiary:confirm']) => {
      const {
        title = '확인',
        message = '',
        type = 'primary',
        confirmText = '확인',
        cancelText = '취소',
        isAlertOnly = false,
        onConfirm = null,
        onCancel = null,
      } = e.detail || {};

      setGlobalConfirm({
        isOpen: true,
        title,
        message,
        type,
        confirmText,
        cancelText,
        isAlertOnly,
        onConfirm,
        onCancel,
      });
    };

    const handlePdfPreviewEvent = (e: WindowEventMap['mydiary:pdf-preview']) => {
      const { title, defaultFileName, base64Pdf } = e.detail || {};
      if (!base64Pdf) return;
      setPdfPreview({
        isOpen: true,
        title: title || 'PDF 미리보기',
        defaultFileName: defaultFileName || 'document.pdf',
        base64Pdf,
      });
    };

    window.addEventListener('mydiary:toast', handleToastEvent);
    window.addEventListener('mydiary:confirm', handleConfirmEvent);
    window.addEventListener('mydiary:pdf-preview', handlePdfPreviewEvent);

    return () => {
      window.removeEventListener('mydiary:toast', handleToastEvent);
      window.removeEventListener('mydiary:confirm', handleConfirmEvent);
      window.removeEventListener('mydiary:pdf-preview', handlePdfPreviewEvent);
      if (toastTimer) clearTimeout(toastTimer);
    };
  }, []);

  // 앱 마운트 시 저장된 테마 적용 및 OS 시스템 테마 변경 구독
  useEffect(() => {
    applyTheme(currentTheme);
    return subscribeSystemTheme(currentTheme);
  }, [currentTheme]);

  // 통합 타이틀바 및 런타임 플랫폼 클래스 동기화
  useEffect(() => {
    const bridge = getDesktopBridge();
    const runtimeClass = `runtime-${bridge.runtime}`;
    document.body.classList.add(runtimeClass);
    if (bridge.hasCustomTitleBar) {
      const platformClass = `platform-${bridge.platform || 'win32'}`;
      document.body.classList.add('has-custom-titlebar', platformClass);
      return () => {
        document.body.classList.remove('has-custom-titlebar', platformClass, runtimeClass);
      };
    }
    return () => {
      document.body.classList.remove(runtimeClass);
    };
  }, []);

  const handleSelectTheme = (themeId: ThemeId) => {
    const applied = applyTheme(themeId);
    setCurrentTheme(applied);
  };

  const createDefaultSampleStudent = async () => {
    const today = getTodayDateString();
    await Database.addStudent({
      name: '김민준',
      school_grade: '중앙초 3학년',
      status: 'active',
      first_enrolled_date: today,
      payment_type: '지사입금',
      study_method: '방문지도',
      mobile_phone: '010-1234-5678',
      parent_name: '이수진 (모)',
      parent_mobile_phone: '010-9876-5432',
      address: '서울시 강남구 테헤란로 123',
      notes: '수학 개념 이해도가 높으며, 응용 문제 풀이에 적극적임.',
      default_schedules: [
        { dayOfWeek: 1, startTime: '14:00', duration: 60, subject: '초등 수학 3-1' },
        { dayOfWeek: 3, startTime: '14:00', duration: 60, subject: '초등 수학 3-1' },
      ],
    });
  };

  // 초기 실행 시 학생 데이터가 없는 경우 Tauri 온보딩 가드 또는 기본 가이드 학생 생성
  useEffect(() => {
    const INITIALIZED_KEY = '@mydiary:initialized';
    const initDefaultStudents = async () => {
      try {
        const students = await Database.getAllStudents();
        if (students.length > 0) {
          localStorage.setItem(INITIALIZED_KEY, 'true');
          return;
        }

        const bridge = getDesktopBridge();
        const isInitialized = localStorage.getItem(INITIALIZED_KEY) === 'true';

        if (bridge.runtime === 'tauri' && !isInitialized) {
          let legacyPath: string | undefined;
          try {
            const legacy = await bridge.detectLegacyElectronData?.();
            if (legacy?.found) {
              legacyPath = legacy.userDataPath;
            }
          } catch {
            // 레거시 경로 확인 실패 시 온보딩은 정상 진행
          }
          setOnboardingModal({ isOpen: true, legacyPath });
          return;
        }

        if (!isInitialized) {
          await createDefaultSampleStudent();
          localStorage.setItem(INITIALIZED_KEY, 'true');
        }
      } catch (err) {
        console.error('Initial seeding error:', err);
      }
    };

    initDefaultStudents();
  }, []);

  // 미저장 변경사항 보호를 포함한 탭 전환 핸들러
  const handleSafeSelectTab = (nextTab: TabId) => {
    if (nextTab === activeTab) return;
    if (isEditorDirty) {
      setGlobalConfirm({
        isOpen: true,
        title: '작성 중인 내용 확인',
        message: '저장하지 않은 변경사항이 있습니다.\n저장하지 않고 다른 탭으로 이동하시겠습니까?',
        type: 'warning',
        confirmText: '이동하기',
        cancelText: '계속 작성',
        isAlertOnly: false,
        onConfirm: () => {
          setIsEditorDirty(false);
          setActiveTab(nextTab);
        },
        onCancel: null,
      });
      return;
    }
    setActiveTab(nextTab);
  };

  // F1 및 데스크톱 전역 단축키 (Ctrl+S, Ctrl+N, Ctrl+F, Ctrl+1~4) 리스너 등록
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isImeComposing(e)) return;

      if (e.key === 'F1') {
        e.preventDefault();
        setHelpInitialTab('guide');
        setHelpModalOpen(true);
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'k') {
          e.preventDefault();
          setCommandPaletteOpen((prev) => !prev);
        } else if (key === 's') {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('mydiary:shortcut-save'));
        } else if (key === 'n') {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('mydiary:shortcut-new'));
        } else if (key === 'f') {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('mydiary:shortcut-search'));
        } else if (key === '1') {
          e.preventDefault();
          handleSafeSelectTab('weekly');
        } else if (key === '2') {
          e.preventDefault();
          handleSafeSelectTab('diary');
        } else if (key === '3') {
          e.preventDefault();
          handleSafeSelectTab('students');
        } else if (key === '4') {
          e.preventDefault();
          handleSafeSelectTab('backup');
        } else if (key === 'r' && !e.shiftKey) {
          const bridge = getDesktopBridge();
          if (bridge.runtime === 'tauri' && bridge.platform !== 'darwin') {
            e.preventDefault();
            window.location.reload();
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // 데스크톱 상단 도움말 메뉴 클릭 수신
    const bridge = getDesktopBridge();
    const cleanupIpc = bridge.onOpenHelp((tab) => {
      setHelpInitialTab(tab || 'guide');
      setHelpModalOpen(true);
    });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      cleanupIpc();
    };
  }, [activeTab, isEditorDirty]);

  // 주간 시간표에서 수업 카드를 클릭했을 때 해당 일지 작성 화면으로 바로 이동
  const handleNavigateToDiary = (params: DiaryNavigateParams) => {
    setIsEditorDirty(false);
    setDiaryParams(params);
    setActiveTab('diary');
  };

  const handleOpenHelp = (tab: HelpTab = 'guide') => {
    setHelpInitialTab(tab);
    setHelpModalOpen(true);
  };

  return (
    <div className="app-container">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSafeSelectTab}
        onOpenHelp={() => handleOpenHelp('guide')}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
      />
      <main className="app-main-content">
        <TabErrorBoundary activeTab={activeTab} onNavigateHome={() => handleSafeSelectTab('weekly')}>
          {activeTab === 'weekly' && (
            <WeeklyScheduleTab onNavigateToDiary={handleNavigateToDiary} />
          )}
          {activeTab === 'diary' && (
            <ClassDiaryTab initialParams={diaryParams} onDirtyChange={setIsEditorDirty} />
          )}
          {activeTab === 'students' && (
            <StudentManageTab
              initialStudentId={selectedStudentManageId}
              onDirtyChange={setIsEditorDirty}
              onNavigateToDiary={handleNavigateToDiary}
            />
          )}
          {activeTab === 'backup' && <BackupSettingTab />}
        </TabErrorBoundary>
      </main>

      {/* Ctrl+K 빠른 명령 팔레트 */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        activeTab={activeTab}
        currentTheme={currentTheme}
        onSelectTab={handleSafeSelectTab}
        onSelectTheme={handleSelectTheme}
        onOpenHelp={() => handleOpenHelp('guide')}
        onOpenStudentDiary={(studentId) => handleNavigateToDiary({ studentId })}
        onOpenStudentManage={(studentId) => {
          setSelectedStudentManageId(studentId);
          handleSafeSelectTab('students');
        }}
        onNewDiary={() => {
          handleSafeSelectTab('diary');
          setTimeout(() => window.dispatchEvent(new CustomEvent('mydiary:shortcut-new')), 60);
        }}
      />

      {/* 종합 시각적 도움말 모달 */}
      <HelpModal
        isOpen={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        initialTab={helpInitialTab}
      />

      {/* 인앱 PDF 미리보기 모달 (pdfjs-dist 메모리 렌더링, 0% 디스크 잔류) */}
      <PdfPreviewModal
        isOpen={pdfPreview.isOpen}
        title={pdfPreview.title}
        defaultFileName={pdfPreview.defaultFileName}
        base64Pdf={pdfPreview.base64Pdf}
        onClose={() => setPdfPreview((prev) => ({ ...prev, isOpen: false, base64Pdf: '' }))}
      />

      {/* Tauri 최초 기동 온보딩 모달 (기존 Electron 데이터 보호 및 복원 안내) */}
      {onboardingModal.isOpen && (
        <div className="confirm-modal-overlay">
          <div
            className="confirm-modal-container type-primary"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tauri-onboarding-title"
          >
            <div className="confirm-modal-header">
              <div className="confirm-title-group">
                <Info size={24} className="confirm-icon text-primary" />
                <h3 id="tauri-onboarding-title" className="confirm-modal-title">
                  MyDiary Desktop 시작하기
                </h3>
              </div>
            </div>
            <div className="confirm-modal-body">
              <p>기존 기록을 안전하게 이어서 사용하려면 복원 방식을 선택해 주세요.</p>
              {onboardingModal.legacyPath && (
                <p className="confirm-note">
                  ※ 기존 Electron 버전 데이터 폴더가 감지되었습니다 ({onboardingModal.legacyPath}).
                  클라우드 또는 이전 버전에서 내보낸 JSON 백업으로 100% 복원할 수 있습니다.
                </p>
              )}
            </div>
            <div className="confirm-modal-footer" style={{ flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  localStorage.setItem('@mydiary:initialized', 'true');
                  setOnboardingModal({ isOpen: false });
                  setActiveTab('backup');
                }}
              >
                Google Drive / JSON 백업 복원
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={async () => {
                  await createDefaultSampleStudent();
                  localStorage.setItem('@mydiary:initialized', 'true');
                  setOnboardingModal({ isOpen: false });
                }}
              >
                새로 시작 (샘플 학생 생성)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 전역 인앱 확인 및 알림 모달 (Electron 네이티브 OS 팝업 포커스 단절 원천 방지) */}
      <ConfirmModal
        isOpen={globalConfirm.isOpen}
        title={globalConfirm.title}
        message={globalConfirm.message}
        type={globalConfirm.type}
        confirmText={globalConfirm.confirmText}
        cancelText={globalConfirm.cancelText}
        isAlertOnly={globalConfirm.isAlertOnly}
        onConfirm={() => {
          setGlobalConfirm((prev) => ({ ...prev, isOpen: false }));
          if (globalConfirm.onConfirm) globalConfirm.onConfirm();
        }}
        onClose={() => {
          setGlobalConfirm((prev) => ({ ...prev, isOpen: false }));
          if (globalConfirm.onCancel) globalConfirm.onCancel();
        }}
      />

      {/* 전역 인라인 토스트 알림 */}
      {globalToast && (
        <div className={`diary-toast-notice ${globalToast.type || 'success'}`} role="status" aria-live="polite">
          <span className="toast-icon">
            {globalToast.type === 'error' && <AlertCircle size={16} />}
            {globalToast.type === 'warning' && <AlertTriangle size={16} />}
            {globalToast.type === 'info' && <Info size={16} />}
            {(!globalToast.type || globalToast.type === 'success') && <CheckCircle size={16} />}
          </span>
          <span>{globalToast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
