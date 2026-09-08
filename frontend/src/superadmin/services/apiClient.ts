// Re-export the shared API client (used by all 4 roles) and
// provide a super-admin-scoped convenience wrapper that prefixes /super-admin.
export { api, apiRequest, getAccessToken, setAccessToken } from "../../services/apiClient";
import { api } from "../../services/apiClient";

export const superAdminApi = {
  get:    <T>(ep: string)                 => api.get<T>(`/super-admin${ep}`),
  post:   <T>(ep: string, body: unknown)  => api.post<T>(`/super-admin${ep}`, body),
  put:    <T>(ep: string, body: unknown)  => api.put<T>(`/super-admin${ep}`, body),
  patch:  <T>(ep: string, body?: unknown) => api.patch<T>(`/super-admin${ep}`, body),
  delete: <T>(ep: string)                 => api.delete<T>(`/super-admin${ep}`),
};
