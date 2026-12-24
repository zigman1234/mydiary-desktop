// 데스크톱 / 웹 표준 AsyncStorage 호환 어댑터

import {
  getMondayOfWeek,
  getDateFromMondayOffset,
  getTodayDateString,
} from '../utils/dateUtils.ts';
import { formatPhoneInfo } from '../utils/phoneUtils.ts';
import { getTeacherProfile, saveTeacherProfile } from '../utils/profileUtils.ts';
import { THEME_PRESETS, THEME_STORAGE_KEY, getStoredTheme, applyTheme } from '../theme.ts';
import type {
  BackupPayload,
  ClassRecord,
  ClassRecordInput,
  ClassRecordWithStudent,
  DailyScheduleEntry,
  DefaultSchedule,
  ImportOptions,
  ImportResult,
  RawStudent,
  RollbackResult,
  RollbackSnapshot,
  ScheduleItem,
  Student,
  StudentInput,
  StudentStatus,
  StudentTerm,
  WeeklyPlan,
  WeeklyPlansMap,
} from '../types/domain.ts';

const AsyncStorage = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.error('AsyncStorage.getItem error:', e);
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.error('AsyncStorage.setItem error:', e);
    }
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.error('AsyncStorage.removeItem error:', e);
    }
  },
  clear: async (): Promise<void> => {
    try {
      localStorage.clear();
    } catch (e) {
      console.error('AsyncStorage.clear error:', e);
    }
  },
};

const STUDENTS_KEY = '@mydiary:students';
const RECORDS_KEY = '@mydiary:records';
const WEEKLY_PLANS_KEY = '@mydiary:weekly_plans';
const ROLLBACK_SNAPSHOT_KEY = '@mydiary:rollback_snapshot';

// 간단한 UUID 생성 헬퍼
const generateUUID = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r % 4) + 8;
    return v.toString(16);
  });
};

// 공통 유틸리티 re-export (하위 호환)
export {
  getMondayOfWeek,
  getDateFromMondayOffset,
  getTodayDateString,
  formatPhoneInfo,
};

export interface PauseStudentTermOptions {
  endDate?: string;
  reason?: string;
}

export interface ResumeStudentTermOptions {
  startDate?: string;
  reason?: string;
  defaultSchedules?: DefaultSchedule[];
}

/**
 * 기존 학생 데이터 하위 호환 및 수강 차수(terms) 정규화 헬퍼
 * - terms가 없는 구버전 데이터는 1차 수강으로 자동 정규화:
 *   1순위: 해당 학생의 첫 수업 일지 날짜 (class_date)
 *   2순위: 학생 등록일시 (created_at)
 *   3순위: 오늘 날짜
 */
export const normalizeStudent = (
  student: RawStudent,
  allRecords: ClassRecord[] = []
): Student => {
  if (!student || typeof student !== 'object') return student as Student;

  const hasValidTerms = Array.isArray(student.terms) && student.terms.length > 0;
  if (hasValidTerms && student.terms) {
    const currentTerm = student.terms[student.terms.length - 1];
    return {
      ...student,
      id: student.id || '',
      name: student.name || '',
      status: student.status || currentTerm.status || 'active',
      first_enrolled_date: student.first_enrolled_date || student.terms[0].start_date,
      current_term_number:
        student.current_term_number || currentTerm.term_number || student.terms.length,
      terms: student.terms,
    };
  }

  // terms가 없는 기존 학생 데이터 정규화
  let inferredStartDate: string | null = null;
  if (Array.isArray(allRecords) && allRecords.length > 0) {
    const studentRecords = allRecords.filter((r) => r.student_id === student.id && r.class_date);
    if (studentRecords.length > 0) {
      studentRecords.sort((a, b) => (a.class_date || '').localeCompare(b.class_date || ''));
      inferredStartDate = studentRecords[0].class_date || null;
    }
  }

  if (!inferredStartDate && student.start_date) {
    inferredStartDate = student.start_date;
  }
  if (!inferredStartDate && student.created_at) {
    inferredStartDate = student.created_at.split('T')[0];
  }
  if (!inferredStartDate) {
    inferredStartDate = getTodayDateString();
  }

  const initialStatus: StudentStatus = student.status || 'active';
  const initialTerms: StudentTerm[] = [
    {
      term_number: 1,
      start_date: inferredStartDate,
      end_date: null,
      status: initialStatus,
      reason: '최초 등록',
    },
  ];

  return {
    ...student,
    id: student.id || '',
    name: student.name || '',
    status: initialStatus,
    first_enrolled_date: student.first_enrolled_date || inferredStartDate,
    current_term_number: 1,
    terms: initialTerms,
  };
};

