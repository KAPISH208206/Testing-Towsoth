import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, TrendingDown, Brain, CheckCircle2, Activity, AlertCircle, Flame, ClipboardCheck, Minus } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Cell, PieChart, Pie } from 'recharts';
import { useAnalyticsData } from '@/features/analytics/hooks';
import { useProgressOverview, formatMinutes } from '@/services/progressService';
import type { RoutePath } from '@/shared/config/routes';

interface AnalyticsPageProps {
  onNavigate?: (page: RoutePath) => void;
}

const card = { background: 'var(--bg-card)', borderColor: 'var(--border-soft)' };
const tooltipStyle = { background: 'var(--bg-card)', border: '1px solid var(--border-medium)', borderRadius: 0, fontSize: 12 };
const axisTick = { fill: 'var(--text-tertiary)', fontSize: 12 };

function Section({ title, subtitle, children, note }: { title: string; subtitle?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="p-6 border" style={card}>
      <div className="mb-5 pb-4" style={{ borderBottom: '1px solid var(--border-soft)' }}>
        <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--text-primary)' }}>{title}</h3>
        {subtitle && <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>{subtitle}</p>}
      </div>
      {children}
      {note && (
        <div className="mt-4 p-3 border-l-2 text-xs" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--accent-primary)', color: 'var(--text-secondary)' }}>
          {note}
        </div>
      )}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm py-10 text-center" style={{ color: 'var(--text-tertiary)' }}>{children}</p>;
}

function Kpi({ label, value, delta, good }: { label: string; value: string; delta?: string; good?: boolean | null }) {
  const color = good === null || good === undefined ? 'var(--text-tertiary)' : good ? '#10b981' : '#f59e0b';
  const Icon = good === null || good === undefined ? Minus : good ? TrendingUp : TrendingDown;
  return (
    <div className="text-center px-3 md:px-5 py-2 md:py-3 border-2" style={{ borderColor: 'var(--border-medium)', background: 'var(--bg-secondary)' }}>
      <div className="text-[10px] md:text-xs font-bold uppercase tracking-wide mb-1" style={{ color: 'var(--text-tertiary)' }}>{label}</div>
      <div className="text-xl md:text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>{value}</div>
      {delta && (
        <div className="flex items-center justify-center gap-1 mt-1">
          <Icon className="w-3 h-3" style={{ color }} />
          <span className="text-xs font-bold" style={{ color }}>{delta}</span>
        </div>
      )}
    </div>
  );
}

