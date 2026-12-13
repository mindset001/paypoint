'use client';
import { AlertTriangle, RefreshCw, type LucideIcon } from 'lucide-react';
import { AdminCard } from '@/components/admin/AdminCard';

// List card with a count, refresh button, loading and empty states.
export function Panel({
  loading, err, onRefresh, empty, emptyIcon: EmptyIcon, emptyText, count, countLabel, children,
}: {
  loading: boolean; err: string; onRefresh: () => void; empty: boolean;
  emptyIcon: LucideIcon; emptyText: string; count: number; countLabel: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="flex items-center justify-between mb-3">
        <p className="text-slate-400 text-sm">{count.toLocaleString()} {countLabel}{count === 1 ? '' : 's'}</p>
        <button onClick={onRefresh} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm transition-colors">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {err && (
        <div className="flex items-center gap-2 text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 mb-4 text-sm">
          <AlertTriangle size={15} />
          {err}
        </div>
      )}

      <AdminCard className="overflow-hidden">
        {loading && (
          <div className="divide-y divide-line/30">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="px-5 py-3 flex gap-4 animate-pulse">
                <div className="h-3 bg-surface-3 rounded w-24" />
                <div className="h-3 bg-surface-3/60 rounded flex-1" />
                <div className="h-3 bg-surface-3/40 rounded w-16" />
              </div>
            ))}
          </div>
        )}

        {!loading && empty && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <EmptyIcon size={36} className="text-slate-600 mb-3" />
            <p className="text-slate-400 font-semibold">{emptyText}</p>
          </div>
        )}

        {!loading && !empty && children}
      </AdminCard>
    </>
  );
}
