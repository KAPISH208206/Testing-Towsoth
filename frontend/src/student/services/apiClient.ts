// Re-export the shared API client (used by all 4 roles).
// Preserved at this path so existing @/services/apiClient imports
// throughout the student app keep working unchanged.
export { api, apiRequest, getAccessToken, setAccessToken } from "../../services/apiClient";
import { api } from "../../services/apiClient";

// studentApi → /api/student/* — every backend student route is mounted
// under this prefix (student_testRoutes at /api/student/tests, etc.), but
// every student service file was calling the raw shared `api` with
// un-prefixed paths (e.g. "/tests/upcoming" instead of
// "/student/tests/upcoming"), so every single student API call 404'd.
// This wrapper matches the exact pattern adminApi/adminManageApi already
// use on the admin side.
export const studentApi = {
  get:    <T>(ep: string)                 => api.get<T>(`/student${ep}`),
  post:   <T>(ep: string, body: unknown)  => api.post<T>(`/student${ep}`, body),
  put:    <T>(ep: string, body: unknown)  => api.put<T>(`/student${ep}`, body),
  patch:  <T>(ep: string, body?: unknown) => api.patch<T>(`/student${ep}`, body),
  delete: <T>(ep: string)                 => api.delete<T>(`/student${ep}`),
};
