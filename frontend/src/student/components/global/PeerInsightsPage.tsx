import { useState } from 'react';
import { Users, BarChart3, Lightbulb, TrendingUp, TrendingDown, Minus, CheckCircle2 } from 'lucide-react';
import { usePeerInsights, useAddRevision } from '@/services/peerService';

function Compare({ label, mine, cohort, unit = '%' }: { label: string; mine: number | null; cohort: number | null; unit?: string }) {
  const diff = mine !== null && cohort !== null ? Math.round((mine - cohort) * 10) / 10 : null;
  return (
    <div className="bg-white border-2 border-slate-200 p-5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-3">{label}</div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">You</div>
          <div className="text-2xl font-bold text-slate-900">{mine === null ? '—' : `${mine}${unit}`}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Batch average</div>
          <div className="text-2xl font-bold text-slate-500">{cohort === null ? '—' : `${cohort}${unit}`}</div>
        </div>
      </div>
      {diff !== null && (
        <div className={`mt-3 flex items-center gap-1 text-xs font-bold ${diff > 0 ? 'text-emerald-700' : diff < 0 ? 'text-amber-700' : 'text-slate-500'}`}>
          {diff > 0 ? <TrendingUp className="w-3.5 h-3.5" /> : diff < 0 ? <TrendingDown className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          {diff === 0 ? 'Same as your batch' : `${Math.abs(diff)}${unit} ${diff > 0 ? 'above' : 'below'} your batch`}
        </div>
      )}
    </div>
  );
}

/** Real, aggregate-only comparison with the student's own batch. No classmate is identified. */
export function PeerInsightsPage() {
  const { data, isLoading, isError, refetch } = usePeerInsights();
  const addRevision = useAddRevision();
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const add = async (topic: string, subject: string) => {
    setError(null);
    try {
      await addRevision.mutateAsync({ subject, topics: [topic] });
      setAdded((prev) => new Set(prev).add(`${subject}::${topic}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the revision.');
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-6 h-6 text-slate-700" />
            <h1 className="text-2xl font-bold text-slate-900">Peer Insights</h1>
          </div>
          <p className="text-sm text-slate-600">How you compare with your batch — aggregate numbers only; no classmate is ever identified.</p>
        </div>

        {error && <div role="alert" className="mb-6 p-3 border-l-4 bg-red-50 border-red-600 text-xs font-semibold text-red-900">{error}</div>}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{[0, 1, 2].map((i) => <div key={i} className="h-32 bg-slate-100 animate-pulse" />)}</div>
        ) : isError || !data ? (
          <div role="alert" className="bg-white border-2 border-slate-200 p-8 text-center">
            <p className="text-sm font-bold text-slate-900 mb-3">Couldn't load peer insights</p>
            <button onClick={() => refetch()} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white">Try again</button>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-5 h-5 text-slate-700" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Your batch{data.cohort.batchName ? `: ${data.cohort.batchName}` : ''}{data.cohort.streamName ? ` · ${data.cohort.streamName}` : ''}
                </h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                {[
                  { label: 'Students', value: data.cohort.memberCount },
                  { label: 'Active this week', value: data.cohort.activeThisWeek },
                  { label: 'Took tests (30 days)', value: data.cohort.studentsWithTestsLast30d },
                  { label: 'Shared weak topics', value: data.commonWeakTopics.length },
                ].map((s) => (
                  <div key={s.label} className="bg-white border-2 border-slate-200 p-4">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{s.label}</div>
                    <div className="text-2xl font-bold text-slate-900">{s.value}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Compare label="Average test score (30 days)" mine={data.me.avgTestScore} cohort={data.cohort.avgTestScore} />
                <Compare label="Attendance" mine={data.me.attendance} cohort={data.cohort.avgAttendance} />
              </div>
            </div>

            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb className="w-5 h-5 text-slate-700" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Topics many in your batch find hard</h2>
              </div>
              {data.commonWeakTopics.length === 0 ? (
                <div className="bg-white border-2 border-slate-200 p-8 text-center text-sm text-slate-600">
                  No topic is currently a weak area for two or more students in your batch.
                </div>
              ) : (
                <div className="bg-white border-2 border-slate-200 divide-y divide-slate-100">
                  {data.commonWeakTopics.map((t) => {
                    const key = `${t.subjectName}::${t.topic}`;
                    const mine = data.myWeakTopics.some((w) => w.topic === t.topic && w.subjectName === t.subjectName);
                    return (
                      <div key={key} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{t.topic} <span className="text-slate-500 font-normal">· {t.subjectName}</span></div>
                          <div className="text-xs text-slate-500">
                            Weak for {t.studentCount} students{t.avgAccuracy !== null ? ` · average accuracy ${t.avgAccuracy}%` : ''}{mine ? ' · including you' : ''}
                          </div>
                        </div>
                        <button
                          onClick={() => add(t.topic, t.subjectName)}
                          disabled={added.has(key) || addRevision.isPending}
                          className="shrink-0 flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold border-2 border-slate-900 text-slate-900 hover:bg-slate-50 disabled:border-slate-200 disabled:text-slate-400"
                        >
                          {added.has(key) ? <><CheckCircle2 className="w-3.5 h-3.5" /> In revision queue</> : 'Add to my revision'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
