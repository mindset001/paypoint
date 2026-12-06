'use client';
import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, RefreshCw, Wallet, Landmark, BookOpen, PiggyBank, ChevronLeft, ChevronRight, Check, X, ArrowLeftRight } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { formatNGN } from '@/lib/utils';
import { AdminCard } from '@/components/admin/AdminCard';
import { AdminInput, AdminSelect } from '@/components/admin/AdminInput';
import { AdminBadge } from '@/components/admin/AdminBadge';
import { WhatsAppLink } from '@/components/admin/WhatsAppLink';
import type { AdminTransactionRow, AdminLedgerEntry, AdminSavingsLockRow } from '@/types';

type Tab = 'deposits' | 'transactions' | 'withdrawals' | 'ledger' | 'savings';

const TABS: { id: Tab; label: string; icon: typeof Wallet }[] = [
  { id: 'deposits',     label: 'Stuck Deposits',      icon: Wallet },
  { id: 'transactions', label: 'Stuck Transactions',  icon: ArrowLeftRight },
  { id: 'withdrawals',  label: 'Pending Withdrawals', icon: Landmark },
  { id: 'ledger',       label: 'Ledger',              icon: BookOpen },
  { id: 'savings',      label: 'Savings Locks',       icon: PiggyBank },
];

const ageLabel = (createdAt: string) => {
  const ms = Date.now() - new Date(createdAt).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

export default function ReconciliationPage() {
  const [tab, setTab] = useState<Tab>('deposits');

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-black">Reconciliation</h1>
        <p className="text-slate-400 text-sm mt-0.5">
          Resolve money that the usual webhook/verify path never completed, and see where money sits outside the main wallet
        </p>
      </div>

      <div className="flex gap-2 mb-5 border-b border-line">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              tab === id ? 'border-brand-blue text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}>
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'deposits' && <StuckDeposits />}
      {tab === 'transactions' && <StuckTransactions />}
      {tab === 'withdrawals' && <PendingWithdrawals />}
      {tab === 'ledger' && <LedgerTab />}
      {tab === 'savings' && <SavingsTab />}
    </div>
  );
}

