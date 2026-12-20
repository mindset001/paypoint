'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatNGN, getErrorMessage } from '@/lib/utils';
import { AdminCard } from '@/components/admin/AdminCard';
import { AdminInput } from '@/components/admin/AdminInput';

const ACCOUNTS = [
  { key: 'bank', label: 'Bank account' },
  { key: 'paystack', label: 'Paystack balance' },
  { key: 'flutterwave', label: 'Flutterwave balance' },
  { key: 'monnify', label: 'Monnify balance' },
] as const;
type Account = (typeof ACCOUNTS)[number]['key'];

interface Report {
  owed: { wallets: number; savings: number; ajo: number; withdrawals: number };
  owedKobo: number;
  held: (Record<Account, number> & { updatedAt: string }) | null;
  cashKobo: number | null;
  differenceKobo: number | null;
  aidapayKobo: number | null;
  ajoPaidOverKobo: number;
  ajoOverpaid: { planId: string; excessKobo: number; recipients: { _id: string; name: string }[] }[];
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between py-2.5 border-b border-line/40 last:border-0 text-sm">
    <span className="text-slate-400">{label}</span>
    <span className="text-white font-semibold">{value}</span>
  </div>
);

export default function MoneyCheckPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [inputs, setInputs] = useState<Record<Account, string>>({ bank: '', paystack: '', flutterwave: '', monnify: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    adminApi.moneyCheck()
      .then((r) => {
        const data: Report = r.data.data;
        setReport(data);
        if (data.held) {
          setInputs(Object.fromEntries(ACCOUNTS.map(({ key }) => [key, String((data.held![key] ?? 0) / 100)])) as Record<Account, string>);
        }
      })
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await adminApi.setMoneyHeld(Object.fromEntries(ACCOUNTS.map(({ key }) => [key, Number(inputs[key] || 0)])) as Record<Account, number>);
      toast.success('Balances saved');
      load();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const short = (report?.differenceKobo ?? 0) < 0;

  return (
    <div className="p-6 lg:p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-black">Money Check</h1>
          <p className="text-slate-400 text-sm mt-0.5">What you owe users against what you hold</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {!report ? <div className="h-40 rounded-2xl bg-surface animate-pulse" /> : (
        <div className="flex flex-col gap-5">
          <AdminCard className="p-5">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-widest">
              {report.differenceKobo === null ? 'Enter your balances below' : short ? 'Shortfall' : 'Surplus'}
            </p>
            {report.differenceKobo !== null && (
              <p className={cn('text-3xl font-black mt-1', short ? 'text-red-400' : 'text-green-400')}>
                {formatNGN(Math.abs(report.differenceKobo))}
              </p>
            )}
            {report.held && (
              <p className="text-slate-500 text-xs mt-1">
                Using balances entered {new Date(report.held.updatedAt).toLocaleString('en-NG')}. Update them before relying on this.
              </p>
            )}
          </AdminCard>

          <AdminCard className="p-5">
            <h2 className="text-white font-bold mb-2">You owe users</h2>
            <Row label="Wallet balances" value={formatNGN(report.owed.wallets)} />
            <Row label="Active savings locks" value={formatNGN(report.owed.savings)} />
            <Row label="Ajo money not yet paid out" value={formatNGN(report.owed.ajo)} />
            <Row label="Withdrawals not yet sent" value={formatNGN(report.owed.withdrawals)} />
            <Row label="Total" value={formatNGN(report.owedKobo)} />
          </AdminCard>

          <AdminCard className="p-5 flex flex-col gap-3">
            <h2 className="text-white font-bold">You hold (₦)</h2>
            {ACCOUNTS.map(({ key, label }) => (
              <label key={key} className="flex items-center justify-between gap-4 text-sm text-slate-400">
                {label}
                <AdminInput
                  type="number" min={0} value={inputs[key]} placeholder="0"
                  onChange={(e) => setInputs((v) => ({ ...v, [key]: e.target.value }))}
                  className="w-44 rounded-lg px-3 py-2 text-sm text-right"
                />
              </label>
            ))}
            <button onClick={save} disabled={saving}
              className="bg-brand-blue text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 disabled:opacity-50">
              {saving ? 'Saving…' : 'Save balances'}
            </button>
            <p className="text-slate-500 text-xs">
              AidaPay balance: {report.aidapayKobo === null ? 'unavailable' : formatNGN(report.aidapayKobo)}. It is not counted,
              because it can only buy services, not pay users back.
            </p>
          </AdminCard>

          {report.ajoOverpaid.length > 0 && (
            <AdminCard className="p-5 border border-red-500/30">
              <h2 className="text-red-400 font-bold mb-1">Ajo paid out more than it collected: {formatNGN(report.ajoPaidOverKobo)}</h2>
              <p className="text-slate-400 text-xs mb-2">Review these accounts.</p>
              {report.ajoOverpaid.map((o) => (
                <div key={o.planId} className="flex justify-between gap-3 py-2 border-b border-line/40 last:border-0 text-sm">
                  <span className="text-slate-300">
                    {o.recipients.map((u) => (
                      <Link key={u._id} href={`/admin/users/${u._id}`} className="underline mr-2">{u.name}</Link>
                    ))}
                  </span>
                  <span className="text-white font-semibold">{formatNGN(o.excessKobo)}</span>
                </div>
              ))}
            </AdminCard>
          )}
        </div>
      )}
    </div>
  );
}
