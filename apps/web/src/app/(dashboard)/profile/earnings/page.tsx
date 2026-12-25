'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { agentApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatNGN, formatDate, getErrorMessage } from '@/lib/utils';
import { Skeleton } from '@/components/ui/Skeleton';

interface Windows { today: number; last7Days: number; last30Days: number; allTime: number }
interface Sales {
  sales: Windows;
  profitKobo: Windows;
  paidToPaycenKobo: number;
  chargedToCustomersKobo: number;
  recent: { reference: string; type: string; createdAt: string; costKobo: number; chargeKobo: number; profitKobo: number; recipient: string | null }[];
}
type Markups = Record<string, { type: 'percent' | 'fixed'; value: number }>;

const SERVICES = [
  { key: 'airtime', label: 'Airtime', href: '/airtime' },
  { key: 'data', label: 'Data', href: '/data' },
  { key: 'electricity', label: 'Electricity', href: '/electricity' },
  { key: 'cable', label: 'Cable TV', href: '/cable' },
  { key: 'exam', label: 'Exam pins', href: '/exam' },
];

interface Earnings {
  cashbackKobo: Windows;
  bonusesKobo: Windows;
  purchasesKobo: Windows;
  purchaseCount: Windows;
  recentCashback: { amountKobo: number; createdAt: string }[];
}

const COLUMNS: { key: keyof Windows; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'last7Days', label: '7 days' },
  { key: 'last30Days', label: '30 days' },
  { key: 'allTime', label: 'All time' },
];

