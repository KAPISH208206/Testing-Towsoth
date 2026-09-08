import { useEffect, useState } from 'react';
import { Send, MessageSquare, Star } from 'lucide-react';
import { useSession } from '../../auth/SessionContext';
import {
  getThreads,
  getThreadMessages,
  sendMessage,
  getMyFaculty,
  type ThreadSummary,
  type MessageItem,
  type MyFacultyItem,
} from '../../services/messageService';
import { submitFacultyRating } from '../../services/facultyRatingService';

export function MessagesPage() {
  const { session } = useSession();
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [myFaculty, setMyFaculty] = useState<MyFacultyItem[]>([]);

  const [ratingTarget, setRatingTarget] = useState<{ facultyId: string; facultyName: string; subjectId: string; subjectName: string } | null>(null);
  const [teachingEffectiveness, setTeachingEffectiveness] = useState(4);
  const [knowledgeLevel, setKnowledgeLevel] = useState(4);
  const [communication, setCommunication] = useState(4);
  const [supportiveness, setSupportiveness] = useState(4);
  const [ratingComments, setRatingComments] = useState('');
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [ratingSuccessMsg, setRatingSuccessMsg] = useState<string | null>(null);

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [composingTo, setComposingTo] = useState<string | null>(null);

  const loadThreads = () => {
    setIsLoadingThreads(true);
    getThreads()
      .then(setThreads)
      .catch(() => {
        // Leave the list empty rather than blocking the page.
      })
      .finally(() => setIsLoadingThreads(false));
  };

  useEffect(() => {
    loadThreads();
    getMyFaculty()
      .then(setMyFaculty)
      .catch(() => {
        // No teachers to message yet (e.g. not enrolled in a batch) —
        // the compose dropdown just stays empty rather than blocking.
      });
  }, []);

  useEffect(() => {
    if (!activeThreadId) return;
    getThreadMessages(activeThreadId).then(setMessages);
  }, [activeThreadId]);

  const handleSend = async () => {
    if (!draft.trim()) return;
    setIsSending(true);
    try {
      if (composingTo) {
        const faculty = myFaculty.find((f) => f.id === composingTo);
        if (!faculty) return;
        await sendMessage(faculty.id, 'faculty', draft.trim());
        setDraft('');
        setComposingTo(null);
        loadThreads();
      } else if (activeThreadId) {
        const thread = threads.find((t) => t.threadId === activeThreadId);
        if (!thread) return;
        await sendMessage(thread.otherUserId, thread.otherUserRole, draft.trim());
        const updated = await getThreadMessages(activeThreadId);
        setMessages(updated);
        setDraft('');
        loadThreads();
      }
    } finally {
      setIsSending(false);
    }
  };

  const openRatingForm = (facultyId: string, facultyName: string, subjectId: string, subjectName: string) => {
    setRatingTarget({ facultyId, facultyName, subjectId, subjectName });
    setTeachingEffectiveness(4);
    setKnowledgeLevel(4);
    setCommunication(4);
    setSupportiveness(4);
    setRatingComments('');
    setRatingSuccessMsg(null);
  };

  const handleSubmitRating = async () => {
    if (!ratingTarget) return;
    setIsSubmittingRating(true);
    try {
      await submitFacultyRating(
        ratingTarget.facultyId,
        ratingTarget.subjectId,
        { teachingEffectiveness, knowledgeLevel, communication, supportiveness },
        ratingComments.trim()
      );
      setRatingSuccessMsg('Thank you — your rating has been recorded.');
      setTimeout(() => setRatingTarget(null), 1200);
    } finally {
      setIsSubmittingRating(false);
    }
  };

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="mb-4">
        <h1 className="text-[20px] font-semibold text-slate-900 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-slate-600" />
          Messages
        </h1>
        <p className="text-[13px] text-slate-500">Message your teachers directly</p>
      </div>

      <div className="flex-1 flex border border-slate-200 bg-white min-h-[500px]">
        <div className="w-72 border-r border-slate-200 flex flex-col">
          <div className="p-3 border-b border-slate-200">
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  setComposingTo(e.target.value);
                  setActiveThreadId(null);
                  setMessages([]);
                }
              }}
              className="w-full px-2 py-1.5 border border-slate-300 text-[12px]"
            >
              <option value="">+ New message to teacher…</option>
              {myFaculty.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}{f.subjects.length > 0 ? ` (${f.subjects.join(', ')})` : ''}
                </option>
              ))}
            </select>
            {myFaculty.length === 0 && (
              <p className="text-[11px] text-slate-400 mt-1.5">
                No teachers found yet for your batch.
              </p>
            )}
          </div>

          {myFaculty.length > 0 && (
            <div className="border-b border-slate-200 max-h-40 overflow-y-auto">
              <p className="px-3 pt-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Rate My Teachers</p>
              {myFaculty.flatMap((f) =>
                f.subjectAssignments.map((sa) => (
                  <button
                    key={`${f.id}-${sa.subjectId}`}
                    onClick={() => openRatingForm(f.id, f.name, sa.subjectId, sa.subjectName)}
                    className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-50 text-left"
                  >
                    <span className="text-[12px] text-slate-700">{f.name} — {sa.subjectName}</span>
                    <Star className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                ))
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {isLoadingThreads ? (
              <p className="p-4 text-[12px] text-slate-400">Loading…</p>
            ) : threads.length === 0 ? (
              <p className="p-4 text-[12px] text-slate-400">No conversations yet.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.threadId}
                  onClick={() => {
                    setActiveThreadId(t.threadId);
                    setComposingTo(null);
                  }}
                  className={`w-full text-left px-4 py-3 border-b border-slate-100 hover:bg-slate-50 ${
                    activeThreadId === t.threadId ? 'bg-blue-50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] text-slate-900">{t.otherUserName || t.otherUserId}</span>
                    {t.unreadCount > 0 && (
                      <span className="w-4 h-4 bg-red-600 text-white text-[9px] rounded-full flex items-center justify-center">
                        {t.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.lastMessage}</p>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          {!activeThreadId && !composingTo ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-[13px] text-slate-400">Select a conversation or start a new one</p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {composingTo && (
                  <p className="text-[12px] text-slate-500">
                    New message to {myFaculty.find((f) => f.id === composingTo)?.name}
                  </p>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.senderId === session.userId ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[70%] px-3 py-2 text-[13px] ${
                        m.senderId === session.userId
                          ? 'bg-slate-800 text-white'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-slate-200 flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Type a message…"
                  className="flex-1 px-3 py-2 border border-slate-300 text-[13px] focus:outline-none focus:ring-1 focus:ring-slate-800"
                />
                <button
                  onClick={handleSend}
                  disabled={isSending || !draft.trim()}
                  className="px-3 py-2 bg-slate-800 text-white disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {ratingTarget && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" onClick={() => setRatingTarget(null)}>
          <div className="bg-white max-w-sm w-full p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[14px] font-semibold text-slate-900 mb-1">Rate {ratingTarget.facultyName}</h2>
            <p className="text-[12px] text-slate-500 mb-4">{ratingTarget.subjectName}</p>

            {ratingSuccessMsg ? (
              <p className="text-[13px] text-emerald-600">{ratingSuccessMsg}</p>
            ) : (
              <div className="space-y-3">
                {([
                  ['Teaching Effectiveness', teachingEffectiveness, setTeachingEffectiveness],
                  ['Subject Knowledge', knowledgeLevel, setKnowledgeLevel],
                  ['Communication', communication, setCommunication],
                  ['Supportiveness', supportiveness, setSupportiveness],
                ] as const).map(([label, value, setter]) => (
                  <div key={label}>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[12px] text-slate-600">{label}</label>
                      <span className="text-[12px] text-slate-900">{value}/5</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      step="1"
                      value={value}
                      onChange={(e) => setter(Number(e.target.value))}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>
                ))}
                <textarea
                  value={ratingComments}
                  onChange={(e) => setRatingComments(e.target.value)}
                  placeholder="Comments (optional)"
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 text-[12px]"
                />
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={handleSubmitRating}
                    disabled={isSubmittingRating}
                    className="px-4 py-2 bg-slate-800 text-white text-[12px] disabled:opacity-50"
                  >
                    {isSubmittingRating ? 'Submitting…' : 'Submit Rating'}
                  </button>
                  <button
                    onClick={() => setRatingTarget(null)}
                    className="px-4 py-2 border border-slate-300 text-[12px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
