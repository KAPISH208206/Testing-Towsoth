import { useState } from 'react';
import { Target, Zap, CheckCircle2, Users, AlertTriangle, TrendingUp } from 'lucide-react';
import { usePeerInsights, useTodayTaskTitles, useAddPracticeTask, useAddRevision } from '@/services/peerService';
import { useProgressOverview } from '@/services/progressService';

const TARGET_ACCURACY = 70;

const severityStyle = (severity: string) =>
  severity === 'critical' ? 'bg-red-50 text-red-700 border-red-200'
    : severity === 'moderate' ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-slate-50 text-slate-700 border-slate-200';

/**
 * Challenges built from the student's own open weak topics. Starting one
 * adds a real practice task to today's planner; scoring 70%+ on the topic
 * in a later test resolves it (server-side).
 */
export function ChallengesPage() {
  const insights = usePeerInsights();
  const progress = useProgressOverview();
  const todayTitles = useTodayTaskTitles();
  const addTask = useAddPracticeTask();
  const addRevision = useAddRevision();
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [microAdded, setMicroAdded] = useState(false);

  const inPlan = (topic: string) => (todayTitles.data ?? []).includes(`Practice: ${topic}`);
  const challenges = insights.data?.myWeakTopics ?? [];
  const micro = challenges[0];

  const start = async (topic: string, subject: string) => {
    setMessage(null);
    try {
      await addTask.mutateAsync({ topic, subject });
      setMessage({ kind: 'ok', text: `"Practice: ${topic}" was added to today's tasks in Plan My Journey.` });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Could not add the task.' });
    }
  };

  const startMicro = async () => {
    if (!micro) return;
    setMessage(null);
    try {
      await addRevision.mutateAsync({ subject: micro.subjectName, topics: [micro.topic] });
      setMicroAdded(true);
      setMessage({ kind: 'ok', text: `A revision for "${micro.topic}" is now in your revision queue.` });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Could not add the revision.' });
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Target className="w-6 h-6 text-slate-700" />
            <h1 className="text-2xl font-bold text-slate-900">Challenges</h1>
          </div>
          <p className="text-sm text-slate-600">
            Each challenge is one of your weak topics from recent tests. It's complete when you score {TARGET_ACCURACY}%+ on that topic in a test.
          </p>
        </div>

        {message && (
          <div role={message.kind === 'error' ? 'alert' : 'status'} className={`mb-6 p-3 border-l-4 text-xs font-semibold ${message.kind === 'ok' ? 'bg-emerald-50 border-emerald-600 text-emerald-900' : 'bg-red-50 border-red-600 text-red-900'}`}>
            {message.text}
          </div>
        )}

        {insights.isLoading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 bg-slate-100 animate-pulse" />)}</div>
        ) : insights.isError ? (
          <div role="alert" className="bg-white border-2 border-slate-200 p-8 text-center">
            <p className="text-sm font-bold text-slate-900 mb-3">Couldn't load your challenges</p>
            <button onClick={() => insights.refetch()} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white">Try again</button>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Target className="w-5 h-5 text-slate-700" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Your topic challenges</h2>
              </div>
              {challenges.length === 0 ? (
                <div className="bg-white border-2 border-slate-200 p-8 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                  <p className="text-sm text-slate-700">No open weak topics — nothing to fix right now.</p>
                  <p className="text-xs text-slate-500 mt-1">Topics you answer below {TARGET_ACCURACY}% in a test become challenges here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {challenges.map((c) => {
                    const added = inPlan(c.topic);
                    return (
                      <div key={c.id} className="bg-white border-2 border-slate-200 p-5 flex flex-col">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">{c.topic}</div>
                            <div className="text-xs text-slate-500">{c.subjectName}</div>
                          </div>
                          <span className={`shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase border ${severityStyle(c.severity)}`}>{c.severity}</span>
                        </div>
                        <div className="mb-3">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-600">Accuracy</span>
                            <span className="font-bold text-slate-900">{c.accuracy}% → {TARGET_ACCURACY}%</span>
                          </div>
                          <div className="h-2 bg-slate-100 relative">
                            <div className="h-2 bg-slate-900" style={{ width: `${Math.min(100, c.accuracy)}%` }} />
                            <div className="absolute top-0 h-2 w-0.5 bg-emerald-600" style={{ left: `${TARGET_ACCURACY}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-slate-600 mb-4">
                          <span className="flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Flagged {c.frequency}×</span>
                          {c.peersWithSameGap > 0 && <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {c.peersWithSameGap} batchmate{c.peersWithSameGap === 1 ? '' : 's'} share this gap</span>}
                        </div>
                        <button
                          onClick={() => start(c.topic, c.subjectName)}
                          disabled={added || addTask.isPending}
                          className="mt-auto w-full px-4 py-2.5 text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
                        >
                          {added ? 'In today’s plan' : 'Start challenge — add to today’s plan'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {micro && (
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <Zap className="w-5 h-5 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Micro-challenge (optional)</h2>
                </div>
                <div className="bg-white border-2 border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-slate-900">15-minute revision: {micro.topic}</div>
                    <div className="text-xs text-slate-600">Adds it to your spaced-revision queue (reviews at 1, 3, 7, 14 and 30 days).</div>
                  </div>
                  <button onClick={startMicro} disabled={microAdded || addRevision.isPending} className="px-4 py-2.5 text-xs font-bold border-2 border-slate-900 text-slate-900 hover:bg-slate-50 disabled:border-slate-200 disabled:text-slate-400">
                    {microAdded ? 'Added' : 'Add revision'}
                  </button>
                </div>
              </div>
            )}

            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-slate-700" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Recent test results</h2>
              </div>
              {(progress.data?.tests.recent ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">No tests yet.</p>
              ) : (
                <div className="bg-white border-2 border-slate-200 divide-y divide-slate-100">
                  {[...(progress.data?.tests.recent ?? [])].reverse().slice(0, 5).map((t, i) => (
                    <div key={`${t.name}-${t.date}-${i}`} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{t.name}</div>
                        <div className="text-xs text-slate-500">{t.subject} · {t.date}</div>
                      </div>
                      <div className="text-sm font-bold text-slate-900">{t.score}%</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
