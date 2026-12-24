import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Database,
  getTodayDateString,
  getMondayOfWeek,
  getDateFromMondayOffset,
} from '../database/Database';
import { exportDiaryToHwpx, exportMultipleDiariesToHwpx } from '../services/HwpxExportService';
import { printClassRecords } from '../services/PrintService';
import { DiaryPrevRefCard } from './DiaryPrevRefCard';
import {
  BookOpen,
  Users,
  Save,
  Plus,
  Trash2,
  FileDown,
  Printer,
  Search,
  CheckCircle,
  FileText,
  Building2,
  Mail,
  Check,
  ClipboardList,
  MessageSquare,
} from 'lucide-react';
import { showToast, showConfirm, focusAppWindow } from '../utils/dialog';
import { formatDisplayTime } from '../utils/dateUtils';
import { isImeComposing } from '../utils/imeUtils';
import { useClickOutside } from '../hooks/useClickOutside';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useResizablePane } from '../hooks/useResizablePane';
import type {
  ClassRecord,
  DiaryNavigateParams,
  HwpxPreset,
  Student,
} from '../types/domain';

const CONTENT_PHRASES = [
  '개념 이해 및 기본 문제 풀이 완료',
  '응용/심화 문제 오답 정리',
  '단원 평가 실시 및 피드백',
  '지난 과제 점검 및 보충 설명',
];
const NOTES_PHRASES = [
  '수업 집중도가 높고 질문이 적극적임',
  '과제를 성실히 수행해 왔음',
  '개념 복습 및 연산 연습이 추가로 필요함',
  '다음 시간 교재 및 오답노트 지참 안내',
];

export interface ClassDiaryTabProps {
  initialParams?: DiaryNavigateParams | null;
  onDirtyChange?: (dirty: boolean) => void;
}

type DateFilterMode = 'all' | 'week' | 'month' | 'custom';
type AutoSaveStatus = 'idle' | 'saving' | 'saved';

interface DiaryFormData {
  studentId: string;
  classDate: string;
  classTime: string;
  course: string;
  content: string;
  homework: string;
  notes: string;
}

const getErrorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

