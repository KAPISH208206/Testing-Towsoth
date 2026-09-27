import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { BackgroundWatermark } from '../branding/BackgroundWatermark';
import { FooterBranding } from '../branding/FooterBranding';
import type { PageKey } from '../../types/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useData } from '../../contexts/DataContext';
import { IssuedCredentialsDialog } from '../modals/IssuedCredentialsDialog';

interface AdminLayoutProps extends PropsWithChildren {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
}

export function AdminLayout({ children, activePage, onNavigate }: AdminLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { error: dataError, refetch, isLoading } = useData();

  return (
    <div className="flex flex-col h-screen w-screen bg-white overflow-hidden">

      {/* ── TOPBAR: fixed height 64px, never shrinks ─────── */}
      <div className="flex-shrink-0 z-20">
        <Topbar
          onNavigate={page => onNavigate(page as PageKey)}
          onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
        />
      </div>

      {/* ── BODY: flex row, fills remaining height ────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Desktop sidebar — always rendered, never overlaps */}
        <div className="hidden lg:flex flex-shrink-0 h-full">
          <Sidebar
            activePage={activePage}
            onNavigate={onNavigate}
            collapsed={sidebarCollapsed}
            onToggleCollapsed={() => setSidebarCollapsed(p => !p)}
            mobileOpen={false}
            onCloseMobile={() => {}}
          />
        </div>

        {/* Mobile sidebar — overlay only on small screens */}
        {mobileSidebarOpen && (
          <>
            <div
              className="fixed inset-0 bg-black/30 z-30 lg:hidden"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 z-40 lg:hidden flex h-full">
              <Sidebar
                activePage={activePage}
                onNavigate={onNavigate}
                collapsed={false}
                onToggleCollapsed={() => {}}
                mobileOpen={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
              />
            </div>
          </>
        )}

        {/* ── MAIN CONTENT: flex-1, independent scroll ───── */}
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#f3f4f6] relative z-10">
          <BackgroundWatermark position="center" opacity={0.05} />

          {/* Data-load problems are shown, never replaced with sample data */}
          {dataError && !isLoading ? (
            <div role="alert" className="flex-shrink-0 flex items-center justify-between gap-4 px-6 py-2.5 bg-[#fef2f2] border-b border-[#fecaca] text-[13px] text-[#991b1b] relative z-10">
              <span>{dataError}</span>
              <button type="button" onClick={() => { void refetch(); }} className="shrink-0 px-3 py-1 text-[12px] font-medium bg-white border border-[#fecaca] hover:bg-[#fff5f5]">
                Retry
              </button>
            </div>
          ) : null}

          {/* Scrollable page content */}
          <div className="flex-1 overflow-y-auto min-h-0 relative">
            {children}
          </div>

          {/* Footer pinned to bottom */}
          <div className="flex-shrink-0">
            <FooterBranding showCopyright showTagline={false} showLogo />
          </div>
          <IssuedCredentialsDialog />
        </main>

      </div>
    </div>
  );
}
