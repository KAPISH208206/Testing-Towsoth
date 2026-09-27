import { adminApi } from './apiClient';
import type { JoiningLinkData } from '../utils/joiningLinkUtils';

interface ApiResponse<T> { success: boolean; message: string; data: T; }

export interface CreateJoiningLinkPayload {
  name: string;
  rollNo: string;
  email?: string;
  phone?: string;
  streamId: string;
  batchId: string;
  expiryDays?: number;
}

// POST /api/admin/joining-links — also used for "Regenerate": calling this
// again for the same rollNo+batch automatically invalidates the previous
// link server-side and issues a fresh token.
export async function createJoiningLink(payload: CreateJoiningLinkPayload): Promise<JoiningLinkData & { id: string }> {
  const res = await adminApi.post<ApiResponse<{ joiningLink: JoiningLinkData & { id: string } }>>(
    '/joining-links',
    payload
  );
  const link = res.data.joiningLink;
  // JSON has no Date type — expiresAt/createdAt arrive as ISO strings, but
  // JoiningLinkDisplay calls .getTime() on them directly, so they must be
  // real Date instances by the time they leave this function.
  return { ...link, expiresAt: new Date(link.expiresAt), createdAt: new Date(link.createdAt) };
}

// POST /api/admin/joining-links/:id/send-email
export async function sendJoiningLinkEmail(linkId: string, token: string): Promise<string> {
  const res = await adminApi.post<ApiResponse<Record<string, never>>>(
    `/joining-links/${linkId}/send-email`,
    { token }
  );
  return res.message;
}

/** A joining link as listed for admins (the token itself is never returned). */
export interface JoiningLinkSummary {
  id: string;
  name: string;
  rollNo: string;
  email: string | null;
  batchId: string;
  streamId: string;
  expiresAt: string;
  createdAt: string;
  createdByAdminName: string | null;
  isUsed: boolean;
  usedAt: string | null;
  isRevoked: boolean;
  isExpired: boolean;
}

// GET /api/admin/joining-links — newest first, this institution only.
export async function listJoiningLinks(): Promise<JoiningLinkSummary[]> {
  const res = await adminApi.get<ApiResponse<{ joiningLinks: JoiningLinkSummary[] }>>('/joining-links');
  return res.data.joiningLinks;
}

// PATCH /api/admin/joining-links/:id/revoke — the link stops working at once.
export async function revokeJoiningLink(id: string): Promise<void> {
  await adminApi.patch(`/joining-links/${encodeURIComponent(id)}/revoke`, {});
}