export const Database = {
  // --- 학생 (주소록) CRUD ---

  // 학생 전체 목록 조회 (정규화 및 Lazy 마이그레이션 적용)
  getAllStudents: async (): Promise<Student[]> => {
    try {
      const data = await AsyncStorage.getItem(STUDENTS_KEY);
      const rawStudents: RawStudent[] = data ? JSON.parse(data) : [];
      if (!Array.isArray(rawStudents) || rawStudents.length === 0) {
        return [];
      }

      // 정규화 대상 여부 검사
      const needsMigration = rawStudents.some(
        (s) => !Array.isArray(s.terms) || s.terms.length === 0
      );

      let records: ClassRecord[] = [];
      if (needsMigration) {
        try {
          const recData = await AsyncStorage.getItem(RECORDS_KEY);
          records = recData ? JSON.parse(recData) : [];
        } catch (err) {
          console.warn('Failed to load records for student migration:', err);
        }
      }

      const normalizedStudents = rawStudents.map((s) => normalizeStudent(s, records));

      // 마이그레이션이 필요한 학생이 있었을 경우 안전하게 1회 영구 동기화
      if (needsMigration) {
        AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(normalizedStudents)).catch((err) =>
          console.warn('Failed to persist migrated students:', err)
        );
      }

      // 기본적으로 한국어 가나다순(이름 오름차순) 정렬 제공
      normalizedStudents.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));

      return normalizedStudents;
    } catch (e) {
      console.error('Failed to get students:', e);
      return [];
    }
  },

  // 특정 학생 조회
  getStudentById: async (id: string): Promise<Student | null> => {
    try {
      const students = await Database.getAllStudents();
      const student = students.find((s) => s.id === id);
      return student || null;
    } catch (e) {
      console.error(`Failed to get student by id ${id}:`, e);
      return null;
    }
  },

  // 학생 추가 (1차 수강 자동 초기화)
  addStudent: async (studentData: StudentInput): Promise<Student> => {
    const today = getTodayDateString();
    const startDate = studentData.start_date || studentData.first_enrolled_date || today;
    const initialStatus: StudentStatus = studentData.status || 'active';

    const newStudent: Student = {
      ...studentData,
      id: generateUUID(),
      created_at: new Date().toISOString(),
      status: initialStatus,
      first_enrolled_date: startDate,
      current_term_number: 1,
      terms:
        Array.isArray(studentData.terms) && studentData.terms.length > 0
          ? studentData.terms
          : [
              {
                term_number: 1,
                start_date: startDate,
                end_date: null,
                status: initialStatus,
                reason: studentData.status_reason || '최초 등록',
              },
            ],
    };

    try {
      const students = await Database.getAllStudents();
      students.push(newStudent);
      await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(students));
      return newStudent;
    } catch (e) {
      console.error('Failed to add student:', e);
      throw e;
    }
  },

  // 학생 정보 수정
  updateStudent: async (id: string, updatedData: Partial<Student>): Promise<Student> => {
    try {
      const students = await Database.getAllStudents();
      const index = students.findIndex((s) => s.id === id);
      if (index === -1) {
        throw new Error(`Student with id ${id} not found`);
      }

      const updatedStudent: Student = {
        ...students[index],
        ...updatedData,
      };

      // 1차 수강 시작일을 수정한 경우 terms[0]의 start_date도 동기화
      if (
        updatedData.first_enrolled_date &&
        Array.isArray(updatedStudent.terms) &&
        updatedStudent.terms.length > 0
      ) {
        updatedStudent.terms[0] = {
          ...updatedStudent.terms[0],
          start_date: updatedData.first_enrolled_date,
        };
      }

      students[index] = updatedStudent;
      await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(students));
      return updatedStudent;
    } catch (e) {
      console.error(`Failed to update student ${id}:`, e);
      throw e;
    }
  },

  // 학생 수강 차수 휴회 처리
  pauseStudentTerm: async (
    studentId: string,
    { endDate, reason }: PauseStudentTermOptions = {}
  ): Promise<Student> => {
    try {
      const students = await Database.getAllStudents();
      const index = students.findIndex((s) => s.id === studentId);
      if (index === -1) {
        throw new Error(`Student with id ${studentId} not found`);
      }

      const student: Student = { ...students[index] };
      const terms = Array.isArray(student.terms) ? [...student.terms] : [];
      const pauseDate = endDate || getTodayDateString();

      if (terms.length > 0) {
        const lastIdx = terms.length - 1;
        terms[lastIdx] = {
          ...terms[lastIdx],
          end_date: pauseDate,
          status: 'paused',
          reason: reason || terms[lastIdx].reason || '휴회',
        };
      } else {
        terms.push({
          term_number: 1,
          start_date: student.first_enrolled_date || pauseDate,
          end_date: pauseDate,
          status: 'paused',
          reason: reason || '휴회',
        });
      }

      student.status = 'paused';
      student.terms = terms;
      student.current_term_number = terms.length;

      students[index] = student;
      await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(students));
      return student;
    } catch (e) {
      console.error(`Failed to pause student term for ${studentId}:`, e);
      throw e;
    }
  },

  // 학생 재수강(복귀) 시작 처리 (새로운 차수 추가)
  resumeStudentTerm: async (
    studentId: string,
    { startDate, reason, defaultSchedules }: ResumeStudentTermOptions = {}
  ): Promise<Student> => {
    try {
      const students = await Database.getAllStudents();
      const index = students.findIndex((s) => s.id === studentId);
      if (index === -1) {
        throw new Error(`Student with id ${studentId} not found`);
      }

      const student: Student = { ...students[index] };
      const terms = Array.isArray(student.terms) ? [...student.terms] : [];
      const resumeDate = startDate || getTodayDateString();
      const nextTermNumber =
        (terms.length > 0 ? terms[terms.length - 1].term_number || terms.length : 0) + 1;

      terms.push({
        term_number: nextTermNumber,
        start_date: resumeDate,
        end_date: null,
        status: 'active',
        reason: reason || `${nextTermNumber}차 재수강`,
      });

      student.status = 'active';
      student.terms = terms;
      student.current_term_number = nextTermNumber;

      if (Array.isArray(defaultSchedules)) {
        student.default_schedules = defaultSchedules;
      }

      students[index] = student;
      await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(students));
      return student;
    } catch (e) {
      console.error(`Failed to resume student term for ${studentId}:`, e);
      throw e;
    }
  },

  // 학생 삭제 (해당 학생의 수업 기록도 함께 삭제 - CASCADE)
  deleteStudent: async (id: string): Promise<void> => {
    try {
      // 1. 학생 삭제
      const students = await Database.getAllStudents();
      const filteredStudents = students.filter((s) => s.id !== id);
      await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(filteredStudents));

      // 2. 해당 학생의 수업 기록 삭제
      const records = await Database.getAllRecords();
      const filteredRecords = records.filter((r) => r.student_id !== id);
      await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(filteredRecords));
    } catch (e) {
      console.error(`Failed to delete student ${id}:`, e);
      throw e;
    }
  },

  // --- 수업 기록 CRUD ---

  // 수업 기록 전체 조회
  getAllRecords: async (): Promise<ClassRecord[]> => {
    try {
      const data = await AsyncStorage.getItem(RECORDS_KEY);
      if (!data) return [];
      let records: ClassRecord[] = JSON.parse(data);
      const needsMigration = records.some((r) => r.book_issue_date !== undefined);
      if (needsMigration) {
        records = records.map((record) => {
          if (record.book_issue_date !== undefined) {
            record.course = record.book_issue_date;
            delete record.book_issue_date;
          }
          return record;
        });
        await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
      }
      return records;
    } catch (e) {
      console.error('Failed to get class records:', e);
      return [];
    }
  },

  // 특정 학생의 전체 수업 기록 조회
  getRecordsByStudent: async (studentId: string): Promise<ClassRecord[]> => {
    try {
      const records = await Database.getAllRecords();
      return records.filter((r) => r.student_id === studentId);
    } catch (e) {
      console.error(`Failed to get records for student ${studentId}:`, e);
      return [];
    }
  },

  // 특정 날짜의 전체 수업 기록 조회
  getRecordsByDate: async (dateString: string): Promise<ClassRecordWithStudent[]> => {
    try {
      const records = await Database.getAllRecords();
      const students = await Database.getAllStudents();

      const filteredRecords = records.filter((r) => r.class_date === dateString);

      // 수업 시간(class_time) 기준 오름차순 정렬 (HH:mm)
      filteredRecords.sort((a, b) => {
        const timeA = a.class_time || '00:00';
        const timeB = b.class_time || '00:00';
        return timeA.localeCompare(timeB);
      });

      return filteredRecords.map((record) => {
        const student = students.find((s) => s.id === record.student_id);
        return {
          ...record,
          studentName: student ? student.name : '알 수 없는 학생',
          studyMethod: student ? student.study_method || null : null,
        };
      });
    } catch (e) {
      console.error(`Failed to get records for date ${dateString}:`, e);
      return [];
    }
  },

  // 특정 날짜의 시간표 계획 + 실제 수업 기록 통합 조회 (달력 및 홈 연동용)
  getDailyScheduleAndRecords: async (dateString: string): Promise<DailyScheduleEntry[]> => {
    try {
      const monday = getMondayOfWeek(dateString);
      const weeklyPlan = await Database.getWeeklyPlan(monday);
      const dateRecords = await Database.getRecordsByDate(dateString);

      const allStudents = await Database.getAllStudents();
      const pausedStudentIds = new Set(
        (allStudents || []).filter((s) => s.status === 'paused').map((s) => s.id)
      );
      const pausedStudentNames = new Set(
        (allStudents || []).filter((s) => s.status === 'paused').map((s) => s.name)
      );

      // 시간표에는 재원생만 표기: 휴회 중인 학생의 계획 일정은 제외
      const scheduledForDay = (weeklyPlan?.scheduleItems || []).filter((item) => {
        if (item.date !== dateString) return false;
        if (item.studentId && pausedStudentIds.has(item.studentId)) return false;
        if (!item.studentId && item.studentName && pausedStudentNames.has(item.studentName)) return false;
        return true;
      });

      const mappedList: DailyScheduleEntry[] = [];
      const matchedRecordIds = new Set<string>();

      // 1. 계획된 수업들을 기준으로 일지 작성 여부 매핑
      scheduledForDay.forEach((planItem) => {
        // 학생 ID 또는 이름 일치 확인
        const matchedRecord = dateRecords.find(
          (r) =>
            (planItem.studentId && r.student_id === planItem.studentId) ||
            r.studentName === planItem.studentName
        );

        if (matchedRecord) {
          matchedRecordIds.add(matchedRecord.id);
          mappedList.push({
            id: planItem.id,
            planItem: planItem,
            record: matchedRecord,
            studentId: planItem.studentId || matchedRecord.student_id,
            studentName: planItem.studentName,
            classTime: planItem.startTime || matchedRecord.class_time,
            course: planItem.subject || planItem.course || matchedRecord.course || '',
            subject: planItem.subject || planItem.course || matchedRecord.course || '',
            status: 'completed', // 일지 작성 완료
            statusNote: planItem.statusNote,
            paymentType: planItem.paymentType,
            address: planItem.address,
            phoneInfo: planItem.phoneInfo,
            isRecurring: planItem.isRecurring !== false,
          });
        } else {
          mappedList.push({
            id: planItem.id,
            planItem: planItem,
            record: null,
            studentId: planItem.studentId,
            studentName: planItem.studentName,
            classTime: planItem.startTime,
            course: planItem.subject || planItem.course || '',
            subject: planItem.subject || planItem.course || '',
            status: 'planned', // 예정 (일지 미작성)
            statusNote: planItem.statusNote,
            paymentType: planItem.paymentType,
            address: planItem.address,
            phoneInfo: planItem.phoneInfo,
            isRecurring: planItem.isRecurring !== false,
          });
        }
      });

      // 2. 계획에는 없지만 직접 추가 작성된 일지 레코드 매핑
      dateRecords.forEach((rec) => {
        if (!matchedRecordIds.has(rec.id)) {
          mappedList.push({
            id: rec.id,
            planItem: null,
            record: rec,
            studentId: rec.student_id,
            studentName: rec.studentName,
            classTime: rec.class_time,
            course: rec.course || '',
            subject: rec.course || '',
            status: 'completed_extra', // 계획 외 추가 수업 일지
            statusNote: '',
            paymentType: rec.studyMethod || '지사입금',
            address: '',
            phoneInfo: '',
            isRecurring: false,
          });
        }
      });

      // 시간 순서대로 정렬
      mappedList.sort((a, b) => {
        const timeA = a.classTime || '00:00';
        const timeB = b.classTime || '00:00';
        return timeA.localeCompare(timeB);
      });

      return mappedList;
    } catch (e) {
      console.error(`Failed to get daily schedule and records for ${dateString}:`, e);
      return [];
    }
  },

  // 수업 기록 추가
  addClassRecord: async (recordData: ClassRecordInput): Promise<ClassRecord> => {
    const newRecord: ClassRecord = {
      ...recordData,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };

    try {
      const records = await Database.getAllRecords();
      records.push(newRecord);
      await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
      return newRecord;
    } catch (e) {
      console.error('Failed to add class record:', e);
      throw e;
    }
  },

  // 수업 기록 수정
  updateClassRecord: async (id: string, updatedData: Partial<ClassRecord>): Promise<ClassRecord> => {
    try {
      const records = await Database.getAllRecords();
      const index = records.findIndex((r) => r.id === id);
      if (index === -1) {
        throw new Error(`Class record with id ${id} not found`);
      }

      const updatedRecord: ClassRecord = {
        ...records[index],
        ...updatedData,
      };

      records[index] = updatedRecord;
      await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
      return updatedRecord;
    } catch (e) {
      console.error(`Failed to update class record ${id}:`, e);
      throw e;
    }
  },

  // 수업 기록 삭제
  deleteClassRecord: async (id: string): Promise<void> => {
    try {
      const records = await Database.getAllRecords();
      const filteredRecords = records.filter((r) => r.id !== id);
      await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(filteredRecords));
    } catch (e) {
      console.error(`Failed to delete class record ${id}:`, e);
      throw e;
    }
  },

  // --- 주간 계획 (Weekly Plans) CRUD ---

  // 모든 주간 계획 맵 조회
  getAllWeeklyPlansMap: async (): Promise<WeeklyPlansMap> => {
    try {
      const data = await AsyncStorage.getItem(WEEKLY_PLANS_KEY);
      return data ? JSON.parse(data) : {};
    } catch (e) {
      console.error('Failed to get all weekly plans:', e);
      return {};
    }
  },

  // 특정 주차(weekKey: 월요일 YYYY-MM-DD) 계획 조회 (없으면 학생 기본 시간표로 자동 생성)
  getWeeklyPlan: async (weekKey: string): Promise<WeeklyPlan> => {
    try {
      const plansMap = await Database.getAllWeeklyPlansMap();
      if (plansMap[weekKey]) {
        const plan = plansMap[weekKey];
        if (Array.isArray(plan.scheduleItems)) {
          plan.scheduleItems = plan.scheduleItems.map((item) => ({
            ...item,
            phoneInfo: formatPhoneInfo(item.phoneInfo),
          }));
        }
        return plan;
      }

      // 저장된 주간 계획이 없다면 깨끗한 초기 주간 계획 반환 (선생님 수동 등록 기본)
      const initialPlan: WeeklyPlan = {
        weekKey: weekKey,
        startDate: weekKey,
        endDate: getDateFromMondayOffset(weekKey, 6),
        mainNotes: '',
        prevAbsentNotes: '',
        specialNotes: '',
        scheduleItems: [],
        callItems: [],
        updatedAt: new Date().toISOString(),
      };

      return initialPlan;
    } catch (e) {
      console.error(`Failed to get weekly plan for ${weekKey}:`, e);
      return {
        weekKey: weekKey,
        startDate: weekKey,
        endDate: getDateFromMondayOffset(weekKey, 6),
        mainNotes: '',
        prevAbsentNotes: '',
        specialNotes: '',
        scheduleItems: [],
        callItems: [],
      };
    }
  },

  // 이전 주 시간표를 현재 주차로 복사해오기 (선생님 수동 복사 지원)
  copyPreviousWeekPlan: async (targetMonday: string): Promise<WeeklyPlan> => {
    try {
      const prevMonday = getDateFromMondayOffset(targetMonday, -7);
      const prevPlan = await Database.getWeeklyPlan(prevMonday);
      const prevItems = Array.isArray(prevPlan.scheduleItems) ? prevPlan.scheduleItems : [];

      if (prevItems.length === 0) {
        throw new Error('이전 주에 복사할 등록 수업 일정이 없습니다.');
      }

      // 이전 주 수업 항목들을 이번 주 날짜로 오프셋 변환하여 신규 ID로 복사
      const copiedItems: ScheduleItem[] = prevItems.map((item) => {
        const dayOfWeek = item.dayOfWeek || 1;
        const offset = dayOfWeek - 1;
        const newDate = getDateFromMondayOffset(targetMonday, offset);
        return {
          ...item,
          id: generateUUID(),
          date: newDate,
          statusNote: '', // 복사 시 이전 주 특이사항 메모는 초기화
        };
      });

      const currentPlan = await Database.getWeeklyPlan(targetMonday);
      const mergedPlan: WeeklyPlan = {
        ...currentPlan,
        scheduleItems: copiedItems,
        updatedAt: new Date().toISOString(),
      };

      await Database.saveWeeklyPlan(targetMonday, mergedPlan);
      return mergedPlan;
    } catch (e) {
      console.error('Failed to copy previous week plan:', e);
      throw e;
    }
  },

  // 학생 원장에 등록된 정규 기본 시간표(default_schedules)를 이번 주로 일괄 불러오기
  loadWeeklyPlanFromStudentDefaults: async (targetMonday: string): Promise<WeeklyPlan> => {
    try {
      const allStudents = await Database.getAllStudents();
      const activeStudents = (allStudents || []).filter((s) => s.status !== 'paused');

      const defaultScheduleItems: ScheduleItem[] = [];
      const seenKeySet = new Set<string>(); // 학생ID-요일-시작시간 중복 방지

      activeStudents.forEach((student) => {
        if (Array.isArray(student.default_schedules) && student.default_schedules.length > 0) {
          const phoneList: string[] = [];
          const parentPhone = student.parent_mobile_phone || student.parentMobilePhone;
          const studentPhone = student.mobile_phone || student.mobilePhone;
          const homePhone = student.phone_number || student.phoneNumber;
          if (studentPhone) phoneList.push(`(본)${studentPhone}`);
          if (parentPhone) phoneList.push(`(모)${parentPhone}`);
          if (homePhone) phoneList.push(`(전화)${homePhone}`);
          const formattedPhone = formatPhoneInfo(phoneList.join('\n'));

          student.default_schedules.forEach((sched) => {
            const dayOfWeek = Number(sched.dayOfWeek) || 1;
            const startTime = sched.startTime || '10:00';
            const dedupeKey = `${student.id || student.name}_${dayOfWeek}_${startTime}`;

            if (!seenKeySet.has(dedupeKey)) {
              seenKeySet.add(dedupeKey);
              const dateStr = getDateFromMondayOffset(targetMonday, dayOfWeek - 1);
              defaultScheduleItems.push({
                id: generateUUID(),
                studentId: student.id,
                studentName: student.name || '무명',
                paymentType: student.payment_type || '지사입금',
                subject: sched.subject || '',
                course: sched.subject || '',
                address: student.address || '',
                phoneInfo: formattedPhone,
                dayOfWeek: dayOfWeek,
                date: dateStr,
                startTime: startTime,
                duration: Number(sched.duration) || 60,
                statusTag: '정규',
                statusNote: '',
                isDefault: true,
                isRecurring: true,
              });
            }
          });
        }
      });

      // 요일 및 시작 시간 순서대로 정렬
      defaultScheduleItems.sort((a, b) => {
        if ((a.dayOfWeek || 0) !== (b.dayOfWeek || 0)) return (a.dayOfWeek || 0) - (b.dayOfWeek || 0);
        return (a.startTime || '00:00').localeCompare(b.startTime || '00:00');
      });

      const currentPlan = await Database.getWeeklyPlan(targetMonday);
      const updatedPlan: WeeklyPlan = {
        ...currentPlan,
        scheduleItems: defaultScheduleItems,
        updatedAt: new Date().toISOString(),
      };

      await Database.saveWeeklyPlan(targetMonday, updatedPlan);
      return updatedPlan;
    } catch (e) {
      console.error('Failed to load weekly plan from student defaults:', e);
      throw e;
    }
  },

  // 특정 주차의 등록된 수업 일정 전체 비우기
  clearWeeklyPlan: async (weekKey: string): Promise<WeeklyPlan> => {
    try {
      const plan = await Database.getWeeklyPlan(weekKey);
      const clearedPlan: WeeklyPlan = {
        ...plan,
        scheduleItems: [],
        updatedAt: new Date().toISOString(),
      };
      await Database.saveWeeklyPlan(weekKey, clearedPlan);
      return clearedPlan;
    } catch (e) {
      console.error('Failed to clear weekly plan:', e);
      throw e;
    }
  },

  // 특정 주차 계획 전체 저장
  saveWeeklyPlan: async (weekKey: string, planData: WeeklyPlan): Promise<WeeklyPlan> => {
    try {
      const plansMap = await Database.getAllWeeklyPlansMap();
      const normalizedScheduleItems = Array.isArray(planData.scheduleItems)
        ? planData.scheduleItems.map((item) => ({
            ...item,
            phoneInfo: formatPhoneInfo(item.phoneInfo),
          }))
        : [];

      plansMap[weekKey] = {
        ...planData,
        scheduleItems: normalizedScheduleItems,
        weekKey,
        updatedAt: new Date().toISOString(),
      };
      await AsyncStorage.setItem(WEEKLY_PLANS_KEY, JSON.stringify(plansMap));
      return plansMap[weekKey];
    } catch (e) {
      console.error(`Failed to save weekly plan for ${weekKey}:`, e);
      throw e;
    }
  },

  // --- 백업 / 복원 (Export / Import) ---

  // 모든 데이터를 하나의 JSON 문자열로 내보내기
  exportAllData: async (): Promise<string> => {
    try {
      const students = await Database.getAllStudents();
      const records = await Database.getAllRecords();
      const weeklyPlans = await Database.getAllWeeklyPlansMap();

      const backupData: BackupPayload = {
        students,
        records,
        weeklyPlans,
        timestamp: new Date().toISOString(),
        desktopSettings: {
          teacherProfile: getTeacherProfile(),
          themeId: getStoredTheme(),
        },
      };

      return JSON.stringify(backupData);
    } catch (e) {
      console.error('Failed to export all data:', e);
      throw e;
    }
  },

  // 복원 직전 현재 상태의 롤백 스냅샷 생성
  createRollbackSnapshot: async (): Promise<RollbackSnapshot | null> => {
    try {
      const students = await Database.getAllStudents();
      const records = await Database.getAllRecords();
      const weeklyPlans = await Database.getAllWeeklyPlansMap();
      const snapshot: RollbackSnapshot = {
        students,
        records,
        weeklyPlans,
        snapshotCreatedAt: new Date().toISOString(),
        studentsCount: students.length,
        recordsCount: records.length,
        plansCount: Object.keys(weeklyPlans).length,
      };
      await AsyncStorage.setItem(ROLLBACK_SNAPSHOT_KEY, JSON.stringify(snapshot));
      return snapshot;
    } catch (e) {
      console.warn('Failed to create rollback snapshot:', e);
      return null;
    }
  },

  // 보관 중인 롤백 스냅샷 정보 조회
  getRollbackSnapshot: async (): Promise<RollbackSnapshot | null> => {
    try {
      const data = await AsyncStorage.getItem(ROLLBACK_SNAPSHOT_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },

  // 이전 복원 스냅샷으로 되돌리기(롤백)
  rollbackToSnapshot: async (): Promise<RollbackResult> => {
    try {
      const data = await AsyncStorage.getItem(ROLLBACK_SNAPSHOT_KEY);
      if (!data) {
        throw new Error('되돌릴 수 있는 이전 복원 스냅샷이 존재하지 않습니다.');
      }
      const snapshot: Partial<RollbackSnapshot> = JSON.parse(data);
      await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(snapshot.students || []));
      await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(snapshot.records || []));
      await AsyncStorage.setItem(WEEKLY_PLANS_KEY, JSON.stringify(snapshot.weeklyPlans || {}));
      await AsyncStorage.removeItem(ROLLBACK_SNAPSHOT_KEY);
      return {
        success: true,
        studentsCount: (snapshot.students || []).length,
        recordsCount: (snapshot.records || []).length,
        plansCount: Object.keys(snapshot.weeklyPlans || {}).length,
      };
    } catch (e) {
      console.error('Failed to rollback to snapshot:', e);
      throw e;
    }
  },

  // JSON 파싱된 데이터를 기존 스토리지에 복원 (스마트 병합 or 전체 덮어쓰기)
  importAllData: async (
    parsedData: BackupPayload,
    options: ImportOptions = {}
  ): Promise<ImportResult> => {
    try {
      if (!parsedData) {
        throw new Error('No data provided for import');
      }

      // 1. 복원 실행 직전 현재 상태의 안전 롤백 스냅샷 자동 생성
      await Database.createRollbackSnapshot();

      const mode = options.mode || 'replace'; // 'replace' | 'merge'
      const newStudents = Array.isArray(parsedData.students) ? parsedData.students : [];
      const newRecords = Array.isArray(parsedData.records) ? parsedData.records : [];
      const newWeeklyPlans =
        parsedData.weeklyPlans && typeof parsedData.weeklyPlans === 'object'
          ? parsedData.weeklyPlans
          : {};

      const applyDesktopSettings = async (): Promise<void> => {
        const ds = parsedData.desktopSettings;
        if (!ds || typeof ds !== 'object') return;
        if (ds.teacherProfile && typeof ds.teacherProfile === 'object') {
          saveTeacherProfile({
            teacherName: ds.teacherProfile.teacherName || '',
            orgName: ds.teacherProfile.orgName || '',
          });
        }
        if (ds.themeId && THEME_PRESETS.some((t) => t.id === ds.themeId)) {
          if (typeof document !== 'undefined') {
            applyTheme(ds.themeId);
          } else {
            await AsyncStorage.setItem(THEME_STORAGE_KEY, ds.themeId);
          }
        }
      };

      if (mode === 'merge') {
        const currentStudents = await Database.getAllStudents();
        const studentMap = new Map<string, RawStudent>();
        currentStudents.forEach((s) => studentMap.set(s.id, s));
        newStudents.forEach((ns) => {
          const nsId = ns.id || '';
          if (nsId && studentMap.has(nsId)) {
            const existing = studentMap.get(nsId)!;
            studentMap.set(nsId, {
              ...existing,
              ...ns,
              terms: Array.isArray(ns.terms) && ns.terms.length > 0 ? ns.terms : existing.terms,
            });
          } else if (nsId) {
            studentMap.set(nsId, ns);
          }
        });
        const mergedStudents = Array.from(studentMap.values());

        const currentRecords = await Database.getAllRecords();
        const recordMap = new Map<string, ClassRecord>();
        currentRecords.forEach((r) => {
          const key = r.id || `${r.student_id}_${r.class_date}_${r.class_time}`;
          recordMap.set(key, r);
        });
        newRecords.forEach((nr) => {
          const key =
            nr.id ||
            `${nr.student_id || nr.studentId}_${nr.class_date || nr.date}_${nr.class_time || nr.time}`;
          if (!recordMap.has(key)) {
            recordMap.set(key, nr);
          }
        });
        const mergedRecords = Array.from(recordMap.values());

        const currentPlans = await Database.getAllWeeklyPlansMap();
        const mergedPlans: WeeklyPlansMap = { ...currentPlans };
        Object.entries(newWeeklyPlans).forEach(([weekKey, plan]) => {
          if (!mergedPlans[weekKey]) {
            mergedPlans[weekKey] = plan;
          } else {
            const existingItems = mergedPlans[weekKey].scheduleItems || [];
            const itemMap = new Map<string, ScheduleItem>();
            existingItems.forEach((it) =>
              itemMap.set(it.id || `${it.date}_${it.startTime}_${it.studentName}`, it)
            );
            (plan.scheduleItems || []).forEach((nit) => {
              const k = nit.id || `${nit.date}_${nit.startTime}_${nit.studentName}`;
              if (!itemMap.has(k)) {
                itemMap.set(k, nit);
              }
            });
            mergedPlans[weekKey] = {
              ...mergedPlans[weekKey],
              ...plan,
              scheduleItems: Array.from(itemMap.values()),
            };
          }
        });

        await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(mergedStudents));
        await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(mergedRecords));
        await AsyncStorage.setItem(WEEKLY_PLANS_KEY, JSON.stringify(mergedPlans));
        await applyDesktopSettings();
        console.log(
          `Successfully merged data (students: ${mergedStudents.length}, records: ${mergedRecords.length})`
        );
        return {
          mode: 'merge',
          studentsCount: mergedStudents.length,
          recordsCount: mergedRecords.length,
          plansCount: Object.keys(mergedPlans).length,
        };
      } else {
        await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(newStudents));
        await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(newRecords));
        await AsyncStorage.setItem(WEEKLY_PLANS_KEY, JSON.stringify(newWeeklyPlans));
        await applyDesktopSettings();

        return {
          mode: 'replace',
          studentsCount: newStudents.length,
          recordsCount: newRecords.length,
          plansCount: Object.keys(newWeeklyPlans).length,
        };
      }
    } catch (e) {
      console.error('Failed to import all data:', e);
      throw e;
    }
  },
};
