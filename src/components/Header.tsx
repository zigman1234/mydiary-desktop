import React, { useState, useRef } from 'react';
import {
  Calendar,
  BookOpen,
  Users,
  HardDrive,
  Laptop,
  HelpCircle,
  Palette,
  Check,
  User,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { THEME_PRESETS } from '../theme';
import { getTeacherProfile, saveTeacherProfile } from '../services/HwpxExportService';
import { showToast } from '../utils/dialog';
import { useClickOutside } from '../hooks/useClickOutside';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { WindowControls } from './WindowControls';
import type { TabId, TeacherProfile, ThemeId } from '../types/domain';

export interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenHelp: () => void;
  onOpenCommandPalette?: () => void;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
}

interface NavTabItem {
  id: TabId;
  label: string;
  icon: LucideIcon;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenHelp,
  onOpenCommandPalette,
  currentTheme,
  onSelectTheme,
}) => {
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const paletteRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile>(() => getTeacherProfile());
  const [draftTeacherName, setDraftTeacherName] = useState(teacherProfile.teacherName);
  const [draftOrgName, setDraftOrgName] = useState(teacherProfile.orgName);

  const handleSaveProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const saved = saveTeacherProfile({ teacherName: draftTeacherName, orgName: draftOrgName });
    setTeacherProfile(saved);
    setDraftTeacherName(saved.teacherName);
    setDraftOrgName(saved.orgName);
    setIsProfileOpen(false);
    showToast(`교사 프로필이 '${saved.teacherName} 선생님 (${saved.orgName})'으로 저장되었습니다.`, 'success');
  };

  const tabs: NavTabItem[] = [
    { id: 'weekly', label: '주간 시간표', icon: Calendar },
    { id: 'diary', label: '수업 일지', icon: BookOpen },
    { id: 'students', label: '학생 관리', icon: Users },
    { id: 'backup', label: '백업 및 복원', icon: HardDrive },
  ];

  useClickOutside(paletteRef, isPaletteOpen, () => setIsPaletteOpen(false));
  useClickOutside(profileRef, isProfileOpen, () => setIsProfileOpen(false));
  useEscapeKey(isPaletteOpen || isProfileOpen, () => {
    setIsPaletteOpen(false);
    setIsProfileOpen(false);
  });

  return (
    <header className="app-header">
      <div className="brand-section" data-tauri-drag-region>
        <div className="brand-logo" data-tauri-drag-region>
          <BookOpen size={20} color="#ffffff" />
        </div>
        <div className="brand-titles" data-tauri-drag-region>
          <span className="brand-title" data-tauri-drag-region>MyDiary</span>
          <span className="brand-badge" data-tauri-drag-region>Desktop v0.9.0</span>
        </div>
      </div>

      <div className="header-drag-spacer" data-tauri-drag-region />

      <nav className="header-nav" role="tablist" aria-label="주요 메뉴">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`nav-tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => onSelectTab(tab.id)}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="header-drag-spacer" data-tauri-drag-region />

      <div className="header-actions">
        {/* 빠른 이동 (Ctrl+K) 커맨드 팔레트 버튼 */}
        {onOpenCommandPalette && (
          <button
            type="button"
            className="header-cmd-btn"
            onClick={onOpenCommandPalette}
            title="빠른 검색 및 명령 팔레트 (단축키: Ctrl+K)"
          >
            <Search size={14} />
            <span>빠른 이동</span>
            <kbd>Ctrl+K</kbd>
          </button>
        )}

        {/* 퀵 테마 팔레트 선택기 */}
        <div className="header-theme-wrapper" ref={paletteRef}>
          <button
            type="button"
            className={`header-theme-btn ${isPaletteOpen ? 'active' : ''}`}
            aria-expanded={isPaletteOpen}
            aria-haspopup="menu"
            onClick={() => {
              setIsProfileOpen(false);
              setIsPaletteOpen(!isPaletteOpen);
            }}
            title="화면 테마 색상 변경"
          >
            <Palette size={15} />
            <span>테마</span>
          </button>

          {isPaletteOpen && (
            <div className="theme-popover-dropdown">
              <div className="theme-popover-header">
                <Palette size={14} />
                <span>화면 테마 선택</span>
              </div>
              <div className="theme-popover-list">
                {THEME_PRESETS.map((t) => {
                  const isSelected = currentTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      className={`theme-popover-item ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        onSelectTheme(t.id);
                        setIsPaletteOpen(false);
                      }}
                    >
                      <span
                        className={`theme-color-chip ${t.isSystem ? 'is-system' : ''}`}
                        style={t.isSystem ? undefined : { backgroundColor: t.primary }}
                      />
                      <div className="theme-item-text">
                        <span className="theme-item-name">{t.name}</span>
                        <span className="theme-item-sub">{t.subtitle}</span>
                      </div>
                      {isSelected && <Check size={15} className="theme-check-icon" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 도움말 버튼 */}
        <button
          className="header-help-btn"
          onClick={onOpenHelp}
          title="도움말 및 사용 가이드 (단축키: F1)"
        >
          <HelpCircle size={15} />
          <span>도움말 (F1)</span>
        </button>

        <div className="user-profile-badge" ref={profileRef}>
          <Laptop size={14} />
          <button
            type="button"
            className="user-profile-clickable"
            aria-expanded={isProfileOpen}
            aria-haspopup="dialog"
            onClick={() => {
              setIsPaletteOpen(false);
              setDraftTeacherName(teacherProfile.teacherName);
              setDraftOrgName(teacherProfile.orgName);
              setIsProfileOpen(!isProfileOpen);
            }}
            title="클릭하여 교사명 및 교실/기관명 변경 (HWPX 문서 작성자 연동)"
          >
            {teacherProfile.teacherName} 선생님 ({teacherProfile.orgName}) ▾
          </button>
          {isProfileOpen && (
            <form className="profile-popover-dropdown" onSubmit={handleSaveProfile}>
              <div className="theme-popover-header">
                <User size={14} />
                <span>교사 및 기관명 설정</span>
              </div>
              <div className="profile-popover-body">
                <label className="form-label">선생님 성함 (HWPX 작성자)</label>
                <input
                  type="text"
                  className="form-input sm"
                  value={draftTeacherName}
                  onChange={(e) => setDraftTeacherName(e.target.value)}
                  placeholder="예: 성백진"
                />
                <label className="form-label">소속 / 교실 모드 표기</label>
                <input
                  type="text"
                  className="form-input sm"
                  value={draftOrgName}
                  onChange={(e) => setDraftOrgName(e.target.value)}
                  placeholder="예: 교실 모드 / OO초교 / OO학원"
                />
                <div className="profile-popover-actions">
                  <button type="button" className="btn-secondary sm" onClick={() => setIsProfileOpen(false)}>
                    취소
                  </button>
                  <button type="submit" className="btn-primary sm">
                    저장
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      <WindowControls />
    </header>
  );
};
