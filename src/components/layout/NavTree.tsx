import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlignHorizontalDistributeCenter,
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Crosshair,
  Database,
  FileText,
  FunctionSquare,
  FolderArchive,
  GitCompareArrows,
  GraduationCap,
  Grid3x3,
  LayoutDashboard,
  LineChart,
  MonitorPlay,
  PenTool,
  Presentation,
  Route,
  Search,
  SearchCheck,
  Sigma,
  SlidersHorizontal,
  Star,
  Stethoscope,
  Table2,
  TrendingUp,
} from 'lucide-react';
import { MODULE_GROUPS, MODULE_REGISTER, type ModuleGroup } from '../../app/modules';
import { useProgressStore } from '../../state/progressStore';
import { useUiStore } from '../../state/uiStore';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Route,
  BookOpen,
  Table2,
  BarChart3,
  GraduationCap,
  Award,
  Grid3x3,
  LineChart,
  TrendingUp,
  Activity,
  Crosshair,
  Calculator,
  Sigma,
  AlignHorizontalDistributeCenter,
  GitCompareArrows,
  PenTool,
  FileText,
  Presentation,
  MonitorPlay,
  ClipboardCheck,
  Compass,
  SearchCheck,
  Database,
  FunctionSquare,
  BookMarked,
  FolderArchive,
  SlidersHorizontal,
  Stethoscope,
};

export function NavTree({ slim = false, onNavigate }: { slim?: boolean; onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const { bookmarks, recents, toggleBookmark } = useProgressStore();
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MODULE_REGISTER;
    return MODULE_REGISTER.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q) ||
        m.purpose.toLowerCase().includes(q),
    );
  }, [query]);

  const handleGo = (route: string) => {
    navigate(route);
    setMobileNavOpen(false);
    onNavigate?.();
  };

  const toggleGroup = (g: ModuleGroup) => {
    setCollapsedGroups((prev) => ({ ...prev, [g]: !prev[g] }));
  };

  return (
    <nav aria-label="Module navigation" className="flex h-full flex-col overflow-hidden">
      {!slim && (
        <div className="p-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div
            className="flex items-center gap-2 rounded-md border px-2.5 py-1.5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <input
              type="search"
              aria-label="Filter modules"
              placeholder="Search modules…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2">
        {!slim && recents.length > 0 && !query && (
          <div className="pb-1 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="px-2 py-1 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              Recent
            </div>
            <div className="space-y-0.5">
              {recents.slice(0, 4).map((id) => {
                const mod = MODULE_REGISTER.find((m) => m.id === id);
                if (!mod) return null;
                const active = location.pathname === mod.route;
                return (
                  <button
                    key={`recent-${mod.id}`}
                    type="button"
                    onClick={() => handleGo(mod.route)}
                    className="w-full flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--status-info-bg)' : 'transparent',
                      color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <span className="truncate">{mod.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {MODULE_GROUPS.map((group) => {
          const items = filtered.filter((m) => m.group === group);
          if (items.length === 0) return null;
          const isCollapsed = Boolean(collapsedGroups[group]) && !query;

          return (
            <div key={group}>
              {!slim && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group)}
                  className="w-full flex items-center justify-between px-2 py-1 text-xs font-semibold rounded hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>{group}</span>
                  {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}

              {!isCollapsed && (
                <ul className="mt-0.5 space-y-0.5">
                  {items.map((mod) => {
                    const Icon = ICON_MAP[mod.iconName] ?? BookOpen;
                    const active = location.pathname === mod.route;
                    const isBookmarked = bookmarks.includes(mod.id);
                    return (
                      <li key={mod.id} className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleGo(mod.route)}
                          title={mod.title}
                          className="flex-1 min-w-0 flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors min-h-[36px] cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--status-info-bg)' : 'transparent',
                            color: active ? 'var(--accent-primary)' : 'var(--text-primary)',
                          }}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {!slim && <span className="truncate">{mod.title}</span>}
                        </button>
                        {!slim && (
                          <button
                            type="button"
                            aria-label={isBookmarked ? `Remove ${mod.title} bookmark` : `Bookmark ${mod.title}`}
                            onClick={() => toggleBookmark(mod.id)}
                            className="p-1.5 rounded hover:opacity-80 shrink-0 cursor-pointer"
                            style={{ color: isBookmarked ? 'var(--accent-highlight)' : 'var(--text-muted)' }}
                          >
                            <Star className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
