import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Target, CheckCircle2, ListPlus } from 'lucide-react';
import { completeFixPlan, listFixPlans, type FixPlanSummary } from '@/features/tests/services';
import { useAddPracticeTask, useTodayTaskTitles } from '@/services/peerService';

const IMPACT_STYLE: Record<string, string> = {
  High: 'bg-red-100 text-red-800',
  Medium: 'bg-orange-100 text-orange-800',
  Low: 'bg-slate-100 text-slate-700',
};

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/**
 * Fix plans the server generated from the student's own test results
 * (one per test that flagged weak concepts). Actions are real: practice
 * tasks go into today's planner, and "Mark as done" is stored server-side.
 */
export function FixPlansSection() {
  const qc = useQueryClient();
  const plans = useQuery({ queryKey: ['fix-plans'], queryFn: listFixPlans, staleTime: 30_000 });
  const todayTitles = useTodayTaskTitles();
  const addTask = useAddPracticeTask();
  const complete = useMutation({
    mutationFn: completeFixPlan,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fix-plans'] }),
  });
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);

  const titles = todayTitles.data ?? [];
  const missingConcepts = (plan: FixPlanSummary) => plan.weakConcepts.filter((c) => !titles.includes(`Practice: ${c}`));

  const addPractice = async (plan: FixPlanSummary) => {
    const concepts = missingConcepts(plan);
    if (concepts.length === 0) return;
    setMessage(null);
    setBusyPlan(plan.id);
    try {
      for (const topic of concepts) {
        await addTask.mutateAsync({ topic, subject: plan.subjectName });
      }
      setMessage({ kind: 'ok', text: `${concepts.length} practice task${concepts.length === 1 ? '' : 's'} added to today's plan.` });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Could not add the practice tasks.' });
    } finally {
      setBusyPlan(null);
    }
  };

  const markDone = async (plan: FixPlanSummary) => {
    setMessage(null);
    try {
      await complete.mutateAsync(plan.id);
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Could not update the fix plan.' });
    }
  };

  const open = (plans.data ?? []).filter((p) => !p.isCompleted);
  const done = (plans.data ?? []).filter((p) => p.isCompleted);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Fix Plans</h1>
        <p className="text-sm text-slate-600">
          Generated from your own test results — one plan for each test that flagged weak concepts.
        </p>
      </div>

      {message && (
        <div role={message.kind === 'error' ? 'alert' : 'status'} className={`mb-4 p-3 border-l-4 text-xs font-semibold ${message.kind === 'ok' ? 'bg-emerald-50 border-emerald-600 text-emerald-900' : 'bg-red-50 border-red-600 text-red-900'}`}>
          {message.text}
        </div>
      )}

      {plans.isLoading ? (
        <div className="space-y-4">{[0, 1].map((i) => <div key={i} className="h-48 bg-slate-100 animate-pulse" />)}</div>
      ) : plans.isError ? (
        <div role="alert" className="bg-white border-2 border-slate-200 p-8 text-center">
          <p className="text-sm font-bold text-slate-900 mb-3">Couldn't load your fix plans</p>
          <button onClick={() => plans.refetch()} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white">Try again</button>
        </div>
      ) : (plans.data ?? []).length === 0 ? (
        <div className="bg-white border-2 border-slate-200 p-8 text-center">
          <Target className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-700">No fix plans yet.</p>
          <p className="text-xs text-slate-500 mt-1">When a test flags weak concepts, a plan to fix them appears here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {open.map((plan) => {
            const missing = missingConcepts(plan);
            return (
              <div key={plan.id} className="bg-white border-2 border-blue-200 p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 mb-1">{plan.subjectName}{plan.testName ? ` — ${plan.testName}` : ''}</div>
                    <div className="text-xs text-slate-600">
                      {formatDate(plan.createdAt)}{plan.testScore !== null ? ` · scored ${plan.testScore}%` : ''}
                    </div>
                  </div>
                  <Target className="w-5 h-5 text-blue-600 shrink-0" />
                </div>

                {plan.weakConcepts.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {plan.weakConcepts.map((c) => (
                      <span key={c} className="px-2 py-1 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">{c}</span>
                    ))}
                  </div>
                )}

                <div className="bg-slate-50 p-4 mb-4">
                  <div className="text-xs font-bold text-slate-900 mb-2 uppercase tracking-wider">Fix steps</div>
                  <ol className="space-y-2">
                    {plan.steps.map((s) => (
                      <li key={s.step} className="text-xs text-slate-700 flex items-start gap-2">
                        <span className="text-slate-400 font-bold">{s.step}.</span>
                        <span className="flex-1">{s.action}</span>
                        {s.impact && <span className={`shrink-0 px-1.5 py-0.5 text-[10px] font-bold ${IMPACT_STYLE[s.impact] ?? IMPACT_STYLE.Low}`}>{s.impact}</span>}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => addPractice(plan)}
                    disabled={missing.length === 0 || busyPlan !== null}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
                  >
                    <ListPlus className="w-4 h-4" />
                    {busyPlan === plan.id ? 'Adding…' : missing.length === 0 ? "Practice tasks are in today's plan" : `Add ${missing.length} practice task${missing.length === 1 ? '' : 's'} to today's plan`}
                  </button>
                  <button
                    onClick={() => markDone(plan)}
                    disabled={complete.isPending}
                    className="px-4 py-2.5 text-xs font-bold border-2 border-slate-900 text-slate-900 hover:bg-slate-50 disabled:border-slate-200 disabled:text-slate-400"
                  >
                    Mark as done
                  </button>
                </div>
              </div>
            );
          })}

          {done.length > 0 && (
            <div className="pt-2">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Completed</div>
              <div className="bg-white border-2 border-slate-200 divide-y divide-slate-100">
                {done.map((plan) => (
                  <div key={plan.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{plan.subjectName}{plan.testName ? ` — ${plan.testName}` : ''}</div>
                      <div className="text-xs text-slate-500 truncate">{plan.weakConcepts.join(', ')}</div>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-4 h-4" /> {formatDate(plan.completedAt)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
