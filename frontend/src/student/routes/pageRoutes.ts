import { ROUTES, type RoutePath } from "../shared/config/routes";

// Relative path map — used with useNavigate() inside StudentApp,
// which is mounted at /student/* by the root router.
export const pagePathMap: Record<RoutePath, string> = {
  dashboard: ROUTES.student.dashboard,
  settings: ROUTES.student.settings,
  analytics: ROUTES.student.analytics,
  leaderboard: ROUTES.student.leaderboard,
  "learning-hub": ROUTES.student["learning-hub"],
  "revision-plan": ROUTES.student["revision-plan"],
  "my-subjects": ROUTES.student["my-subjects"],
  "tests-guidelines": ROUTES.student["tests-guidelines"],
  "test-window": ROUTES.student["test-window"],
  "plan-journey": ROUTES.student["plan-journey"],
  "towsoth-global": ROUTES.student["towsoth-global"],
  messages: ROUTES.student.messages,
};

export function getPathFromPage(page: RoutePath) {
  return pagePathMap[page] || pagePathMap.dashboard;
}

export function getPageFromPath(pathname: string): RoutePath {
  // location.pathname is the FULL browser path (e.g. "/student/dashboard").
  // Strip the "/student" mount prefix so it matches our relative pagePathMap.
  const relative = pathname.replace(/^\/student\/?/, "");

  const routePaths = Object.keys(pagePathMap) as RoutePath[];
  const matchedPage = routePaths.find((page) => {
    const pagePath = pagePathMap[page];
    return relative === pagePath || relative.startsWith(`${pagePath}/`);
  });
  return matchedPage || "dashboard";
}
