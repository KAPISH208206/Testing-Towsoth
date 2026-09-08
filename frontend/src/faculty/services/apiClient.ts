import { api } from "../../services/apiClient";

// facultyApi → /api/faculty/*
export const facultyApi = {
  get:    <T>(ep: string)                 => api.get<T>(`/faculty${ep}`),
  post:   <T>(ep: string, body: unknown)  => api.post<T>(`/faculty${ep}`, body),
  put:    <T>(ep: string, body: unknown)  => api.put<T>(`/faculty${ep}`, body),
  patch:  <T>(ep: string, body?: unknown) => api.patch<T>(`/faculty${ep}`, body),
  delete: <T>(ep: string)                 => api.delete<T>(`/faculty${ep}`),
};

// sharedApi → for cross-role endpoints not under /faculty (messages, notifications)
export const sharedApi = {
  get:    <T>(ep: string)                 => api.get<T>(ep),
  post:   <T>(ep: string, body: unknown)  => api.post<T>(ep, body),
  put:    <T>(ep: string, body: unknown)  => api.put<T>(ep, body),
};

export { api };
