/**
 * MyDiary Desktop 파일 처리 및 텍스트 이스케이프 공통 유틸리티
 */

import { showToast } from './dialog.ts';
import { getDesktopBridge } from '../platform/desktopBridge.ts';
import type { FileFilterType, SaveFileResult } from '../types/desktop.ts';

export interface SaveOrDownloadOptions {
  defaultFileName: string;
  base64Data: string;
  filterType?: FileFilterType;
  mimeType?: string;
  successMessage?: string;
}

/**
 * XML 특수문자 이스케이프 (HWPX, DOCX XML 안전성 보장)
 */
export const escapeXml = (unsafe: unknown): string => {
  if (unsafe == null) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

/**
 * HTML 특수문자 이스케이프 (XSS 및 레이아웃 깨짐 방지)
 */
export const escapeHtml = (unsafe: unknown): string => {
  if (unsafe == null) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

/**
 * 데스크톱(Electron) 또는 웹 브라우저 환경에서 공통으로 파일을 안전하게 저장/다운로드
 */
export const saveOrDownloadFile = async ({
  defaultFileName,
  base64Data,
  filterType = 'all',
  mimeType = 'application/octet-stream',
  successMessage,
}: SaveOrDownloadOptions): Promise<SaveFileResult> => {
  // 1. 데스크톱 환경: DesktopBridge saveFile 호출
  const bridge = getDesktopBridge();
  if (bridge.isDesktop) {
    try {
      const result = await bridge.saveFile(defaultFileName, base64Data, filterType);
      if (result.success) {
        const msg = successMessage || `파일이 성공적으로 저장되었습니다. (저장 경로: ${result.filePath})`;
        showToast(msg, 'success');
        return result;
      } else if (!result.canceled) {
        showToast(`파일 저장 중 오류가 발생했습니다: ${result.error}`, 'error');
        return result;
      }
      return result;
    } catch (err) {
      console.warn('Native desktop saveFile failed, fallback to browser download:', err);
    }
  }

  // 2. 브라우저 fallback: Blob + 가상 a 태그 다운로드
  if (typeof window !== 'undefined') {
    try {
      const binary = atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultFileName;
      a.click();
      URL.revokeObjectURL(url);
      if (successMessage) {
        showToast(successMessage, 'success');
      }
      return { success: true };
    } catch (err) {
      console.error('Browser download failed:', err);
      const message = err instanceof Error ? err.message : String(err);
      showToast(`다운로드 중 오류가 발생했습니다: ${message}`, 'error');
      return { success: false, error: message };
    }
  }

  return { success: false, error: 'Environment not supported' };
};
