import { useEffect, useState } from 'react';
import { PlanJourneySidebar } from './sidebars/PlanJourneySidebar';
import { FutureIntelligencePage } from '../pages/FutureIntelligencePage';
import { ProgressAnalytics, ProgressTracking } from '@/features/analytics/components';
import { GoalsOverview } from '@/features/analytics/components/GoalsOverview';
import { EnhancedDailyTaskSection } from '@/features/planner/components';
import { Brain, ArrowLeft } from 'lucide-react';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import type { RoutePath } from '@/shared/config/routes';
import { ROUTES } from '@/shared/config/routes';

interface WorkspaceLayoutContext {
  mobileSidebarOpen: boolean;
  closeMobileSidebar: () => void;
}

interface PlanJourneyWorkspaceProps {
  onNavigate: (page: RoutePath) => void;
  focusModeActive?: boolean;
  onExitFocusMode?: () => void;
}

export function PlanJourneyWorkspace({ onNavigate, focusModeActive = false, onExitFocusMode }: PlanJourneyWorkspaceProps) {
  const navigate = useNavigate();
  const { section } = useParams<{ section?: string }>();
  const sidebarCollapsed = false;
  const [showFocusConfirm, setShowFocusConfirm] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 1024 : false));
  const { shouldShowRank } = usePreferences();
  const { mobileSidebarOpen, closeMobileSidebar } = useOutletContext<WorkspaceLayoutContext>();
  const allowedSections = ['tasks', 'goals', 'career', 'progress', 'analytics', 'mentor'] as const;
  const currentSection = allowedSections.includes((section ?? '') as (typeof allowedSections)[number]) ? section! : 'tasks';

  useEffect(() => {
    const handleResize = () => setIsCompactViewport(window.innerWidth < 1024);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleBackClick = () => {
    if (focusModeActive) {
      setShowFocusConfirm(true);
    } else {
      exitWorkspace();
    }
  };

  const exitWorkspace = () => {
    setShowFocusConfirm(false);
    if (onExitFocusMode) onExitFocusMode();
    onNavigate('dashboard');
  };

  const handleSidebarSectionChange = (section: string) => {
    navigate(`${ROUTES.student['plan-journey']}/${section}`);
    if (isCompactViewport) {
      closeMobileSidebar();
    }
  };

  // Handle navigation from tasks to other workspaces
  const handleTaskNavigation = (page: RoutePath, _tab?: string) => {
    // A test task opens the upcoming tests, not the grades page.
    if (page === 'tests-guidelines') navigate('/student/tests-guidelines/upcoming');
    else onNavigate(page);
  };

  return (
    <div className="fixed inset-0" style={{ background: 'var(--bg-secondary)' }}>
      {/* Focus Mode Confirmation Modal */}
      {showFocusConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="max-w-md p-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-soft)' }}>
            <div className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
              You're leaving focus mode
            </div>
            <p className="text-xs mb-6" style={{ color: 'var(--text-secondary)' }}>
              Return to dashboard?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowFocusConfirm(false)}
                className="flex-1 px-4 py-2.5 text-xs font-bold"
                style={{ 
                  background: 'var(--accent-primary)',
                  color: '#ffffff'
                }}
              >
                Continue Focus
              </button>
              <button
                onClick={exitWorkspace}
                className="flex-1 px-4 py-2.5 text-xs font-bold"
                style={{ 
                  background: 'transparent',
                  border: '1px solid var(--border-medium)',
                  color: 'var(--text-primary)'
                }}
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workspace-Specific Sidebar */}
      {!isCompactViewport && (
        <PlanJourneySidebar
          currentSection={currentSection}
          onSectionChange={handleSidebarSectionChange}
          collapsed={sidebarCollapsed}
          onNavigateToDashboard={exitWorkspace}
        />
      )}

      {isCompactViewport && mobileSidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-30 top-[64px]"
            onClick={closeMobileSidebar}
          />
          <PlanJourneySidebar
            currentSection={currentSection}
            onSectionChange={handleSidebarSectionChange}
            collapsed={sidebarCollapsed}
            onNavigateToDashboard={exitWorkspace}
          />
        </>
      )}

      {/* Workspace Content Area */}
      <div
        className="absolute top-0 right-0 bottom-0 overflow-y-auto"
        style={{
          left: isCompactViewport ? '0px' : (sidebarCollapsed ? '60px' : '280px'),
          transition: 'left 300ms',
          background: 'var(--bg-secondary)'
        }}
      >
        {/* Workspace Header with Back Button */}
        <div className={`${isCompactViewport ? 'sticky top-0 z-30 px-4 pt-4 pb-3' : 'sticky top-0 z-30 px-6 pt-6 pb-3'}`} style={{ background: 'var(--bg-secondary)' }}>
          <button
            onClick={handleBackClick}
            className="flex items-center gap-2 text-xs font-medium hover:opacity-70 transition-opacity mb-4"
            style={{ color: 'var(--accent-primary)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Go to Dashboard</span>
          </button>

        </div>

        {/* Section Content */}
        <div className={`${isCompactViewport ? 'px-4 pb-12' : 'px-6 pb-12'}`}>
          {currentSection === 'tasks' && (
            <EnhancedDailyTaskSection onNavigate={handleTaskNavigation} />
          )}

          {currentSection === 'goals' && (
            <GoalsOverview showRank={shouldShowRank()} onViewFixPlans={() => navigate('/student/tests-guidelines/fix-plans')} />
          )}

          {currentSection === 'career' && (
            <FutureIntelligencePage />
          )}

          {currentSection === 'progress' && (
            <ProgressTracking />
          )}

          {currentSection === 'analytics' && (
            <ProgressAnalytics />
          )}

          {currentSection === 'mentor' && (
            <div>
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900 mb-2">AI Mentor</h1>
                <p className="text-sm text-slate-600">
                  Personalized strategic guidance and long-term planning assistance
                </p>
              </div>

              <div className="bg-white border-2 border-emerald-200 p-6">
                <div className="text-center py-12">
                  <Brain className="w-16 h-16 text-emerald-600 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-slate-900 mb-2">AI Mentor Coming Soon</h3>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Your personal AI mentor for strategic guidance, reflection, and long-term planning will be available here.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}