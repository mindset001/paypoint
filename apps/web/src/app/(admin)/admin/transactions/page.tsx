'use client';
import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeftRight, AlertTriangle, RefreshCw, ChevronLeft, ChevronRight, Filter, Download, X, Copy, Check, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '@/lib/api';
import { formatNGN, downloadBlob, getErrorMessage } from '@/lib/utils';
import type { AdminTransactionRow, AdminTransactionDetail } from '@/types';
import { WhatsAppLink } from '@/components/admin/WhatsAppLink';

const STATUS_BADGE: Record<string, string> = {
  success:  'bg-green-500/10 text-green-400 border-green-500/20',
  failed:   'bg-red-500/10 text-red-400 border-red-500/20',
  pending:  'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  reversed: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
};

const TYPE_LABEL: Record<string, string> = {
  airtime:                'Airtime',
  data:                   'Data',
  cable:                  'Cable TV',
  electricity:            'Electricity',
  exam:                   'Exam Pin',
  wallet_fund:            'Wallet Fund',
  wallet_transfer_debit:  'Transfer Out',
  wallet_transfer_credit: 'Transfer In',
  commission:             'Commission',
  cashback:               'Cashback',
  referral_bonus:         'Referral Bonus',
  refund:                 'Refund',
  savings:                'Savings',
  withdrawal:             'Bank Withdrawal',
};

