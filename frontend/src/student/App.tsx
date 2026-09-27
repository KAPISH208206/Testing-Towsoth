import { Suspense, lazy, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { PreferencesProvider } from "./contexts/PreferencesContext";
import { MotivationToneProvider } from "./contexts/MotivationToneContext";
import { getPathFromPage } from "./routes/pageRoutes";
import { StudentLayout } from "./layouts/StudentLayout";
import { PageWrapper } from "./layouts/PageWrapper";
import { ROUTES, STUDENT_ROUTE_SEGMENTS } from "./shared/config/routes";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { RequireFeature } from "./components/RequireFeature";
import type { RoutePath } from "./shared/config/routes";

const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const MySubjectsWorkspace = lazy(() => import("@/features/subjects/MySubjectsWorkspace").then((module) => ({ default: module.MySubjectsWorkspace })));
const TestsGuidelinesWorkspace = lazy(() => import("@/features/tests/TestsGuidelinesWorkspace").then((module) => ({ default: module.TestsGuidelinesWorkspace })));
const PlanJourneyWorkspace = lazy(() => import("@/features/dashboard/PlanJourneyWorkspace").then((module) => ({ default: module.PlanJourneyWorkspace })));
const TowsothGlobalWorkspace = lazy(() => import("@/features/leaderboard/TowsothGlobalWorkspace").then((module) => ({ default: module.TowsothGlobalWorkspace })));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage").then((module) => ({ default: module.SettingsPage })));
const AnalyticsPage = lazy(() => import("@/features/analytics/AnalyticsPage").then((module) => ({ default: module.AnalyticsPage })));
const LeaderboardPage = lazy(() => import("@/features/leaderboard/LeaderboardPage").then((module) => ({ default: module.LeaderboardPage })));
const LearningHubPage = lazy(() => import("@/features/learning/LearningHubPage").then((module) => ({ default: module.LearningHubPage })));
const RevisionPlanPage = lazy(() => import("@/features/revision/RevisionPlanPage").then((module) => ({ default: module.RevisionPlanPage })));
const TestWindowPage = lazy(() => import("@/features/tests/TestWindowPage").then((module) => ({ default: module.TestWindowPage })));
const MessagesPage = lazy(() => import("@/features/messages/MessagesPage").then((module) => ({ default: module.MessagesPage })));

// ── Page skeleton shown while lazy chunks are downloading ─────────────────
function PageSkeleton() {
  return (
    <div className="w-full h-full p-6 space-y-4 animate-pulse">
      {/* Header bar */}
      <div className="h-8 rounded" style={{ background: 'var(--border-soft)', width: '35%' }} />
      <div className="h-4 rounded" style={{ background: 'var(--border-soft)', width: '55%' }} />
      {/* Card row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="border rounded-lg p-5 space-y-3" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-soft)' }}>
            <div className="h-4 rounded" style={{ background: 'var(--border-soft)', width: '60%' }} />
            <div className="h-10 rounded" style={{ background: 'var(--border-soft)', width: '40%' }} />
            <div className="h-3 rounded" style={{ background: 'var(--border-soft)', width: '80%' }} />
            <div className="h-3 rounded" style={{ background: 'var(--border-soft)', width: '65%' }} />
          </div>
        ))}
      </div>
      {/* Content block */}
      <div className="border rounded-lg p-5 space-y-3 mt-2" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-soft)' }}>
        <div className="h-4 rounded" style={{ background: 'var(--border-soft)', width: '45%' }} />
        <div className="h-3 rounded" style={{ background: 'var(--border-soft)', width: '90%' }} />
        <div className="h-3 rounded" style={{ background: 'var(--border-soft)', width: '75%' }} />
        <div className="h-3 rounded" style={{ background: 'var(--border-soft)', width: '82%' }} />
      </div>
    </div>
  );
}

