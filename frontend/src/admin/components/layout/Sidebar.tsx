import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAdminModeEngine } from '../../contexts/AdminModeEngine';
import { getVisibleSidebarSections } from '../../services/navigation/sidebarSections';
import { PAGE_KEYS, type PageKey } from '../../types/navigation';
import { useTerms } from '../../../services/institutionProfile';
import { NavItem } from './NavItem';

interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ activePage, onNavigate, collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const [expandedSections, setExpandedSections] = useState<string[]>(['dashboard']);
  const { isModuleVisible } = useAdminModeEngine();
  const terms = useTerms();
  const sections = useMemo(() => getVisibleSidebarSections(isModuleVisible, terms), [isModuleVisible, terms]);
  const isPageKey = (value: string): value is PageKey => PAGE_KEYS.includes(value as PageKey);
  const toggleSection = (id: string) => {
    setExpandedSections(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  return (
    <>
      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={onCloseMobile} />
      )}

      <aside
        className={`
          relative z-40
          bg-white border-r border-[#d1d5db]
          flex flex-col h-full
          overflow-hidden
          transition-all duration-200 ease-in-out
          ${collapsed ? 'w-[72px]' : 'w-[260px]'}
        `}
        style={{ minWidth: collapsed ? '72px' : '260px' }}
      >
        {/* Toggle button — same height as topbar (h-16) */}
        <div className="h-16 flex-shrink-0 px-4 border-b border-[#e5e7eb] flex items-center justify-end">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="p-2 rounded hover:bg-[#f3f4f6] transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed
              ? <PanelLeftOpen className="w-4 h-4 text-[#6b7280]" />
              : <PanelLeftClose className="w-4 h-4 text-[#6b7280]" />}
          </button>
        </div>

        {/* Scrollable nav — takes all remaining height */}
        <nav className="flex-1 overflow-y-auto py-4 min-h-0">
          {sections.map(section => (
            <div key={section.title} className="mb-5">
              {!collapsed && (
                <div className="px-5 mb-1.5">
                  <h3 className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-widest">
                    {section.title}
                  </h3>
                </div>
              )}
              {section.items.map(item => (
                <NavItem
                  key={item.id}
                  id={item.id}
                  label={item.label}
                  icon={item.icon}
                  activePage={activePage}
                  expanded={expandedSections.includes(item.id)}
                  collapsed={collapsed}
                  children={item.children}
                  onToggle={toggleSection}
                  onNavigate={id => {
                    if (isPageKey(id)) { onNavigate(id); onCloseMobile(); }
                  }}
                />
              ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
