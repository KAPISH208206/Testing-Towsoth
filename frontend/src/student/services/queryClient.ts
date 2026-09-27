import { QueryClient } from "@tanstack/react-query";

// Marks, attendance, grades, ranks and tasks change on the server as
// faculty and students work, so screens keep themselves current: data
// older than a minute is refreshed in the background whenever a page
// opens or the tab comes back into view (the last data stays on screen
// meanwhile, so nothing flickers or waits). Live views add their own
// refetchInterval on top.
export const LIVE_REFRESH_MS = 60_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Keep unused data in cache for 10 min (covers tab switching)
      gcTime: 10 * 60_000,
      // Don't hammer the server on failures
      retry: 1,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
      // Coming back to the tab or the page refreshes anything stale.
      refetchOnWindowFocus: true,
      refetchOnMount: true,
      // Show cached data immediately while background refetch happens
      placeholderData: (prev: unknown) => prev,
    },
    mutations: {
      retry: 0,
    },
  },
});
