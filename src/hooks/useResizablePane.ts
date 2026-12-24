import { useState, useEffect, useCallback, type MouseEvent as ReactMouseEvent } from 'react';

export interface ResizablePaneOptions {
  storageKey: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
}

export interface ResizablePaneResult {
  width: number;
  isResizing: boolean;
  handleMouseDown: (e: ReactMouseEvent<HTMLElement>) => void;
  handleDoubleClick: () => void;
}

/**
 * 마우스 드래그로 좌우 스플릿 패널 너비를 조절하고 localStorage에 영속 저장하는 훅입니다.
 */
export function useResizablePane({
  storageKey,
  defaultWidth,
  minWidth,
  maxWidth,
}: ResizablePaneOptions): ResizablePaneResult {
  const clamp = useCallback(
    (val: number) => Math.min(maxWidth, Math.max(minWidth, val)),
    [minWidth, maxWidth]
  );

  const [width, setWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(storageKey));
      if (Number.isFinite(saved) && saved > 0) {
        return Math.min(maxWidth, Math.max(minWidth, saved));
      }
    } catch (_) {}
    return defaultWidth;
  });

  const [isResizing, setIsResizing] = useState(false);

  const handleMouseDown = useCallback(
    (e: ReactMouseEvent<HTMLElement>) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = width;
      let latestWidth = startWidth;
      setIsResizing(true);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const onMouseMove = (moveEvent: globalThis.MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        latestWidth = clamp(startWidth + delta);
        setWidth(latestWidth);
      };

      const onMouseUp = () => {
        setIsResizing(false);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        try {
          localStorage.setItem(storageKey, String(latestWidth));
        } catch (_) {}
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    },
    [width, clamp, storageKey]
  );

  const handleDoubleClick = useCallback(() => {
    const resetWidth = clamp(defaultWidth);
    setWidth(resetWidth);
    try {
      localStorage.setItem(storageKey, String(resetWidth));
    } catch (_) {}
  }, [clamp, defaultWidth, storageKey]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  return { width, isResizing, handleMouseDown, handleDoubleClick };
}
