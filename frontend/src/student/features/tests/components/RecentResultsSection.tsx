import { useState, useEffect } from 'react';
import { List, LayoutGrid, TrendingUp, RotateCcw, Target, BookOpen, ArrowLeft, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useRecentTests } from '@/features/tests/hooks';
import { getFixPlanForTest, type RecentTestResult } from '@/features/tests/services';
import { Skeleton, Spinner } from '@/components/ui';
import { ROUTES } from '@/shared/config/routes';
import type { TestType } from '@/types/Test';

type ViewMode = 'list' | 'cards';

interface RecentResultsSectionProps {
  onRetakeTest?: (testName: string, subject: string) => void;
}

const TYPE_STYLES: Record<TestType, { bg: string; text: string; border: string; label: string; icon: typeof Target }> = {
  recursive: { bg: '#5B5F8D', text: '#FFFFFF', border: '#5B5F8D', label: 'RECURSIVE', icon: RotateCcw },
  mock: { bg: '#111827', text: '#FFFFFF', border: '#111827', label: 'MOCK TEST', icon: Target },
  chapter: { bg: '#374151', text: '#FFFFFF', border: '#374151', label: 'CHAPTER TEST', icon: BookOpen },
};

const FILTERS: Array<{ id: TestType | 'all'; label: string; icon?: typeof Target }> = [
  { id: 'all', label: 'All Tests' },
  { id: 'recursive', label: 'Recursive', icon: RotateCcw },
  { id: 'mock', label: 'Mock Tests', icon: Target },
  { id: 'chapter', label: 'Chapter Tests', icon: BookOpen },
];

/** Secondary metric: the stored percentile when a test recorded one, otherwise accuracy. */
function secondaryMetric(result: RecentTestResult) {
  if (result.percentile !== null) return { label: 'Percentile', value: `${result.percentile}%` };
  if (result.accuracy !== null) return { label: 'Accuracy', value: `${result.accuracy}%` };
  return { label: 'Attempt', value: `#${result.attemptNumber}` };
}

function TrendBadge({ result }: { result: RecentTestResult }) {
  if (!result.trend || result.improvement === null) {
    return <span className="px-2.5 py-1 text-xs font-bold bg-slate-100 text-slate-600">First attempt</span>;
  }
  return (
    <span
      title={`Change vs. your previous ${result.subject} result`}
      className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold ${result.trend === 'up' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}
    >
      <TrendingUp className={`w-3.5 h-3.5 ${result.trend === 'down' ? 'rotate-180' : ''}`} />
      {result.improvement}
    </span>
  );
}

function TypeBadge({ type }: { type: TestType }) {
  const style = TYPE_STYLES[type] ?? TYPE_STYLES.mock;
  const Icon = style.icon;
  return (
    <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] border inline-flex items-center gap-1" style={{ background: style.bg, borderColor: style.border, color: style.text }}>
      <Icon className="w-2.5 h-2.5" />
      {style.label}
    </span>
  );
}

