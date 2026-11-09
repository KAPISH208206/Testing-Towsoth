// ─────────────────────────────────────────────────────────────
//  Shared API Client — used by ALL roles (student/admin/superadmin/faculty)
//  Base URL: VITE_API_BASE_URL (e.g. http://localhost:5000/api)
//  Auth: Bearer <accessToken> in Authorization header
//  Refresh: HttpOnly cookie handled automatically by the browser
// ─────────────────────────────────────────────────────────────

// In production the API URL is always explicit (Vercel sets
// VITE_API_BASE_URL). Falling back to localhost in a deployed bundle would
// silently send real users' requests to their own machine, so the fallback is
// same-origin and missing configuration is reported loudly instead.
const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");
if (import.meta.env.PROD && !import.meta.env.VITE_API_BASE_URL) {
  console.error("VITE_API_BASE_URL is not set — the frontend cannot reach the API.");
}

/** Error thrown for any non-2xx response; carries the HTTP status and server code. */
export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// The root app registers these so the client never has to know about
// React state or storage, and so a dead session ends cleanly instead of
// looping through page reloads.
interface SessionHooks {
  onTokenRefreshed: (token: string) => void;
  onSessionEnded: (reason: string) => void;
  onPasswordChangeRequired: () => void;
  getUserId: () => string | null;
}
let hooks: SessionHooks | null = null;
export const registerSessionHooks = (h: SessionHooks) => {
  hooks = h;
};

let accessToken: string | null = null;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
export const getAccessToken = () => accessToken;

interface RefreshPayload { accessToken: string; role: string; userId: string }

// Single in-flight refresh shared by every concurrent 401 in this tab.
let refreshPromise: Promise<RefreshPayload | null> | null = null;

/** Exchanges the refresh cookie for a new access token. Resolves null if the session is gone. */
export const refreshSession = (): Promise<RefreshPayload | null> => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${BASE_URL}/auth/refresh`, { method: "POST", credentials: "include" });
        if (!res.ok) return null;
        const body = await res.json();
        return body.data as RefreshPayload;
      } catch {
        return null;
      } finally {
        // Let the next 401 (after this settles) trigger a fresh refresh.
        setTimeout(() => { refreshPromise = null; }, 0);
      }
    })();
  }
  return refreshPromise;
};

const endSession = (reason: string) => {
  setAccessToken(null);
  hooks?.onSessionEnded(reason);
};

const parseError = async (res: Response) => {
  const body = await res.json().catch(() => ({}));
  return new ApiError(body.message || `Request failed (${res.status}).`, res.status, body.code);
};

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const buildHeaders = (token: string | null) => {
    const headers: Record<string, string> = {
      // FormData sets its own multipart boundary header.
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...((options.headers as Record<string, string>) || {}),
    };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  };
  const send = (token: string | null) => fetch(`${BASE_URL}${endpoint}`, { ...options, headers: buildHeaders(token), credentials: "include" });

  let res: Response;
  try {
    res = await send(accessToken);
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  if (res.status === 401 && !endpoint.startsWith("/auth/")) {
    const refreshed = await refreshSession();
    if (!refreshed) {
      endSession("Your session has ended. Please sign in again.");
      throw new ApiError("Your session has ended. Please sign in again.", 401);
    }
    // Another tab may have signed in as someone else, replacing the shared
    // refresh cookie — never continue this tab as a different user.
    const currentUser = hooks?.getUserId();
    if (currentUser && refreshed.userId !== currentUser) {
      endSession("You signed in with a different account in another tab. Please sign in again.");
      throw new ApiError("Session changed in another tab.", 401);
    }
    setAccessToken(refreshed.accessToken);
    hooks?.onTokenRefreshed(refreshed.accessToken);
    try {
      res = await send(refreshed.accessToken);
    } catch {
      throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
    }
    if (res.status === 401) {
      endSession("Your session has ended. Please sign in again.");
      throw await parseError(res);
    }
  }

  if (!res.ok) {
    const err = await parseError(res);
    if (err.code === "PASSWORD_CHANGE_REQUIRED") hooks?.onPasswordChangeRequired();
    // Deactivated account / suspended institution: nothing in the app can work.
    if (res.status === 403 && /deactivated|suspended|no longer active/i.test(err.message)) endSession(err.message);
    throw err;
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
