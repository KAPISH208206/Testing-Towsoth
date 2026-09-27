import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { getRealSubjects } from '@/services/subjectService';

export type TaskType = 'study' | 'practice' | 'revision' | 'test' | 'deadline';

export interface DailyTask {
  id: string;
  title: string;
  type: TaskType;
  subject?: string;
  time: number; // in minutes
  /** Points earned (completed) or available on completion (pending), per the server's rule. */
  points: number;
  dueToday: boolean;
  completed: boolean;
  createdAt: string;
}

interface TaskPanelProps {
  open: boolean;
  onClose: () => void;
  onSave: (task: Omit<DailyTask, 'id' | 'createdAt'>) => void;
  editingTask: DailyTask | null;
}

// Mirrors the server's points rule (backend taskController TASK_POINTS):
// the base points for the task type, plus a bonus when completed on or
// before its due date.
export const TASK_POINTS: Record<TaskType, number> = { study: 5, practice: 8, revision: 6, test: 15, deadline: 8 };
export const ON_TIME_BONUS = 2;

const TASK_TYPE_CONFIG: Record<TaskType, { label: string; color: string }> = {
  study: { label: 'Study', color: '#3b82f6' },
  practice: { label: 'Practice', color: '#10b981' },
  revision: { label: 'Revision', color: '#f59e0b' },
  test: { label: 'Test', color: '#ef4444' },
  deadline: { label: 'Deadline', color: '#8b5cf6' },
};

export function TaskPanel({ open, onClose, onSave, editingTask }: TaskPanelProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('study');
  const [subject, setSubject] = useState('');
  const [time, setTime] = useState(40);
  // The student's real enrolled subjects (same query as My Subjects).
  const { data: subjects = [] } = useQuery({ queryKey: ['subjects', 'real'], queryFn: getRealSubjects, staleTime: 5 * 60_000 });

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title);
      setType(editingTask.type);
      setSubject(editingTask.subject || '');
      setTime(editingTask.time);
    } else {
      setTitle('');
      setType('study');
      setSubject('');
      setTime(40);
    }
  }, [editingTask, open]);

  const previewPoints = TASK_POINTS[type] + ON_TIME_BONUS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSave({
      title: title.trim(),
      type,
      subject: subject || undefined,
      time,
      points: previewPoints,
      dueToday: true,
      completed: false,
    });

    onClose();
  };

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-[480px] overflow-y-auto">
        <SheetHeader className="border-b pb-4 mb-6" style={{ borderColor: 'var(--border-soft)' }}>
          <SheetTitle className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {editingTask ? 'Edit Task' : 'Add Daily Task'}
          </SheetTitle>
          <SheetDescription className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Add or edit a task to your daily planner.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Task Title */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--text-primary)' }}>
              Task Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Complete EM Induction Practice Set"
              className="w-full px-4 py-3 text-sm border-2 focus:outline-none transition-colors"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-medium)',
                color: 'var(--text-primary)',
              }}
              required
              autoFocus
            />
          </div>

          {/* Task Type */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide mb-3" style={{ color: 'var(--text-primary)' }}>
              Task Type * {editingTask && <span className="text-[10px] font-normal opacity-60">(cannot change)</span>}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TASK_TYPE_CONFIG) as TaskType[]).map((taskType) => {
                const config = TASK_TYPE_CONFIG[taskType];
                const isSelected = type === taskType;
                const isDisabled = !!editingTask; // Disable if editing

                return (
                  <button
                    key={taskType}
                    type="button"
                    onClick={() => !isDisabled && setType(taskType)}
                    disabled={isDisabled}
                    className="p-3 text-left border-2 transition-all"
                    style={{
                      background: isSelected ? 'var(--bg-secondary)' : 'var(--bg-card)',
                      borderColor: isSelected ? config.color : 'var(--border-soft)',
                      opacity: isDisabled ? 0.5 : 1,
                      cursor: isDisabled ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <div className="text-xs font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                      {config.label}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      {TASK_POINTS[taskType]} pts (+{ON_TIME_BONUS} on time)
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--text-primary)' }}>
              Subject (Optional)
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-3 text-sm border-2 focus:outline-none transition-colors"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-medium)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="">No subject</option>
              {subjects.map((s) => (
                <option key={s._id} value={s.name}>{s.name}</option>
              ))}
              {subject && !subjects.some((s) => s.name === subject) && <option value={subject}>{subject}</option>}
            </select>
          </div>

          {/* Time Estimate */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide mb-3" style={{ color: 'var(--text-primary)' }}>
              Time Estimate *
            </label>
            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-2 mb-3">
              {[20, 40, 60, 90].map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => setTime(minutes)}
                  className="px-3 py-2 text-xs font-bold border-2 transition-all"
                  style={{
                    background: time === minutes ? 'var(--accent-primary)' : 'var(--bg-card)',
                    borderColor: time === minutes ? 'var(--accent-primary)' : 'var(--border-soft)',
                    color: time === minutes ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {minutes} min
                </button>
              ))}
            </div>
            <input
              type="number"
              value={time}
              onChange={(e) => setTime(Math.min(480, Math.max(5, parseInt(e.target.value) || 0)))}
              min="5"
              max="480"
              aria-label="Time estimate in minutes"
              className="w-full px-4 py-2 text-sm border-2 focus:outline-none"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-medium)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {/* Points preview (the server's real rule) */}
          <div className="p-4 border-l-4" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--accent-primary)' }}>
            <div className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--text-tertiary)' }}>
              Points
            </div>
            <div className="flex items-center justify-between">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {TASK_POINTS[type]} for a {TASK_TYPE_CONFIG[type].label.toLowerCase()} task, +{ON_TIME_BONUS} if you finish it today
              </div>
              <div className="text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>
                +{previewPoints}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-6 border-t" style={{ borderColor: 'var(--border-soft)' }}>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 text-xs font-bold uppercase tracking-wide border-2 transition-colors"
              style={{
                background: 'transparent',
                borderColor: 'var(--border-medium)',
                color: 'var(--text-primary)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="flex-1 px-4 py-3 text-xs font-bold uppercase tracking-wide transition-opacity disabled:opacity-50"
              style={{
                background: 'var(--accent-primary)',
                color: '#ffffff',
              }}
            >
              {editingTask ? 'Save Changes' : 'Add Task'}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}