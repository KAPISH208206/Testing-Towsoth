import { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import { useGoals, useUpdateGoals, type StudentGoals } from '@/services/goalsService';
import { formatGradeValue } from '../../../../services/grading';

const formatTarget = (value: number | null, scale: StudentGoals['scale']) =>
  value === null ? 'Not set' : formatGradeValue(value, scale);

/**
 * The student's own target on the institution's grading scale (a CGPA for a
 * college, a percentage for a school…) next to where they stand today, plus
 * a target rank where the institution shows rankings. Saved on the server.
 */
export function GoalTargetCard({ showRank }: { showRank: boolean }) {
  const { data: goals, isLoading, isError, refetch } = useGoals();
  const update = useUpdateGoals();
  const [editing, setEditing] = useState(false);
  const [gradeInput, setGradeInput] = useState('');
  const [rankInput, setRankInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!goals || editing) return;
    setGradeInput(goals.targetGrade === null ? '' : String(goals.targetGrade));
    setRankInput(goals.targetRank === null ? '' : String(goals.targetRank));
  }, [goals, editing]);

  if (isLoading) return <div className="h-40 bg-slate-100 animate-pulse" />;
  if (isError || !goals) {
    return (
      <div role="alert" className="bg-white border-2 border-slate-200 p-6 text-center">
        <p className="text-sm font-bold text-slate-900 mb-2">Couldn't load your goals</p>
        <button onClick={() => refetch()} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white">Try again</button>
      </div>
    );
  }

  const { scale } = goals;
  const max = scale.usesPoints ? scale.maxPoints : 100;
  const rankingsShown = showRank && goals.rankingsEnabled;

  const save = async () => {
    setFormError(null);
    const body: { targetGrade?: number | null; targetRank?: number | null } = {};
    const g = gradeInput.trim();
    if (g === '') body.targetGrade = null;
    else {
      const n = Number(g);
      if (!Number.isFinite(n) || n <= 0 || n > max) {
        setFormError(`Enter a target ${scale.short} above 0 and at most ${max}.`);
        return;
      }
      body.targetGrade = Math.round(n * 100) / 100;
    }
    if (rankingsShown) {
      const r = rankInput.trim();
      if (r === '') body.targetRank = null;
      else {
        const n = Number(r);
        if (!Number.isInteger(n) || n < 1) {
          setFormError('Target rank must be a whole number, 1 or more.');
          return;
        }
        body.targetRank = n;
      }
    }
    try {
      await update.mutateAsync(body);
      setEditing(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Couldn't save your goals.");
    }
  };

  const gapText = (() => {
    if (goals.targetGrade === null) return `Set a target ${scale.short} to track the gap.`;
    if (goals.current === null) return `Your ${scale.short} appears once your first marks are graded.`;
    if (goals.gap !== null && goals.gap <= 0) return `You're at or above your target. Keep it up.`;
    return `${formatGradeValue(goals.gap, scale)} ${scale.usesPoints ? 'points' : ''} to go.`.replace('  ', ' ');
  })();

  return (
    <div className="bg-blue-50 border-2 border-blue-200 p-6">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-2">
          <Target className="w-4 h-4" /> Your target
        </div>
        {!editing && (
          <button onClick={() => setEditing(true)} className="text-xs font-bold text-blue-900 underline">
            {goals.targetGrade === null ? 'Set target' : 'Change'}
          </button>
        )}
      </div>

      <div className="flex items-baseline gap-2 mb-1">
        <div className="text-4xl font-bold text-slate-900">{formatGradeValue(goals.current, scale)}</div>
        <div className="text-sm text-slate-600">current {scale.short}</div>
      </div>
      <div className="text-sm text-slate-700 mb-1">Target: <span className="font-bold">{formatTarget(goals.targetGrade, scale)}</span></div>
      <p className="text-xs text-blue-900/80 mb-3">{gapText}</p>
      {goals.targetOutdated && !editing && (
        <p className="text-xs text-orange-700 mb-3">Your institution changed its grading scale, so your old target no longer applies. Set a new one.</p>
      )}

      {rankingsShown && !editing && (
        <div className="pt-3 border-t border-blue-200 text-xs text-slate-700 space-y-1">
          <div className="flex justify-between"><span>Current rank</span><span className="font-bold">{goals.currentRank ? `#${goals.currentRank.rank} of ${goals.currentRank.total}` : '—'}</span></div>
          <div className="flex justify-between"><span>Target rank</span><span className="font-bold">{goals.targetRank ? `#${goals.targetRank}` : 'Not set'}</span></div>
        </div>
      )}

      {editing && (
        <div className="space-y-3 mt-2">
          <label className="block text-xs font-bold text-slate-700">
            Target {scale.short} {scale.usesPoints ? `(out of ${scale.maxPoints})` : '(%)'}
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={max}
              step={scale.usesPoints ? 0.01 : 0.5}
              value={gradeInput}
              onChange={(e) => setGradeInput(e.target.value)}
              placeholder={scale.usesPoints ? (max === 10 ? 'e.g. 8.5' : 'e.g. 3.5') : 'e.g. 85'}
              className="mt-1 w-full px-3 py-2 border-2 border-slate-200 bg-white text-sm"
            />
          </label>
          {rankingsShown && (
            <label className="block text-xs font-bold text-slate-700">
              Target rank (optional)
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={rankInput}
                onChange={(e) => setRankInput(e.target.value)}
                placeholder="e.g. 10"
                className="mt-1 w-full px-3 py-2 border-2 border-slate-200 bg-white text-sm"
              />
            </label>
          )}
          {formError && <p role="alert" className="text-xs text-red-700">{formError}</p>}
          <div className="flex gap-2">
            <button onClick={save} disabled={update.isPending} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white disabled:opacity-50">
              {update.isPending ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => { setEditing(false); setFormError(null); }} className="px-4 py-2 text-xs font-bold border-2 border-slate-200 bg-white">
              Cancel
            </button>
          </div>
          <p className="text-[11px] text-slate-500">Leave the box empty to clear your target.</p>
        </div>
      )}
    </div>
  );
}