export const ClassDiaryTab: React.FC<ClassDiaryTabProps> = ({
  initialParams,
  onDirtyChange,
}) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<ClassRecord[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>('all');
  const [customFromDate, setCustomFromDate] = useState('');
  const [hwpxPreset, setHwpxPreset] = useState<HwpxPreset>('standard');
  const [hwpxMenuOpen, setHwpxMenuOpen] = useState(false);
  const [customToDate, setCustomToDate] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  // 포커스 안전 유지 및 1회성 initialParams 처리용 Refs
  const initialHandledRef = useRef(false);
  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);
  const lastFocusedFieldRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const hwpxMenuRef = useRef<HTMLDivElement>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);
  // 저장 버튼 최근 피드백 및 자동 저장 상태
  const [isSavedRecently, setIsSavedRecently] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState('');

  const railPane = useResizablePane({
    storageKey: 'mydiary_pane_diary_rail',
    defaultWidth: 195,
    minWidth: 150,
    maxWidth: 280,
  });
  const listPane = useResizablePane({
    storageKey: 'mydiary_pane_diary_list',
    defaultWidth: 320,
    minWidth: 240,
    maxWidth: 460,
  });

  const clearAutoSaveTimer = () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
  };

  const updateDirty = (dirty: boolean) => {
    setIsDirty(dirty);
    if (onDirtyChange) onDirtyChange(dirty);
  };

  useClickOutside(hwpxMenuRef, hwpxMenuOpen, () => setHwpxMenuOpen(false));
  useEscapeKey(hwpxMenuOpen, () => setHwpxMenuOpen(false));

  const confirmDiscardIfDirty = (action: () => void) => {
    if (!isDirty) {
      action();
      return;
    }
    showConfirm({
      title: '작성 중인 내용 확인',
      message: '저장하지 않은 변경사항이 있습니다.\n저장하지 않고 이동하시겠습니까?',
      type: 'warning',
      confirmText: '이동하기',
      cancelText: '계속 작성',
      onConfirm: () => {
        updateDirty(false);
        action();
      },
    });
  };

  // 필드 포커스 및 윈도우 OS 포커스 강제 복원 헬퍼
  const ensureFieldFocus = (
    e?: React.FocusEvent<HTMLElement> | React.MouseEvent<HTMLElement>
  ) => {
    if (e && e.target instanceof HTMLElement) {
      lastFocusedFieldRef.current = e.target;
    }
    focusAppWindow();
  };

  // 탭 마운트 시 즉시 창 포커스 보장 및 타이머 정리
  useEffect(() => {
    focusAppWindow();
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      clearAutoSaveTimer();
    };
  }, []);

  // 일지 폼 상태
  const [formData, setFormData] = useState<DiaryFormData>({
    studentId: '',
    classDate: getTodayDateString(),
    classTime: '10:00',
    course: '수학',
    content: '',
    homework: '',
    notes: '',
  });
  const formDataRef = useRef(formData);
  formDataRef.current = formData;
  const selectedRecordIdRef = useRef(selectedRecordId);
  selectedRecordIdRef.current = selectedRecordId;

  const populateForm = (rec: ClassRecord) => {
    clearAutoSaveTimer();
    const rawTime = rec.class_time || rec.time || rec.classTime || '10:00';
    const normalizedTime = formatDisplayTime(rawTime);
    setFormData({
      studentId: rec.student_id || rec.studentId || '',
      classDate: rec.class_date || rec.date || getTodayDateString(),
      classTime: /^\d{2}:\d{2}$/.test(normalizedTime) ? normalizedTime : '10:00',
      course: rec.course || rec.subject || rec.book_issue_date || '',
      content: rec.content || '',
      homework: rec.homework || rec.assignment || '',
      notes: rec.notes || rec.special_notes || rec.memo || '',
    });
    setAutoSaveStatus('idle');
    updateDirty(false);
  };

  const loadData = async (keepRecordId: string | null = null) => {
    const allStudents = await Database.getAllStudents();
    const allRecords = await Database.getAllRecords();
    setStudents(allStudents);
    setRecords(allRecords);

    // 1순위: 방금 저장했거나 명시적으로 유지를 요청한 recordId가 있는 경우 (최우선 동기화)
    const targetId = keepRecordId || selectedRecordId;
    if (targetId) {
      const existing = allRecords.find((r) => r.id === targetId);
      if (existing) {
        setSelectedRecordId(existing.id);
        setSelectedStudentId(existing.student_id || existing.studentId || '');
        populateForm(existing);
        return;
      }
    }

    // 2순위: 최초 진입 시 initialParams가 있고 아직 처리되지 않은 경우 (1회성 소비)
    if (initialParams?.studentId && !initialHandledRef.current) {
      initialHandledRef.current = true;
      setSelectedStudentId(initialParams.studentId);

      // 1순위: diaryId가 전달된 경우
      let found: ClassRecord | undefined;
      if (initialParams.diaryId) {
        found = allRecords.find((r) => r.id === initialParams.diaryId);
      }
      // 2순위: diaryId가 없더라도 해당 날짜 + 학생 조합의 일지가 이미 존재하는 경우 자동 연동
      if (!found && initialParams.date) {
        found = allRecords.find(
          (r) =>
            (r.student_id === initialParams.studentId || r.studentId === initialParams.studentId) &&
            (r.class_date === initialParams.date || r.date === initialParams.date)
        );
      }

      if (found) {
        setSelectedRecordId(found.id);
        populateForm(found);
      } else {
        setSelectedRecordId(null);
        setFormData({
          studentId: initialParams.studentId,
          classDate: initialParams.date || getTodayDateString(),
          classTime: initialParams.classTime || '10:00',
          course: initialParams.course || '수학',
          content: '',
          homework: '',
          notes: '',
        });
      }
    } else if (allStudents.length > 0 && !selectedStudentId) {
      setSelectedStudentId(allStudents[0].id);
      setFormData((prev) => ({ ...prev, studentId: allStudents[0].id }));
    }
  };

  useEffect(() => {
    initialHandledRef.current = false;
    loadData();
  }, [initialParams]);

  const handleFieldChange = <K extends keyof DiaryFormData>(
    field: K,
    value: DiaryFormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    updateDirty(true);
  };

  const handleSelectRecord = (rec: ClassRecord) => {
    if (rec.id === selectedRecordId) return;
    confirmDiscardIfDirty(() => {
      clearAutoSaveTimer();
      setSelectedRecordId(rec.id);
      setSelectedStudentId(rec.student_id || rec.studentId || '');
      populateForm(rec);
    });
  };

  const handleNewDiary = () => {
    confirmDiscardIfDirty(() => {
      clearAutoSaveTimer();
      setSelectedRecordId(null);
      setFormData({
        studentId: selectedStudentId || students[0]?.id || '',
        classDate: getTodayDateString(),
        classTime: '10:00',
        course: '수학',
        content: '',
        homework: '',
        notes: '',
      });
      setAutoSaveStatus('idle');
      setLastSavedAt('');
      updateDirty(false);
    });
  };

  const performSave = async ({ isAuto = false }: { isAuto?: boolean } = {}) => {
    if (isSavingRef.current) return;

    const latestForm = formDataRef.current;
    const currentRecordId = selectedRecordIdRef.current;

    if (!latestForm.studentId) {
      if (!isAuto) {
        showToast('학생을 선택해 주세요.', 'warning');
      }
      return;
    }

    if (
      isAuto &&
      !currentRecordId &&
      !(latestForm.content || '').trim() &&
      !(latestForm.homework || '').trim() &&
      !(latestForm.notes || '').trim()
    ) {
      return;
    }

    isSavingRef.current = true;
    if (isAuto) {
      setAutoSaveStatus('saving');
    }

    try {
      const recordPayload = {
        student_id: latestForm.studentId,
        class_date: latestForm.classDate,
        class_time: latestForm.classTime,
        course: latestForm.course,
        content: latestForm.content,
        homework: latestForm.homework,
        notes: latestForm.notes,
      };

      let targetId = currentRecordId;
      if (currentRecordId) {
        await Database.updateClassRecord(currentRecordId, recordPayload);
        if (!isAuto) {
          showToast('수업 일지가 성공적으로 수정되었습니다.', 'success');
        }
      } else {
        const newRec = await Database.addClassRecord(recordPayload);
        targetId = newRec.id;
        setSelectedRecordId(newRec.id);
        if (!isAuto) {
          showToast('새 수업 일지가 성공적으로 등록되었습니다.', 'success');
        }
      }

      const savedTimeText = new Date().toTimeString().slice(0, 8);
      setLastSavedAt(savedTimeText);
      setAutoSaveStatus('saved');
      updateDirty(false);

      if (isAuto) {
        // 자동 저장 시에는 입력 폼과 포커스를 건드리지 않고 좌측 목록만 조용히 동기화
        const latestRecords = await Database.getAllRecords();
        setRecords(latestRecords);
      } else {
        setIsSavedRecently(true);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => setIsSavedRecently(false), 2000);

        await loadData(targetId);

        focusAppWindow();
        if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
        focusTimerRef.current = setTimeout(() => {
          if (lastFocusedFieldRef.current && typeof lastFocusedFieldRef.current.focus === 'function') {
            lastFocusedFieldRef.current.focus({ preventScroll: true });
          } else if (contentTextareaRef.current) {
            contentTextareaRef.current.focus({ preventScroll: true });
          }
        }, 50);
      }
    } catch (err) {
      if (isAuto) {
        setAutoSaveStatus('idle');
      } else {
        showToast('저장 실패: ' + getErrorMessage(err), 'error');
      }
    } finally {
      isSavingRef.current = false;
    }
  };

  const handleSave = async () => {
    clearAutoSaveTimer();
    await performSave({ isAuto: false });
  };

  // 디바운스 자동 저장 (1.2초 유휴 시 커서 유지한 채 백그라운드 저장)
  useEffect(() => {
    if (!isDirty || !formData.studentId) return;
    if (
      !selectedRecordId &&
      !(formData.content || '').trim() &&
      !(formData.homework || '').trim() &&
      !(formData.notes || '').trim()
    ) {
      return;
    }

    clearAutoSaveTimer();
    autoSaveTimerRef.current = setTimeout(() => {
      performSave({ isAuto: true });
    }, 1200);

    return () => clearAutoSaveTimer();
  }, [formData, isDirty, selectedRecordId]);

  const handleDeleteClick = () => {
    if (!selectedRecordId) return;
    showConfirm({
      title: '수업 일지 삭제',
      message: '정말 이 수업 일지를 삭제하시겠습니까?\n삭제된 일지는 복구할 수 없습니다.',
      type: 'danger',
      confirmText: '삭제',
      cancelText: '취소',
      onConfirm: async () => {
        try {
          clearAutoSaveTimer();
          await Database.deleteClassRecord(selectedRecordId);
          showToast('수업 일지가 삭제되었습니다.', 'info');
          setSelectedRecordId(null);
          setFormData({
            studentId: selectedStudentId || students[0]?.id || '',
            classDate: getTodayDateString(),
            classTime: '10:00',
            course: '수학',
            content: '',
            homework: '',
            notes: '',
          });
          setAutoSaveStatus('idle');
          setLastSavedAt('');
          updateDirty(false);
          await loadData();
        } catch (err) {
          showToast('삭제 실패: ' + getErrorMessage(err), 'error');
        }
      },
    });
  };

  // 학생 O(1) 조회 맵 & 학생별 일지 수 집계 맵
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const recordCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    records.forEach((r) => {
      const sid = r.student_id || r.studentId;
      if (sid) counts.set(sid, (counts.get(sid) || 0) + 1);
    });
    return counts;
  }, [records]);

  // 복합 필터링된 일지 목록 (학생, 과목, 본문, 과제, 특이사항 + 기간 필터)
  const filteredRecords = useMemo(() => {
    const todayStr = getTodayDateString();
    const mondayStr = getMondayOfWeek(new Date());
    const sundayStr = getDateFromMondayOffset(mondayStr, 6);
    const currentMonthPrefix = todayStr.slice(0, 7);

    return records.filter((r) => {
      const rStudentId = r.student_id || r.studentId || '';
      if (selectedStudentId && rStudentId !== selectedStudentId) return false;

      const rDate = r.class_date || r.date || '';
      if (dateFilterMode === 'week') {
        if (rDate < mondayStr || rDate > sundayStr) return false;
      } else if (dateFilterMode === 'month') {
        if (!rDate.startsWith(currentMonthPrefix)) return false;
      } else if (dateFilterMode === 'custom') {
        if (customFromDate && rDate < customFromDate) return false;
        if (customToDate && rDate > customToDate) return false;
      }

      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase().trim();
        const st = studentMap.get(rStudentId);
        const matchStudent = (st?.name || '').toLowerCase().includes(q);
        const matchCourse = (r.course || r.subject || '').toLowerCase().includes(q);
        const matchContent = (r.content || '').toLowerCase().includes(q);
        const matchHomework = (r.homework || r.assignment || '').toLowerCase().includes(q);
        const matchNotes = (r.notes || r.special_notes || r.memo || '').toLowerCase().includes(q);
        const matchDate = rDate.includes(q);
        return matchStudent || matchCourse || matchContent || matchHomework || matchNotes || matchDate;
      }
      return true;
    });
  }, [records, selectedStudentId, dateFilterMode, customFromDate, customToDate, searchFilter, studentMap]);

  // HWPX 한글 문서 저장
  const handleExportHwpx = async () => {
    const student = students.find((s) => s.id === formData.studentId);
    if (!student) {
      showToast('학생 정보를 찾을 수 없습니다.', 'warning');
      return;
    }

    const diaryForHwpx = {
      date: formData.classDate,
      title: `${student.name} 학생 ${formData.course || '수업'} 일지`,
      content: `[수업 시간] ${formData.classTime}\n[과정/교재] ${formData.course}\n\n■ 학습 진도 및 지도 내용\n${formData.content || '(내용 없음)'}\n\n■ 과제 및 숙제\n${formData.homework || '(없음)'}\n\n■ 수업 태도 및 특이사항\n${formData.notes || '(특이사항 없음)'}`,
    };

    await exportDiaryToHwpx(student, diaryForHwpx, { preset: hwpxPreset });
    setHwpxMenuOpen(false);
  };

  // 현재 검색/필터된 일지 목록 전체 HWPX 일괄 저장
  const handleExportBulkHwpx = async () => {
    if (filteredRecords.length === 0) {
      showToast('내보낼 수업 일지가 없습니다.', 'warning');
      return;
    }
    const targetSt = students.find((s) => s.id === selectedStudentId);
    const labelName = targetSt ? `${targetSt.name}학생` : '전체학생';
    await exportMultipleDiariesToHwpx(filteredRecords, students, {
      preset: hwpxPreset,
      labelName,
    });
    setHwpxMenuOpen(false);
  };

  // 인쇄 / PDF 출력
  const handlePrint = async () => {
    const student = students.find((s) => s.id === formData.studentId);
    if (!student) return;

    const currentRecord: ClassRecord = {
      id: selectedRecordId || 'preview',
      class_date: formData.classDate,
      class_time: formData.classTime,
      course: formData.course,
      content: `${formData.content}\n\n[과제]: ${formData.homework || '없음'}\n[특이사항]: ${formData.notes || '없음'}`,
    };

    await printClassRecords(student, [currentRecord], formData.classDate);
  };

  // 현재 대상 학생의 직전 수업 일지 탐색
  const prevRecord = useMemo(() => {
    const targetStudentId = formData.studentId || selectedStudentId;
    if (!targetStudentId) return null;
    const studentRecs = records
      .filter((r) => (r.student_id || r.studentId) === targetStudentId && r.id !== selectedRecordId)
      .sort((a, b) => (b.class_date || b.date || '').localeCompare(a.class_date || a.date || ''));
    return studentRecs[0] || null;
  }, [records, formData.studentId, selectedStudentId, selectedRecordId]);

  const handleApplyPrevRecord = () => {
    if (!prevRecord) return;
    const prevCourse = prevRecord.course || prevRecord.subject || formData.course;
    const prevHw = prevRecord.homework || prevRecord.assignment || '';
    const nextContent = prevHw
      ? `[직전 과제 점검] ${prevHw}\n${formData.content || ''}`.trim()
      : formData.content || '';
    setFormData((prev) => ({
      ...prev,
      course: prevCourse,
      content: nextContent,
    }));
    updateDirty(true);
    showToast('직전 수업의 교재와 과제를 현재 일지에 불러왔습니다.', 'info');
  };

  const handleAppendPhrase = (field: 'content' | 'notes', phrase: string) => {
    setFormData((prev) => {
      const current = (prev[field] || '').trim();
      const updated = current ? `${current}\n• ${phrase}` : `• ${phrase}`;
      return { ...prev, [field]: updated };
    });
    updateDirty(true);
  };

  const currentStudent = studentMap.get(formData.studentId);

  // 전역 키보드 단축키 연동 (Ctrl+S: 저장, Ctrl+N: 새 일지, Ctrl+F: 검색 포커스)
  const shortcutsRef = useRef({ save: handleSave, create: handleNewDiary });
  shortcutsRef.current = { save: handleSave, create: handleNewDiary };

  useEffect(() => {
    const onShortcutSave = () => shortcutsRef.current.save();
    const onShortcutNew = () => shortcutsRef.current.create();
    const onShortcutSearch = () => searchInputRef.current?.focus();
    window.addEventListener('mydiary:shortcut-save', onShortcutSave);
    window.addEventListener('mydiary:shortcut-new', onShortcutNew);
    window.addEventListener('mydiary:shortcut-search', onShortcutSearch);
    return () => {
      window.removeEventListener('mydiary:shortcut-save', onShortcutSave);
      window.removeEventListener('mydiary:shortcut-new', onShortcutNew);
      window.removeEventListener('mydiary:shortcut-search', onShortcutSearch);
    };
  }, []);

  const hwpxPresets: Array<{ id: HwpxPreset; label: string; Icon: typeof FileText }> = [
    { id: 'standard', label: '표준형 (기본 관찰일지 표)', Icon: FileText },
    { id: 'approval', label: '결재란 포함형 (담당·원장·학부모 서명)', Icon: Building2 },
    { id: 'narrative', label: '학부모 상담용 (가정 연계 리포트)', Icon: Mail },
  ];

  const periodFilters: Array<{ id: DateFilterMode; label: string }> = [
    { id: 'all', label: '전체' },
    { id: 'week', label: '이번 주' },
    { id: 'month', label: '이번 달' },
    { id: 'custom', label: '기간 지정' },
  ];

  return (
    <div className="tab-container class-diary-tab">
      {/* 1열: 와이드 데스크톱 3단 학생 빠른 선택 레일 */}
      <aside className="diary-student-rail" style={{ width: `${railPane.width}px` }}>
        <div className="rail-header">
          <Users size={14} className="text-primary" />
          <span>학생 빠른 선택</span>
        </div>
        <div className="rail-student-list">
          <button
            type="button"
            className={`rail-student-item ${selectedStudentId === '' ? 'active' : ''}`}
            onClick={() => {
              if (selectedStudentId === '') return;
              confirmDiscardIfDirty(() => {
                clearAutoSaveTimer();
                setSelectedStudentId('');
                setSelectedRecordId(null);
                setAutoSaveStatus('idle');
              });
            }}
          >
            <span className="rail-student-name">전체 학생 보기</span>
            <span className="rail-count-badge">{records.length}</span>
          </button>
          {students.map((s) => {
            const count = recordCountMap.get(s.id) || 0;
            const isSelected = selectedStudentId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                className={`rail-student-item ${isSelected ? 'active' : ''} ${
                  s.status === 'paused' ? 'is-paused' : ''
                }`}
                onClick={() => {
                  if (selectedStudentId === s.id) return;
                  confirmDiscardIfDirty(() => {
                    clearAutoSaveTimer();
                    setSelectedStudentId(s.id);
                    setFormData((prev) => ({
                      ...prev,
                      studentId: s.id,
                      course: s.course || s.subject || prev.course,
                    }));
                    setSelectedRecordId(null);
                    setAutoSaveStatus('idle');
                    updateDirty(false);
                  });
                }}
              >
                <div className="rail-student-meta">
                  <span className="rail-student-name">{s.name}</span>
                  <span className="rail-student-sub">{s.school_grade || s.grade || '재원'}</span>
                </div>
                <span className="rail-count-badge">{count}</span>
              </button>
            );
          })}
        </div>
      </aside>

      <div
        className={`pane-resizer ${railPane.isResizing ? 'resizing' : ''}`}
        role="separator"
        aria-orientation="vertical"
        title="드래그하여 너비 조절 (더블클릭: 기본 크기)"
        onMouseDown={railPane.handleMouseDown}
        onDoubleClick={railPane.handleDoubleClick}
      />

      {/* 2열: 일지 타임라인 및 복합 검색 패널 */}
      <div className="diary-list-sidebar" style={{ width: `${listPane.width}px` }}>
        <div className="diary-sidebar-header">
          <div className="search-input-box">
            <Search size={14} className="text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="과목, 진도, 과제, 특이사항 검색 (Ctrl+F)"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
            />
          </div>

          {/* 기간 복합 필터 칩 (G5) */}
          <div className="diary-period-filter-bar">
            {periodFilters.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`period-chip-btn ${dateFilterMode === p.id ? 'active' : ''}`}
                onClick={() => setDateFilterMode(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>

          {dateFilterMode === 'custom' && (
            <div className="custom-date-range-row">
              <input
                type="date"
                className="form-input sm"
                value={customFromDate}
                onChange={(e) => setCustomFromDate(e.target.value)}
                title="시작일"
              />
              <span>~</span>
              <input
                type="date"
                className="form-input sm"
                value={customToDate}
                onChange={(e) => setCustomToDate(e.target.value)}
                title="종료일"
              />
            </div>
          )}

          <button className="btn-primary full-width" onClick={handleNewDiary} title="단축키: Ctrl+N">
            <Plus size={15} /> 새 일지 작성 ({filteredRecords.length}건)
          </button>
        </div>

        <div className="diary-records-scroll">
          {filteredRecords.length === 0 ? (
            <div className="empty-notice">조건에 맞는 수업 일지가 없습니다.</div>
          ) : (
            filteredRecords.map((rec) => {
              const st = studentMap.get(rec.student_id || rec.studentId || '');
              const isSelected = selectedRecordId === rec.id;
              return (
                <div
                  key={rec.id}
                  role="button"
                  tabIndex={0}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`diary-item-card ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSelectRecord(rec)}
                  onKeyDown={(e) => {
                    if (isImeComposing(e)) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectRecord(rec);
                    }
                  }}
                  title="클릭하여 이 수업 일지 수정 및 상세 보기"
                >
                  <div className="diary-item-header">
                    <span className="diary-date">{rec.class_date || rec.date}</span>
                    <span className="diary-time">{rec.class_time || rec.time || rec.classTime}</span>
                  </div>
                  <div className="diary-item-title">
                    <strong>{st?.name || '학생'}</strong> - {rec.course || rec.subject || rec.book_issue_date || '수업'}
                  </div>
                  <p className="diary-item-snippet">{rec.content || '(내용 없음)'}</p>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div
        className={`pane-resizer ${listPane.isResizing ? 'resizing' : ''}`}
        role="separator"
        aria-orientation="vertical"
        title="드래그하여 너비 조절 (더블클릭: 기본 크기)"
        onMouseDown={listPane.handleMouseDown}
        onDoubleClick={listPane.handleDoubleClick}
      />

      {/* 3열: 정밀 수업 일지 에디터 패널 */}
      <div className="diary-editor-panel">
        <div className="editor-top-actions">
          <div className="editor-title-area">
            <h2>{selectedRecordId ? '수업 일지 상세 및 수정' : '새 수업 일지 작성'}</h2>
            {currentStudent && (
              <span className="target-student-badge">
                {currentStudent.name} ({currentStudent.school_grade || currentStudent.grade || '일반'})
              </span>
            )}
            {autoSaveStatus === 'saving' ? (
              <span className="autosave-status-badge saving">자동 저장 중...</span>
            ) : isDirty ? (
              <span className="unsaved-dirty-badge">● 작성 중 (자동 저장 대기)</span>
            ) : autoSaveStatus === 'saved' && lastSavedAt ? (
              <span className="autosave-status-badge saved">
                <CheckCircle size={12} /> 자동 저장됨 {lastSavedAt}
              </span>
            ) : null}
          </div>

          <div className="btn-group">
            <div className="toolbar-dropdown-wrapper" ref={hwpxMenuRef}>
              <button
                type="button"
                className="btn-secondary"
                aria-expanded={hwpxMenuOpen}
                aria-haspopup="menu"
                onClick={() => setHwpxMenuOpen(!hwpxMenuOpen)}
              >
                <FileDown size={15} /> 한글(HWPX) 양식 저장 ▾
              </button>
              {hwpxMenuOpen && (
                <div className="toolbar-dropdown-menu hwpx-preset-dropdown">
                  <div className="hwpx-preset-section-title">1. HWPX 문서 서식 프리셋</div>
                  {hwpxPresets.map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      className={`toolbar-dropdown-item ${hwpxPreset === id ? 'selected-preset' : ''}`}
                      onClick={() => setHwpxPreset(id)}
                    >
                      <Icon size={14} />
                      <span>{label}</span>
                      {hwpxPreset === id && <Check size={14} className="preset-check-icon" />}
                    </button>
                  ))}
                  <div className="toolbar-dropdown-divider" />
                  <div className="hwpx-preset-section-title">2. 저장 실행 범위 선택</div>
                  <button type="button" className="toolbar-dropdown-item primary-action" onClick={handleExportHwpx}>
                    <FileDown size={14} /> 현재 작성 일지 1건 HWPX 저장
                  </button>
                  <button type="button" className="toolbar-dropdown-item" onClick={handleExportBulkHwpx}>
                    <FileDown size={14} /> 좌측 필터된 일지 일괄 저장 ({filteredRecords.length}건)
                  </button>
                </div>
              )}
            </div>
            <button className="btn-secondary" onClick={handlePrint}>
              <Printer size={15} /> 인쇄 / 미리보기
            </button>
            {selectedRecordId && (
              <button className="btn-danger" onClick={handleDeleteClick}>
                <Trash2 size={15} /> 삭제
              </button>
            )}
            <button
              type="button"
              className={`btn-primary ${isSavedRecently ? 'btn-saved-success' : ''}`}
              onClick={handleSave}
              title="단축키: Ctrl+S"
            >
              {isSavedRecently ? <CheckCircle size={15} /> : <Save size={15} />}
              {isSavedRecently ? '저장 완료!' : '저장하기'}
            </button>
          </div>
        </div>

        {/* 직전 수업 기록 참조 카드 */}
        <DiaryPrevRefCard prevRecord={prevRecord} onApply={handleApplyPrevRecord} />

        <div className="diary-form-body">
          {/* 기본 메타데이터 그리드 (학생, 날짜, 시간, 과목) */}
          <div className="form-row-grid">
            <div className="form-group">
              <label className="form-label">대상 학생 *</label>
              <select
                className="form-select"
                value={formData.studentId}
                onChange={(e) => {
                  setSelectedStudentId(e.target.value);
                  handleFieldChange('studentId', e.target.value);
                }}
                onFocus={ensureFieldFocus}
                onClick={ensureFieldFocus}
              >
                <option value="">학생을 선택하세요</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.school_grade || s.grade || '재원'})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">수업 일자 *</label>
              <input
                type="date"
                className="form-input"
                value={formData.classDate}
                onChange={(e) => handleFieldChange('classDate', e.target.value)}
                onFocus={ensureFieldFocus}
                onClick={ensureFieldFocus}
              />
            </div>

            <div className="form-group">
              <label className="form-label">수업 시간 *</label>
              <input
                type="time"
                className="form-input"
                value={formData.classTime}
                onChange={(e) => handleFieldChange('classTime', e.target.value)}
                onFocus={ensureFieldFocus}
                onClick={ensureFieldFocus}
              />
            </div>

            <div className="form-group">
              <label className="form-label">과정 / 교재 *</label>
              <input
                type="text"
                className="form-input"
                placeholder="예: 초등 수학 5-1 디딤돌"
                value={formData.course}
                onChange={(e) => handleFieldChange('course', e.target.value)}
                onFocus={ensureFieldFocus}
                onClick={ensureFieldFocus}
              />
            </div>
          </div>

          {/* 주요 텍스트 입력 영역 */}
          <div className="form-group">
            <div className="form-label-with-chips">
              <label className="form-label">
                <BookOpen size={14} /> 학습 진도 및 상세 지도 내용
              </label>
              <div className="quick-phrase-chips">
                {CONTENT_PHRASES.map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    className="phrase-chip-btn"
                    onClick={() => handleAppendPhrase('content', ph)}
                  >
                    + {ph}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              ref={contentTextareaRef}
              className="form-textarea"
              rows={6}
              placeholder="오늘 진행한 학습 진도, 개념 설명, 문제 풀이 결과 등을 상세히 기록하세요..."
              value={formData.content || ''}
              onChange={(e) => handleFieldChange('content', e.target.value)}
              onFocus={ensureFieldFocus}
            />
          </div>

          <div className="form-row-grid-2">
            <div className="form-group">
              <label className="form-label">
                <ClipboardList size={14} /> 과제 및 숙제 안내
              </label>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="다음 시간까지 완료할 문제집 페이지, 복습 과제 등을 입력하세요..."
                value={formData.homework || ''}
                onChange={(e) => handleFieldChange('homework', e.target.value)}
                onFocus={ensureFieldFocus}
              />
            </div>

            <div className="form-group">
              <div className="form-label-with-chips">
                <label className="form-label">
                  <MessageSquare size={14} /> 수업 태도 및 특이사항 / 학부모 전달사항
                </label>
                <div className="quick-phrase-chips">
                  {NOTES_PHRASES.slice(0, 2).map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      className="phrase-chip-btn"
                      onClick={() => handleAppendPhrase('notes', ph)}
                    >
                      + {ph}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="학생의 집중도, 학습 태도, 다음 수업 준비물 또는 학부모 상담 메모를 기록하세요..."
                value={formData.notes || ''}
                onChange={(e) => handleFieldChange('notes', e.target.value)}
                onFocus={ensureFieldFocus}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
