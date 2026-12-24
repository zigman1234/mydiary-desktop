import React from 'react';
import { Pin, Sparkles } from 'lucide-react';
import type { ClassRecord } from '../types/domain';

export interface DiaryPrevRefCardProps {
  prevRecord: ClassRecord | null | undefined;
  onApply: () => void;
}

/**
 * 수업 일지 상단에 직전 수업의 진도와 과제를 표시하고 원클릭 적용 버튼을 제공합니다.
 */
export const DiaryPrevRefCard: React.FC<DiaryPrevRefCardProps> = ({ prevRecord, onApply }) => {
  if (!prevRecord) return null;

  return (
    <div className="prev-record-reference-card">
      <div className="prev-ref-info">
        <div className="prev-ref-badge-row">
          <span className="prev-ref-tag">
            <Pin size={12} /> 직전 수업 참조
          </span>
          <span className="prev-ref-date">
            {prevRecord.class_date || prevRecord.date} · {prevRecord.course || '과목 미지정'}
          </span>
        </div>
        <div className="prev-ref-texts">
          <span>
            <strong>진도:</strong> {prevRecord.content || '기록 없음'}
          </span>
          {(prevRecord.homework || prevRecord.assignment) && (
            <span>
              <strong>직전 과제:</strong> {prevRecord.homework || prevRecord.assignment}
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        className="btn-secondary sm prev-apply-btn"
        onClick={onApply}
        title="직전 수업의 교재명과 과제를 오늘 일지 입력란에 즉시 반영합니다"
      >
        <Sparkles size={13} className="text-primary" /> 직전 교재/과제 불러오기
      </button>
    </div>
  );
};
