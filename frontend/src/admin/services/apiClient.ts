// Re-export the shared API client (used by all 4 roles) and
// provide an admin-scoped convenience wrapper that prefixes /admin.
export { api, apiRequest, getAccessToken, setAccessToken } from "../../services/apiClient";
import { api } from "../../services/apiClient";

export const adminApi = {
  get:    <T>(ep: string)                 => api.get<T>(`/admin${ep}`),
  post:   <T>(ep: string, body: unknown)  => api.post<T>(`/admin${ep}`, body),
  put:    <T>(ep: string, body: unknown)  => api.put<T>(`/admin${ep}`, body),
  patch:  <T>(ep: string, body?: unknown) => api.patch<T>(`/admin${ep}`, body),
  delete: <T>(ep: string)                 => api.delete<T>(`/admin${ep}`),
  postFile: <T>(ep: string, formData: FormData) => api.postFile<T>(`/admin${ep}`, formData),
};
