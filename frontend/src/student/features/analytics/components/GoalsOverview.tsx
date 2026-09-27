import { useProgressOverview, formatMinutes } from '@/services/progressService';
import { ProgressShell } from './progressShared';
import { GoalTargetCard } from './GoalTargetCard';

interface GoalsOverviewProps {
  showRank: boolean;
  onViewFixPlans: () => void;
}

function Row({ label, value, tone = 'text-slate-900' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex justify-between text-xs">
      <span className="text-slate-600">{label}</span>
      <span className={`font-bold ${tone}`}>{value}</span>
    </div>
  );
}

/** Plan My Journey → Goals & Targets, from the student's real data. */
export function GoalsOverview({ showRank, onViewFixPlans }: GoalsOverviewProps) {
  const query = useProgressOverview();
  return (
    <ProgressShell title="Goals & Targets" subtitle="Your target, and where you stand today on syllabus, study time and weak topics" query={query}>
      {(p) => (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
          <GoalTargetCard showRank={showRank} />

          <div className="bg-emerald-50 border-2 border-emerald-200 p-6">
            <div className="text-xs font-bold text-emerald-900 mb-2 uppercase tracking-wider">Syllabus</div>
            <div className="flex items-baseline gap-2 mb-4">
              <div className="text-4xl font-bold text-slate-900">{p.syllabus.completionPct}%</div>
              <div className="text-sm text-slate-600">topics completed</div>
            </div>
            <div className="space-y-2 mb-4">
              <Row label="Completed" value={`${p.syllabus.completed}`} tone="text-emerald-600" />
              <Row label="In progress" value={`${p.syllabus.inProgress}`} tone="text-blue-600" />
              <Row label="Not started" value={`${p.syllabus.notStarted}`} tone="text-orange-600" />
            </div>
            <div className="w-full bg-slate-200 h-2.5">
              <div className="bg-emerald-600 h-2.5" style={{ width: `${p.syllabus.completionPct}%` }} />
            </div>
          </div>

          <div className="bg-purple-50 border-2 border-purple-200 p-6">
            <div className="text-xs font-bold text-purple-900 mb-2 uppercase tracking-wider">Study time</div>
            <div className="flex items-baseline gap-2 mb-4">
              <div className="text-4xl font-bold text-slate-900">{formatMinutes(p.studyTime.todayMinutes)}</div>
              <div className="text-sm text-slate-600">today</div>
            </div>
            <div className="space-y-2">
              <Row label="7-day average" value={formatMinutes(p.studyTime.weekAverageMinutes)} tone="text-emerald-600" />
              <Row label="Active days (last 7)" value={`${p.studyTime.activeDaysLast7} / 7`} />
              <Row label="Streak" value={`${p.studyTime.streakDays} day${p.studyTime.streakDays === 1 ? '' : 's'}`} tone="text-orange-600" />
            </div>
          </div>

          <div className="bg-orange-50 border-2 border-orange-200 p-6">
            <div className="text-xs font-bold text-orange-900 mb-2 uppercase tracking-wider">Weak topics</div>
            <div className="flex items-baseline gap-2 mb-4">
              <div className="text-4xl font-bold text-slate-900">{p.weakTopics.open}</div>
              <div className="text-sm text-slate-600">open</div>
            </div>
            <div className="space-y-2 mb-4">
              <Row label="Critical" value={`${p.weakTopics.critical}`} tone="text-red-600" />
              <Row label="Fixed in last 30 days" value={`${p.weakTopics.resolvedLast30d}`} tone="text-emerald-600" />
            </div>
            <button onClick={onViewFixPlans} className="w-full px-4 py-2.5 bg-orange-600 text-white text-xs font-bold hover:bg-orange-700">
              View results & fix plans
            </button>
          </div>
        </div>
      )}
    </ProgressShell>
  );
}
