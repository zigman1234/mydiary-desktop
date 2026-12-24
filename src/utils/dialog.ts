/**
 * MyDiary Desktop 전역 인앱 다이얼로그 & 토스트 시스템
 * Electron OS 네이티브 alert() / confirm() 호출로 인한 키보드/포커스 잠김 버그를 100% 원천 차단합니다.
 */

import type { ConfirmOptions, ToastType } from '../types/domain.ts';
import { getDesktopBridge } from '../platform/desktopBridge.ts';

export const focusAppWindow = (): void => {
  if (typeof window !== 'undefined') {
    if (window.focus) window.focus();
    const bridge = getDesktopBridge();
    if (bridge.isDesktop) {
      bridge.focusWindow();
    }
  }
};

/**
 * 전역 인라인 토스트 알림 표시
 */
export const showToast = (message: string, type: ToastType = 'success'): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mydiary:toast', {
        detail: { message, type },
      })
    );
    focusAppWindow();
  }
};

/**
 * 전역 인앱 확인 모달 팝업 표시
 */
export const showConfirm = ({
  title = '확인',
  message = '',
  type = 'primary',
  confirmText = '확인',
  cancelText = '취소',
  isAlertOnly = false,
  onConfirm,
  onCancel,
}: ConfirmOptions): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mydiary:confirm', {
        detail: {
          title,
          message,
          type,
          confirmText,
          cancelText,
          isAlertOnly,
          onConfirm,
          onCancel,
        },
      })
    );
    focusAppWindow();
  }
};