function TransactionsInner() {
  const searchParams = useSearchParams();
  const [txns, setTxns]     = useState<AdminTransactionRow[]>([]);
  const [total, setTotal]   = useState(0);
  const [pages, setPages]   = useState(1);
  const [page, setPage]     = useState(1);
  const [type, setType]     = useState('');
  const [status, setStatus] = useState(searchParams.get('status') ?? '');
  const [userId, setUserId] = useState(searchParams.get('userId') ?? '');
  const [from, setFrom]     = useState('');
  const [to, setTo]         = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr]       = useState('');
  const [exporting, setExporting] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await adminApi.exportTransactionsCsv({ type, status, userId, from, to });
      downloadBlob(res.data, `transactions-${Date.now()}.csv`);
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    adminApi.transactions({ page, limit: 30, type, status, userId, from, to })
      .then((r) => {
        setTxns(r.data.data.transactions);
        setTotal(r.data.data.total);
        setPages(r.data.data.pages);
      })
      .catch((e) => setErr(e.response?.data?.message ?? 'Failed to load transactions'))
      .finally(() => setLoading(false));
  }, [page, type, status, userId, from, to]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [type, status, userId, from, to]);

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-black">Transactions</h1>
          <p className="text-slate-400 text-sm mt-0.5">{total.toLocaleString()} total</p>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={exportCsv} disabled={exporting} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm transition-colors disabled:opacity-50">
            <Download size={15} />
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <button onClick={load} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm transition-colors">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-surface-2/60 border border-line/50 rounded-2xl p-4 mb-5">
        <div className="flex items-center gap-2 mb-3">
          <Filter size={14} className="text-slate-400" />
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest">Filters</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={type} onChange={(e) => setType(e.target.value)}
            className="col-span-1 bg-surface-3 border border-line-2 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-blue/60">
            <option value="">All types</option>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>

          <select value={status} onChange={(e) => setStatus(e.target.value)}
            className="col-span-1 bg-surface-3 border border-line-2 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-blue/60">
            <option value="">All statuses</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
            <option value="reversed">Reversed</option>
          </select>

          <input
            type="text"
            placeholder="User ID…"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="col-span-2 lg:col-span-1 bg-surface-3 border border-line-2 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60"
          />

          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="bg-surface-3 border border-line-2 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-blue/60 [color-scheme:dark]"
          />

          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="bg-surface-3 border border-line-2 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-blue/60 [color-scheme:dark]"
          />
        </div>
      </div>

      {/* Error */}
      {err && (
        <div className="flex items-center gap-2 text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 mb-4 text-sm">
          <AlertTriangle size={15} />
          {err}
        </div>
      )}

      {/* Table */}
      <div className="bg-surface-2/60 border border-line/50 rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="hidden lg:grid grid-cols-[140px_1fr_110px_80px_90px_100px_90px] gap-4 px-5 py-3 border-b border-line/50">
          {['Date', 'User', 'Type', 'Dir.', 'Amount', 'Status', 'Ref'].map((h) => (
            <p key={h} className="text-slate-500 text-xs font-semibold uppercase tracking-wide">{h}</p>
          ))}
        </div>

        {loading && (
          <div className="divide-y divide-line/30">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="px-5 py-3 flex gap-4 animate-pulse">
                <div className="h-3 bg-surface-3 rounded w-24" />
                <div className="h-3 bg-surface-3/60 rounded flex-1" />
                <div className="h-3 bg-surface-3/40 rounded w-16" />
              </div>
            ))}
          </div>
        )}

        {!loading && txns.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ArrowLeftRight size={36} className="text-slate-600 mb-3" />
            <p className="text-slate-400 font-semibold">No transactions found</p>
            <p className="text-slate-600 text-sm mt-1">Try adjusting your filters</p>
          </div>
        )}

        {!loading && txns.map((tx) => (
          <div key={tx._id} onClick={() => setSelectedId(tx._id)}
            className="grid grid-cols-1 lg:grid-cols-[140px_1fr_110px_80px_90px_100px_90px] gap-1 lg:gap-4 items-center px-5 py-3.5 border-b border-line/30 hover:bg-surface-3/20 transition-colors cursor-pointer">

            {/* Date */}
            <p className="text-slate-500 text-xs">
              {new Date(tx.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}
              {' '}
              {new Date(tx.createdAt).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}
            </p>

            {/* User */}
            <div className="min-w-0">
              {tx.userId ? (
                <>
                  <p className="text-slate-200 text-sm font-medium truncate">
                    {tx.userId.firstName} {tx.userId.lastName}
                  </p>
                  <p className="text-slate-500 text-xs"><WhatsAppLink phone={tx.userId.phone?.number} /></p>
                </>
              ) : (
                <p className="text-slate-500 text-sm">—</p>
              )}
            </div>

            {/* Type */}
            <p className="text-slate-300 text-sm">{TYPE_LABEL[tx.type] ?? tx.type}</p>

            {/* Direction */}
            <span className={`text-xs font-semibold ${tx.direction === 'credit' ? 'text-green-400' : 'text-slate-400'}`}>
              {tx.direction}
            </span>

            {/* Amount */}
            <p className={`text-sm font-semibold ${tx.direction === 'credit' ? 'text-green-400' : 'text-white'}`}>
              {tx.direction === 'credit' ? '+' : '−'}{formatNGN(tx.amount)}
            </p>

            {/* Status */}
            <span className={`text-xs px-2 py-0.5 rounded-full border font-medium inline-flex w-fit ${STATUS_BADGE[tx.status] ?? ''}`}>
              {tx.status}
            </span>

            {/* Ref */}
            <p className="text-slate-600 text-xs truncate font-mono">{tx.reference.slice(-8)}</p>
          </div>
        ))}
      </div>

      {/* Failed tx detail tooltip-like panel */}
      {!loading && txns.some((t) => t.status === 'failed' && t.failureReason) && (
        <div className="mt-4 bg-red-500/5 border border-red-500/20 rounded-xl p-4">
          <p className="text-red-400 text-xs font-semibold uppercase tracking-wide mb-2">Failure reasons in this page</p>
          <div className="space-y-1.5">
            {txns.filter((t) => t.status === 'failed' && t.failureReason).map((t) => (
              <p key={t._id} className="text-slate-400 text-xs">
                <code className="text-slate-500">{t.reference.slice(-8)}</code> — {t.failureReason}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-slate-500 text-sm">
            Page {page} of {pages} · {total.toLocaleString()} transactions
          </p>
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

      {selectedId && (
        <TransactionDetailModal id={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}

const META_LABELS: Record<string, string> = {
  network: 'Network', phone: 'Phone Number', dataBundle: 'Bundle', cableProvider: 'Cable Provider',
  smartcardNumber: 'Smartcard No.', disco: 'Disco', meterNumber: 'Meter Number', meterType: 'Meter Type',
  token: 'Token', units: 'Units', examType: 'Exam', examPlan: 'Exam Plan', examPin: 'Exam Pin',
  quantity: 'Quantity', marginAmount: 'Margin (kobo)', provider: 'Provider', channel: 'Channel',
  counterpartyName: 'Counterparty', narration: 'Narration', bankName: 'Bank', accountNumber: 'Account Number',
  refereeId: 'Referee ID', cashbackRate: 'Cashback Rate (%)', ajoPlanId: 'Ajo Plan ID', ajoCycle: 'Ajo Cycle',
  esimOrderId: 'eSIM Order ID', iccid: 'ICCID',
};

const formatMetaValue = (value: unknown): string => {
  if (value == null) return '—';
  if (Array.isArray(value)) return value.length === 0 ? '—' : JSON.stringify(value, null, 2);
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
};

function CopyableRef({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="flex items-center gap-1.5 text-slate-300 hover:text-white text-xs font-mono"
    >
      {value}
      {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
    </button>
  );
}

function TransactionDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const [detail, setDetail] = useState<AdminTransactionDetail | null>(null);
  const [ledger, setLedger] = useState<{ _id: string; entry: string; amount: number; balanceBefore: number; balanceAfter: number; description: string; createdAt: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    setLoading(true);
    setErr('');
    adminApi.getTransaction(id)
      .then((r) => {
        setDetail(r.data.data.transaction);
        setLedger(r.data.data.ledgerEntries || []);
      })
      .catch((e) => setErr(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const metaEntries = detail ? Object.entries(detail.meta || {}).filter(([, v]) => v != null && v !== '') : [];

  return (
    <div className="fixed inset-0 z-50 flex items-start lg:items-center justify-center bg-black/70 p-4 overflow-y-auto" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-surface border border-line rounded-2xl w-full max-w-xl my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-line/60">
          <h2 className="text-white font-bold">Transaction Detail</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X size={20} /></button>
        </div>

        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[...Array(6)].map((_, i) => <div key={i} className="h-5 bg-surface-3/60 rounded" />)}
            </div>
          ) : err ? (
            <div className="flex items-center gap-2 text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-sm">
              <AlertTriangle size={15} /> {err}
            </div>
          ) : detail && (
            <div className="flex flex-col gap-5">
              {/* Header row */}
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-slate-500 text-xs">{TYPE_LABEL[detail.type] ?? detail.type}</p>
                  <p className={`text-2xl font-black ${detail.direction === 'credit' ? 'text-green-400' : 'text-white'}`}>
                    {detail.direction === 'credit' ? '+' : '−'}{formatNGN(detail.amount)}
                  </p>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${STATUS_BADGE[detail.status] ?? ''}`}>
                  {detail.status}
                </span>
              </div>

              <CopyableRef value={detail.reference} />

              {/* User */}
              {detail.userId && (
                <div className="flex items-center justify-between bg-surface-2/60 border border-line/50 rounded-xl px-4 py-3">
                  <div>
                    <p className="text-slate-200 text-sm font-medium">{detail.userId.firstName} {detail.userId.lastName}</p>
                    <p className="text-slate-500 text-xs">
                      <WhatsAppLink phone={detail.userId.phone?.number} />
                      {detail.userId.email?.address ? ` · ${detail.userId.email.address}` : ''}
                    </p>
                  </div>
                  <Link href={`/admin/users/${detail.userId._id}`} className="flex items-center gap-1 text-brand-blue text-xs font-semibold hover:underline">
                    View user <ExternalLink size={12} />
                  </Link>
                </div>
              )}

              {/* Balances / timestamps */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-slate-500 text-xs">Balance Before</p><p className="text-slate-200">{formatNGN(detail.balanceBefore)}</p></div>
                <div><p className="text-slate-500 text-xs">Balance After</p><p className="text-slate-200">{formatNGN(detail.balanceAfter)}</p></div>
                <div><p className="text-slate-500 text-xs">Created</p><p className="text-slate-200">{new Date(detail.createdAt).toLocaleString('en-NG')}</p></div>
                {detail.processedAt && (
                  <div><p className="text-slate-500 text-xs">Processed</p><p className="text-slate-200">{new Date(detail.processedAt).toLocaleString('en-NG')}</p></div>
                )}
                {detail.walletId && (
                  <div><p className="text-slate-500 text-xs">Current Wallet Balance</p><p className="text-slate-200">{formatNGN(detail.walletId.balance)}</p></div>
                )}
                {detail.retryCount != null && detail.retryCount > 0 && (
                  <div><p className="text-slate-500 text-xs">Retry Count</p><p className="text-slate-200">{detail.retryCount}</p></div>
                )}
              </div>


              {/* Ledger trail */}
              {ledger.length > 0 && (
                <div>
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wide mb-2">Ledger Trail</p>
                  <div className="bg-surface-2/60 border border-line/50 rounded-xl divide-y divide-line/40">
                    {ledger.map((l) => (
                      <div key={l._id} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
                        <div>
                          <p className="text-slate-300">{l.description}</p>
                          <p className="text-slate-500 text-xs">{new Date(l.createdAt).toLocaleString('en-NG')}</p>
                        </div>
                        <p className={`font-semibold ${l.entry === 'credit' ? 'text-green-400' : 'text-slate-300'}`}>
                          {l.entry === 'credit' ? '+' : '−'}{formatNGN(l.amount)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detail.failureReason && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                  <p className="text-red-400 text-xs font-semibold uppercase tracking-wide mb-1">Failure Reason</p>
                  <p className="text-slate-300 text-sm">{detail.failureReason}</p>
                </div>
              )}

              {metaEntries.length > 0 && (
                <div>
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wide mb-2">Details</p>
                  <div className="bg-surface-2/60 border border-line/50 rounded-xl divide-y divide-line/40">
                    {metaEntries.map(([key, value]) => (
                      <div key={key} className="flex items-start justify-between gap-4 px-4 py-2.5">
                        <p className="text-slate-500 text-xs flex-shrink-0">{META_LABELS[key] ?? key}</p>
                        <pre className="text-slate-200 text-xs text-right whitespace-pre-wrap break-all">{formatMetaValue(value)}</pre>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(detail.providerReference || detail.providerStatus || detail.providerResponse != null) && (
                <div>
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wide mb-2">Provider</p>
                  <div className="bg-surface-2/60 border border-line/50 rounded-xl px-4 py-3 flex flex-col gap-2 text-sm">
                    {detail.providerReference && <p className="text-slate-300">Ref: <span className="font-mono text-xs">{detail.providerReference}</span></p>}
                    {detail.providerStatus && <p className="text-slate-300">Status: {detail.providerStatus}</p>}
                    {detail.providerResponse != null && (
                      <pre className="text-slate-400 text-[11px] bg-surface rounded-lg p-3 overflow-x-auto max-h-48 whitespace-pre-wrap break-all">
                        {JSON.stringify(detail.providerResponse, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminTransactionsPage() {
  return (
    <Suspense>
      <TransactionsInner />
    </Suspense>
  );
}
