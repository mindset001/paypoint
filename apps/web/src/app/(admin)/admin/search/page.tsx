'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { formatNGN, getErrorMessage } from '@/lib/utils';
import { AdminCard } from '@/components/admin/AdminCard';
import { AdminBadge } from '@/components/admin/AdminBadge';
import { WhatsAppLink } from '@/components/admin/WhatsAppLink';

interface Results {
  users: { _id: string; name: string; email: string | null; phone: string | null; role: string; status: string; referralCode: string; createdAt: string }[];
  transactions: { _id: string; reference: string; type: string; direction: string; amountKobo: number; status: string; failureReason: string | null; createdAt: string; user: { _id: string; name: string } | null }[];
}

const when = (d: string) => new Date(d).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function AdminSearchPage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      setResults((await adminApi.search(query)).data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-3xl">
      <h1 className="text-white text-2xl font-black mb-1">Search</h1>
      <p className="text-slate-400 text-sm mb-5">Find a customer or a transaction by name, phone, email, referral code or reference.</p>

      <form onSubmit={run} className="flex gap-2 mb-6">
        <input
          autoFocus value={query} onChange={(e) => setQuery(e.target.value)} maxLength={60}
          placeholder="e.g. 08012345678, Ada Obi, PAY-1700000000-AB12CD"
          className="flex-1 bg-surface-2 border border-line rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60"
        />
        <button disabled={loading || query.trim().length < 3}
          className="flex items-center gap-2 bg-brand-blue text-white font-semibold px-5 rounded-xl disabled:opacity-40">
          <Search size={16} /> {loading ? '…' : 'Search'}
        </button>
      </form>

      {results && (
        <div className="flex flex-col gap-6">
          <section>
            <h2 className="text-white font-bold mb-2">Customers ({results.users.length})</h2>
            <AdminCard>
              {results.users.length === 0 && <p className="p-4 text-slate-400 text-sm">No customers found.</p>}
              {results.users.map((u) => (
                <div key={u._id} className="px-5 py-3 border-b border-line/30 last:border-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/admin/users/${u._id}`} className="text-slate-200 text-sm underline">{u.name}</Link>
                    <p className="text-slate-500 text-xs truncate">
                      <WhatsAppLink phone={u.phone ?? undefined} /> · {u.email ?? 'no email'} · code {u.referralCode}
                    </p>
                  </div>
                  <AdminBadge tone={u.status === 'suspended' ? 'warning' : 'neutral'}>{u.status}</AdminBadge>
                </div>
              ))}
            </AdminCard>
          </section>

          <section>
            <h2 className="text-white font-bold mb-2">Transactions ({results.transactions.length})</h2>
            <AdminCard>
              {results.transactions.length === 0 && <p className="p-4 text-slate-400 text-sm">No transactions found. Paste a full reference, or a phone, meter, smartcard or account number.</p>}
              {results.transactions.map((t) => (
                <div key={t._id} className="px-5 py-3 border-b border-line/30 last:border-0">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-slate-200 text-sm font-mono truncate">{t.reference}</p>
                    <AdminBadge tone={t.status === 'success' ? 'neutral' : 'warning'}>{t.status}</AdminBadge>
                  </div>
                  <p className="text-slate-500 text-xs mt-0.5">
                    {t.type.replace(/_/g, ' ')} · {t.direction === 'debit' ? '−' : '+'}{formatNGN(t.amountKobo)} · {when(t.createdAt)}
                    {t.user && <> · <Link href={`/admin/users/${t.user._id}`} className="underline">{t.user.name}</Link></>}
                    {t.failureReason && <> · {t.failureReason}</>}
                  </p>
                </div>
              ))}
            </AdminCard>
          </section>
        </div>
      )}
    </div>
  );
}
