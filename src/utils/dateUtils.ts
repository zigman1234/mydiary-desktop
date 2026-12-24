/**
 * MyDiary Desktop 날짜 및 시간 공통 유틸리티
 */

export interface WeekdayInfo {
  dayOfWeek: number;
  name: string;
  short: string;
}

/**
 * 주간 요일 메타데이터 (월요일=1 ~ 일요일=7)
 */
export const WEEKDAYS: readonly WeekdayInfo[] = [
  { dayOfWeek: 1, name: '월요일', short: '월' },
  { dayOfWeek: 2, name: '화요일', short: '화' },
  { dayOfWeek: 3, name: '수요일', short: '수' },
  { dayOfWeek: 4, name: '목요일', short: '목' },
  { dayOfWeek: 5, name: '금요일', short: '금' },
  { dayOfWeek: 6, name: '토요일', short: '토' },
  { dayOfWeek: 7, name: '일요일', short: '일' },
];

/**
 * 오늘 날짜를 YYYY-MM-DD 형식으로 반환
 */
export const getTodayDateString = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const date = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
};

/**
 * 오늘 날짜를 YYYY. MM. DD 형식으로 반환 (문서/보고서 출력용)
 */
export const getFormattedToday = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}. ${month}. ${day}`;
};

/**
 * 특정 날짜가 속한 주의 월요일 날짜 구하기 (YYYY-MM-DD)
 */
export const getMondayOfWeek = (dateInput: string | Date = new Date()): string => {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : new Date(dateInput);
  const day = d.getDay(); // 0(일), 1(월), ... 6(토)
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // 월요일 기준 계산
  const monday = new Date(d.setDate(diff));
  const year = monday.getFullYear();
  const month = String(monday.getMonth() + 1).padStart(2, '0');
  const date = String(monday.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
};

/**
 * 월요일 기준 N일 후 날짜 구하기 (0: 월, 1: 화, ... 6: 일)
 */
export const getDateFromMondayOffset = (mondayString: string, offsetDays: number): string => {
  const [y, m, d] = mondayString.split('-').map(Number);
  const targetDate = new Date(y, m - 1, d + offsetDays);
  const year = targetDate.getFullYear();
  const month = String(targetDate.getMonth() + 1).padStart(2, '0');
  const date = String(targetDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
};

/**
 * 시간 문자열을 24시간 디지털 형식(HH:mm)으로 통일 정규화
 */
export const formatDisplayTime = (timeStr?: string | null): string => {
  if (!timeStr || !timeStr.trim()) return '-';
  const str = timeStr.trim();
  const digitalMatch = str.match(/^(\d{1,2}):(\d{2})$/);
  if (digitalMatch) {
    const h = String(parseInt(digitalMatch[1], 10)).padStart(2, '0');
    return `${h}:${digitalMatch[2]}`;
  }
  const isPM = str.includes('오후') || str.includes('PM') || str.includes('pm');
  const isAM = str.includes('오전') || str.includes('AM') || str.includes('am');
  const hourMatch = str.match(/(\d{1,2})\s*시/) || str.match(/(\d{1,2}):/) || str.match(/\b(\d{1,2})\b/);
  const minMatch = str.match(/(\d{1,2})\s*분/) || str.match(/:(\d{2})/);
  if (hourMatch) {
    let hour = parseInt(hourMatch[1], 10);
    const minute = minMatch ? String(parseInt(minMatch[1], 10)).padStart(2, '0') : '00';
    if (isPM && hour < 12) hour += 12;
    else if (isAM && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${minute}`;
  }
  return str;
};

/**
 * 시간 문자열에서 24시간 형식의 '시(hour, 0~23)' 정수 추출
 */
export const extractHour = (timeStr?: string | null): number => {
  if (!timeStr) return 10;
  const str = String(timeStr).trim();
  const digitalMatch = str.match(/^(\d{1,2}):(\d{2})/);
  if (digitalMatch) {
    return parseInt(digitalMatch[1], 10);
  }
  const isPM = str.includes('오후') || str.includes('PM') || str.includes('pm');
  const isAM = str.includes('오전') || str.includes('AM') || str.includes('am');
  const hourMatch = str.match(/(\d{1,2})\s*시/) || str.match(/\b(\d{1,2})\b/);
  if (hourMatch) {
    let hour = parseInt(hourMatch[1], 10);
    if (isPM && hour < 12) hour += 12;
    else if (isAM && hour === 12) hour = 0;
    return hour;
  }
  return 10;
};
