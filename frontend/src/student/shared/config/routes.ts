// ─────────────────────────────────────────────────────────────
//  Student route segments — RELATIVE to /student/* mount point
//  (StudentApp is mounted at /student/* by the root router)
// ─────────────────────────────────────────────────────────────

export const STUDENT_ROUTE_SEGMENTS = {
  dashboard: "dashboard",
  settings: "settings",
  analytics: "analytics",
  leaderboard: "leaderboard",
  "learning-hub": "learning-hub",
  "revision-plan": "revision-plan",
  "my-subjects": "my-subjects",
  "tests-guidelines": "tests-guidelines",
  "test-window": "test-window",
  "plan-journey": "plan-journey",
  "towsoth-global": "towsoth-global",
  messages: "messages",
} as const;

export const ROUTES = {
  // Relative to /student (this app's mount point)
  root: "",
  wildcard: "*",
  student: {
    dashboard: "dashboard",
    settings: "settings",
    analytics: "analytics",
    leaderboard: "leaderboard",
    "learning-hub": "learning-hub",
    "revision-plan": "revision-plan",
    "my-subjects": "my-subjects",
    "tests-guidelines": "tests-guidelines",
    "test-window": "test-window",
    "plan-journey": "plan-journey",
    "towsoth-global": "towsoth-global",
    messages: "messages",
  },
} as const;

export type RoutePath = (typeof STUDENT_ROUTE_SEGMENTS)[keyof typeof STUDENT_ROUTE_SEGMENTS];
export type NavigateToRoute = (page: RoutePath) => void;