function StuckDeposits() {
  const [rows, setRows] = useState<AdminTransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);
  const [txnIds, setTxnIds] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    adminApi.stuckDeposits()
      .then((r) => setRows(r.data.data))
      .catch((e) => setErr(e.response?.data?.message ?? 'Failed to load stuck deposits'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const reconcile = async (id: string) => {
    setReconcilingId(id);
    try {
      const { data } = await adminApi.reconcileDeposit(id, txnIds[id]?.trim() || undefined);
      const outcome = data.data.outcome;
      if (outcome === 'credited') toast.success('Deposit verified and credited to wallet');
      else if (outcome === 'not_successful') toast.error(`Provider says: ${data.data.message}`);
      else toast.success('Already processed');
      load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Reconcile failed';
      toast.error(msg);
    } finally {
      setReconcilingId(null);
    }
  };

  return (
    <Panel
      loading={loading}
      err={err}
      onRefresh={load}
      empty={rows.length === 0}
      emptyIcon={Wallet}
      emptyText="No deposits stuck pending right now"
      count={rows.length}
      countLabel="stuck deposit"
    >
      <div className="hidden lg:grid grid-cols-[110px_1fr_110px_90px_100px_1fr] gap-4 px-5 py-3 border-b border-line/50">
        {['Age', 'User', 'Amount', 'Provider', 'Ref', ''].map((h) => (
          <p key={h} className="text-slate-500 text-xs font-semibold uppercase tracking-wide">{h}</p>
        ))}
      </div>
      {rows.map((tx) => (
        <div key={tx._id}
          className="grid grid-cols-1 lg:grid-cols-[110px_1fr_110px_90px_100px_1fr] gap-1 lg:gap-4 items-center px-5 py-3.5 border-b border-line/30">
          <p className="text-yellow-400 text-xs font-semibold">{ageLabel(tx.createdAt)}</p>
          <div className="min-w-0">
            {tx.userId ? (
              <>
                <p className="text-slate-200 text-sm font-medium truncate">{tx.userId.firstName} {tx.userId.lastName}</p>
                <p className="text-slate-500 text-xs"><WhatsAppLink phone={tx.userId.phone?.number} /></p>
              </>
            ) : <p className="text-slate-500 text-sm">—</p>}
          </div>
          <p className="text-white text-sm font-semibold">{formatNGN(tx.amount)}</p>
          <p className="text-slate-300 text-sm capitalize">{tx.meta?.provider ?? '—'}</p>
          <p className="text-slate-600 text-xs font-mono truncate">{tx.reference.slice(-10)}</p>
          <div className="flex items-center gap-2">
            {tx.meta?.provider === 'paystack' && (
              <AdminInput
                type="text"
                placeholder="Paystack txn ID (if ref lookup fails)"
                value={txnIds[tx._id] ?? ''}
                onChange={(e) => setTxnIds((m) => ({ ...m, [tx._id]: e.target.value }))}
                className="min-w-0 flex-1 rounded-lg px-2.5 py-2 text-xs"
              />
            )}
            <button onClick={() => reconcile(tx._id)} disabled={reconcilingId === tx._id}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-brand-blue text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors w-fit flex-shrink-0">
              <RefreshCw size={13} className={reconcilingId === tx._id ? 'animate-spin' : ''} />
              Verify now
            </button>
          </div>
        </div>
      ))}
    </Panel>
  );
}

const TYPE_LABEL: Record<string, string> = {
  airtime: 'Airtime', data: 'Data', bulk_airtime: 'Bulk Airtime', bulk_data: 'Bulk Data',
  cable: 'Cable TV', electricity: 'Electricity', exam: 'Exam Pin', esim: 'eSIM',
  savings: 'Savings', ajo_contribution: 'Ajo Contribution', wallet_transfer_debit: 'Transfer',
};

// Everything that isn't wallet_fund/withdrawal (those have their own tabs
// above/below) and has sat 'pending' too long — the provider webhook likely
// never arrived, the wallet is already debited, and nothing will resolve
// this on its own. "Mark failed & refund" is the one safe action: it only
// ever claims a still-pending row once, so if the real webhook finally
// shows up first, this becomes a no-op instead of a double-refund.
function StuckTransactions() {
  const [rows, setRows] = useState<AdminTransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    adminApi.stuckTransactions()
      .then((r) => setRows(r.data.data))
      .catch((e) => setErr(e.response?.data?.message ?? 'Failed to load stuck transactions'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const forceFail = async (id: string) => {
    setBusyId(id);
    try {
      const { data } = await adminApi.forceFailTransaction(id, reason.trim() || undefined);
      const outcome = data.data.outcome;
      if (outcome === 'refunded') toast.success('Marked failed — wallet refunded');
      else toast.success('Already resolved (the provider confirmed it first)');
      setConfirmingId(null);
      setReason('');
      load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Action failed';
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Panel
      loading={loading}
      err={err}
      onRefresh={load}
      empty={rows.length === 0}
      emptyIcon={ArrowLeftRight}
      emptyText="No stuck transactions right now"
      count={rows.length}
      countLabel="stuck transaction"
    >
      <div className="hidden lg:grid grid-cols-[110px_1fr_120px_110px_100px_1fr] gap-4 px-5 py-3 border-b border-line/50">
        {['Age', 'User', 'Type', 'Amount', 'Ref', ''].map((h) => (
          <p key={h} className="text-slate-500 text-xs font-semibold uppercase tracking-wide">{h}</p>
        ))}
      </div>
      {rows.map((tx) => (
        <div key={tx._id}
          className="grid grid-cols-1 lg:grid-cols-[110px_1fr_120px_110px_100px_1fr] gap-1 lg:gap-4 items-center px-5 py-3.5 border-b border-line/30">
          <p className="text-yellow-400 text-xs font-semibold">{ageLabel(tx.createdAt)}</p>
          <div className="min-w-0">
            {tx.userId ? (
              <>
                <p className="text-slate-200 text-sm font-medium truncate">{tx.userId.firstName} {tx.userId.lastName}</p>
                <p className="text-slate-500 text-xs"><WhatsAppLink phone={tx.userId.phone?.number} /></p>
              </>
            ) : <p className="text-slate-500 text-sm">—</p>}
          </div>
          <p className="text-slate-300 text-sm">{TYPE_LABEL[tx.type] ?? tx.type}</p>
          <p className="text-white text-sm font-semibold">{formatNGN(tx.amount)}</p>
          <p className="text-slate-600 text-xs font-mono truncate">{tx.reference.slice(-10)}</p>
          {confirmingId === tx._id ? (
            <div className="flex items-center gap-2">
              <AdminInput
                type="text"
                autoFocus
                placeholder="Reason (optional)…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-w-0 flex-1 rounded-lg px-2.5 py-2 text-xs"
              />
              <button onClick={() => forceFail(tx._id)} disabled={busyId === tx._id}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30 disabled:opacity-50 transition-colors flex-shrink-0">
                {busyId === tx._id ? '…' : 'Confirm'}
              </button>
              <button onClick={() => { setConfirmingId(null); setReason(''); }}
                className="px-2 py-2 text-xs text-slate-400 hover:text-white transition-colors flex-shrink-0">
                Cancel
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmingId(tx._id)}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors w-fit flex-shrink-0">
              <X size={13} />
              Mark failed & refund
            </button>
          )}
        </div>
      ))}
    </Panel>
  );
}

function PendingWithdrawals() {
  const [rows, setRows] = useState<AdminTransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    adminApi.pendingWithdrawals()
      .then((r) => setRows(r.data.data))
      .catch((e) => setErr(e.response?.data?.message ?? 'Failed to load pending withdrawals'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  // No automated payout provider — send the money by hand to the account
  // shown below, then approve here to finalize it (the wallet was already
  // debited when the user requested it). Reject refunds the wallet instead.
  const approve = async (id: string) => {
    setBusyId(id);
    try {
      await adminApi.approveWithdrawal(id);
      toast.success('Marked as paid');
      load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Approve failed';
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async (id: string) => {
    setBusyId(id);
    try {
      await adminApi.rejectWithdrawal(id, rejectReason.trim() || undefined);
      toast.success('Withdrawal rejected — wallet refunded');
      setRejectingId(null);
      setRejectReason('');
      load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Reject failed';
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Panel
      loading={loading}
      err={err}
      onRefresh={load}
      empty={rows.length === 0}
      emptyIcon={Landmark}
      emptyText="No withdrawals pending right now"
      count={rows.length}
      countLabel="pending withdrawal"
    >
      {rows.map((tx) => (
        <div key={tx._id} className="px-5 py-4 border-b border-line/30">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <p className="text-yellow-400 text-xs font-semibold mb-1">{ageLabel(tx.createdAt)}</p>
              {tx.userId ? (
                <>
                  <p className="text-slate-200 text-sm font-medium truncate">{tx.userId.firstName} {tx.userId.lastName}</p>
                  <p className="text-slate-500 text-xs"><WhatsAppLink phone={tx.userId.phone?.number} /></p>
                </>
              ) : <p className="text-slate-500 text-sm">—</p>}
            </div>
            <div className="text-right">
              <p className="text-slate-500 text-xs font-semibold uppercase tracking-widest mb-1">Send</p>
              <p className="text-white text-lg font-bold">{formatNGN(tx.amount)}</p>
              <p className="text-slate-600 text-xs font-mono">{tx.reference.slice(-10)}</p>
            </div>
          </div>

          <div className="mt-3 bg-surface-2/60 border border-line/40 rounded-xl px-4 py-3">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-widest mb-1">To this account</p>
            <p className="text-white font-bold">{tx.meta?.counterpartyName ?? '—'}</p>
            <p className="text-slate-300 text-sm">{tx.meta?.bankName} · {tx.meta?.accountNumber}</p>
          </div>

          {rejectingId === tx._id ? (
            <div className="mt-3 flex gap-2">
              <AdminInput
                type="text"
                autoFocus
                placeholder="Reason for rejection (optional)…"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="flex-1"
              />
              <button onClick={() => submitReject(tx._id)} disabled={busyId === tx._id}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30 disabled:opacity-50 transition-colors">
                Confirm
              </button>
              <button onClick={() => { setRejectingId(null); setRejectReason(''); }}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-400 hover:text-white transition-colors">
                Cancel
              </button>
            </div>
          ) : (
            <div className="mt-3 flex gap-2">
              <button onClick={() => approve(tx._id)} disabled={busyId === tx._id}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-green-500/20 border border-green-500/30 text-green-400 hover:bg-green-500/30 disabled:opacity-50 transition-colors">
                <Check size={15} /> I&apos;ve sent it — mark paid
              </button>
              <button onClick={() => setRejectingId(tx._id)} disabled={busyId === tx._id}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 disabled:opacity-50 transition-colors">
                <X size={15} /> Reject
              </button>
            </div>
          )}
        </div>
      ))}
    </Panel>
  );
}

function LedgerTab() {
  const [rows, setRows] = useState<AdminLedgerEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    adminApi.ledger({ page, limit: 30, search })
      .then((r) => {
        setRows(r.data.data.entries);
        setTotal(r.data.data.total);
        setPages(r.data.data.pages);
      })
      .catch((e) => setErr(e.response?.data?.message ?? 'Failed to load ledger'))
      .finally(() => setLoading(false));
  }, [page, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search]);

  return (
    <>
      <AdminCard className="p-4 mb-5">
        <AdminInput
          type="text"
          placeholder="Search by description…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full"
        />
      </AdminCard>

      <Panel
        loading={loading}
        err={err}
        onRefresh={load}
        empty={rows.length === 0}
        emptyIcon={BookOpen}
        emptyText="No ledger entries found"
        count={total}
        countLabel="entry"
      >
        <div className="hidden lg:grid grid-cols-[140px_1fr_80px_100px_110px_110px_1fr] gap-4 px-5 py-3 border-b border-line/50">
          {['Date', 'User', 'Entry', 'Amount', 'Before', 'After', 'Description'].map((h) => (
            <p key={h} className="text-slate-500 text-xs font-semibold uppercase tracking-wide">{h}</p>
          ))}
        </div>
        {rows.map((l) => (
          <div key={l._id}
            className="grid grid-cols-1 lg:grid-cols-[140px_1fr_80px_100px_110px_110px_1fr] gap-1 lg:gap-4 items-center px-5 py-3.5 border-b border-line/30">
            <p className="text-slate-500 text-xs">
              {new Date(l.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}
              {' '}
              {new Date(l.createdAt).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}
            </p>
            <div className="min-w-0">
              {l.userId ? (
                <p className="text-slate-200 text-sm font-medium truncate">{l.userId.firstName} {l.userId.lastName}</p>
              ) : <p className="text-slate-500 text-sm">—</p>}
            </div>
            <span className={`text-xs font-semibold ${l.entry === 'credit' ? 'text-green-400' : 'text-slate-400'}`}>{l.entry}</span>
            <p className={`text-sm font-semibold ${l.entry === 'credit' ? 'text-green-400' : 'text-white'}`}>
              {l.entry === 'credit' ? '+' : '−'}{formatNGN(l.amount)}
            </p>
            <p className="text-slate-500 text-xs">{formatNGN(l.balanceBefore)}</p>
            <p className="text-slate-500 text-xs">{formatNGN(l.balanceAfter)}</p>
            <p className="text-slate-400 text-xs truncate">{l.description}</p>
          </div>
        ))}
      </Panel>

      {pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-slate-500 text-sm">Page {page} of {pages} · {total.toLocaleString()} entries</p>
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
    </>
  );
}

function SavingsTab() {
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
    <>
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
    </>
  );
}

function Panel({
  loading, err, onRefresh, empty, emptyIcon: EmptyIcon, emptyText, count, countLabel, children,
}: {
  loading: boolean; err: string; onRefresh: () => void; empty: boolean;
  emptyIcon: typeof Wallet; emptyText: string; count: number; countLabel: string;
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
