import { api, studentApi } from './apiClient';

interface ApiResponse<T> { success: boolean; data: T; }

export interface ThreadSummary {
  threadId: string;
  otherUserId: string;
  otherUserRole: 'student' | 'faculty' | 'admin' | 'super_admin';
  otherUserName: string | null;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface MessageItem {
  id: string;
  threadId: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  recipientId: string;
  recipientRole: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface MyFacultyItem {
  id: string;
  name: string;
  subjects: string[];
  subjectAssignments: { subjectId: string; subjectName: string }[];
}

export async function getThreads(): Promise<ThreadSummary[]> {
  const res = await api.get<ApiResponse<{ threads: ThreadSummary[] }>>('/messages/threads');
  return res.data.threads;
}

export async function getThreadMessages(threadId: string): Promise<MessageItem[]> {
  const res = await api.get<ApiResponse<{ messages: MessageItem[] }>>(`/messages/threads/${threadId}`);
  return res.data.messages;
}

export async function sendMessage(recipientId: string, recipientRole: string, body: string): Promise<void> {
  await api.post('/messages', { recipientId, recipientRole, body });
}

// Real list of faculty actually teaching this student's batch — the
// compose target list. Faculty could always message any of their real
// students; students previously had no equivalent way to know who they
// could message.
export async function getMyFaculty(): Promise<MyFacultyItem[]> {
  const res = await studentApi.get<ApiResponse<{ faculty: MyFacultyItem[] }>>('/subjects/my-faculty');
  return res.data.faculty;
}
