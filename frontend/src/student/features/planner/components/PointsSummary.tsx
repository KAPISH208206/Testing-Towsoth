import { TrendingUp, Award } from 'lucide-react';
import { usePlannerSummary } from '@/features/planner/hooks/usePlanner';

export function PointsSummary() {
  // Was polling two endpoints every second; now cached, refreshed on
  // focus / task changes / once a minute.
  const { todayPoints: todayQuery, weeklyPoints: weeklyQuery } = usePlannerSummary();
  const todayData = todayQuery.data ?? null;
  const todayPoints = todayData?.totalPoints ?? 0;
  const weeklyTotal = weeklyQuery.data?.total ?? 0;
  const weeklyAvg = weeklyQuery.data?.average ?? 0;
  const activeDays = weeklyQuery.data?.days.filter((d) => d.totalPoints > 0).length ?? 0;

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* Today's Points */}
      <div className="bg-white border-2 border-slate-200 p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
            Today's Points
          </div>
          <Award className="w-4 h-4 text-blue-600" />
        </div>
        <div className="text-3xl font-bold text-slate-900 mb-1">
          {todayPoints}
        </div>
        <div className="text-xs text-slate-600">
          {todayData?.tasksCompleted || 0} tasks completed
        </div>
      </div>

      {/* Weekly Performance */}
      <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-200 p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="text-xs font-semibold text-emerald-900 uppercase tracking-wide">
            Weekly Performance
          </div>
          <TrendingUp className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="flex items-baseline gap-3 mb-1">
          <div className="text-3xl font-bold text-slate-900">
            {weeklyTotal}
          </div>
          <div className="text-sm text-slate-600">
            total
          </div>
        </div>
        <div className="text-xs text-slate-600">
          Avg {weeklyAvg} pts/day · active {activeDays} of the last 7 days
        </div>
      </div>
    </div>
  );
}
