'use client';
import { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, PiggyBank } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { formatNGN } from '@/lib/utils';
import { AdminCard } from '@/components/admin/AdminCard';
import { AdminSelect } from '@/components/admin/AdminInput';
import { AdminBadge } from '@/components/admin/AdminBadge';
import { WhatsAppLink } from '@/components/admin/WhatsAppLink';
import { Panel } from '@/components/admin/Panel';
import type { AdminSavingsLockRow } from '@/types';

export default function AdminSavingsPage() {
  const [rows, setRows] = useState<AdminSavingsLockRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalLocked, setTotalLocked] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    adminApi.savingsLocks({ page, limit: 30, status })
      .then((r) => {
        setRows(r.data.data.locks);
        setTotal(r.data.data.total);
        setPages(r.data.data.pages);
        setTotalLocked(r.data.data.totalLockedActive);
      })
      .catch((e) => setErr(e.response?.data?.message ?? 'Failed to load savings locks'))
      .finally(() => setLoading(false));
  }, [page, status]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [status]);

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-black">Savings</h1>
        <p className="text-slate-400 text-sm mt-0.5">Money users have locked away until a maturity date</p>
      </div>

      <AdminCard className="p-4 mb-5 flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-widest">Total locked (active)</p>
          <p className="text-white text-xl font-black mt-0.5">{formatNGN(totalLocked)}</p>
        </div>
        <AdminSelect value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="withdrawn">Withdrawn</option>
        </AdminSelect>
      </AdminCard>

      <Panel
        loading={loading}
        err={err}
        onRefresh={load}
        empty={rows.length === 0}
        emptyIcon={PiggyBank}
        emptyText="No savings locks found"
        count={total}
        countLabel="lock"
      >
        <div className="hidden lg:grid grid-cols-[1fr_1fr_110px_90px_120px_120px] gap-4 px-5 py-3 border-b border-line/50">
          {['User', 'Goal', 'Amount', 'Status', 'Started', 'Matures'].map((h) => (
            <p key={h} className="text-slate-500 text-xs font-semibold uppercase tracking-wide">{h}</p>
          ))}
        </div>
        {rows.map((lock) => (
          <div key={lock._id}
            className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_110px_90px_120px_120px] gap-1 lg:gap-4 items-center px-5 py-3.5 border-b border-line/30">
            <div className="min-w-0">
              {lock.userId ? (
                <>
                  <p className="text-slate-200 text-sm font-medium truncate">{lock.userId.firstName} {lock.userId.lastName}</p>
                  <p className="text-slate-500 text-xs"><WhatsAppLink phone={lock.userId.phone?.number} /></p>
                </>
              ) : <p className="text-slate-500 text-sm">—</p>}
            </div>
            <p className="text-slate-300 text-sm truncate">{lock.name}</p>
            <p className="text-white text-sm font-semibold">{formatNGN(lock.amount)}</p>
            <AdminBadge tone={lock.status === 'active' ? 'warning' : 'neutral'} className="inline-flex w-fit">
              {lock.status}
            </AdminBadge>
            <p className="text-slate-500 text-xs">{new Date(lock.startDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</p>
            <p className="text-slate-500 text-xs">{new Date(lock.maturityDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</p>
          </div>
        ))}
      </Panel>

      {pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-slate-500 text-sm">Page {page} of {pages} · {total.toLocaleString()} locks</p>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}
              className="flex items-center gap-1 text-sm px-3 py-2 rounded-lg bg-surface-2 border border-line text-slate-300 hover:bg-surface-3 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
              <ChevronLeft size={15} /> Prev
            </button>
            <button onClick={() => setPage((p) => p + 1)} disabled={page === pages}
              className="flex items-center gap-1 text-sm px-3 py-2 rounded-lg bg-surface-2 border border-line text-slate-300 hover:bg-surface-3 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
              Next <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
