// ─────────────────────────────────────────────────────────────
//  Shared API Client — used by ALL roles (student/admin/superadmin/faculty)
//  Base URL: http://localhost:5000/api
//  Auth: Bearer <accessToken> in Authorization header
//  Refresh: HttpOnly cookie handled automatically by browser
// ─────────────────────────────────────────────────────────────

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

let accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const getAccessToken = () => accessToken;

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

const onTokenRefreshed = (token: string) => {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
};

const refreshAccessToken = async (): Promise<string | null> => {
  if (isRefreshing) {
    return new Promise((resolve) => { refreshSubscribers.push(resolve); });
  }
  isRefreshing = true;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) throw new Error("refresh failed");
    const data = await res.json();
    const newToken = data.data.accessToken;
    setAccessToken(newToken);
    onTokenRefreshed(newToken);
    return newToken;
  } catch {
    setAccessToken(null);
    window.location.href = "/";
    return null;
  } finally {
    isRefreshing = false;
  }
};

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    // FormData sets its own multipart boundary header — forcing JSON here
    // would silently break every file upload.
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> || {}),
  };
  if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;

  const res = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers, credentials: "include" });

  if (res.status === 401 && !endpoint.includes("/auth/")) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      headers["Authorization"] = `Bearer ${newToken}`;
      const retry = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers, credentials: "include" });
      if (!retry.ok) { const e = await retry.json().catch(() => ({})); throw new Error(e.message || "Request failed"); }
      return retry.json() as Promise<T>;
    }
  }
  if (!res.ok) {
    const e = await res.json().catch(() => ({ message: "Network error" }));
    throw new Error(e.message || "Request failed");
  }
  return res.json() as Promise<T>;
}

export const api = {
  get:    <T>(ep: string)                 => apiRequest<T>(ep, { method: "GET" }),
  post:   <T>(ep: string, body: unknown)  => apiRequest<T>(ep, { method: "POST",   body: JSON.stringify(body) }),
  put:    <T>(ep: string, body: unknown)  => apiRequest<T>(ep, { method: "PUT",    body: JSON.stringify(body) }),
  patch:  <T>(ep: string, body?: unknown) => apiRequest<T>(ep, { method: "PATCH",  body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(ep: string)                 => apiRequest<T>(ep, { method: "DELETE" }),
  // For real file uploads (multipart/form-data) — body is a FormData
  // instance, never JSON.stringify'd.
  postFile: <T>(ep: string, formData: FormData) => apiRequest<T>(ep, { method: "POST", body: formData }),
};
