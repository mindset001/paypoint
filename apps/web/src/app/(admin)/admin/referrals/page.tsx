'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { formatNGN, getErrorMessage } from '@/lib/utils';
import { AdminCard } from '@/components/admin/AdminCard';
import { AdminBadge } from '@/components/admin/AdminBadge';
import { WhatsAppLink } from '@/components/admin/WhatsAppLink';

interface Person { _id: string; name?: string; phone?: string | null; status?: string }
interface Report {
  summary: {
    referrals: number; completed: number;
    referralBonus: { totalKobo: number; count: number };
    signupBonus: { totalKobo: number; count: number };
    cashback: { totalKobo: number; count: number };
  };
  referrers: (Person & { referred: number; completed: number; bonusKobo: number; flags: string[] })[];
  collectors: (Person & { totalKobo: number; transfers: number; senders: number; withdrawnKobo: number })[];
}

const WhoCell = ({ p }: { p: Person }) => (
  <div className="min-w-0">
    <Link href={`/admin/users/${p._id}`} className="text-slate-200 text-sm underline">{p.name ?? 'Unknown user'}</Link>
    <p className="text-slate-500 text-xs"><WhatsAppLink phone={p.phone ?? undefined} />{p.status === 'suspended' ? ' · suspended' : ''}</p>
  </div>
);

export default function ReferralsPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    adminApi.bonusReport()
      .then((r) => setReport(r.data.data))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const s = report?.summary;
  const cards = [
    { label: 'Referrals', value: s && `${s.completed} of ${s.referrals} completed` },
    { label: 'Referral bonuses paid', value: s && formatNGN(s.referralBonus.totalKobo) },
    { label: 'Signup bonuses paid', value: s && formatNGN(s.signupBonus.totalKobo) },
    { label: 'Cashback paid', value: s && formatNGN(s.cashback.totalKobo) },
  ];

  return (
    <div className="p-6 lg:p-8 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-black">Referrals &amp; Bonuses</h1>
          <p className="text-slate-400 text-sm mt-0.5">Where bonus money goes, and signs of farming</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {cards.map((c) => (
          <AdminCard key={c.label} className="p-4">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-widest">{c.label}</p>
            <p className="text-white text-lg font-black mt-0.5">{c.value ?? '—'}</p>
          </AdminCard>
        ))}
      </div>

      <h2 className="text-white font-bold mb-2">Top referrers</h2>
      <AdminCard className="mb-8">
        {report?.referrers.length === 0 && <p className="p-5 text-slate-400 text-sm">No referrals yet.</p>}
        {report?.referrers.map((r) => (
          <div key={r._id} className="px-5 py-3.5 border-b border-line/30 last:border-0">
            <div className="flex items-center justify-between gap-3">
              <WhoCell p={r} />
              <p className="text-slate-300 text-sm text-right">
                {r.referred} referred · {r.completed} qualified
                <span className="block text-slate-500 text-xs">earned {formatNGN(r.bonusKobo)}</span>
              </p>
            </div>
            {r.flags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {r.flags.map((f) => <AdminBadge key={f} tone="warning">{f}</AdminBadge>)}
              </div>
            )}
          </div>
        ))}
      </AdminCard>

      <h2 className="text-white font-bold mb-1">Accounts collecting transfers</h2>
      <p className="text-slate-500 text-xs mb-2">Received money from 3 or more different people in the last 30 days.</p>
      <AdminCard>
        {report?.collectors.length === 0 && <p className="p-5 text-slate-400 text-sm">None found.</p>}
        {report?.collectors.map((c) => (
          <div key={c._id} className="px-5 py-3.5 border-b border-line/30 last:border-0 flex items-center justify-between gap-3">
            <WhoCell p={c} />
            <p className="text-slate-300 text-sm text-right">
              {formatNGN(c.totalKobo)} from {c.senders} people
              <span className="block text-slate-500 text-xs">{c.transfers} transfers · withdrawn {formatNGN(c.withdrawnKobo)}</span>
            </p>
          </div>
        ))}
      </AdminCard>
    </div>
  );
}
