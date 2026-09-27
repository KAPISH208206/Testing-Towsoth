import { usePageNavigation } from './hooks/usePageNavigation';
import { AdminLayout } from './components/layout';
import { AppProviders } from './layouts/AppProviders';
import { PageErrorBoundary } from './components/layout/PageErrorBoundary';

/**
 * AdminApp — mounted at /admin/* by the unified root router.
 * Auth/session is handled once at the root level; this component
 * receives no auth props and renders only admin content,
 * wrapped in [data-app="admin"] for CSS isolation.
 *
 * Navigation within the admin panel is internal page-key based
 * (no nested react-router routes), so no path-prefix concerns.
 */
export default function AdminApp() {
  const { activePage, navigateToPage, activePageContent } = usePageNavigation();

  return (
    <div data-app="admin" className="h-full w-full">
      <AppProviders>
        <AdminLayout activePage={activePage} onNavigate={navigateToPage}>
          <PageErrorBoundary key={activePage} pageName={activePage}>
            {activePageContent}
          </PageErrorBoundary>
        </AdminLayout>
      </AppProviders>
    </div>
  );
}