export function AnalyticsPage({ onNavigate }: AnalyticsPageProps) {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useAnalyticsData();
  const { data: progress } = useProgressOverview();

  if (isLoading) {
    return (
      <div className="p-6 min-h-screen" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-[1600px] mx-auto space-y-4">
          {[0, 1, 2].map((i) => <div key={i} className="h-48 animate-pulse" style={{ background: 'var(--bg-card)' }} />)}
        </div>
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-secondary)' }}>
        <div className="text-center">
          <p className="text-sm font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Couldn't load your analytics</p>
          <button onClick={() => refetch()} className="px-4 py-2 text-xs font-bold uppercase" style={{ background: 'var(--accent-primary)', color: '#fff' }}>Try again</button>
        </div>
      </div>
    );
  }

  const { weeklyProgress, subjectMastery, activityDistribution, dailyActivity, conceptProgress } = data;
  const thisWeek = weeklyProgress[weeklyProgress.length - 1];
  const lastWeek = weeklyProgress[weeklyProgress.length - 2];
  const hoursDelta = thisWeek && lastWeek ? Math.round((thisWeek.hours - lastWeek.hours) * 10) / 10 : null;
  const scoredWeeks = weeklyProgress.filter((w) => w.score !== null);
  const latestScore = scoredWeeks[scoredWeeks.length - 1]?.score ?? null;
  const previousScore = scoredWeeks[scoredWeeks.length - 2]?.score ?? null;
  const scoreDelta = latestScore !== null && previousScore !== null ? Math.round((latestScore - previousScore) * 10) / 10 : null;
  const rising = subjectMastery.filter((s) => s.trend === 'rising').length;
  const dropping = subjectMastery.filter((s) => s.trend === 'dropping').length;
  const momentum = subjectMastery.length === 0 ? '—' : rising > dropping ? 'Rising' : dropping > rising ? 'Dropping' : 'Steady';

  const hasWeekly = weeklyProgress.some((w) => w.hours > 0 || w.score !== null);
  const hasDaily = dailyActivity.some((d) => d.hours > 0 || d.accuracy !== null);
  const bestDay = hasDaily ? [...dailyActivity].sort((a, b) => b.hours - a.hours)[0] : null;
  const topActivity = [...activityDistribution].sort((a, b) => b.value - a.value)[0];
  const strengths = [...subjectMastery].filter((s) => s.mastery >= 60).sort((a, b) => b.mastery - a.mastery).slice(0, 3);
  const attention = progress?.weakTopics.items.slice(0, 3) ?? [];
  const nextAction = attention[0]
    ? { title: `Practice ${attention[0].topic}`, body: `${attention[0].subject} · ${attention[0].accuracy}% accuracy, flagged ${attention[0].timesFlagged} time(s).`, cta: 'Review mistakes', page: 'tests-guidelines' as RoutePath, path: '/student/tests-guidelines/mistakes' }
    : subjectMastery.length
      ? { title: `Strengthen ${[...subjectMastery].sort((a, b) => a.mastery - b.mastery)[0].subject}`, body: 'Your lowest-mastery subject right now.', cta: 'Open My Subjects', page: 'my-subjects' as RoutePath }
      : { title: 'Take your first test', body: 'Analytics fill in as you complete tests and planner tasks.', cta: 'Go to tests', page: 'tests-guidelines' as RoutePath, path: '/student/tests-guidelines/upcoming' };

  return (
    <div className="p-4 md:p-6 min-h-screen" style={{ background: 'var(--bg-secondary)' }}>
      <div className="max-w-[1600px] mx-auto space-y-4 md:space-y-6">
        {/* Header */}
        <div className="p-4 md:p-6 border" style={card}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Performance Analytics</h1>
              <p className="text-xs md:text-sm" style={{ color: 'var(--text-secondary)' }}>Calculated from your tests, completed tasks and logged study time</p>
            </div>
            <div className="grid grid-cols-2 lg:flex lg:items-center gap-2 md:gap-4">
              <Kpi label="Hours this week" value={thisWeek ? `${thisWeek.hours}` : '0'} delta={hoursDelta === null ? undefined : `${hoursDelta >= 0 ? '+' : ''}${hoursDelta}h vs last week`} good={hoursDelta === null ? null : hoursDelta >= 0} />
              <Kpi label="Test average" value={latestScore === null ? '—' : `${latestScore}%`} delta={scoreDelta === null ? undefined : `${scoreDelta >= 0 ? '+' : ''}${scoreDelta} vs prior week`} good={scoreDelta === null ? null : scoreDelta >= 0} />
              <Kpi label="Momentum" value={momentum} delta={subjectMastery.length ? `${rising} rising · ${dropping} dropping` : undefined} good={momentum === 'Rising' ? true : momentum === 'Dropping' ? false : null} />
              <Kpi label="Streak" value={progress ? `${progress.studyTime.streakDays}d` : '—'} delta={progress ? `${progress.studyTime.activeDaysLast7}/7 days active` : undefined} good={null} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
          <div className="lg:col-span-2 space-y-4 md:space-y-6 min-w-0">
            <Section title="Weekly Progress Trend" subtitle="Average test score and study hours per week (last 8 weeks)">
              {hasWeekly ? (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={weeklyProgress}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                    <XAxis dataKey="week" tick={axisTick} axisLine={{ stroke: 'var(--border-medium)' }} />
                    <YAxis yAxisId="left" domain={[0, 100]} tick={axisTick} axisLine={{ stroke: 'var(--border-medium)' }} />
                    <YAxis yAxisId="right" orientation="right" tick={axisTick} axisLine={{ stroke: 'var(--border-medium)' }} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line yAxisId="left" type="monotone" dataKey="score" stroke="#5B5F8D" strokeWidth={3} dot={{ fill: '#5B5F8D', r: 4 }} name="Test average %" connectNulls />
                    <Line yAxisId="right" type="monotone" dataKey="hours" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" dot={{ fill: '#10b981', r: 3 }} name="Study hours" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Empty>No tests or study time recorded in the last 8 weeks yet.</Empty>
              )}
            </Section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <Section title="Subject Mastery">
                {subjectMastery.length === 0 ? (
                  <Empty>No subjects yet.</Empty>
                ) : subjectMastery.length >= 3 && subjectMastery.some((s) => s.mastery > 0) ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <RadarChart data={subjectMastery}>
                      <PolarGrid stroke="var(--border-medium)" />
                      <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} />
                      <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }} />
                      <Radar name="Mastery" dataKey="mastery" stroke="#5B5F8D" fill="#5B5F8D" fillOpacity={0.3} strokeWidth={2} />
                      <Tooltip contentStyle={tooltipStyle} />
                    </RadarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="space-y-3">
                    {subjectMastery.map((s) => (
                      <div key={s.subject}>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{s.subject}</span>
                          <span style={{ color: 'var(--text-secondary)' }}>{s.mastery}% · {s.delta}</span>
                        </div>
                        <div className="w-full h-1.5" style={{ background: 'var(--bg-secondary)' }}>
                          <div className="h-1.5" style={{ width: `${s.mastery}%`, background: '#5B5F8D' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Section>

              <Section title="Topics To Strengthen" subtitle="Your open weak topics and current accuracy">
                {conceptProgress.length === 0 ? (
                  <Empty>No weak topics right now.</Empty>
                ) : (
                  <div className="space-y-3">
                    {conceptProgress.map((c) => {
                      const color = c.status === 'strong' ? '#10b981' : c.status === 'good' ? '#5B5F8D' : '#ef4444';
                      return (
                        <div key={`${c.subject}-${c.topic}`}>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>{c.topic} <span style={{ color: 'var(--text-tertiary)' }}>· {c.subject}</span></span>
                            <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{c.progress}%</span>
                          </div>
                          <div className="w-full h-1.5" style={{ background: 'var(--bg-secondary)' }}>
                            <div className="h-1.5" style={{ width: `${c.progress}%`, background: color }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Section>
            </div>

            <Section
              title="Last 7 Days"
              subtitle="Study hours and average test score per day"
              note={bestDay && bestDay.hours > 0 ? <><strong style={{ color: 'var(--text-primary)' }}>Most active day:</strong> {bestDay.day} ({bestDay.hours}h).</> : undefined}
            >
              {hasDaily ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={dailyActivity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                    <XAxis dataKey="day" tick={axisTick} axisLine={{ stroke: 'var(--border-medium)' }} />
                    <YAxis yAxisId="left" tick={axisTick} axisLine={{ stroke: 'var(--border-medium)' }} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={axisTick} axisLine={{ stroke: 'var(--border-medium)' }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar yAxisId="left" dataKey="hours" fill="#5B5F8D" name="Study hours" radius={[4, 4, 0, 0]} />
                    <Bar yAxisId="right" dataKey="accuracy" fill="#10b981" name="Test score %" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Empty>No activity in the last 7 days.</Empty>
              )}
            </Section>

            <Section
              title="Time Allocation (30 days)"
              subtitle="Completed planner tasks by type, plus logged study time"
              note={topActivity && topActivity.value > 0 ? <><strong style={{ color: 'var(--text-primary)' }}>Largest share:</strong> {topActivity.name} ({topActivity.value}% · {topActivity.hours}h).</> : undefined}
            >
              {activityDistribution.length === 0 ? (
                <Empty>Complete planner tasks to see how your time is split.</Empty>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                  <div className="mx-auto w-full max-w-[360px] h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={activityDistribution} cx="50%" cy="50%" labelLine={false} label={false} outerRadius="82%" dataKey="value">
                          {activityDistribution.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-3">
                    {activityDistribution.map((item) => (
                      <div key={item.name} className="flex items-center justify-between p-3 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-soft)' }}>
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{ background: item.color }} />
                          <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{item.name}</span>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{item.hours}h</div>
                          <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{item.value}%</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Section>
          </div>

          {/* Right column */}
          <div className="space-y-4 md:space-y-6">
            <div className="p-5 border" style={card}>
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                <div className="text-xs uppercase tracking-wider font-bold" style={{ color: 'var(--text-primary)' }}>Key Metrics</div>
              </div>
              <div className="space-y-3">
                {[
                  { label: 'Topics completed', value: progress ? `${progress.syllabus.completed}` : '—', sub: progress ? `of ${progress.syllabus.totalTopics}` : '' },
                  { label: 'Study time today', value: progress ? formatMinutes(progress.studyTime.todayMinutes) : '—', sub: progress ? `avg ${formatMinutes(progress.studyTime.weekAverageMinutes)}/day` : '' },
                  { label: 'Current streak', value: progress ? `${progress.studyTime.streakDays}` : '—', sub: 'days' },
                ].map((m) => (
                  <div key={m.label} className="p-3 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-soft)' }}>
                    <div className="text-xs mb-1" style={{ color: 'var(--text-tertiary)' }}>{m.label}</div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{m.value}</span>
                      <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{m.sub}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 border-l-4" style={{ background: 'var(--bg-card)', borderColor: '#10b981' }}>
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-5 h-5" style={{ color: '#10b981' }} />
                <div className="text-xs uppercase tracking-wider font-bold" style={{ color: 'var(--text-primary)' }}>Strengths</div>
              </div>
              {strengths.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>Subjects above 60% mastery appear here.</p>
              ) : (
                <div className="space-y-2">
                  {strengths.map((s) => (
                    <div key={s.subject} className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{s.subject}:</span> {s.mastery}% mastery ({s.trend})
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 border-l-4" style={{ background: 'var(--bg-card)', borderColor: '#f59e0b' }}>
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle className="w-5 h-5" style={{ color: '#f59e0b' }} />
                <div className="text-xs uppercase tracking-wider font-bold" style={{ color: 'var(--text-primary)' }}>Needs Attention</div>
              </div>
              {attention.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>Nothing flagged right now.</p>
              ) : (
                <div className="space-y-2">
                  {attention.map((w) => (
                    <div key={`${w.subject}-${w.topic}`} className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{w.topic}</span> ({w.subject}): {w.accuracy}% accuracy
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 border-l-4" style={{ background: 'var(--bg-card)', borderColor: 'var(--accent-primary)' }}>
              <div className="flex items-center gap-2 mb-3">
                <Brain className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                <div className="text-xs uppercase tracking-wider font-bold" style={{ color: 'var(--text-primary)' }}>Next Best Action</div>
              </div>
              <div className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{nextAction.title}</div>
              <div className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>{nextAction.body}</div>
              <button
                className="w-full px-4 py-2 text-xs font-bold uppercase tracking-wide transition-opacity hover:opacity-90"
                style={{ background: 'var(--accent-primary)', color: '#ffffff' }}
                onClick={() => ('path' in nextAction && nextAction.path ? navigate(nextAction.path) : onNavigate?.(nextAction.page))}
              >
                {nextAction.cta}
              </button>
            </div>

            {progress && (
              <div className="p-5 border" style={card}>
                <div className="flex items-center gap-2 mb-4">
                  <ClipboardCheck className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                  <div className="text-xs uppercase tracking-wider font-bold" style={{ color: 'var(--text-primary)' }}>Graded Work & Attendance</div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-soft)' }}>
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Faculty-graded average</span>
                    <span className="text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>{progress.assessments.averagePercentage === null ? '—' : `${progress.assessments.averagePercentage}%`}</span>
                  </div>
                  <div className="flex items-center justify-between p-2 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-soft)' }}>
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Attendance</span>
                    <span className="text-xs font-bold" style={{ color: progress.attendancePercentage !== null && progress.attendancePercentage < 75 ? '#f59e0b' : 'var(--accent-primary)' }}>
                      {progress.attendancePercentage === null ? '—' : `${progress.attendancePercentage}%`}
                    </span>
                  </div>
                  {progress.rank && (
                    <div className="flex items-center justify-between p-2 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-soft)' }}>
                      <span className="text-xs flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}><Flame className="w-3 h-3" /> Institution rank</span>
                      <span className="text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>#{progress.rank.rank} of {progress.rank.total}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
