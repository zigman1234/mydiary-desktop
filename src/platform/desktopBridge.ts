import type { DesktopBridge } from '../types/desktop.ts';
import { createTauriBridge, isTauriRuntime } from './tauriAdapter.ts';

let testBridgeOverride: DesktopBridge | null = null;
let cachedTauriBridge: DesktopBridge | null = null;

export const createWebFallbackBridge = (): DesktopBridge => ({
  runtime: 'web',
  isDesktop: false,
  platform: 'web',
  hasCustomTitleBar: false,
  syncTitleBarTheme: async () => ({ success: true }),
  saveFile: async () => ({ success: false, error: '웹 환경에서는 브라우저 다운로드를 사용합니다.' }),
  saveHwpxFile: async () => ({ success: false, error: '웹 환경에서는 브라우저 다운로드를 사용합니다.' }),
  exportPdf: async () => ({ success: false, error: '웹 환경에서는 브라우저 인쇄를 사용합니다.' }),
  printHtml: async () => ({ success: false, error: '웹 환경에서는 브라우저 인쇄를 사용합니다.' }),
  openExternal: async (url) => {
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(url, '_blank');
      return { success: true };
    }
    return { success: false, error: 'window.open unavailable' };
  },
  googleLogin: async () => ({
    success: false,
    errorCode: 'web_mock',
    error: '순수 웹 환경에서는 Mock 모드로 동작합니다.',
  }),
  cancelGoogleLogin: async () => ({ success: false, canceled: false }),
  googleRefresh: async () => ({
    success: false,
    errorCode: 'web_mock',
    error: '데스크톱 환경에서만 토큰 갱신이 지원됩니다.',
  }),
  focusWindow: async () => false,
  reloadEnv: async () => ({ success: true, isMock: true }),
  restartApp: async () => {},
  repairGoogleAuth: async () => ({ success: false, error: '데스크톱 환경에서만 지원됩니다.' }),
  onOpenHelp: () => () => {},
});

/**
 * 현재 실행 런타임(테스트 DI -> Tauri -> 웹 폴백)에 맞는 DesktopBridge를 반환합니다.
 */
export const getDesktopBridge = (): DesktopBridge => {
  if (testBridgeOverride) {
    return testBridgeOverride;
  }
  if (isTauriRuntime()) {
    if (!cachedTauriBridge) {
      cachedTauriBridge = createTauriBridge();
    }
    return cachedTauriBridge;
  }
  return createWebFallbackBridge();
};

/**
 * 단위 테스트에서 데스크톱 브릿지를 주입/해제합니다. (프로덕션 코드 호출 금지)
 */
export const setDesktopBridgeForTest = (bridge: DesktopBridge | null): void => {
  testBridgeOverride = bridge;
};