function Block({ title, hint, values, money = true }: { title: string; hint?: string; values: Windows; money?: boolean }) {
  return (
    <div className="bg-surface rounded-2xl p-4 border border-line">
      <p className="text-sm font-bold text-ink">{title}</p>
      {hint && <p className="text-xs text-ink-muted mb-3">{hint}</p>}
      <div className="grid grid-cols-4 gap-2 mt-2">
        {COLUMNS.map(({ key, label }) => (
          <div key={key} className="text-center">
            <p className="text-[11px] text-ink-muted">{label}</p>
            <p className="text-sm font-bold text-ink">{money ? formatNGN(values[key]) : values[key].toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function PriceSettings() {
  const [values, setValues] = useState<Record<string, { type: 'percent' | 'fixed'; value: string }>>({});
  const [limits, setLimits] = useState<{ percentMax: number; fixedMaxNaira: number } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    agentApi.markups().then((r) => {
      const markups: Markups = r.data.data.markups;
      setLimits(r.data.data.limits);
      setValues(Object.fromEntries(Object.entries(markups).map(([k, m]) => [k, { type: m.type, value: String(m.value) }])));
    }).catch(() => {});
  }, []);

  const entry = (key: string) => values[key] ?? { type: 'fixed' as const, value: '' };

  const save = async () => {
    setSaving(true);
    try {
      const body = Object.fromEntries(
        Object.entries(values).filter(([, v]) => Number(v.value) > 0).map(([k, v]) => [k, { type: v.type, value: Number(v.value) }]),
      );
      await agentApi.setMarkups(body);
      toast.success('Your prices are saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-surface rounded-2xl p-4 border border-line">
      <p className="text-sm font-bold text-ink">Your prices</p>
      <p className="text-xs text-ink-muted mb-3">
        What you add on top of your reseller price. It&apos;s recorded with every sale so you can see what to charge and what you earn. Leave blank to add nothing.
      </p>
      <div className="flex flex-col gap-2">
        {SERVICES.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-2">
            <span className="text-sm text-ink w-24">{label}</span>
            <select
              value={entry(key).type}
              onChange={(e) => setValues((v) => ({ ...v, [key]: { ...entry(key), type: e.target.value as 'percent' | 'fixed' } }))}
              className="border border-line bg-surface rounded-lg px-2 py-2 text-sm text-ink"
            >
              <option value="fixed">₦ each</option>
              <option value="percent">% of price</option>
            </select>
            <input
              type="number" min={0} step="any" inputMode="decimal" placeholder="0"
              value={entry(key).value}
              onChange={(e) => setValues((v) => ({ ...v, [key]: { ...entry(key), value: e.target.value } }))}
              className="flex-1 min-w-0 border border-line bg-surface rounded-lg px-3 py-2 text-sm text-ink"
            />
          </div>
        ))}
      </div>
      {limits && <p className="text-[11px] text-ink-muted mt-2">Up to {limits.percentMax}% or ₦{limits.fixedMaxNaira.toLocaleString()} per item.</p>}
      <button onClick={save} disabled={saving} className="mt-3 w-full bg-brand-blue text-white font-bold py-2.5 rounded-xl disabled:opacity-50">
        {saving ? 'Saving…' : 'Save my prices'}
      </button>
    </div>
  );
}

export default function EarningsPage() {
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const [data, setData] = useState<Earnings | null>(null);
  const [sales, setSales] = useState<Sales | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (role && role !== 'agent') { router.replace('/profile'); return; }
    agentApi.earnings().then((r) => setData(r.data.data)).catch(() => setFailed(true));
    agentApi.sales().then((r) => setSales(r.data.data)).catch(() => {});
  }, [role, router]);

  return (
    <div>
      <div className="bg-gradient-to-b from-brand-dark to-brand-navy px-6 pt-14 md:pt-8 pb-6">
        <button onClick={() => router.back()} className="text-white mb-4"><ArrowLeft size={22} /></button>
        <h1 className="text-white text-xl font-bold">Sell &amp; Earn</h1>
        <p className="text-blue-300 text-sm mt-1">Sell to your customers and see what you earn</p>
      </div>

      <div className="px-4 py-5 flex flex-col gap-4">
        {failed && <p className="text-sm text-red-500">Could not load your earnings. Try again shortly.</p>}
        {!data && !failed && [0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        <div className="bg-surface rounded-2xl p-4 border border-line">
          <p className="text-sm font-bold text-ink mb-1">Sell to a customer</p>
          <p className="text-xs text-ink-muted mb-3">Pick a service, enter your customer&apos;s number, and pay from your wallet at your reseller price.</p>
          <div className="flex flex-wrap gap-2">
            {SERVICES.map((svc) => (
              <Link key={svc.key} href={svc.href} className="px-3 py-1.5 rounded-lg bg-surface-2 text-sm font-semibold text-brand-blue">{svc.label}</Link>
            ))}
          </div>
        </div>

        <PriceSettings />

        {sales && (
          <>
            <Block title="Profit from your sales" hint="The markup you added" values={sales.profitKobo} />
            <Block title="Sales made" values={sales.sales} money={false} />
            <div className="bg-surface rounded-2xl p-4 border border-line">
              <p className="text-sm font-bold text-ink mb-2">Recent sales</p>
              {sales.recent.length === 0 && <p className="text-xs text-ink-muted">No sales yet. Set your prices, then make a purchase for a customer.</p>}
              {sales.recent.map((r) => (
                <div key={r.reference} className="py-2 border-t border-line/60 first:border-0 text-sm">
                  <div className="flex justify-between">
                    <span className="text-ink font-medium">{r.recipient ?? '—'} <span className="text-ink-muted font-normal">· {r.type.replace(/_/g, ' ')}</span></span>
                    <span className="font-semibold text-green-600">+{formatNGN(r.profitKobo)}</span>
                  </div>
                  <p className="text-xs text-ink-muted">Charge your customer {formatNGN(r.chargeKobo)} · you paid {formatNGN(r.costKobo)} · {formatDate(r.createdAt)}</p>
                </div>
              ))}
              <p className="text-[11px] text-ink-muted mt-2">
                Customers pay you directly. Paycen only records the sale; it doesn&apos;t collect from them.
              </p>
            </div>
          </>
        )}

        {data && (
          <>
            <Block title="Cashback" hint="Paid back on each purchase" values={data.cashbackKobo} />
            <Block title="Referral bonuses" values={data.bonusesKobo} />
            <Block title="Bought through Paycen" values={data.purchasesKobo} />
            <Block title="Purchases made" values={data.purchaseCount} money={false} />

            <div className="bg-surface rounded-2xl p-4 border border-line">
              <p className="text-sm font-bold text-ink mb-2">Recent cashback</p>
              {data.recentCashback.length === 0 && <p className="text-xs text-ink-muted">No cashback yet.</p>}
              {data.recentCashback.map((c, i) => (
                <div key={i} className="flex justify-between py-1.5 text-sm border-t border-line/60 first:border-0">
                  <span className="text-ink-muted">{formatDate(c.createdAt)}</span>
                  <span className="font-semibold text-green-600">+{formatNGN(c.amountKobo)}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-ink-muted">
              This covers money credited by Paycen. What you earn selling to your own customers isn&apos;t tracked here.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
