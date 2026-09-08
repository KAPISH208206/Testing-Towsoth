import { FacultyDataProvider } from './contexts/FacultyDataContext';
import { MessagingProvider } from './contexts/MessagingContext';
import { ToastProvider } from './contexts/ToastContext';
import { FacultyLayout } from './components/layout/FacultyLayout';
import { usePageNavigation } from './hooks/usePageNavigation';
import { FacultyDashboardPage } from './components/pages/FacultyDashboardPage';
import { FacultySubjectsPage } from './components/pages/FacultySubjectsPage';
import { FacultyAssessmentsPage } from './components/pages/FacultyAssessmentsPage';
import { FacultyAttendancePage } from './components/pages/FacultyAttendancePage';
import { FacultyReportsPage } from './components/pages/FacultyReportsPage';
import { FacultyCommunicationPage } from './components/pages/FacultyCommunicationPage';
import { FacultyAIAssistantPage } from './components/pages/FacultyAIAssistantPage';
import type { FacultyPageKey } from './types/navigation';

/**
 * FacultyApp — mounted at /faculty/* by the unified root router, exactly
 * like AdminApp/StudentApp/SuperAdminApp. Wrapped in [data-app="faculty"]
 * for CSS isolation matching the other 3 apps.
 */
function FacultyPages({ activePage, onNavigate }: { activePage: FacultyPageKey; onNavigate: (p: FacultyPageKey) => void }) {
  switch (activePage) {
    case 'dashboard':
      return <FacultyDashboardPage onNavigate={onNavigate} />;
    case 'subjects':
      return <FacultySubjectsPage />;
    case 'assessments':
      return <FacultyAssessmentsPage />;
    case 'attendance':
      return <FacultyAttendancePage />;
    case 'reports':
      return <FacultyReportsPage />;
    case 'communication':
      return <FacultyCommunicationPage />;
    case 'ai-assistant':
      return <FacultyAIAssistantPage />;
    default:
      return <FacultyDashboardPage onNavigate={onNavigate} />;
  }
}

export default function FacultyApp() {
  const { activePage, navigateToPage } = usePageNavigation();

  return (
    <div data-app="faculty" className="h-full w-full">
      <ToastProvider>
        <FacultyDataProvider>
          <MessagingProvider>
            <FacultyLayout activePage={activePage} onNavigate={navigateToPage}>
              <FacultyPages activePage={activePage} onNavigate={navigateToPage} />
            </FacultyLayout>
          </MessagingProvider>
        </FacultyDataProvider>
      </ToastProvider>
    </div>
  );
}
