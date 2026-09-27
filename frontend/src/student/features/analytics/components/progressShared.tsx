import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ProgressOverview } from '@/services/progressService';

export function StatTile({ icon: Icon, label, value, hint, tone = 'default' }: { icon: LucideIcon; label: string; value: string; hint?: string; tone?: 'default' | 'good' | 'warn' }) {
  const color = tone === 'good' ? 'text-emerald-700' : tone === 'warn' ? 'text-orange-700' : 'text-slate-900';
  return (
    <div className="bg-white border-2 border-slate-200 p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-slate-500" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
      </div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
      {hint && <div className="text-[11px] text-slate-500 mt-1">{hint}</div>}
    </div>
  );
}

/** Header + loading / error states shared by the progress views. */
export function ProgressShell({ title, subtitle, query, children }: {
  title: string;
  subtitle: string;
  query: UseQueryResult<ProgressOverview>;
  children: (p: ProgressOverview) => ReactNode;
}) {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">{title}</h1>
        <p className="text-sm text-slate-600">{subtitle}</p>
      </div>
      {query.isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 bg-slate-100 animate-pulse" />)}
        </div>
      ) : query.isError || !query.data ? (
        <div role="alert" className="bg-white border-2 border-slate-200 p-8 text-center">
          <p className="text-sm font-bold text-slate-900 mb-2">Couldn't load your progress</p>
          <button onClick={() => query.refetch()} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white hover:bg-slate-800">Try again</button>
        </div>
      ) : (
        children(query.data)
      )}
    </div>
  );
}
