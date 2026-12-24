import { useEffect } from 'react';
import { isImeComposing } from '../utils/imeUtils';

/**
 * 열려 있는 모달/드롭다운에서 Escape 키 입력 시 onClose 콜백을 실행합니다.
 */
export function useEscapeKey(isOpen: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isImeComposing(e)) return;
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);
}
