'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { formatNGN } from '@/lib/utils';
import { cn } from '@/lib/cn';
import { AdminCard } from '@/components/admin/AdminCard';
import { AdminSelect } from '@/components/admin/AdminInput';
import { AdminBadge } from '@/components/admin/AdminBadge';
import { WhatsAppLink } from '@/components/admin/WhatsAppLink';
import { Panel } from '@/components/admin/Panel';
import type { AdminAjoPlan } from '@/types';

interface Summary { activePlans: number; peopleSaving: number; totalContributed: number; totalPaidOut: number }

const shortDate = (d: string) => new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
const every = (p: AdminAjoPlan) => (p.frequency === 'custom' ? `every ${p.intervalDays} days` : p.frequency);

export default function AdminAjoPage() {
  const [plans, setPlans] = useState<AdminAjoPlan[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [mode, setMode] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    adminApi.ajoPlans({ page, limit: 30, status, mode })
      .then((r) => {
        setPlans(r.data.data.plans);
        setSummary(r.data.data.summary);
        setTotal(r.data.data.total);
        setPages(r.data.data.pages);
      })
      .catch((e) => setErr(e.response?.data?.message ?? 'Failed to load Ajo plans'))
      .finally(() => setLoading(false));
  }, [page, status, mode]);

  useEffect(() => { load(); }, [load]);

  const stats = [
    { label: 'Active plans', value: summary?.activePlans.toLocaleString() },
    { label: 'People in Ajo now', value: summary?.peopleSaving.toLocaleString() },
    { label: 'Total contributed', value: summary && formatNGN(summary.totalContributed) },
    { label: 'Total paid out', value: summary && formatNGN(summary.totalPaidOut) },
  ];

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-black">Ajo</h1>
        <p className="text-slate-400 text-sm mt-0.5">Solo and group contribution plans, and who has paid</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {stats.map((s) => (
          <AdminCard key={s.label} className="p-4">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-widest">{s.label}</p>
            <p className="text-white text-xl font-black mt-0.5">{s.value ?? '—'}</p>
          </AdminCard>
        ))}
      </div>

      <div className="flex gap-3 mb-5 flex-wrap">
        <AdminSelect value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="forming">Forming</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </AdminSelect>
        <AdminSelect value={mode} onChange={(e) => { setMode(e.target.value); setPage(1); }}>
          <option value="">Solo and group</option>
          <option value="group">Group</option>
          <option value="solo">Solo</option>
        </AdminSelect>
      </div>

      <Panel
        loading={loading} err={err} onRefresh={load} empty={plans.length === 0}
        emptyIcon={Repeat} emptyText="No Ajo plans found" count={total} countLabel="plan"
      >
        {!loading && plans.map((plan) => (
          <div key={plan._id} className="border-b border-line/30">
            <button
              onClick={() => setOpen(open === plan._id ? null : plan._id)}
              aria-expanded={open === plan._id}
              className="w-full flex items-center gap-4 px-5 py-3.5 text-left"
            >
              <div className="flex-1 min-w-0">
                <p className="text-slate-200 text-sm font-medium truncate">{plan.name}</p>
                <p className="text-slate-500 text-xs truncate">
                  {plan.mode === 'group' ? `Group · ${plan.members.length}/${plan.totalSlots} members` : 'Solo'}
                  {' · '}{formatNGN(plan.amountKobo)} {every(plan)}
                  {plan.creator ? ` · by ${plan.creator.name}` : ''}
                </p>
              </div>
              <div className="hidden sm:block text-right">
                <p className="text-white text-sm font-semibold">{formatNGN(plan.contributedKobo)}</p>
                <p className="text-slate-500 text-xs">
                  {plan.status === 'active' ? `Cycle ${plan.currentCycle} of ${plan.totalCycles}` : 'contributed'}
                </p>
              </div>
              <AdminBadge tone={plan.status === 'active' ? 'warning' : 'neutral'} className="inline-flex w-fit">
                {plan.status}
              </AdminBadge>
              <ChevronDown size={16} className={cn('text-slate-500 transition-transform', open === plan._id && 'rotate-180')} />
            </button>

            {open === plan._id && (
              <div className="px-5 pb-4">
                <p className="text-slate-400 text-xs mb-2">
                  Created {shortDate(plan.createdAt)}
                  {plan.status === 'active' && plan.nextDueDate ? ` · next due ${shortDate(plan.nextDueDate)}` : ''}
                  {plan.nextRecipient ? ` · ${plan.nextRecipient} collects this cycle` : ''}
                </p>
                <div className="rounded-xl border border-line divide-y divide-line/30">
                  {plan.members.map((m, i) => (
                    <div key={m._id ?? i} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="flex-1 min-w-0">
                        {m._id
                          ? <Link href={`/admin/users/${m._id}`} className="text-slate-200 text-sm hover:underline">{m.name}</Link>
                          : <p className="text-slate-500 text-sm">Unknown user</p>}
                        <p className="text-slate-500 text-xs"><WhatsAppLink phone={m.phone ?? undefined} /></p>
                      </div>
                      <p className="text-slate-300 text-sm">{formatNGN(m.contributedKobo)}</p>
                      {m.cycleStatus && (
                        <AdminBadge tone={m.cycleStatus === 'pending' ? 'warning' : 'neutral'} className="inline-flex w-fit">
                          {m.cycleStatus === 'forced' ? 'skipped' : m.cycleStatus}
                        </AdminBadge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </Panel>

      {pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-slate-500 text-sm">Page {page} of {pages}</p>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}
              className="flex items-center gap-1 text-sm px-3 py-2 rounded-lg bg-surface-2 border border-line text-slate-300 disabled:opacity-40">
              <ChevronLeft size={15} /> Prev
            </button>
            <button onClick={() => setPage((p) => p + 1)} disabled={page >= pages}
              className="flex items-center gap-1 text-sm px-3 py-2 rounded-lg bg-surface-2 border border-line text-slate-300 disabled:opacity-40">
              Next <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
