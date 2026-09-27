import { TrendingUp, Target, ClipboardCheck, CalendarCheck, AlertTriangle } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useProgressOverview } from '@/services/progressService';
import { ProgressShell, StatTile } from './progressShared';
import { useInstitutionProfile } from '../../../../services/institutionProfile';

const pct = (v: number | null) => (v === null ? '—' : `${v}%`);

/** Plan My Journey → Analytics: real performance — tests, mastery, weak topics, graded work, attendance. */
export function ProgressAnalytics() {
  const query = useProgressOverview();
  const minAttendance = useInstitutionProfile().profile.academicPolicy.attendanceMinimum;
  return (
    <ProgressShell title="Performance Analytics" subtitle="How your results are moving, based on your tests, graded assessments and attendance" query={query}>
      {(p) => (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile
              icon={TrendingUp}
              label="Recent test average"
              value={pct(p.tests.recentAverage)}
              hint={p.tests.change === null ? `${p.tests.count} test(s) taken` : `${p.tests.change >= 0 ? '+' : ''}${p.tests.change} vs previous 5`}
              tone={p.tests.change === null ? 'default' : p.tests.change >= 0 ? 'good' : 'warn'}
            />
            <StatTile icon={ClipboardCheck} label="Graded assessments" value={pct(p.assessments.averagePercentage)} hint={`${p.assessments.graded} graded by faculty`} />
            <StatTile icon={CalendarCheck} label="Attendance" value={pct(p.attendancePercentage)} tone={p.attendancePercentage !== null && p.attendancePercentage < minAttendance ? 'warn' : 'default'} hint={p.attendancePercentage !== null && p.attendancePercentage < minAttendance ? `Below the ${minAttendance}% minimum` : `Minimum ${minAttendance}%`} />
            {p.rankingsEnabled && <StatTile icon={Target} label="Institution rank" value={p.rank ? `#${p.rank.rank}` : '—'} hint={p.rank ? `of ${p.rank.total} · top ${100 - p.rank.percentile}%` : 'Appears after your first result'} />}
          </div>

          <div className="bg-white border-2 border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Test score trend</h3>
            {p.tests.recent.length < 2 ? (
              <p className="text-sm text-slate-500 py-8 text-center">Take at least two tests to see your trend.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={p.tests.recent.map((t, i) => ({ ...t, n: i + 1 }))} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="n" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => [`${v}%`, 'Score']} labelFormatter={(_, payload) => { const d = payload?.[0]?.payload; return d ? `${d.name} · ${d.subject} · ${d.date}` : ''; }} />
                    <Line type="monotone" dataKey="score" stroke="#1e293b" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border-2 border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Subject mastery</h3>
              {p.subjects.length === 0 ? (
                <p className="text-sm text-slate-500">No subjects yet.</p>
              ) : (
                <div className="space-y-3">
                  {p.subjects.map((s) => (
                    <div key={s.name}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-800">{s.name}</span>
                        <span className="text-slate-600">{s.mastery}% · {s.trend}</span>
                      </div>
                      <div className="h-2 bg-slate-100">
                        <div className="h-2" style={{ width: `${s.mastery}%`, background: s.mastery >= 70 ? '#059669' : s.mastery >= 40 ? '#d97706' : '#dc2626' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border-2 border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-900">Weak topics</h3>
                <span className="text-xs text-slate-600">{p.weakTopics.open} open · {p.weakTopics.resolvedLast30d} fixed in 30 days</span>
              </div>
              {p.weakTopics.items.length === 0 ? (
                <p className="text-sm text-slate-500">No open weak topics. Topics you answer below 70% in a test appear here, and clear once you score 70%+ on them.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {p.weakTopics.items.map((w) => (
                    <li key={`${w.subject}-${w.topic}`} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{w.topic}</div>
                        <div className="text-xs text-slate-500">{w.subject} · flagged {w.timesFlagged}×</div>
                      </div>
                      <span className={`shrink-0 flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase ${w.severity === 'critical' ? 'bg-red-100 text-red-700' : w.severity === 'moderate' ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-700'}`}>
                        {w.severity === 'critical' && <AlertTriangle className="w-3 h-3" />}
                        {w.accuracy}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </ProgressShell>
  );
}
