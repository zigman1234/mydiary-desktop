import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Database, getMondayOfWeek, getDateFromMondayOffset, getTodayDateString } from '../database/Database';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Plus,
  Save,
  Printer,
  FileDown,
  LayoutGrid,
  Columns,
  Sparkles,
  Copy,
  RotateCcw,
  BookOpen,
  Settings2,
  Info,
  Coffee,
  Pin,
} from 'lucide-react';
import { ScheduleModal } from './ScheduleModal';
import {
  printWeeklyReport,
  exportWeeklyReportPdf,
  shareWeeklyReportHwpx,
  shareWeeklyReportDocx,
} from '../services/PrintService';
import { showToast, showConfirm } from '../utils/dialog';
import { extractHour, WEEKDAYS } from '../utils/dateUtils';
import { useClickOutside } from '../hooks/useClickOutside';
import { useEscapeKey } from '../hooks/useEscapeKey';
import type {
  DailyScheduleEntry,
  DiaryNavigateParams,
  ScheduleItem,
  Student,
  WeeklyPlan,
} from '../types/domain';

interface TimeSlotDef {
  label: string;
  hour: number;
  isLunch?: boolean;
}

const TIME_SLOTS: readonly TimeSlotDef[] = [
  { label: '오전', hour: 9 },
  { label: '10시', hour: 10 },
  { label: '11시', hour: 11 },
  { label: '12시', hour: 12, isLunch: true },
  { label: '1시', hour: 13 },
  { label: '2시', hour: 14 },
  { label: '3시', hour: 15 },
  { label: '4시', hour: 16 },
  { label: '5시', hour: 17 },
  { label: '6시', hour: 18 },
  { label: '7시', hour: 19 },
  { label: '8시', hour: 20 },
];

export interface WeeklyScheduleTabProps {
  onNavigateToDiary?: (params: DiaryNavigateParams) => void;
}

type ViewMode = 'table' | 'cards';
type ToolbarDropdown = 'manage' | 'export' | null;

interface DraggedScheduleState {
  item: DailyScheduleEntry;
  sourceDate: string;
}

const getErrorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

