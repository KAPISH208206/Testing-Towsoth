import { useState, FormEvent } from "react";
import { api } from "../services/apiClient";
import type { AuthSession, AppRole } from "./auth";
import { ROLE_BASE_PATH } from "./auth";

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
}

interface LoginApiResponse {
  success: boolean;
  message: string;
  data: {
    accessToken: string;
    role: AppRole;
    redirectTo: string;
    user: {
      id: string; name: string; email: string; avatar?: string;
      stream?: string; targetRank?: string; focusModeEnabled?: boolean;
      department?: string; designation?: string; subjects?: string[];
      institutionName?: string; isMaster?: boolean;
    };
  };
}

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<LoginApiResponse>("/auth/login", { email, password });
      if (!res.success) { setError(res.message || "Login failed."); return; }

      const { accessToken, role, user } = res.data;

      onAuthenticated({
        role,
        userId: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        stream: user.stream,
        targetRank: user.targetRank,
        focusModeEnabled: user.focusModeEnabled,
        department: user.department,
        designation: user.designation,
        subjects: user.subjects,
        institutionName: user.institutionName,
        isMaster: user.isMaster,
        accessToken,
        redirectTo: res.data.redirectTo || ROLE_BASE_PATH[role],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-[#e5e7eb] p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold text-[#111827]">Towsoth Edu</h1>
          <p className="text-sm text-[#6b7280]">Sign in to continue</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">Email</label>
            <input
              type="email" required value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@towsoth.dev"
              className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-transparent"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">Password</label>
            <input
              type="password" required value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-transparent"
            />
          </div>
          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>
          )}
          <button
            type="submit" disabled={loading}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