function AppContent() {
  const [, setMySubjectsCourseSelected] = useState(false);
  const navigate = useNavigate();
  const suspenseFallback = <PageSkeleton />;

  const handleNavigate = (page: RoutePath) => {
    navigate(getPathFromPage(page));
  };

  return (
    <Routes>
      <Route
        path="/"
        element={(
          <Suspense fallback={suspenseFallback}>
            <ErrorBoundary>
              <StudentLayout />
            </ErrorBoundary>
          </Suspense>
        )}
      >
        <Route
          index
          element={(
            <Suspense fallback={suspenseFallback}>
              <Navigate to={STUDENT_ROUTE_SEGMENTS.dashboard} replace />
            </Suspense>
          )}
        />

        {/* Dashboard - Smart Launcher */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS.dashboard}
          element={
            <Suspense fallback={suspenseFallback}>
              <div className="p-4 md:p-6">
                <PageWrapper className="px-0 pb-0">
                  <DashboardPage onNavigate={handleNavigate} />
                </PageWrapper>
              </div>
            </Suspense>
          }
        />

        {/* Settings - Global Page */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS.settings}
          element={(
            <Suspense fallback={suspenseFallback}>
              <PageWrapper className="px-0 pb-0">
                <SettingsPage />
              </PageWrapper>
            </Suspense>
          )}
        />

        {/* Analytics - Global Page */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS.analytics}
          element={(
            <Suspense fallback={suspenseFallback}>
              <PageWrapper className="px-0 pb-0">
                <AnalyticsPage onNavigate={handleNavigate} />
              </PageWrapper>
            </Suspense>
          )}
        />

        {/* Leaderboard - Global Page */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS.leaderboard}
          element={(
            <Suspense fallback={suspenseFallback}>
              <PageWrapper className="px-0 pb-0">
                <RequireFeature feature="leaderboard">
                  <LeaderboardPage />
                </RequireFeature>
              </PageWrapper>
            </Suspense>
          )}
        />

        {/* Learning Hub - Global Page */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS["learning-hub"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <PageWrapper className="px-0 pb-0">
                <LearningHubPage onNavigate={handleNavigate} />
              </PageWrapper>
            </Suspense>
          )}
        />

        {/* Revision Plan - Global Page */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS["revision-plan"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <PageWrapper className="px-0 pb-0">
                <RevisionPlanPage onNavigate={handleNavigate} />
              </PageWrapper>
            </Suspense>
          )}
        />

        {/* Workspaces - Full Screen Mini-Applications with Own Sidebars */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS["my-subjects"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <MySubjectsWorkspace onNavigate={handleNavigate} setCourseSelected={setMySubjectsCourseSelected} />
            </Suspense>
          )}
        />
        <Route
          path={`${STUDENT_ROUTE_SEGMENTS["my-subjects"]}/:subjectSlug`}
          element={(
            <Suspense fallback={suspenseFallback}>
              <MySubjectsWorkspace onNavigate={handleNavigate} setCourseSelected={setMySubjectsCourseSelected} />
            </Suspense>
          )}
        />
        <Route
          path={`${STUDENT_ROUTE_SEGMENTS["my-subjects"]}/:subjectSlug/:topicSlug`}
          element={(
            <Suspense fallback={suspenseFallback}>
              <MySubjectsWorkspace onNavigate={handleNavigate} setCourseSelected={setMySubjectsCourseSelected} />
            </Suspense>
          )}
        />
        <Route
          path={`${STUDENT_ROUTE_SEGMENTS["my-subjects"]}/:subjectSlug/:topicSlug/:subtopicSlug`}
          element={(
            <Suspense fallback={suspenseFallback}>
              <MySubjectsWorkspace onNavigate={handleNavigate} setCourseSelected={setMySubjectsCourseSelected} />
            </Suspense>
          )}
        />
        <Route
          path={STUDENT_ROUTE_SEGMENTS["tests-guidelines"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <Navigate to="class-results" replace />
            </Suspense>
          )}
        />
        <Route
          path={`${STUDENT_ROUTE_SEGMENTS["tests-guidelines"]}/:section`}
          element={(
            <Suspense fallback={suspenseFallback}>
              <TestsGuidelinesWorkspace onNavigate={handleNavigate} />
            </Suspense>
          )}
        />
        <Route
          path={STUDENT_ROUTE_SEGMENTS["test-window"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <TestWindowPage />
            </Suspense>
          )}
        />
        <Route
          path={STUDENT_ROUTE_SEGMENTS["plan-journey"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <Navigate to="tasks" replace />
            </Suspense>
          )}
        />
        <Route
          path={`${STUDENT_ROUTE_SEGMENTS["plan-journey"]}/:section`}
          element={(
            <Suspense fallback={suspenseFallback}>
              <PlanJourneyWorkspace onNavigate={handleNavigate} />
            </Suspense>
          )}
        />
        <Route
          path={STUDENT_ROUTE_SEGMENTS["towsoth-global"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <Navigate to="challenges" replace />
            </Suspense>
          )}
        />
        <Route
          path={`${STUDENT_ROUTE_SEGMENTS["towsoth-global"]}/:section`}
          element={(
            <Suspense fallback={suspenseFallback}>
              <TowsothGlobalWorkspace onNavigate={handleNavigate} />
            </Suspense>
          )}
        />

        {/* Messages - Global Page */}
        <Route
          path={STUDENT_ROUTE_SEGMENTS["messages"]}
          element={(
            <Suspense fallback={suspenseFallback}>
              <PageWrapper className="px-0 pb-0">
                <MessagesPage />
              </PageWrapper>
            </Suspense>
          )}
        />
      </Route>

      <Route
        path={ROUTES.wildcard}
        element={(
          <Suspense fallback={suspenseFallback}>
            <Navigate to={ROUTES.student.dashboard} replace />
          </Suspense>
        )}
      />
    </Routes>
  );
}

/**
 * StudentApp — mounted at /student/* by the unified root router.
 * Auth/session is handled once at the root level; this component
 * receives no auth props and renders only student content,
 * wrapped in [data-app="student"] for CSS isolation.
 */
export default function StudentApp() {
  return (
    <div data-app="student" className="h-full w-full">
      <PreferencesProvider>
        <MotivationToneProvider>
          <AppContent />
        </MotivationToneProvider>
      </PreferencesProvider>
    </div>
  );
}