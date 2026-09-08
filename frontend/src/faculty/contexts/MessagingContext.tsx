import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { sharedApi } from '../services/apiClient';

export interface ThreadSummary {
  threadId: string;
  otherUserId: string;
  otherUserRole: string;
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

interface MessagingContextType {
  threads: ThreadSummary[];
  isLoadingThreads: boolean;
  refetchThreads: () => Promise<void>;
  getThreadMessages: (threadId: string) => Promise<MessageItem[]>;
  sendMessage: (recipientId: string, recipientRole: string, body: string) => Promise<void>;
}

const MessagingContext = createContext<MessagingContextType | undefined>(undefined);

export function useMessaging() {
  const ctx = useContext(MessagingContext);
  if (!ctx) throw new Error('useMessaging must be used within MessagingProvider');
  return ctx;
}

export function MessagingProvider({ children }: { children: ReactNode }) {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);

  const refetchThreads = async () => {
    setIsLoadingThreads(true);
    try {
      const res = await sharedApi.get<{ data: { threads: ThreadSummary[] } }>('/messages/threads');
      setThreads(res.data.threads);
    } finally {
      setIsLoadingThreads(false);
    }
  };

  useEffect(() => {
    refetchThreads();
  }, []);

  const getThreadMessages = async (threadId: string) => {
    const res = await sharedApi.get<{ data: { messages: MessageItem[] } }>(`/messages/threads/${threadId}`);
    return res.data.messages;
  };

  const sendMessage = async (recipientId: string, recipientRole: string, body: string) => {
    await sharedApi.post('/messages', { recipientId, recipientRole, body });
    await refetchThreads();
  };

  return (
    <MessagingContext.Provider value={{ threads, isLoadingThreads, refetchThreads, getThreadMessages, sendMessage }}>
      {children}
    </MessagingContext.Provider>
  );
}
