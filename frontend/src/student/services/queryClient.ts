import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is "fresh" for 5 min → no re-fetch on page revisit within that window
      staleTime: 5 * 60_000,
      // Keep unused data in cache for 10 min (covers tab switching)
      gcTime: 10 * 60_000,
      // Don't hammer the server on failures
      retry: 1,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
      // Don't refetch just because user switched browser tabs
      refetchOnWindowFocus: false,
      // Don't refetch when component re-mounts (navigation back)
      refetchOnMount: false,
      // Show cached data immediately while background refetch happens
      placeholderData: (prev: unknown) => prev,
    },
    mutations: {
      retry: 0,
    },
  },
});
