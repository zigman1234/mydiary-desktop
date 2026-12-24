export type DesktopRuntimeKind = 'tauri' | 'web';

export type FileFilterType = 'hwpx' | 'docx' | 'pdf' | 'json' | 'all';

export interface SaveFileResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  canceled?: boolean;
  error?: string;
}

export interface SimpleIpcResult {
  success: boolean;
  error?: string;
}

export interface CancelGoogleLoginResult {
  success: boolean;
  canceled: boolean;
}

export interface GoogleUser {
  id?: string;
  email?: string;
  name?: string;
  photo?: string | null;
}

export interface GoogleAuthResult {
  success: boolean;
  isMock?: boolean;
  canceled?: boolean;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: GoogleUser | null;
  errorCode?: string;
  error?: string;
}

export interface GoogleRefreshResult {
  success: boolean;
  isMock?: boolean;
  accessToken?: string;
  refreshToken?: string | null;
  expiresIn?: number;
  errorCode?: string;
  error?: string;
}

export interface EnvStatusResult {
  success: boolean;
  loaded?: boolean;
  hasClientId?: boolean;
  hasClientSecret?: boolean;
  isMock?: boolean;
  isDev?: boolean;
}

export interface RepairGoogleAuthResult {
  success: boolean;
  repaired?: boolean;
  hasKey?: boolean;
  error?: string;
}

export type HelpTab = 'guide' | 'faq' | 'about';

export interface DriveDownloadResult {
  success: boolean;
  fileInfo?: {
    id: string;
    name: string;
    size?: string | number;
    modifiedTime?: string;
  };
  content?: string;
  notFound?: boolean;
  status?: number;
  errorCode?: string;
  error?: string;
}

export interface DriveUploadResult {
  success: boolean;
  fileId?: string;
  name?: string;
  status?: number;
  errorCode?: string;
  error?: string;
}

export interface LegacyElectronDataInfo {
  found: boolean;
  userDataPath?: string;
}

export interface WeeklyScheduleCardDto {
  dayOfWeek: number;
  startTime: string;
  studentName: string;
  subject: string;
  address: string;
  phoneLines: string[];
  statusNote: string;
}

export interface WeeklyReportPdfDto {
  startDate: string;
  title: string;
  teacherName: string;
  dayLabels: string[];
  sundayLabel: string;
  mainNotes: string[];
  prevAbsentNotes: string[];
  specialNotes: string[];
  scheduleItems: WeeklyScheduleCardDto[];
}

export interface StudentTermDto {
  termNumber: number;
  startDate: string;
  endDate: string;
  status: string;
  reason: string;
}

export interface StudentProfilePdfDto {
  printedDate: string;
  teacherName: string;
  name: string;
  schoolGrade: string;
  statusLabel: string;
  isPaused: boolean;
  enrolledDate: string;
  residentNumber: string;
  studyMethod: string;
  mobilePhone: string;
  phoneNumber: string;
  email: string;
  address: string;
  parentName: string;
  parentMobilePhone: string;
  notes: string;
  terms: StudentTermDto[];
}

export interface ClassRecordItemDto {
  roundNumber: number;
  classDate: string;
  classTime: string;
  course: string;
  content: string;
}

export interface ClassRecordsPdfDto {
  teacherName: string;
  studentName: string;
  schoolGrade: string;
  periodTitle: string;
  totalCount: number;
  records: ClassRecordItemDto[];
}

export interface RenderPdfBytesResult {
  success: boolean;
  base64Pdf?: string;
  pageCount?: number;
  error?: string;
}

export interface OpenTempPdfRequest {
  defaultFileName: string;
  base64Pdf: string;
}

export interface DesktopBridge {
  runtime: DesktopRuntimeKind;
  isDesktop: boolean;
  platform: string;
  hasCustomTitleBar: boolean;
  syncTitleBarTheme: (isDark: boolean) => Promise<SimpleIpcResult>;
  saveFile: (
    defaultFileName: string,
    base64Data: string,
    filterType?: FileFilterType
  ) => Promise<SaveFileResult>;
  saveHwpxFile: (defaultFileName: string, base64Data: string) => Promise<SaveFileResult>;
  exportPdf: (htmlContent: string, defaultFileName: string) => Promise<SaveFileResult>;
  printHtml: (htmlContent: string, title?: string) => Promise<SimpleIpcResult>;
  openExternal: (url: string) => Promise<SimpleIpcResult>;
  googleLogin: () => Promise<GoogleAuthResult>;
  cancelGoogleLogin: () => Promise<CancelGoogleLoginResult>;
  googleRefresh: (refreshToken: string) => Promise<GoogleRefreshResult>;
  focusWindow: () => Promise<boolean>;
  reloadEnv: () => Promise<EnvStatusResult>;
  restartApp: () => Promise<void>;
  repairGoogleAuth: () => Promise<RepairGoogleAuthResult>;
  onOpenHelp: (callback: (tab: HelpTab) => void) => () => void;
  driveDownloadBackup?: (accessToken: string) => Promise<DriveDownloadResult>;
  driveUploadBackup?: (accessToken: string, backupJson: string) => Promise<DriveUploadResult>;
  detectLegacyElectronData?: () => Promise<LegacyElectronDataInfo>;
  renderWeeklyReportPdf?: (dto: WeeklyReportPdfDto) => Promise<RenderPdfBytesResult>;
  renderStudentProfilePdf?: (dto: StudentProfilePdfDto) => Promise<RenderPdfBytesResult>;
  renderClassRecordsPdf?: (dto: ClassRecordsPdfDto) => Promise<RenderPdfBytesResult>;
  exportWeeklyReportPdfNative?: (
    dto: WeeklyReportPdfDto,
    defaultFileName: string
  ) => Promise<SaveFileResult>;
  exportStudentProfilePdfNative?: (
    dto: StudentProfilePdfDto,
    defaultFileName: string
  ) => Promise<SaveFileResult>;
  exportClassRecordsPdfNative?: (
    dto: ClassRecordsPdfDto,
    defaultFileName: string
  ) => Promise<SaveFileResult>;
  openTempPdf?: (request: OpenTempPdfRequest) => Promise<SimpleIpcResult>;
  windowMinimize?: () => Promise<void>;
  windowToggleMaximize?: () => Promise<void>;
  windowIsMaximized?: () => Promise<boolean>;
  windowClose?: () => Promise<void>;
  showSnapOverlay?: () => Promise<void>;
  onWindowResized?: (callback: () => void) => () => void;
}
