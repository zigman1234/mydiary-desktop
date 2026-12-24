import React, { useMemo } from 'react';
import { TrendingUp, Calendar, BookOpen, Clock, BarChart3, FileText } from 'lucide-react';
import { isImeComposing } from '../utils/imeUtils';
import type { DiaryNavigateParams, StudentGrowthStats } from '../types/domain';

export interface StudentGrowthPanelProps {
  selectedStudentId: string | null;
  studentStats: StudentGrowthStats;
  courseFallback?: string;
  onNavigateToDiary?: (params: DiaryNavigateParams) => void;
}

/**
 * 선택된 학생의 수업 요약 4열 카드, 최근 6개월 수업 추이 차트, 최근 일지 5건 타임라인을 표시합니다.
 */
export const StudentGrowthPanel: React.FC<StudentGrowthPanelProps> = ({
  selectedStudentId,
  studentStats,
  courseFallback,
  onNavigateToDiary,
}) => {
  const maxMonthlyCount = useMemo(
    () => Math.max(1, ...(studentStats.monthlyTrend || []).map((x) => x.count)),
    [studentStats.monthlyTrend]
  );

  if (!selectedStudentId) return null;

  return (
    <>
      {/* 학생 성장 및 수업 통계 요약 카드 */}
      <div className="student-stats-overview">
        <div className="stat-card">
          <div className="stat-icon-wrapper blue">
            <TrendingUp size={18} />
          </div>
          <div className="stat-info">
            <span className="stat-label">누적 수업 일지</span>
            <span className="stat-value">{studentStats.totalCount}회</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper green">
            <Calendar size={18} />
          </div>
          <div className="stat-info">
            <span className="stat-label">이번 달 진행 수업</span>
            <span className="stat-value">{studentStats.monthCount}회</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper orange">
            <BookOpen size={18} />
          </div>
          <div className="stat-info">
            <span className="stat-label">최근 진행 교재</span>
            <span className="stat-value" title={studentStats.recentCourse || courseFallback || '미지정'}>
              {studentStats.recentCourse || courseFallback || '미지정'}
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper purple">
            <Clock size={18} />
          </div>
          <div className="stat-info">
            <span className="stat-label">최근 수업 일자</span>
            <span className="stat-value">{studentStats.lastClassDate || '기록 없음'}</span>
          </div>
        </div>
      </div>

      {/* 학생 성장 추이 시각화 차트 및 최근 수업 일지 타임라인 */}
      <div className="student-growth-dashboard-grid">
        {/* 좌측: 최근 6개월 월별 수업 횟수 바 차트 */}
        <div className="form-section-card growth-chart-card">
          <h3 className="section-title">
            <BarChart3 size={15} /> 최근 6개월 월별 수업 추이
          </h3>
          <div className="monthly-bar-chart">
            {(studentStats.monthlyTrend || []).map((m) => {
              const heightPct = Math.max(10, Math.round((m.count / maxMonthlyCount) * 100));
              return (
                <div key={m.ym} className="bar-col" title={`${m.ym}: ${m.count}회 수업`}>
                  <span className="bar-count-label">{m.count}회</span>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${m.count > 0 ? 'has-val' : ''}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="bar-month-label">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 우측: 최근 수업 일지 5건 바로보기 타임라인 */}
        <div className="form-section-card recent-records-card">
          <h3 className="section-title">
            <FileText size={15} /> 최근 작성된 수업 일지 (클릭 시 이동)
          </h3>
          {(!studentStats.recentRecords || studentStats.recentRecords.length === 0) ? (
            <div className="empty-sub-notice">아직 작성된 수업 일지가 없습니다.</div>
          ) : (
            <div className="recent-diary-mini-list">
              {studentStats.recentRecords.map((rec) => (
                <div
                  key={rec.id}
                  role="button"
                  tabIndex={0}
                  className="recent-diary-mini-item"
                  onClick={() =>
                    onNavigateToDiary?.({
                      studentId: selectedStudentId,
                      diaryId: rec.id,
                      date: rec.class_date || rec.date,
                    })
                  }
                  onKeyDown={(e) => {
                    if (isImeComposing(e)) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNavigateToDiary?.({
                        studentId: selectedStudentId,
                        diaryId: rec.id,
                        date: rec.class_date || rec.date,
                      });
                    }
                  }}
                  title="클릭하여 이 수업 일지 상세 편집 화면으로 이동"
                >
                  <div className="recent-mini-top">
                    <span className="recent-mini-date">{rec.class_date || rec.date}</span>
                    <span className="recent-mini-course">{rec.course || rec.subject || '수업'}</span>
                  </div>
                  <div className="recent-mini-content">{rec.content || '(진도 기록 없음)'}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
