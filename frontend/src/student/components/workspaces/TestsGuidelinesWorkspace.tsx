import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { TestsGuidelinesSidebar } from './sidebars/TestsGuidelinesSidebar';
import { TestsPage } from '../pages/TestsPage';
import { EnhancedPerformanceAnalytics } from '@/features/analytics/components';
import { MistakeAnalysis } from '../MistakeAnalysis';
import { FixPlanDetail } from '../FixPlanDetail';
import { ClassResultsSection, FixPlansSection, PYQSection, RecentResultsSection } from '@/features/tests/components';
import { EnterpriseTestWindow, type TestResults } from '@/features/subjects/components';
import { ArrowLeft } from 'lucide-react';
import type { RoutePath } from '@/shared/config/routes';
import { ROUTES } from '@/shared/config/routes';
import { useInstitutionProfile } from '../../../services/institutionProfile';

interface MistakeCluster {
  cluster: string;
  topics: string[];
  frequency: number;
  severity: 'High' | 'Medium' | 'Low';
  impact: string;
}

interface TestsGuidelinesWorkspaceProps {
  onNavigate: (page: RoutePath) => void;
  focusModeActive?: boolean;
  onExitFocusMode?: () => void;
  initialSection?: string;
}

interface WorkspaceLayoutContext {
  mobileSidebarOpen: boolean;
  closeMobileSidebar: () => void;
}

export function TestsGuidelinesWorkspace({ onNavigate, focusModeActive = false, onExitFocusMode, initialSection = 'class-results' }: TestsGuidelinesWorkspaceProps) {
  const navigate = useNavigate();
  const { section } = useParams<{ section?: string }>();
  const [sidebarCollapsed] = useState(false);
  const [showFocusConfirm, setShowFocusConfirm] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 1024 : false));
  const [selectedMistake, setSelectedMistake] = useState<MistakeCluster | null>(null);
  const [isTestActive, setIsTestActive] = useState(false);
  const [retakeTestData, setRetakeTestData] = useState<{ name: string; subject: string } | null>(null);
  const [, setTestResults] = useState<TestResults | null>(null);
  const { mobileSidebarOpen, closeMobileSidebar } = useOutletContext<WorkspaceLayoutContext>();

  const { template } = useInstitutionProfile().profile;
  const allowedSections = ['upcoming', 'pyq', 'results', 'class-results', 'mistakes', 'fix-plans', 'analytics'] as const;
  const isAllowedSection = (value?: string): value is (typeof allowedSections)[number] => {
    if (value === 'pyq' && !template.features.previousPapers) return false;
    return Boolean(value) && allowedSections.includes(value as (typeof allowedSections)[number]);
  };

  const fallbackSection = isAllowedSection(initialSection) ? initialSection : 'class-results';
  const currentSection = isAllowedSection(section) ? section : fallbackSection;

  useEffect(() => {
    const handleResize = () => setIsCompactViewport(window.innerWidth < 1024);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSidebarSectionChange = (section: string) => {
    navigate(`${ROUTES.student['tests-guidelines']}/${section}`);
    if (isCompactViewport) {
      closeMobileSidebar();
    }
  };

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

  const handleRetakeTest = (testName: string, subject: string) => {
    const searchParams = new URLSearchParams({
      topic: testName,
      subject,
      returnTo: ROUTES.student['tests-guidelines'],
    });

    navigate(`${ROUTES.student['test-window']}?${searchParams.toString()}`);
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

      {/* Workspace-Specific Sidebar - Hidden during test */}
      {!isTestActive && !isCompactViewport && (
        <TestsGuidelinesSidebar
          currentSection={currentSection}
          onSectionChange={handleSidebarSectionChange}
          collapsed={sidebarCollapsed}
          onNavigateToDashboard={exitWorkspace}
        />
      )}

      {!isTestActive && isCompactViewport && mobileSidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-30 top-[64px]"
            onClick={closeMobileSidebar}
          />
          <TestsGuidelinesSidebar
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
          left: isTestActive || isCompactViewport ? '0' : (sidebarCollapsed ? '60px' : '280px'),
          transition: 'left 300ms',
          background: 'var(--bg-secondary)'
        }}
      >
        {/* Workspace Header with Back Button - Hidden during test */}
        {!isTestActive && (
          <div className="sticky top-0 z-30 px-6 pt-6 pb-3" style={{ background: 'var(--bg-secondary)' }}>
            <button
              onClick={handleBackClick}
              className="flex items-center gap-2 text-xs font-medium hover:opacity-70 transition-opacity mb-4"
              style={{ color: 'var(--accent-primary)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </button>
          </div>
        )}

        {/* Section Content */}
        <div className={isTestActive ? '' : 'px-6 pb-12'}>
          {currentSection === 'upcoming' && (
            <div>
              {!isTestActive && (
                <div className="mb-6">
                  <h1 className="text-2xl font-bold text-slate-900 mb-2">Upcoming Tests</h1>
                  <p className="text-sm text-slate-600">
                    Scheduled assessments with preparation status and guidelines
                  </p>
                </div>
              )}
              <TestsPage onTestStateChange={setIsTestActive} />
            </div>
          )}

          {currentSection === 'pyq' && (
            <PYQSection />
          )}

          {currentSection === 'results' && (
            <>
              {/* Test Window for Retakes from Results */}
              {isTestActive && retakeTestData ? (
                <EnterpriseTestWindow
                  subject={retakeTestData.subject}
                  topic={retakeTestData.name}
                  onBack={() => {
                    setIsTestActive(false);
                    setRetakeTestData(null);
                  }}
                  onSubmit={(results) => {
                    setTestResults(results);
                    setIsTestActive(false);
                    setRetakeTestData(null);
                  }}
                />
              ) : (
                <RecentResultsSection onRetakeTest={handleRetakeTest} />
              )}
            </>
          )}

          {currentSection === 'mistakes' && (
            <>
              {!selectedMistake ? (
                <MistakeAnalysis onViewFixPlan={setSelectedMistake} />
              ) : (
                <FixPlanDetail 
                  cluster={selectedMistake} 
                  onBack={() => setSelectedMistake(null)} 
                />
              )}
            </>
          )}

          {currentSection === 'fix-plans' && <FixPlansSection />}

          {currentSection === 'class-results' && <ClassResultsSection />}

          {currentSection === 'analytics' && (
            <EnhancedPerformanceAnalytics />
          )}
        </div>
      </div>
    </div>
  );
}
