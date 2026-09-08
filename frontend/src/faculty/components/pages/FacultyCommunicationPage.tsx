import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { useMessaging, type MessageItem } from '../../contexts/MessagingContext';
import { useFacultyData } from '../../contexts/FacultyDataContext';
import { useSession } from '../../../auth/SessionContext';

export function FacultyCommunicationPage() {
  const { session } = useSession();
  const { threads, isLoadingThreads, getThreadMessages, sendMessage } = useMessaging();
  const { students } = useFacultyData();

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [composingTo, setComposingTo] = useState<string | null>(null);

  useEffect(() => {
    if (!activeThreadId) return;
    getThreadMessages(activeThreadId).then(setMessages);
  }, [activeThreadId]);

  const handleSend = async () => {
    if (!draft.trim()) return;
    setIsSending(true);
    try {
      if (composingTo) {
        const student = students.find((s) => s.id === composingTo);
        if (!student) return;
        await sendMessage(student.id, 'student', draft.trim());
        setDraft('');
        setComposingTo(null);
      } else if (activeThreadId) {
        const thread = threads.find((t) => t.threadId === activeThreadId);
        if (!thread) return;
        await sendMessage(thread.otherUserId, thread.otherUserRole, draft.trim());
        const updated = await getThreadMessages(activeThreadId);
        setMessages(updated);
        setDraft('');
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="mb-4">
        <h1 className="text-[20px] text-[#111827] mb-1">Communication</h1>
        <p className="text-[13px] text-[#6b7280]">Message your students directly</p>
      </div>

      <div className="flex-1 flex border border-[#d1d5db] bg-white min-h-[500px]">
        <div className="w-72 border-r border-[#e5e7eb] flex flex-col">
          <div className="p-3 border-b border-[#e5e7eb]">
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  setComposingTo(e.target.value);
                  setActiveThreadId(null);
                  setMessages([]);
                }
              }}
              className="w-full px-2 py-1.5 border border-[#d1d5db] text-[12px]"
            >
              <option value="">+ New message to student…</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto">
            {isLoadingThreads ? (
              <p className="p-4 text-[12px] text-[#9ca3af]">Loading…</p>
            ) : threads.length === 0 ? (
              <p className="p-4 text-[12px] text-[#9ca3af]">No conversations yet.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.threadId}
                  onClick={() => {
                    setActiveThreadId(t.threadId);
                    setComposingTo(null);
                  }}
                  className={`w-full text-left px-4 py-3 border-b border-[#f3f4f6] hover:bg-[#f9fafb] ${
                    activeThreadId === t.threadId ? 'bg-[#eff6ff]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] text-[#111827]">{t.otherUserName || t.otherUserId}</span>
                    {t.unreadCount > 0 && (
                      <span className="w-4 h-4 bg-[#dc2626] text-white text-[9px] rounded-full flex items-center justify-center">
                        {t.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6b7280] truncate mt-0.5">{t.lastMessage}</p>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          {!activeThreadId && !composingTo ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-[13px] text-[#9ca3af]">Select a conversation or start a new one</p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {composingTo && (
                  <p className="text-[12px] text-[#6b7280]">
                    New message to {students.find((s) => s.id === composingTo)?.name}
                  </p>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.senderId === session.userId ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[70%] px-3 py-2 text-[13px] ${
                        m.senderId === session.userId
                          ? 'bg-[#111827] text-white'
                          : 'bg-[#f3f4f6] text-[#111827]'
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-[#e5e7eb] flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Type a message…"
                  className="flex-1 px-3 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:ring-1 focus:ring-[#111827]"
                />
                <button
                  onClick={handleSend}
                  disabled={isSending || !draft.trim()}
                  className="px-3 py-2 bg-[#111827] text-white disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