export const WeeklyScheduleTab: React.FC<WeeklyScheduleTabProps> = ({ onNavigateToDiary }) => {
  const [currentMonday, setCurrentMonday] = useState<string>(() => getMondayOfWeek(new Date()));
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlan | null>(null);
  const [dailyData, setDailyData] = useState<Record<string, DailyScheduleEntry[]>>({});
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [mainNotes, setMainNotes] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // 모달 상태
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialData, setModalInitialData] = useState<Partial<ScheduleItem> | null>(null);

  // 상단 툴바 드롭다운 상태 ('manage' | 'export' | null)
  const [openDropdown, setOpenDropdown] = useState<ToolbarDropdown>(null);
  const toolbarDropdownRef = useRef<HTMLDivElement>(null);

  // 드래그 앤 드롭 상태
  const [draggedItem, setDraggedItem] = useState<DraggedScheduleState | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  useClickOutside(toolbarDropdownRef, Boolean(openDropdown), () => setOpenDropdown(null));
  useEscapeKey(Boolean(openDropdown), () => setOpenDropdown(null));

  const loadWeekData = async (monday: string) => {
    setLoading(true);
    try {
      const [plan, allStudents] = await Promise.all([
        Database.getWeeklyPlan(monday),
        Database.getAllStudents(),
      ]);

      setWeeklyPlan(plan);
      setMainNotes(plan.mainNotes || '');
      setStudents(allStudents || []);

      const dailyEntries = await Promise.all(
        Array.from({ length: 7 }, async (_, i): Promise<[string, DailyScheduleEntry[]]> => {
          const dateStr = getDateFromMondayOffset(monday, i);
          const daySchedule = await Database.getDailyScheduleAndRecords(dateStr);
          return [dateStr, daySchedule];
        })
      );
      setDailyData(Object.fromEntries(dailyEntries));
    } catch (err) {
      console.error('Failed to load weekly schedule:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeekData(currentMonday);
  }, [currentMonday]);

  const handlePrevWeek = () => {
    const [y, m, d] = currentMonday.split('-').map(Number);
    const prevDate = new Date(y, m - 1, d - 7);
    setCurrentMonday(getMondayOfWeek(prevDate));
  };

  const handleNextWeek = () => {
    const [y, m, d] = currentMonday.split('-').map(Number);
    const nextDate = new Date(y, m - 1, d + 7);
    setCurrentMonday(getMondayOfWeek(nextDate));
  };

  const handleCurrentWeek = () => {
    setCurrentMonday(getMondayOfWeek(new Date()));
  };

  const handleSaveNotes = async () => {
    if (!weeklyPlan) return;
    try {
      await Database.saveWeeklyPlan(currentMonday, {
        ...weeklyPlan,
        mainNotes: mainNotes,
      });
      showToast('주간 메모가 성공적으로 저장되었습니다.', 'success');
    } catch (err) {
      showToast('저장 실패: ' + getErrorMessage(err), 'error');
    }
  };

  // 모달 열기: 신규 추가 (특정 날짜 및 시간대 지정)
  const handleOpenAddSchedule = (dateStr: string, hour: number) => {
    const paddedHour = String(hour).padStart(2, '0');
    setModalInitialData({
      date: dateStr,
      startTime: `${paddedHour}:00`,
      duration: 60,
    });
    setIsModalOpen(true);
  };

  // 모달 열기: 기존 일정 수정
  const handleOpenEditSchedule = (item: Partial<ScheduleItem> | DailyScheduleEntry) => {
    const rawData: Partial<ScheduleItem> =
      'planItem' in item && item.planItem
        ? { ...item.planItem, record: item.record }
        : (item as Partial<ScheduleItem>);
    const targetData: Partial<ScheduleItem> = {
      ...rawData,
      subject: rawData.subject || rawData.course || '',
      course: rawData.course || rawData.subject || '',
      startTime: rawData.startTime || rawData.classTime || '10:00',
    };
    setModalInitialData(targetData);
    setIsModalOpen(true);
  };

  // 모달에서 저장 완료 처리
  const handleSaveSchedule = async (scheduleData: ScheduleItem) => {
    if (!weeklyPlan) return;
    try {
      const items = Array.isArray(weeklyPlan.scheduleItems) ? [...weeklyPlan.scheduleItems] : [];
      const index = items.findIndex((it) => it.id === scheduleData.id);

      if (index >= 0) {
        // 기존 수정
        items[index] = { ...items[index], ...scheduleData };
      } else {
        // 신규 추가
        items.push(scheduleData);
      }

      const updatedPlan: WeeklyPlan = {
        ...weeklyPlan,
        scheduleItems: items,
      };

      await Database.saveWeeklyPlan(currentMonday, updatedPlan);
      await loadWeekData(currentMonday);
      showToast('일정이 저장되었습니다.', 'success');
    } catch (err) {
      console.error('Failed to save schedule:', err);
      showToast('일정 저장 중 오류가 발생했습니다: ' + getErrorMessage(err), 'error');
    }
  };

  // 모달에서 삭제 완료 처리
  const handleDeleteSchedule = async (scheduleId: string) => {
    if (!weeklyPlan) return;
    try {
      const items = (weeklyPlan.scheduleItems || []).filter((it) => it.id !== scheduleId);
      const updatedPlan: WeeklyPlan = {
        ...weeklyPlan,
        scheduleItems: items,
      };

      await Database.saveWeeklyPlan(currentMonday, updatedPlan);
      await loadWeekData(currentMonday);
      showToast('일정이 삭제되었습니다.', 'info');
    } catch (err) {
      console.error('Failed to delete schedule:', err);
      showToast('일정 삭제 중 오류가 발생했습니다: ' + getErrorMessage(err), 'error');
    }
  };

  const sundayDate = getDateFromMondayOffset(currentMonday, 6);
  const todayStr = getTodayDateString();

  // 이전 주 시간표 복사 핸들러 (선생님 수동 선택 복사)
  const handleCopyPrevWeek = () => {
    const prevMonday = getDateFromMondayOffset(currentMonday, -7);
    const prevSunday = getDateFromMondayOffset(currentMonday, -1);
    const confirmMsg = `이전 주(${prevMonday} ~ ${prevSunday})에 등록된 수업 일정들을 이번 주로 복사해 오시겠습니까?\n\n※ 기존에 등록된 이번 주 수업 일정이 있다면 이전 주 일정으로 새로 갱신됩니다.`;

    showConfirm({
      title: '이전 주 시간표 복사',
      message: confirmMsg,
      type: 'primary',
      confirmText: '복사하기',
      cancelText: '취소',
      onConfirm: async () => {
        try {
          await Database.copyPreviousWeekPlan(currentMonday);
          await loadWeekData(currentMonday);
          showToast('이전 주 시간표가 성공적으로 복사되었습니다.', 'success');
        } catch (err) {
          showToast('시간표 복사 실패: ' + getErrorMessage(err), 'error');
        }
      },
    });
  };

  // 학생 기본 시간표 불러오기 핸들러 (학생 원장의 정규 수업 시간표를 이번 주로 일괄 가져오기)
  const handleLoadDefaultSchedule = () => {
    const confirmMsg = `학생 원장에 등록된 정규 수업 시간표를 이번 주(${currentMonday} ~ ${sundayDate})로 불러오시겠습니까?\n\n※ 중복 시간은 1건으로 정제되며, 기존에 등록된 이번 주 수업 일정이 있다면 기본 시간표로 새로 대체됩니다.`;

    showConfirm({
      title: '기본 시간표 불러오기',
      message: confirmMsg,
      type: 'primary',
      confirmText: '불러오기',
      cancelText: '취소',
      onConfirm: async () => {
        try {
          const updatedPlan = await Database.loadWeeklyPlanFromStudentDefaults(currentMonday);
          await loadWeekData(currentMonday);
          const count = updatedPlan?.scheduleItems?.length || 0;
          showToast(`학생 기본 시간표 ${count}건을 성공적으로 불러왔습니다.`, 'success');
        } catch (err) {
          showToast('기본 시간표 불러오기 실패: ' + getErrorMessage(err), 'error');
        }
      },
    });
  };

  // 이번 주 시간표 전체 비우기 핸들러 (잘못 등록되거나 겹친 일정 일괄 정리)
  const handleClearWeek = () => {
    const confirmMsg = `이번 주(${currentMonday} ~ ${sundayDate})에 등록된 모든 수업 일정을 비우시겠습니까?\n\n※ 작성 완료된 과거 수업 일지는 안전하게 보관되며, 시간표의 수업 배치만 깨끗이 비워집니다.`;

    showConfirm({
      title: '이번 주 시간표 비우기',
      message: confirmMsg,
      type: 'danger',
      confirmText: '시간표 비우기',
      cancelText: '취소',
      onConfirm: async () => {
        try {
          await Database.clearWeeklyPlan(currentMonday);
          await loadWeekData(currentMonday);
          showToast('이번 주 시간표의 모든 수업 일정이 초기화되었습니다.', 'info');
        } catch (err) {
          showToast('시간표 비우기 실패: ' + getErrorMessage(err), 'error');
        }
      },
    });
  };

  // 인쇄 및 문서 내보내기 핸들러
  const handleExportPdf = async () => {
    if (!weeklyPlan) return;
    await exportWeeklyReportPdf(weeklyPlan);
  };

  const handlePrint = async () => {
    if (!weeklyPlan) return;
    await printWeeklyReport(weeklyPlan);
  };

  const handleExportHwpx = async () => {
    if (!weeklyPlan) return;
    await shareWeeklyReportHwpx(weeklyPlan);
  };

  const handleExportDocx = async () => {
    if (!weeklyPlan) return;
    await shareWeeklyReportDocx(weeklyPlan);
  };

  // 주간 총 수업 건수
  const totalScheduleCount = useMemo(() => {
    return Object.values(dailyData).reduce((sum, list) => sum + (list?.length || 0), 0);
  }, [dailyData]);

  // 날짜·시간대별 일정 사전 그룹핑 (77개 셀 렌더 시 O(1) 조회)
  const slotItemsMap = useMemo(() => {
    const map: Record<string, DailyScheduleEntry[]> = {};
    Object.entries(dailyData).forEach(([dateStr, dayItems]) => {
      (dayItems || []).forEach((item) => {
        const h = extractHour(item.classTime || item.startTime);
        const bucketHour = h <= 9 ? 9 : h >= 20 ? 20 : h;
        const key = `${dateStr}-${bucketHour}`;
        if (!map[key]) map[key] = [];
        map[key].push(item);
      });
    });
    return map;
  }, [dailyData]);

  // 원클릭 수업 일지 바로가기 핸들러
  const handleQuickNavigateToDiary = (
    e: React.MouseEvent<HTMLElement> | null,
    item: DailyScheduleEntry,
    dateStr: string
  ) => {
    if (e) e.stopPropagation();
    if (!onNavigateToDiary) return;
    onNavigateToDiary({
      studentId: item.studentId,
      date: dateStr,
      classTime: item.classTime || item.startTime || '10:00',
      course: item.course || item.subject || '',
      diaryId: item.record?.id || null,
    });
  };

  // 드래그 앤 드롭으로 수업 시간/요일 이동
  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    item: DailyScheduleEntry,
    sourceDate: string
  ) => {
    setDraggedItem({ item, sourceDate });
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (
    e: React.DragEvent<HTMLDivElement | HTMLTableCellElement>,
    targetKey: string
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverKey !== targetKey) {
      setDragOverKey(targetKey);
    }
  };

  const handleDragLeave = () => {
    setDragOverKey(null);
  };

  const handleDropOnSlot = async (
    e: React.DragEvent<HTMLDivElement | HTMLTableCellElement>,
    targetDateStr: string,
    targetHour: number | null = null
  ) => {
    e.preventDefault();
    setDragOverKey(null);
    if (!draggedItem || !weeklyPlan) return;

    const { item, sourceDate } = draggedItem;
    setDraggedItem(null);

    const origTime = item.classTime || item.startTime || '10:00';
    const minutePart = origTime.includes(':') ? origTime.split(':')[1].slice(0, 2) : '00';
    const nextStartTime =
      targetHour !== null
        ? `${String(targetHour).padStart(2, '0')}:${minutePart}`
        : origTime;

    if (sourceDate === targetDateStr && nextStartTime === origTime) return;

    try {
      const [y, m, d] = targetDateStr.split('-').map(Number);
      const nextDayOfWeek = new Date(y, m - 1, d).getDay() || 7;

      if (item.planItem) {
        const planItemId = item.planItem.id;
        const items = Array.isArray(weeklyPlan.scheduleItems) ? [...weeklyPlan.scheduleItems] : [];
        const idx = items.findIndex((it) => it.id === planItemId);
        if (idx >= 0) {
          items[idx] = {
            ...items[idx],
            date: targetDateStr,
            dayOfWeek: nextDayOfWeek,
            startTime: nextStartTime,
          };
          await Database.saveWeeklyPlan(currentMonday, { ...weeklyPlan, scheduleItems: items });
        }
      }

      if (item.record?.id) {
        await Database.updateClassRecord(item.record.id, {
          class_date: targetDateStr,
          class_time: nextStartTime,
        });
      }

      await loadWeekData(currentMonday);
      showToast(`${item.studentName} 수업이 ${targetDateStr.slice(5)} ${nextStartTime}(으)로 이동되었습니다.`, 'success');
    } catch (err) {
      showToast('일정 이동 실패: ' + getErrorMessage(err), 'error');
    }
  };

  // 전역 키보드 단축키 연동 (Ctrl+S: 주간 메모 저장, Ctrl+N: 새 일정 추가)
  const shortcutsRef = useRef({ save: handleSaveNotes, create: () => {} });
  shortcutsRef.current = {
    save: handleSaveNotes,
    create: () => handleOpenAddSchedule(currentMonday, 10),
  };

  useEffect(() => {
    const onShortcutSave = () => shortcutsRef.current.save();
    const onShortcutNew = () => shortcutsRef.current.create();
    window.addEventListener('mydiary:shortcut-save', onShortcutSave);
    window.addEventListener('mydiary:shortcut-new', onShortcutNew);
    return () => {
      window.removeEventListener('mydiary:shortcut-save', onShortcutSave);
      window.removeEventListener('mydiary:shortcut-new', onShortcutNew);
    };
  }, []);

  return (
    <div className="tab-container weekly-schedule-tab">
      {/* 1. 상단 컨트롤 바 */}
      <div className="tab-top-bar weekly-top-toolbar">
        {/* 주차 이동 버튼 */}
        <div className="week-nav-controls">
          <button className="icon-btn" onClick={handlePrevWeek} title="이전 주">
            <ChevronLeft size={18} />
          </button>
          <div className="current-week-display">
            <CalendarIcon size={18} className="text-primary" />
            <span className="week-range-text">
              {currentMonday} ~ {sundayDate}
            </span>
          </div>
          <button className="icon-btn" onClick={handleNextWeek} title="다음 주">
            <ChevronRight size={18} />
          </button>
          <button className="btn-secondary sm" onClick={handleCurrentWeek}>
            이번 주
          </button>
        </div>

        {/* 뷰 모드 탭 (주간 전체 표 vs 요일별 카드) */}
        <div className="view-mode-toggle-group" role="tablist" aria-label="시간표 보기 방식">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'table'}
            className={`view-mode-btn ${viewMode === 'table' ? 'active' : ''}`}
            onClick={() => setViewMode('table')}
            title="스마트폰 앱 및 PDF 서식의 주간 전체 시간표"
          >
            <LayoutGrid size={15} /> 주간 전체 표 (PDF 서식)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'cards'}
            className={`view-mode-btn ${viewMode === 'cards' ? 'active' : ''}`}
            onClick={() => setViewMode('cards')}
            title="요일별 카드 뷰"
          >
            <Columns size={15} /> 요일별 상세 보기
          </button>
        </div>

        {/* 액션 버튼 그룹 (슬림화 드롭다운 그룹) */}
        <div className="week-actions-group" ref={toolbarDropdownRef}>
          <button
            className="btn-primary sm"
            onClick={() => handleOpenAddSchedule(currentMonday, 10)}
            title="새 수업 일정 등록 (단축키: Ctrl+N)"
          >
            <Plus size={15} /> 일정 추가
          </button>

          {/* 시간표 관리 드롭다운 */}
          <div className="toolbar-dropdown-wrapper">
            <button
              type="button"
              aria-expanded={openDropdown === 'manage'}
              aria-haspopup="menu"
              className={`btn-secondary sm ${openDropdown === 'manage' ? 'active' : ''}`}
              onClick={() => setOpenDropdown(openDropdown === 'manage' ? null : 'manage')}
            >
              <Settings2 size={15} /> 시간표 관리 <ChevronDown size={13} />
            </button>
            {openDropdown === 'manage' && (
              <div className="toolbar-dropdown-menu">
                <button
                  type="button"
                  className="toolbar-dropdown-item"
                  onClick={() => {
                    setOpenDropdown(null);
                    handleLoadDefaultSchedule();
                  }}
                >
                  <Sparkles size={14} className="text-primary" />
                  <span>기본 시간표 불러오기</span>
                </button>
                <button
                  type="button"
                  className="toolbar-dropdown-item"
                  onClick={() => {
                    setOpenDropdown(null);
                    handleCopyPrevWeek();
                  }}
                >
                  <Copy size={14} />
                  <span>이전 주 시간표 복사</span>
                </button>
                <div className="toolbar-dropdown-divider" />
                <button
                  type="button"
                  className="toolbar-dropdown-item danger"
                  onClick={() => {
                    setOpenDropdown(null);
                    handleClearWeek();
                  }}
                >
                  <RotateCcw size={14} />
                  <span>이번 주 시간표 비우기</span>
                </button>
              </div>
            )}
          </div>

          {/* 문서 내보내기 드롭다운 */}
          <div className="toolbar-dropdown-wrapper">
            <button
              type="button"
              aria-expanded={openDropdown === 'export'}
              aria-haspopup="menu"
              className={`btn-secondary sm ${openDropdown === 'export' ? 'active' : ''}`}
              onClick={() => setOpenDropdown(openDropdown === 'export' ? null : 'export')}
            >
              <FileDown size={15} /> 문서 내보내기 <ChevronDown size={13} />
            </button>
            {openDropdown === 'export' && (
              <div className="toolbar-dropdown-menu">
                <button
                  type="button"
                  className="toolbar-dropdown-item"
                  onClick={() => {
                    setOpenDropdown(null);
                    handleExportHwpx();
                  }}
                >
                  <FileDown size={14} className="text-primary" />
                  <span>한글 문서 (HWPX) 저장</span>
                </button>
                <button
                  type="button"
                  className="toolbar-dropdown-item"
                  onClick={() => {
                    setOpenDropdown(null);
                    handleExportDocx();
                  }}
                >
                  <FileDown size={14} />
                  <span>워드 문서 (DOCX) 저장</span>
                </button>
                <button
                  type="button"
                  className="toolbar-dropdown-item"
                  onClick={() => {
                    setOpenDropdown(null);
                    handleExportPdf();
                  }}
                >
                  <FileDown size={14} />
                  <span>A4 PDF 파일 저장</span>
                </button>
                <div className="toolbar-dropdown-divider" />
                <button
                  type="button"
                  className="toolbar-dropdown-item"
                  onClick={() => {
                    setOpenDropdown(null);
                    handlePrint();
                  }}
                >
                  <Printer size={14} />
                  <span>프린터 직접 인쇄</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 요약 바 */}
      <div className="weekly-sub-bar">
        <div className="week-stats">
          {loading ? (
            <span className="text-muted">
              <Clock size={14} /> 주간 일정을 불러오는 중...
            </span>
          ) : (
            <span>
              <CalendarIcon size={14} /> 이번 주 등록 수업: <strong>{totalScheduleCount}건</strong>
            </span>
          )}
        </div>
        <div className="view-hint">
          <span>
            <Info size={14} /> 카드를 <strong>드래그</strong>하여 시간/요일을 이동하거나, 카드 우측 <strong>일지 버튼(또는 더블클릭)</strong>으로 수업 일지를 즉시 작성하세요.
          </span>
        </div>
      </div>

      {/* 2. 본문 영역 */}
      {viewMode === 'table' ? (
        /* ▦ 주간 전체 표 (시간표 매트릭스) */
        <div className="weekly-matrix-container">
          <table className="weekly-matrix-table">
            <thead>
              <tr>
                <th className="time-col-header">구분</th>
                {WEEKDAYS.map((dayInfo, idx) => {
                  const dateStr = getDateFromMondayOffset(currentMonday, idx);
                  const isToday = dateStr === todayStr;
                  const isSunday = dayInfo.dayOfWeek === 7;
                  const isSaturday = dayInfo.dayOfWeek === 6;

                  return (
                    <th
                      key={dateStr}
                      className={`day-col-header ${isToday ? 'is-today' : ''} ${
                        isSunday ? 'sunday-col' : isSaturday ? 'saturday-col' : ''
                      }`}
                    >
                      <div className="header-day-name">{dayInfo.name}</div>
                      <div className="header-day-date">{dateStr.slice(5)}</div>
                      {isToday && <span className="today-badge">오늘</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {TIME_SLOTS.map((slot) => {
                // 12시 점심시간 배너 행 (가로 전체 병합)
                if (slot.isLunch) {
                  return (
                    <tr key="lunch-row" className="matrix-lunch-row">
                      <td className="time-slot-label lunch-label">{slot.label}</td>
                      <td colSpan={7} className="lunch-banner-cell">
                        <div className="lunch-banner-content">
                          <Coffee size={15} className="lunch-icon" />
                          <span className="lunch-title">12:00 ~ 13:00 점심 시간</span>
                        </div>
                      </td>
                    </tr>
                  );
                }

                // 일반 시간 슬롯 행
                return (
                  <tr key={slot.hour} className="matrix-time-row">
                    <td className="time-slot-label">{slot.label}</td>
                    {WEEKDAYS.map((dayInfo, idx) => {
                      const dateStr = getDateFromMondayOffset(currentMonday, idx);
                      const cellKey = `${dateStr}-${slot.hour}`;
                      const items = slotItemsMap[cellKey] || [];
                      const isToday = dateStr === todayStr;

                      return (
                        <td
                          key={cellKey}
                          className={`matrix-slot-cell ${isToday ? 'cell-today' : ''} ${
                            dragOverKey === cellKey ? 'drag-over-target' : ''
                          }`}
                          onDragOver={(e) => handleDragOver(e, cellKey)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDropOnSlot(e, dateStr, slot.hour)}
                        >
                          <div className="slot-cell-content">
                            {/* 일정 카드 목록 */}
                            {items.map((item) => {
                              const isDone = item.status === 'completed' || item.status === 'completed_extra';
                              return (
                                <div
                                  key={item.id}
                                  draggable
                                  onDragStart={(e) => handleDragStart(e, item, dateStr)}
                                  className={`matrix-schedule-badge ${isDone ? 'done' : 'pending'}`}
                                  onClick={() =>
                                    handleOpenEditSchedule(
                                      item.planItem ? { ...item.planItem, record: item.record } : item
                                    )
                                  }
                                  onDoubleClick={(e) => handleQuickNavigateToDiary(e, item, dateStr)}
                                  title={`클릭: 일정 수정 | 더블클릭: 일지 바로가기 | 드래그: 시간 이동 (${item.studentName})`}
                                >
                                  <div className="badge-header-row">
                                    <span className="badge-time">
                                      {item.classTime ? item.classTime.slice(0, 5) : `${slot.hour}:00`}
                                    </span>
                                    <div className="badge-header-right">
                                      <button
                                        type="button"
                                        className="badge-quick-diary-btn"
                                        onClick={(e) => handleQuickNavigateToDiary(e, item, dateStr)}
                                        title="수업 일지 바로 작성/열기"
                                      >
                                        <BookOpen size={10} />
                                      </button>
                                      <span className={`badge-status-dot ${isDone ? 'dot-done' : 'dot-pending'}`} />
                                    </div>
                                  </div>
                                  <div className="badge-student-name">
                                    {item.studentName}
                                  </div>
                                  {item.course && (
                                    <div className="badge-subject">{item.course}</div>
                                  )}
                                  {item.statusNote && (
                                    <div className="badge-note" title={item.statusNote}>
                                      {item.statusNote}
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            {/* 빈 자리 또는 추가 버튼 */}
                            <button
                              type="button"
                              className="slot-add-btn"
                              onClick={() => handleOpenAddSchedule(dateStr, slot.hour)}
                              title={`${dayInfo.name} ${slot.label} 수업 추가`}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* := 요일별 카드 뷰 (기존 7열 카드 목록) */
        <div className="weekly-grid-container">
          {WEEKDAYS.map((dayInfo, idx) => {
            const dateStr = getDateFromMondayOffset(currentMonday, idx);
            const isToday = dateStr === todayStr;
            const items = dailyData[dateStr] || [];
            const colKey = `col-${dateStr}`;

            return (
              <div
                key={dateStr}
                className={`day-column ${isToday ? 'is-today' : ''} ${
                  dragOverKey === colKey ? 'drag-over-target' : ''
                }`}
                onDragOver={(e) => handleDragOver(e, colKey)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDropOnSlot(e, dateStr, null)}
              >
                <div className="day-column-header">
                  <span className="day-name">{dayInfo.name}</span>
                  <span className="day-date">{dateStr.slice(5)}</span>
                  <button
                    className="day-header-add-btn"
                    onClick={() => handleOpenAddSchedule(dateStr, 10)}
                    title="이 날짜에 수업 추가"
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <div className="day-items-list">
                  {items.length === 0 ? (
                    <div className="no-schedules-placeholder">일정 없음</div>
                  ) : (
                    items.map((item) => {
                      const isDone = item.status === 'completed' || item.status === 'completed_extra';
                      return (
                        <div
                          key={item.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, item, dateStr)}
                          className={`schedule-card ${isDone ? 'done' : 'pending'}`}
                          onClick={() =>
                            handleOpenEditSchedule(
                              item.planItem ? { ...item.planItem, record: item.record } : item
                            )
                          }
                          onDoubleClick={(e) => handleQuickNavigateToDiary(e, item, dateStr)}
                        >
                          <div className="card-time-row">
                            <span className="card-time">
                              <Clock size={12} /> {item.classTime || '시간 미지정'}
                            </span>
                            <div className="card-status-actions">
                              <button
                                type="button"
                                className="badge-quick-diary-btn"
                                onClick={(e) => handleQuickNavigateToDiary(e, item, dateStr)}
                                title="수업 일지 바로 작성/열기"
                              >
                                <BookOpen size={11} />
                              </button>
                              <span className={`status-pill ${isDone ? 'completed' : 'planned'}`}>
                                {isDone ? (
                                  <>
                                    <CheckCircle2 size={11} /> 작성완료
                                  </>
                                ) : (
                                  '미작성'
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="card-student-name">{item.studentName}</div>

                          {item.course && <div className="card-course-badge">{item.course}</div>}

                          {item.statusNote && (
                            <div className="card-note-badge">{item.statusNote}</div>
                          )}

                          {item.phoneInfo && (
                            <div className="card-phone-hint">
                              {item.phoneInfo.split('\n')[0]}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. 주간 메모 섹션 */}
      <div className="weekly-notes-card">
        <div className="notes-header">
          <span className="notes-title">
            <Pin size={14} /> 주간 공지 및 주요 전달사항
          </span>
          <button className="btn-primary sm" onClick={handleSaveNotes}>
            <Save size={14} /> 메모 저장
          </button>
        </div>
        <textarea
          className="form-textarea notes-textarea"
          rows={3}
          value={mainNotes}
          onChange={(e) => setMainNotes(e.target.value)}
          placeholder="이번 주 학부모 상담 일정, 학원 휴강일, 주간 목표 등 주요 메모를 기록하세요..."
        />
      </div>

      {/* 4. 수업 일정 등록/수정 모달 */}
      <ScheduleModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveSchedule}
        onDelete={handleDeleteSchedule}
        initialData={modalInitialData}
        students={students}
        existingSchedules={weeklyPlan?.scheduleItems || []}
        onNavigateToDiary={onNavigateToDiary}
      />
    </div>
  );
};
