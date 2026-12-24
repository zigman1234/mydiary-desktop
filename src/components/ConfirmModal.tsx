import React, { useEffect, useCallback, useRef } from 'react';
import {
  AlertTriangle,
  Info,
  CheckCircle,
  HelpCircle,
  X,
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { focusAppWindow } from '../utils/dialog';
import type { ConfirmType } from '../types/domain';

export interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message?: string;
  type?: ConfirmType;
  confirmText?: string;
  cancelText?: string;
  isAlertOnly?: boolean;
  onConfirm?: (() => void) | null;
  onClose?: (() => void) | null;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title = '확인',
  message = '',
  type = 'primary',
  confirmText = '확인',
  cancelText = '취소',
  isAlertOnly = false,
  onConfirm,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const handleCancel = useCallback(() => {
    if (onClose) onClose();
    focusAppWindow();
  }, [onClose]);

  useEscapeKey(isOpen, handleCancel);
  useFocusTrap(modalRef, isOpen);

  // 모달이 닫힐 때 윈도우 포커스 복원 보장
  useEffect(() => {
    return () => {
      focusAppWindow();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (onConfirm) onConfirm();
    focusAppWindow();
  };

  const renderIcon = () => {
    switch (type) {
      case 'danger':
      case 'warning':
        return <AlertTriangle size={24} className="confirm-icon text-warning" />;
      case 'info':
        return <Info size={24} className="confirm-icon text-primary" />;
      case 'success':
        return <CheckCircle size={24} className="confirm-icon text-success" />;
      default:
        return <HelpCircle size={24} className="confirm-icon text-primary" />;
    }
  };

  return (
    <div className="confirm-modal-overlay" onClick={handleCancel}>
      <div
        ref={modalRef}
        className={`confirm-modal-container type-${type}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className="confirm-modal-header">
          <div className="confirm-title-group">
            {renderIcon()}
            <h3 id="confirm-modal-title" className="confirm-modal-title">{title}</h3>
          </div>
          <button
            type="button"
            className="confirm-modal-close"
            onClick={handleCancel}
            title="닫기"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>

        <div className="confirm-modal-body">
          {message.split('\n').map((line, idx) => (
            <p key={idx} className={line.startsWith('※') ? 'confirm-note' : ''}>
              {line || '\u00A0'}
            </p>
          ))}
        </div>

        <div className="confirm-modal-footer">
          {!isAlertOnly && (
            <button
              type="button"
              className="btn-secondary confirm-btn-cancel"
              onClick={handleCancel}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            className={`btn-primary confirm-btn-submit ${type === 'danger' ? 'btn-danger' : ''}`}
            onClick={handleConfirm}
            autoFocus
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