/** Real analysis of one stored result: topic breakdown, weak concepts and the auto-generated fix plan. */
function ResultDetail({ result, onBack, onRetake, onPractice }: { result: RecentTestResult; onBack: () => void; onRetake: () => void; onPractice: (topic: string) => void }) {
  const { data: fixPlan, isLoading: planLoading } = useQuery({
    queryKey: ['tests', 'fix-plan', result.id],
    queryFn: () => getFixPlanForTest(result.id),
    enabled: result.fixPlanGenerated,
    staleTime: 5 * 60_000,
  });
  const metric = secondaryMetric(result);
  const weakest = [...result.topicBreakdown].sort((a, b) => a.accuracy - b.accuracy)[0];

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="w-4 h-4" /> Back to results
      </button>

      <div className="bg-white border-2 border-slate-200 p-5">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <TypeBadge type={result.type} />
          <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">Attempt #{result.attemptNumber}</span>
        </div>
        <h2 className="text-xl font-bold text-slate-900">{result.name}</h2>
        <p className="text-sm text-slate-600">{result.subject} · {result.date}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5">
          <div><div className="text-xs text-slate-600 mb-1">Score</div><div className="text-3xl font-bold text-slate-900">{result.score}%</div></div>
          <div><div className="text-xs text-slate-600 mb-1">{metric.label}</div><div className="text-3xl font-bold" style={{ color: '#5B5F8D' }}>{metric.value}</div></div>
          <div className="col-span-2 sm:col-span-1"><div className="text-xs text-slate-600 mb-1">vs. previous</div><TrendBadge result={result} /></div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border-2 border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Topic breakdown</h3>
          {result.topicBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500">This test didn't record a per-topic breakdown.</p>
          ) : (
            <div className="space-y-3">
              {result.topicBreakdown.map((t) => (
                <div key={t.topic}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-700 font-medium">{t.topic}</span>
                    <span className="text-slate-600">{t.correct}/{t.total} · {t.accuracy}%</span>
                  </div>
                  <div className="h-2 bg-slate-100">
                    <div className="h-2" style={{ width: `${Math.min(100, Math.max(0, t.accuracy))}%`, background: t.accuracy >= 70 ? '#059669' : t.accuracy >= 50 ? '#d97706' : '#dc2626' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {result.weakConcepts.length > 0 && (
            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-500 mb-2">Weak concepts</h4>
              <div className="flex flex-wrap gap-2">
                {result.weakConcepts.map((c) => (
                  <span key={c} className="px-2 py-1 text-xs bg-red-50 text-red-700 border border-red-200">{c}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border-2 border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Fix plan</h3>
          {!result.fixPlanGenerated ? (
            <p className="flex items-start gap-2 text-sm text-slate-600"><CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> No weak concepts were flagged in this test, so no fix plan was needed.</p>
          ) : planLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-600"><Spinner className="w-4 h-4" /> Loading fix plan…</div>
          ) : fixPlan ? (
            <ol className="space-y-3">
              {fixPlan.steps.map((s) => (
                <li key={s.step} className="flex gap-3 text-sm">
                  <span className="w-6 h-6 shrink-0 flex items-center justify-center bg-slate-900 text-white text-xs font-bold">{s.step}</span>
                  <span className="text-slate-700">{s.action} <span className="text-[10px] font-bold uppercase text-slate-500">· {s.impact} impact</span></span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="flex items-start gap-2 text-sm text-slate-600"><AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" /> The fix plan for this test couldn't be loaded.</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={onRetake} className="px-5 py-2.5 bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors">Retake test</button>
        {weakest && (
          <button onClick={() => onPractice(weakest.topic)} className="px-5 py-2.5 bg-white border-2 border-slate-900 text-slate-900 text-xs font-bold hover:bg-slate-50 transition-colors">
            Practice {weakest.topic}
          </button>
        )}
      </div>
    </div>
  );
}

export function RecentResultsSection({ onRetakeTest }: RecentResultsSectionProps = {}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: testResults = [], isLoading, isError, refetch } = useRecentTests();
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  const requestedFilter = searchParams.get('type');
  const typeFilter: TestType | 'all' = FILTERS.some((f) => f.id === requestedFilter) ? (requestedFilter as TestType | 'all') : 'all';

  useEffect(() => {
    try {
      const saved = localStorage.getItem('towsoth_results_view') as ViewMode | null;
      if (saved === 'list' || saved === 'cards') setViewMode(saved);
    } catch { /* storage unavailable */ }
  }, []);

  const handleViewChange = (mode: ViewMode) => {
    setViewMode(mode);
    try { localStorage.setItem('towsoth_results_view', mode); } catch { /* storage unavailable */ }
  };

  const updateParams = (mutate: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    mutate(next);
    setSearchParams(next, { replace: false });
  };

  const selectedId = searchParams.get('result');
  const selectedResult = selectedId ? testResults.find((r) => r.id === selectedId) ?? null : null;
  const filteredResults = typeFilter === 'all' ? testResults : testResults.filter((r) => r.type === typeFilter);

  const practice = (topic: string, subject: string) => {
    const params = new URLSearchParams({ topic, subject, returnTo: ROUTES.student['tests-guidelines'] });
    navigate(`${ROUTES.student['test-window']}?${params.toString()}`);
  };

  if (selectedResult) {
    return (
      <ResultDetail
        result={selectedResult}
        onBack={() => updateParams((p) => p.delete('result'))}
        onRetake={() => {
          updateParams((p) => p.delete('result'));
          if (onRetakeTest) onRetakeTest(selectedResult.name, selectedResult.subject);
          else practice(selectedResult.name, selectedResult.subject);
        }}
        onPractice={(topic) => practice(topic, selectedResult.subject)}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-slate-600 text-sm">
          <Spinner className="w-4 h-4" />
          <span>Loading recent results...</span>
        </div>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-center py-12 bg-white border-2 border-slate-200">
        <AlertTriangle className="w-10 h-10 mx-auto text-amber-500 mb-2" />
        <div className="text-sm font-bold text-slate-900 mb-1">Couldn't load your results</div>
        <button onClick={() => refetch()} className="mt-2 px-4 py-2 text-xs font-bold bg-slate-900 text-white hover:bg-slate-800">Try again</button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Recent Test Results</h1>
          <p className="text-sm text-slate-600">Your submitted tests, with change vs. your previous result in the same subject</p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200">
          {(['list', 'cards'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => handleViewChange(mode)}
              title={mode === 'list' ? 'List view' : 'Grid view'}
              aria-label={mode === 'list' ? 'List view' : 'Grid view'}
              aria-pressed={viewMode === mode}
              className="p-1.5 transition-all"
              style={{ background: viewMode === mode ? '#1e293b' : 'transparent', color: viewMode === mode ? '#ffffff' : '#64748b' }}
            >
              {mode === 'list' ? <List className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto whitespace-nowrap mb-5">
        <div className="inline-flex min-w-max items-center gap-2">
          {FILTERS.map(({ id, label, icon: Icon }) => {
            const active = typeFilter === id;
            const color = id === 'recursive' ? '#5B5F8D' : '#111827';
            return (
              <button
                key={id}
                onClick={() => updateParams((p) => (id === 'all' ? p.delete('type') : p.set('type', id)))}
                aria-pressed={active}
                className="shrink-0 whitespace-nowrap px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] border transition-colors flex items-center gap-1.5"
                style={{ background: active ? color : '#FFFFFF', borderColor: active ? color : '#E5E7EB', color: active ? '#FFFFFF' : '#6B7280' }}
              >
                {Icon && <Icon className="w-3 h-3" />}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {viewMode === 'list' && (
        <div className="space-y-3">
          {filteredResults.map((result) => {
            const style = TYPE_STYLES[result.type] ?? TYPE_STYLES.mock;
            const metric = secondaryMetric(result);
            return (
              <div key={result.id} className="bg-white border-2 border-slate-200 hover:border-slate-300 transition-colors">
                <div className="h-1" style={{ background: style.bg }} />
                <div className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <TypeBadge type={result.type} />
                        <span className="text-[9px] font-bold uppercase tracking-[0.08em] text-slate-500">Attempt #{result.attemptNumber}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mb-1 truncate">{result.name}</div>
                      <div className="text-xs text-slate-600">{result.subject} · {result.date}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-8">
                      <div className="text-center">
                        <div className="text-xs text-slate-600 mb-1">Score</div>
                        <div className="text-xl font-bold text-slate-900">{result.score}%</div>
                      </div>
                      <div className="text-center">
                        <div className="text-xs text-slate-600 mb-1">{metric.label}</div>
                        <div className="text-xl font-bold" style={{ color: '#5B5F8D' }}>{metric.value}</div>
                      </div>
                      <TrendBadge result={result} />
                    </div>
                    <button
                      onClick={() => updateParams((p) => p.set('result', result.id))}
                      className="px-5 py-2.5 bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      View Analysis
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredResults.map((result) => {
            const style = TYPE_STYLES[result.type] ?? TYPE_STYLES.mock;
            const metric = secondaryMetric(result);
            return (
              <div key={result.id} className="bg-white border-2 border-slate-200 hover:border-slate-300 transition-colors flex flex-col">
                <div className="h-1" style={{ background: style.bg }} />
                <div className="p-5 flex flex-col flex-1">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <TypeBadge type={result.type} />
                        <span className="text-[9px] font-bold uppercase tracking-[0.08em] text-slate-500">Attempt #{result.attemptNumber}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mb-1 truncate">{result.name}</div>
                      <div className="text-xs text-slate-600">{result.subject} · {result.date}</div>
                    </div>
                    <TrendBadge result={result} />
                  </div>
                  <div className="grid grid-cols-2 gap-4 mb-4 pb-4 border-b border-slate-200">
                    <div>
                      <div className="text-xs text-slate-600 mb-1">Score</div>
                      <div className="text-3xl font-bold text-slate-900">{result.score}%</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-600 mb-1">{metric.label}</div>
                      <div className="text-3xl font-bold" style={{ color: '#5B5F8D' }}>{metric.value}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => updateParams((p) => p.set('result', result.id))}
                    className="mt-auto w-full px-4 py-2.5 bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
                  >
                    View Detailed Analysis
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filteredResults.length === 0 && (
        <div className="text-center py-12 bg-white border-2 border-slate-200">
          <BookOpen className="w-12 h-12 mx-auto text-slate-400 mb-2" />
          <div className="text-sm font-bold text-slate-900 mb-1">{testResults.length === 0 ? 'No tests submitted yet' : 'No tests of this type'}</div>
          <div className="text-xs text-slate-600">{testResults.length === 0 ? 'Results appear here after you finish a test.' : 'Try selecting a different filter.'}</div>
        </div>
      )}
    </div>
  );
}
