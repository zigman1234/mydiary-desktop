/**
 * 교사 및 기관 프로필(SSOT) 로컬 저장·조회 공통 유틸리티
 * HWPX/DOCX/PDF 출력 및 백업 서비스가 JSZip 의존 없이 공통으로 사용합니다.
 */

import type { TeacherProfile } from '../types/domain.ts';

export const DEFAULT_TEACHER_NAME = '성백진';
export const DEFAULT_ORG_NAME = '교실 모드';
export const TEACHER_PROFILE_KEY = '@mydiary:teacher_profile';

export const getTeacherProfile = (): TeacherProfile => {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(TEACHER_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TeacherProfile>;
        return {
          teacherName: (parsed.teacherName || DEFAULT_TEACHER_NAME).trim() || DEFAULT_TEACHER_NAME,
          orgName: (parsed.orgName || DEFAULT_ORG_NAME).trim() || DEFAULT_ORG_NAME,
        };
      }
    }
  } catch {
    // ignore storage read error
  }
  return { teacherName: DEFAULT_TEACHER_NAME, orgName: DEFAULT_ORG_NAME };
};

export const saveTeacherProfile = ({ teacherName, orgName }: TeacherProfile): TeacherProfile => {
  const next: TeacherProfile = {
    teacherName: (teacherName || DEFAULT_TEACHER_NAME).trim() || DEFAULT_TEACHER_NAME,
    orgName: (orgName || DEFAULT_ORG_NAME).trim() || DEFAULT_ORG_NAME,
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TEACHER_PROFILE_KEY, JSON.stringify(next));
    }
  } catch (e) {
    console.warn('Failed to save teacher profile:', e);
  }
  return next;
};
