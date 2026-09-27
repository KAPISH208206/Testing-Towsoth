import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LIVE_REFRESH_MS } from '@/services/queryClient';
import { TrendingUp, TrendingDown, Minus, Shield, Medal, Trophy } from 'lucide-react';
import { usePreferences } from '@/contexts/PreferencesContext';
import { getLeaderboard } from '@/services/leaderboardService';

type Period = 'weekly' | 'monthly' | 'allTime';
const PERIODS: { id: Period; label: string }[] = [
  { id: 'weekly', label: 'This week' },
  { id: 'monthly', label: 'This month' },
  { id: 'allTime', label: 'All time' },
];

/**
 * Real, institution-scoped leaderboard. Score = your average percentage
 * across submitted tests and faculty-graded assessments in the period.
 * Classmates are anonymous — only your own row carries a name.
 */
export function EnhancedLeaderboard() {
  const { updatePreference, shouldShowRank } = usePreferences();
  const [showOptIn, setShowOptIn] = useState(!shouldShowRank());
  const [category, setCategory] = useState('overall');
  const [period, setPeriod] = useState<Period>('allTime');
  const [view, setView] = useState<'nearby' | 'top'>('nearby');
  const enabled = shouldShowRank();

  const query = useQuery({
    queryKey: ['leaderboard', category, period],
    queryFn: () => getLeaderboard(category, period),
    enabled,
    staleTime: 30_000,
    // Live standings: recomputed from real results on every request.
    refetchInterval: LIVE_REFRESH_MS,
  });

  const handleOptIn = (enable: boolean) => {
    updatePreference('focusMode', !enable);
    setShowOptIn(false);
  };

  const header = (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">Leaderboard</h1>
      <p className="text-sm text-slate-600">Your standing among classmates at your institution — optional and private to you</p>
    </div>
  );

  if (showOptIn) {
    return (
      <div>
        {header}
        <div className="max-w-2xl mx-auto bg-white border-2 border-slate-200 p-8 text-center">
          <Shield className="w-16 h-16 text-slate-400 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-900 mb-3">Enable Leaderboard?</h3>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            The leaderboard is optional. Enable it only if you find contextual motivation helpful.
            <strong> No pressure. No shaming. No forced comparison.</strong>
            <br /><br />You can turn it off anytime from Settings → Focus Mode.
          </p>
          <div className="bg-blue-50 border-l-4 border-blue-600 p-4 mb-6 text-left">
            <div className="text-xs font-bold text-blue-900 mb-2">What you'll see:</div>
            <ul className="text-xs text-blue-800 space-y-1">
              <li>• Your rank among classmates at your institution</li>
              <li>• Anonymous classmates near your level for context</li>
              <li>• Rankings per subject and per week / month</li>
              <li>• Your name is never shown to anyone else</li>
            </ul>
          </div>
          <div className="flex gap-4 max-sm:flex-col">
            <button onClick={() => handleOptIn(false)} className="flex-1 px-6 py-3 text-xs font-bold border-2 border-slate-200 text-slate-700 hover:bg-slate-50">No Thanks</button>
            <button onClick={() => handleOptIn(true)} className="flex-1 px-6 py-3 text-xs font-bold bg-slate-900 text-white hover:bg-slate-800">Enable Leaderboard</button>
          </div>
        </div>
      </div>
    );
  }

  if (!enabled) {
    return (
      <div>
        {header}
        <div className="max-w-2xl mx-auto bg-white border-2 border-slate-200 p-8 text-center">
          <Shield className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-600 mb-4">The leaderboard is turned off (Focus Mode is on).</p>
          <button onClick={() => handleOptIn(true)} className="px-6 py-3 text-xs font-bold bg-slate-900 text-white hover:bg-slate-800">Turn it on</button>
        </div>
      </div>
    );
  }

  const data = query.data;
  const me = data?.me ?? null;
  const entries = data?.entries ?? [];
  const rows = view === 'top'
    ? entries.slice(0, 10)
    : me
      ? entries.filter((e) => Math.abs(e.rank - me.rank) <= 5)
      : entries.slice(0, 10);

  return (
    <div>
      {header}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div className="overflow-x-auto">
          <div className="inline-flex gap-2 min-w-max">
            {(data?.categories ?? ['overall']).map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                aria-pressed={category === c}
                className={`px-3 py-1.5 text-xs font-bold border-2 capitalize ${category === c ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'}`}
              >
                {c === 'overall' ? 'Overall' : c}
              </button>
            ))}
          </div>
        </div>
        <div className="inline-flex gap-1 p-1 bg-slate-100 border border-slate-200 self-start">
          {PERIODS.map((p) => (
            <button key={p.id} onClick={() => setPeriod(p.id)} aria-pressed={period === p.id} className={`px-3 py-1 text-xs font-bold ${period === p.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-14 bg-slate-100 animate-pulse" />)}</div>
      ) : query.isError ? (
        <div role="alert" className="bg-white border-2 border-slate-200 p-8 text-center">
          <p className="text-sm font-bold text-slate-900 mb-3">Couldn't load the leaderboard</p>
          <button onClick={() => query.refetch()} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white">Try again</button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-white border-2 border-slate-900 p-5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Your rank</div>
              <div className="text-3xl font-bold text-slate-900">{me ? `#${me.rank}` : '—'}</div>
              <div className="text-xs text-slate-600">{me ? `of ${data?.totalUsers} classmates with results` : 'No results in this period yet'}</div>
            </div>
            <div className="bg-white border-2 border-slate-200 p-5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Your score</div>
              <div className="text-3xl font-bold text-slate-900">{me ? `${me.score}%` : '—'}</div>
              <div className="text-xs text-slate-600">Average of your tests & graded work</div>
            </div>
            <div className="bg-white border-2 border-slate-200 p-5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Percentile</div>
              <div className="text-3xl font-bold text-slate-900">{me ? `${me.percentile}th` : '—'}</div>
              <div className="text-xs text-slate-600">
                {me && me.rankChange !== 0 ? `${me.rankChange > 0 ? '▲' : '▼'} ${Math.abs(me.rankChange)} vs previous period` : 'No change vs previous period'}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">{view === 'top' ? 'Top 10' : 'Around you'}</h3>
            <div className="inline-flex gap-1 p-1 bg-slate-100 border border-slate-200">
              {(['nearby', 'top'] as const).map((v) => (
                <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={`px-3 py-1 text-xs font-bold ${view === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
                  {v === 'nearby' ? 'Around me' : 'Top 10'}
                </button>
              ))}
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="bg-white border-2 border-slate-200 p-10 text-center">
              <Trophy className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-600">No one at your institution has results in this category and period yet.</p>
            </div>
          ) : (
            <div className="bg-white border-2 border-slate-200 divide-y divide-slate-100">
              {rows.map((e, i) => (
                <div key={`${e.rank}-${i}`} className={`flex items-center gap-4 px-4 py-3 ${e.isMe ? 'bg-blue-50' : ''}`}>
                  <div className="w-10 text-center">
                    {e.rank <= 3 ? <Medal className={`w-5 h-5 mx-auto ${e.rank === 1 ? 'text-amber-500' : e.rank === 2 ? 'text-slate-400' : 'text-orange-600'}`} /> : <span className="text-sm font-bold text-slate-700">#{e.rank}</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm truncate ${e.isMe ? 'font-bold text-slate-900' : 'text-slate-600'}`}>{e.isMe ? `${e.studentName} (you)` : 'Classmate'}</div>
                    <div className="text-[11px] text-slate-500">{e.percentile}th percentile</div>
                  </div>
                  <div className="text-sm font-bold text-slate-900 w-16 text-right">{e.score}%</div>
                  <div className="w-12 flex justify-end">
                    {e.rankChange > 0 ? <span className="flex items-center text-xs font-bold text-emerald-600"><TrendingUp className="w-3.5 h-3.5 mr-0.5" />{e.rankChange}</span>
                      : e.rankChange < 0 ? <span className="flex items-center text-xs font-bold text-red-600"><TrendingDown className="w-3.5 h-3.5 mr-0.5" />{Math.abs(e.rankChange)}</span>
                      : <Minus className="w-3.5 h-3.5 text-slate-300" />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
