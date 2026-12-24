import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Calendar,
  BookOpen,
  Users,
  HardDrive,
  HelpCircle,
  Plus,
  Palette,
  User,
  Check,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';
import { Database } from '../database/Database';
import { THEME_PRESETS } from '../theme';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { isImeComposing } from '../utils/imeUtils';
import type { Student, TabId, ThemeId } from '../types/domain';

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: TabId;
  currentTheme: ThemeId;
  onSelectTab: (tab: TabId) => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onOpenHelp: () => void;
  onOpenStudentDiary: (studentId: string) => void;
  onOpenStudentManage: (studentId: string) => void;
  onNewDiary: () => void;
}

interface PaletteCommandItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  shortcut?: string;
  Icon: LucideIcon;
  isCurrent?: boolean;
  keywords?: string;
  action: () => void;
}

interface PaletteCommandGroup {
  group: string;
  items: PaletteCommandItem[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  activeTab,
  currentTheme,
  onSelectTab,
  onSelectTheme,
  onOpenHelp,
  onOpenStudentDiary,
  onOpenStudentManage,
  onNewDiary,
}) => {
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEscapeKey(isOpen, onClose);
  useFocusTrap(dialogRef, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    let mounted = true;
    Database.getAllStudents()
      .then((list) => {
        if (mounted) setStudents(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (mounted) setStudents([]);
      });
    const timer = setTimeout(() => inputRef.current?.focus(), 10);
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [isOpen]);

  const allItems = useMemo<PaletteCommandGroup[]>(() => {
    const q = query.trim().toLowerCase();
    const groups: PaletteCommandGroup[] = [];

    const navCommands: PaletteCommandItem[] = [
      {
        id: 'nav-weekly',
        group: '화면 이동',
        title: '주간 시간표로 이동',
        subtitle: activeTab === 'weekly' ? '현재 보고 있는 화면' : '주간 전체 표 및 카드 뷰',
        shortcut: 'Ctrl+1',
        Icon: Calendar,
        keywords: '주간 시간표 schedule weekly',
        action: () => onSelectTab('weekly'),
      },
      {
        id: 'nav-diary',
        group: '화면 이동',
        title: '수업 일지로 이동',
        subtitle: activeTab === 'diary' ? '현재 보고 있는 화면' : '3단 수업 일지 에디터 및 HWPX 저장',
        shortcut: 'Ctrl+2',
        Icon: BookOpen,
        keywords: '수업 일지 diary hwpx',
        action: () => onSelectTab('diary'),
      },
      {
        id: 'nav-students',
        group: '화면 이동',
        title: '학생 관리로 이동',
        subtitle: activeTab === 'students' ? '현재 보고 있는 화면' : '학생 원장 및 성장 추이 차트',
        shortcut: 'Ctrl+3',
        Icon: Users,
        keywords: '학생 관리 원장 student',
        action: () => onSelectTab('students'),
      },
      {
        id: 'nav-backup',
        group: '화면 이동',
        title: '백업 및 복원으로 이동',
        subtitle: activeTab === 'backup' ? '현재 보고 있는 화면' : '구글 드라이브 및 로컬 JSON 백업',
        shortcut: 'Ctrl+4',
        Icon: HardDrive,
        keywords: '백업 복원 구글 드라이브 backup',
        action: () => onSelectTab('backup'),
      },
      {
        id: 'nav-help',
        group: '화면 이동',
        title: '도움말 및 단축키 가이드 열기',
        subtitle: '화면별 사용 안내 및 FAQ',
        shortcut: 'F1',
        Icon: HelpCircle,
        keywords: '도움말 가이드 help faq',
        action: () => onOpenHelp(),
      },
    ];

    const quickCommands: PaletteCommandItem[] = [
      {
        id: 'act-new-diary',
        group: '빠른 작업',
        title: '새 수업 일지 작성',
        subtitle: '수업 일지 탭에서 빈 작성 폼 열기',
        shortcut: 'Ctrl+N',
        Icon: Plus,
        keywords: '새 일지 작성 new diary',
        action: () => onNewDiary(),
      },
    ];

    const activeStudents = students.filter((s) => s.status !== 'paused');
    const studentPool = q ? students : activeStudents.slice(0, 5);
    const studentCommands: PaletteCommandItem[] = [];
    studentPool.forEach((s) => {
      const subText = [s.school_grade || s.grade, s.course || s.subject].filter(Boolean).join(' · ') || '학생';
      const searchStr = `${s.name || ''} ${s.school_grade || ''} ${s.grade || ''} ${s.course || ''} ${s.subject || ''}`.toLowerCase();
      if (!q || searchStr.includes(q)) {
        studentCommands.push({
          id: `stu-diary-${s.id}`,
          group: '학생 바로가기',
          title: `${s.name} 수업 일지 열기`,
          subtitle: subText,
          Icon: BookOpen,
          keywords: searchStr,
          action: () => onOpenStudentDiary(s.id),
        });
        if (q) {
          studentCommands.push({
            id: `stu-manage-${s.id}`,
            group: '학생 바로가기',
            title: `${s.name} 학생 정보 보기`,
            subtitle: `${subText} · 학생 관리`,
            Icon: User,
            keywords: searchStr,
            action: () => onOpenStudentManage(s.id),
          });
        }
      }
    });

    const themeCommands: PaletteCommandItem[] = THEME_PRESETS.map((t) => ({
      id: `theme-${t.id}`,
      group: '테마 변경',
      title: `${t.name} 테마 적용`,
      subtitle: t.subtitle,
      Icon: Palette,
      isCurrent: currentTheme === t.id,
      keywords: `테마 다크 라이트 theme ${t.name} ${t.subtitle} ${t.id}`,
      action: () => onSelectTheme(t.id),
    }));

    const filterList = (list: PaletteCommandItem[]): PaletteCommandItem[] =>
      !q
        ? list
        : list.filter(
            (item) =>
              item.title.toLowerCase().includes(q) ||
              (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
              (item.keywords && item.keywords.includes(q))
          );

    const filteredQuick = filterList(quickCommands);
    const filteredNav = filterList(navCommands);
    const filteredThemes = filterList(themeCommands);

    if (filteredQuick.length) groups.push({ group: '빠른 작업', items: filteredQuick });
    if (studentCommands.length) groups.push({ group: '학생 바로가기', items: studentCommands });
    if (filteredNav.length) groups.push({ group: '화면 이동', items: filteredNav });
    if (filteredThemes.length) groups.push({ group: '테마 변경', items: filteredThemes });

    return groups;
  }, [query, students, activeTab, currentTheme, onSelectTab, onSelectTheme, onOpenHelp, onOpenStudentDiary, onOpenStudentManage, onNewDiary]);

  const flatItems = useMemo(() => allItems.flatMap((g) => g.items), [allItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  const executeItem = (item: PaletteCommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.action();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isImeComposing(e)) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems[activeIndex]) {
        executeItem(flatItems[activeIndex]);
      }
    }
  };

  let runningIndex = -1;

  return (
    <div className="cmd-palette-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="cmd-palette-container"
        role="dialog"
        aria-modal="true"
        aria-label="빠른 명령 팔레트"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="cmd-palette-input-row">
          <Search size={17} className="cmd-palette-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="cmd-palette-input"
            placeholder="학생 이름, 메뉴, 테마 또는 작업을 입력하세요..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="명령어 또는 학생 검색"
          />
          <kbd className="cmd-palette-esc-badge">ESC</kbd>
        </div>

        <div className="cmd-palette-list" role="listbox" aria-label="명령 목록">
          {flatItems.length === 0 ? (
            <div className="cmd-palette-empty">일치하는 명령이나 학생이 없습니다.</div>
          ) : (
            allItems.map((section) => (
              <div key={section.group} className="cmd-palette-group">
                <div className="cmd-palette-group-title">{section.group}</div>
                {section.items.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isSelected = idx === activeIndex;
                  const ItemIcon = item.Icon;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`cmd-palette-item ${isSelected ? 'active' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => executeItem(item)}
                    >
                      <span className="cmd-palette-item-icon">
                        <ItemIcon size={15} />
                      </span>
                      <div className="cmd-palette-item-text">
                        <span className="cmd-palette-item-title">{item.title}</span>
                        {item.subtitle && <span className="cmd-palette-item-sub">{item.subtitle}</span>}
                      </div>
                      {item.isCurrent && (
                        <span className="cmd-palette-current-badge">
                          <Check size={12} /> 사용 중
                        </span>
                      )}
                      {item.shortcut ? (
                        <kbd className="cmd-palette-shortcut">{item.shortcut}</kbd>
                      ) : (
                        isSelected && <ArrowRight size={14} className="cmd-palette-enter-icon" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="cmd-palette-footer">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> 이동
          </span>
          <span>
            <kbd>Enter</kbd> 실행
          </span>
          <span>
            <kbd>Esc</kbd> 닫기
          </span>
        </div>
      </div>
    </div>
  );
};
