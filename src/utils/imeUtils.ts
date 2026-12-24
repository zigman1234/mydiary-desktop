/**
 * 한글 등 CJK 입력기(IME) 조합 상태 판별 유틸리티
 * macOS WKWebView / Linux WebKitGTK 등에서 조합 중 Enter/Escape 오동작을 방어합니다.
 */

export interface KeyboardEventLike {
  isComposing?: boolean;
  keyCode?: number;
  nativeEvent?: {
    isComposing?: boolean;
    keyCode?: number;
  };
}

export const isImeComposing = (e: KeyboardEventLike): boolean =>
  Boolean(e.isComposing || e.nativeEvent?.isComposing || e.keyCode === 229 || e.nativeEvent?.keyCode === 229);
