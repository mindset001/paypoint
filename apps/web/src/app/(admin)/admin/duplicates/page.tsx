'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/utils';
import { AdminCard } from '@/components/admin/AdminCard';
import { AdminBadge } from '@/components/admin/AdminBadge';
import { WhatsAppLink } from '@/components/admin/WhatsAppLink';

interface Group {
  type: 'NIN' | 'BVN';
  masked: string;
  accounts: { _id: string; name: string; phone: string | null; status: string; verified: boolean; createdAt: string }[];
}

export default function SharedIdsPage() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    adminApi.duplicateIds()
      .then((r) => setGroups(r.data.data.groups))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-6 lg:p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-black">Shared IDs</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            NINs and BVNs submitted by more than one account. New submissions are blocked; these are from before.
          </p>
        </div>
        <button onClick={load} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {groups?.length === 0 && (
        <AdminCard className="p-8 text-center text-slate-400 text-sm">No NIN or BVN is shared between accounts.</AdminCard>
      )}

      <div className="flex flex-col gap-4">
        {groups?.map((g) => (
          <AdminCard key={g.type + g.masked} className="p-5">
            <p className="text-white font-bold mb-2">
              {g.type} <span className="font-mono text-slate-400">{g.masked}</span>
              <span className="text-slate-500 text-sm font-normal"> · {g.accounts.length} accounts</span>
            </p>
            {g.accounts.map((a) => (
              <div key={a._id} className="flex items-center justify-between gap-3 py-2 border-t border-line/40 text-sm">
                <div className="min-w-0">
                  <Link href={`/admin/users/${a._id}`} className="text-slate-200 underline">{a.name}</Link>
                  <p className="text-slate-500 text-xs">
                    <WhatsAppLink phone={a.phone ?? undefined} /> · joined {new Date(a.createdAt).toLocaleDateString('en-NG')}
                  </p>
                </div>
                <div className="flex gap-2">
                  {a.verified && <AdminBadge tone="neutral">verified</AdminBadge>}
                  <AdminBadge tone={a.status === 'suspended' ? 'warning' : 'neutral'}>{a.status}</AdminBadge>
                </div>
              </div>
            ))}
          </AdminCard>
        ))}
      </div>
    </div>
  );
}
