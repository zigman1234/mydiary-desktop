import React, { useEffect, useRef, useState } from 'react';
import { Minus, Square, Copy, X } from 'lucide-react';
import { getDesktopBridge } from '../platform/desktopBridge';

/**
 * Windows + Tauri 전용 커스텀 통합 타이틀바 창 제어 버튼 (138px, Win11 스냅 오버레이 연동)
 */
export const WindowControls: React.FC = () => {
  const bridge = getDesktopBridge();
  const [isMaximized, setIsMaximized] = useState(false);
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isWinTauri = bridge.runtime === 'tauri' && bridge.platform === 'win32';

  useEffect(() => {
    if (!isWinTauri) return undefined;

    const syncMaxState = async () => {
      try {
        if (bridge.windowIsMaximized) {
          const max = await bridge.windowIsMaximized();
          setIsMaximized(max);
        }
      } catch {
        // ignore window query error
      }
    };

    void syncMaxState();
    const unlisten = bridge.onWindowResized?.(() => {
      void syncMaxState();
    });

    return () => {
      if (snapTimerRef.current) {
        clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }
      if (unlisten) unlisten();
    };
  }, [isWinTauri, bridge]);

  if (!isWinTauri) {
    return null;
  }

  const handleMaximizeMouseEnter = () => {
    if (!bridge.showSnapOverlay) return;
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    snapTimerRef.current = setTimeout(() => {
      void bridge.showSnapOverlay?.().catch(() => {});
    }, 620);
  };

  const handleMaximizeMouseLeave = () => {
    if (snapTimerRef.current) {
      clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  };

  return (
    <div className="window-controls" aria-label="창 제어">
      <button
        type="button"
        className="window-control-btn"
        aria-label="최소화"
        title="최소화"
        onClick={() => void bridge.windowMinimize?.()}
      >
        <Minus size={14} />
      </button>
      <button
        type="button"
        className="window-control-btn"
        aria-label={isMaximized ? '이전 크기로 복원' : '최대화'}
        title={isMaximized ? '이전 크기로 복원' : '최대화 (마우스를 올리면 Windows 스냅 레이아웃 표시)'}
        onMouseEnter={handleMaximizeMouseEnter}
        onMouseLeave={handleMaximizeMouseLeave}
        onClick={() => void bridge.windowToggleMaximize?.()}
      >
        {isMaximized ? <Copy size={13} /> : <Square size={12} />}
      </button>
      <button
        type="button"
        className="window-control-btn close"
        aria-label="닫기"
        title="닫기"
        onClick={() => void bridge.windowClose?.()}
      >
        <X size={15} />
      </button>
    </div>
  );
};
