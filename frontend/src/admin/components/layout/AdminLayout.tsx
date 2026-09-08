import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { BackgroundWatermark } from '../branding/BackgroundWatermark';
import { FooterBranding } from '../branding/FooterBranding';
import type { PageKey } from '../../types/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

interface AdminLayoutProps extends PropsWithChildren {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
}

export function AdminLayout({ children, activePage, onNavigate }: AdminLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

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

          {/* Scrollable page content */}
          <div className="flex-1 overflow-y-auto min-h-0 relative">
            {children}
          </div>

          {/* Footer pinned to bottom */}
          <div className="flex-shrink-0">
            <FooterBranding showCopyright showTagline={false} showLogo />
          </div>
        </main>

      </div>
    </div>
  );
}
