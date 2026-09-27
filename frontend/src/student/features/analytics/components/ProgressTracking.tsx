import { Clock, Flame, CalendarCheck, BookOpen } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useProgressOverview, formatMinutes } from '@/services/progressService';
import { ProgressShell, StatTile } from './progressShared';

const weekday = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short' });

/** Plan My Journey → Progress: the student's real effort over the last week and syllabus coverage. */
export function ProgressTracking() {
  const query = useProgressOverview();
  return (
    <ProgressShell title="Progress Tracking" subtitle="Your study time, completed tasks and syllabus coverage — from your own activity" query={query}>
      {(p) => {
        const chart = p.studyTime.days.map((d) => ({ day: weekday(d.date), minutes: d.minutes, tasks: d.tasksCompleted }));
        const hasActivity = chart.some((d) => d.minutes > 0 || d.tasks > 0);
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatTile icon={Clock} label="Study time today" value={formatMinutes(p.studyTime.todayMinutes)} />
              <StatTile icon={CalendarCheck} label="7-day average" value={formatMinutes(p.studyTime.weekAverageMinutes)} hint={`${p.studyTime.activeDaysLast7} of 7 days active`} />
              <StatTile icon={Flame} label="Streak" value={`${p.studyTime.streakDays} day${p.studyTime.streakDays === 1 ? '' : 's'}`} hint="Consecutive days with activity" />
              <StatTile icon={BookOpen} label="Syllabus covered" value={`${p.syllabus.completionPct}%`} hint={`${p.syllabus.completed} of ${p.syllabus.totalTopics} topics`} />
            </div>

            <div className="bg-white border-2 border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-1">Last 7 days</h3>
              <p className="text-xs text-slate-600 mb-4">Minutes = hours you logged plus the estimated time of tasks you completed.</p>
              {hasActivity ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip formatter={(v: number, name: string) => (name === 'minutes' ? [formatMinutes(v), 'Study time'] : [v, 'Tasks completed'])} />
                      <Bar dataKey="minutes" fill="#059669" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-8 text-center">No study activity in the last 7 days yet. Complete a planner task or log study time to see it here.</p>
              )}
              <div className="grid grid-cols-7 gap-1 mt-3">
                {chart.map((d) => (
                  <div key={d.day} className="text-center">
                    <div className="text-[10px] text-slate-500">{d.day}</div>
                    <div className="text-xs font-bold text-slate-900">{d.tasks}</div>
                    <div className="text-[9px] text-slate-500">tasks</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border-2 border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Syllabus coverage by subject</h3>
              {p.syllabus.bySubject.length === 0 ? (
                <p className="text-sm text-slate-500">You aren't enrolled in any subjects yet.</p>
              ) : (
                <div className="space-y-3">
                  {p.syllabus.bySubject.map((s) => (
                    <div key={s.subject}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-800">{s.subject}</span>
                        <span className="text-slate-600">
                          {s.total ? `${s.completed}/${s.total} topics done${s.inProgress ? ` · ${s.inProgress} in progress` : ''}` : 'Open the subject to load its topics'}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100">
                        <div className="h-2 bg-emerald-600" style={{ width: `${s.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }}
    </ProgressShell>
  );
}
