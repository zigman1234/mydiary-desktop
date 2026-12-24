import type {
  CancelGoogleLoginResult,
  ClassRecordsPdfDto,
  DesktopBridge,
  DriveDownloadResult,
  DriveUploadResult,
  EnvStatusResult,
  GoogleAuthResult,
  GoogleRefreshResult,
  HelpTab,
  LegacyElectronDataInfo,
  OpenTempPdfRequest,
  RenderPdfBytesResult,
  RepairGoogleAuthResult,
  SaveFileResult,
  SimpleIpcResult,
  StudentProfilePdfDto,
  WeeklyReportPdfDto,
} from '../types/desktop.ts';

export const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const detectTauriPlatform = (): string => {
  if (typeof navigator === 'undefined') return 'win32';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('mac')) return 'darwin';
  if (ua.includes('linux')) return 'linux';
  return 'win32';
};

async function invokeCommand<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return await invoke<T>(cmd, args);
}

async function getTauriCurrentWindow() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

/**
 * Tauri v2 IPC 어댑터 (모든 @tauri-apps/api 호출은 동적 import()로 격리)
 */
export const createTauriBridge = (): DesktopBridge => {
  const platform = detectTauriPlatform();

  return {
    runtime: 'tauri',
    isDesktop: true,
    platform,
    hasCustomTitleBar: platform === 'win32' || platform === 'darwin',
    syncTitleBarTheme: async () => ({ success: true }),
    saveFile: (defaultFileName, base64Data, filterType) =>
      invokeCommand<SaveFileResult>('save_file_dialog', {
        request: { defaultFileName, base64Data, filterType },
      }),
    saveHwpxFile: (defaultFileName, base64Data) =>
      invokeCommand<SaveFileResult>('save_file_dialog', {
        request: { defaultFileName, base64Data, filterType: 'hwpx' },
      }),
    exportPdf: async () => ({
      success: false,
      error: 'Typst 네이티브 PDF 내보내기는 다음 마일스톤(M3)에서 연결됩니다.',
    }),
    printHtml: async () => ({
      success: false,
      error: '인앱 PDF 미리보기 인쇄는 다음 마일스톤(M3)에서 연결됩니다.',
    }),
    openExternal: (url) => invokeCommand<SimpleIpcResult>('open_external', { url }),
    googleLogin: () => invokeCommand<GoogleAuthResult>('google_auth_login'),
    cancelGoogleLogin: () => invokeCommand<CancelGoogleLoginResult>('google_auth_cancel'),
    googleRefresh: (refreshToken) =>
      invokeCommand<GoogleRefreshResult>('google_auth_refresh', { refreshToken }),
    focusWindow: () => invokeCommand<boolean>('focus_window'),
    reloadEnv: () => invokeCommand<EnvStatusResult>('reload_env'),
    restartApp: () => invokeCommand<void>('app_restart'),
    repairGoogleAuth: () => invokeCommand<RepairGoogleAuthResult>('repair_google_auth'),
    driveDownloadBackup: (accessToken) =>
      invokeCommand<DriveDownloadResult>('drive_download_backup', { accessToken }),
    driveUploadBackup: (accessToken, backupJson) =>
      invokeCommand<DriveUploadResult>('drive_upload_backup', { accessToken, backupJson }),
    detectLegacyElectronData: () =>
      invokeCommand<LegacyElectronDataInfo>('detect_legacy_electron_data'),
    renderWeeklyReportPdf: (dto: WeeklyReportPdfDto) =>
      invokeCommand<RenderPdfBytesResult>('render_weekly_report_pdf', { dto }),
    renderStudentProfilePdf: (dto: StudentProfilePdfDto) =>
      invokeCommand<RenderPdfBytesResult>('render_student_profile_pdf', { dto }),
    renderClassRecordsPdf: (dto: ClassRecordsPdfDto) =>
      invokeCommand<RenderPdfBytesResult>('render_class_records_pdf', { dto }),
    exportWeeklyReportPdfNative: (dto: WeeklyReportPdfDto, defaultFileName: string) =>
      invokeCommand<SaveFileResult>('export_weekly_report_pdf', { dto, defaultFileName }),
    exportStudentProfilePdfNative: (dto: StudentProfilePdfDto, defaultFileName: string) =>
      invokeCommand<SaveFileResult>('export_student_profile_pdf', { dto, defaultFileName }),
    exportClassRecordsPdfNative: (dto: ClassRecordsPdfDto, defaultFileName: string) =>
      invokeCommand<SaveFileResult>('export_class_records_pdf', { dto, defaultFileName }),
    openTempPdf: (request: OpenTempPdfRequest) =>
      invokeCommand<SimpleIpcResult>('open_temp_pdf', { request }),
    windowMinimize: async () => {
      const win = await getTauriCurrentWindow();
      await win.minimize();
    },
    windowToggleMaximize: async () => {
      const win = await getTauriCurrentWindow();
      await win.toggleMaximize();
    },
    windowIsMaximized: async () => {
      const win = await getTauriCurrentWindow();
      return await win.isMaximized();
    },
    windowClose: async () => {
      const win = await getTauriCurrentWindow();
      await win.close();
    },
    showSnapOverlay: async () => {
      await invokeCommand<void>('plugin:decorum|show_snap_overlay');
    },
    onWindowResized: (callback: () => void) => {
      let disposed = false;
      let unlistenFn: (() => void) | null = null;

      void getTauriCurrentWindow()
        .then((win) =>
          win.onResized(() => {
            if (!disposed) callback();
          })
        )
        .then((unlisten) => {
          if (disposed) {
            unlisten();
          } else {
            unlistenFn = unlisten;
          }
        })
        .catch(() => {
          // resize listener optional
        });

      return () => {
        disposed = true;
        if (unlistenFn) {
          unlistenFn();
          unlistenFn = null;
        }
      };
    },
    onOpenHelp: (callback: (tab: HelpTab) => void) => {
      let disposed = false;
      let unlistenFn: (() => void) | null = null;

      void import('@tauri-apps/api/event')
        .then(({ listen }) =>
          listen<HelpTab>('open-help', (event) => {
            if (!disposed) {
              callback(event.payload);
            }
          })
        )
        .then((unlisten) => {
          if (disposed) {
            unlisten();
          } else {
            unlistenFn = unlisten;
          }
        })
        .catch((err) => {
          console.warn('Failed to attach Tauri open-help listener:', err);
        });

      return () => {
        disposed = true;
        if (unlistenFn) {
          unlistenFn();
          unlistenFn = null;
        }
      };
    },
  };
};
