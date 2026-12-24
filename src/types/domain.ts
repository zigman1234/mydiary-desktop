import type { GoogleUser } from './desktop.ts';

export type TabId = 'weekly' | 'diary' | 'students' | 'backup';

export type ThemeId = 'ocean' | 'sage' | 'lavender' | 'sunset' | 'dark' | 'system';
export type EffectiveTheme = 'ocean' | 'sage' | 'lavender' | 'sunset' | 'dark';

export interface ThemePreset {
  id: ThemeId;
  name: string;
  subtitle: string;
  description: string;
  primary: string;
  primaryHover: string;
  primaryLight: string;
  primaryDark: string;
  secondary: string;
  previewBg: string;
  previewHeader: string;
  badgeColor: string;
  isDark: boolean;
  isSystem?: boolean;
}

export type StudentStatus = 'active' | 'paused' | 'completed';

export interface StudentTerm {
  term_number: number;
  start_date: string;
  end_date?: string | null;
  status: StudentStatus;
  reason?: string;
}

export interface DefaultSchedule {
  dayOfWeek: number;
  startTime: string;
  duration: number;
  subject?: string;
}

export interface Student {
  id: string;
  name: string;
  status: StudentStatus;
  first_enrolled_date: string;
  current_term_number: number;
  terms: StudentTerm[];
  school_grade?: string;
  grade?: string;
  classNumber?: string;
  studentNumber?: string;
  gender?: string;
  birthDate?: string;
  created_at?: string;
  createdAt?: string;
  start_date?: string;
  status_reason?: string;
  payment_type?: string;
  study_method?: string;
  course?: string;
  subject?: string;
  mobile_phone?: string;
  mobilePhone?: string;
  parent_mobile_phone?: string;
  parentMobilePhone?: string;
  phone_number?: string;
  phoneNumber?: string;
  phone?: string;
  parentPhone?: string;
  parent_name?: string;
  address?: string;
  email?: string;
  resident_number?: string;
  notes?: string;
  note?: string;
  default_schedules?: DefaultSchedule[];
}

export type RawStudent = Partial<Student> & { name?: string };
export type StudentInput = Partial<Student> & { name: string };

export interface ClassRecord {
  id: string;
  student_id?: string;
  studentId?: string;
  class_date?: string;
  date?: string;
  class_time?: string;
  time?: string;
  classTime?: string;
  course?: string;
  subject?: string;
  content?: string;
  homework?: string;
  assignment?: string;
  notes?: string;
  special_notes?: string;
  memo?: string;
  next_plan?: string;
  status?: string;
  is_draft?: boolean;
  category?: string;
  title?: string;
  tags?: string[];
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  book_issue_date?: string;
}

export type ClassRecordInput = Omit<ClassRecord, 'id' | 'created_at'>;

export interface ClassRecordWithStudent extends ClassRecord {
  studentName: string;
  studyMethod: string | null;
}

export interface ScheduleItem {
  id: string;
  studentId?: string;
  studentName: string;
  paymentType?: string;
  subject?: string;
  course?: string;
  address?: string;
  phoneInfo?: string;
  dayOfWeek?: number;
  date: string;
  startTime?: string;
  time?: string;
  classTime?: string;
  duration?: number;
  statusTag?: string;
  statusNote?: string;
  isDefault?: boolean;
  isRecurring?: boolean;
  record?: ClassRecord | null;
}

export interface CallItem {
  id?: string;
  studentId?: string;
  studentName?: string;
  phone?: string;
  date?: string;
  note?: string;
  [key: string]: unknown;
}

export interface WeeklyPlan {
  weekKey?: string;
  startDate?: string;
  endDate?: string;
  mainNotes?: string;
  prevAbsentNotes?: string;
  specialNotes?: string;
  scheduleItems?: ScheduleItem[];
  callItems?: CallItem[];
  updatedAt?: string;
  title?: string;
  notes?: string;
}

export type WeeklyPlansMap = Record<string, WeeklyPlan>;

export type DailyScheduleStatus = 'completed' | 'planned' | 'completed_extra';

export interface DailyScheduleEntry {
  id: string;
  planItem: ScheduleItem | null;
  record: ClassRecord | null;
  studentId?: string;
  studentName: string;
  classTime?: string;
  startTime?: string;
  course: string;
  subject: string;
  status: DailyScheduleStatus;
  statusNote?: string;
  paymentType?: string;
  address?: string;
  phoneInfo?: string;
  isRecurring: boolean;
}

export interface DesktopBackupSettings {
  teacherProfile?: TeacherProfile;
  themeId?: ThemeId;
}

export interface BackupPayload {
  version?: string;
  exportedAt?: string;
  timestamp?: string;
  students?: RawStudent[];
  records?: ClassRecord[];
  weeklyPlans?: WeeklyPlansMap;
  desktopSettings?: DesktopBackupSettings;
}

export type ImportMode = 'replace' | 'merge';

export interface ImportOptions {
  mode?: ImportMode;
}

export interface ImportResult {
  mode: ImportMode;
  studentsCount: number;
  recordsCount: number;
  plansCount: number;
}

export interface RollbackSnapshot {
  students: Student[];
  records: ClassRecord[];
  weeklyPlans: WeeklyPlansMap;
  snapshotCreatedAt: string;
  studentsCount: number;
  recordsCount: number;
  plansCount: number;
}

export interface RollbackResult {
  success: boolean;
  studentsCount: number;
  recordsCount: number;
  plansCount: number;
}

export interface TeacherProfile {
  teacherName: string;
  orgName: string;
}

export type HwpxPreset = 'standard' | 'approval' | 'narrative';

export interface HwpxDiaryStudent {
  name: string;
  grade?: string;
  school_grade?: string;
}

export interface HwpxDiaryPayload {
  date: string;
  title: string;
  content: string;
}

export interface HwpxExportOptions {
  preset?: HwpxPreset;
  labelName?: string;
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';
export type ConfirmType = 'primary' | 'warning' | 'danger' | 'info' | 'success';

export interface ConfirmOptions {
  title?: string;
  message?: string;
  type?: ConfirmType;
  confirmText?: string;
  cancelText?: string;
  isAlertOnly?: boolean;
  onConfirm?: (() => void | Promise<void>) | null;
  onCancel?: (() => void | Promise<void>) | null;
}

export interface DiaryNavigateParams {
  studentId?: string;
  studentName?: string;
  date?: string;
  classTime?: string;
  course?: string;
  diaryId?: string | null;
}

export interface GoogleAuthState {
  isLoggedIn: boolean;
  user: GoogleUser | null;
  accessToken: string | null;
  refreshToken?: string | null;
  isMock: boolean;
}

export interface StoredGoogleAuth {
  accessToken?: string;
  refreshToken?: string | null;
  expiresIn?: number;
  user?: GoogleUser | null;
  isMock?: boolean;
  savedAt?: string;
}

export interface AuthError extends Error {
  errorCode?: string;
  requiresReauth?: boolean;
  isTransient?: boolean;
  canceled?: boolean;
}

export interface DriveFileInfo {
  id: string;
  name: string;
  size?: string | number;
  modifiedTime?: string;
}

export interface MonthlyTrendPoint {
  ym: string;
  label: string;
  count: number;
}

export interface StudentGrowthStats {
  totalCount: number;
  monthCount: number;
  lastClassDate: string | null;
  recentCourse: string;
  monthlyTrend?: MonthlyTrendPoint[];
  recentRecords?: ClassRecord[];
}
