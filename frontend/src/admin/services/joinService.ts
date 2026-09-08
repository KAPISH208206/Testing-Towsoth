import { api } from '../../services/apiClient';

interface ApiResponse<T> { success: boolean; message: string; data: T; }

export interface JoinLinkInfo {
  name: string;
  rollNo: string;
  email: string | null;
  streamName: string;
  batchName: string;
  institutionName: string;
  expiresAt: string;
}

// GET /api/public/join/:token
// Throws with a user-facing message (from the backend) if the link is
// invalid, used, revoked, or expired — the caller shows that directly.
export async function getJoinLinkInfo(token: string): Promise<JoinLinkInfo> {
  const res = await api.get<ApiResponse<JoinLinkInfo>>(`/public/join/${token}`);
  return res.data;
}

export interface SubmitJoinPayload {
  password: string;
  personalEmail?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  guardianName?: string;
  guardianPhone?: string;
  previousQualification?: string;
}

export interface SubmitJoinResult {
  accessToken: string;
  role: 'student';
  redirectTo: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
    stream?: string | null;
    targetRank?: string | null;
    focusModeEnabled?: boolean;
  };
}

// POST /api/public/join/:token
export async function submitJoin(token: string, payload: SubmitJoinPayload): Promise<SubmitJoinResult> {
  const res = await api.post<ApiResponse<SubmitJoinResult>>(`/public/join/${token}`, payload);
  return res.data;
}
