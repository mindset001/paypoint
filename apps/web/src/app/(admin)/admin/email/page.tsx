'use client';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/utils';
import { AdminCard } from '@/components/admin/AdminCard';

// The season's greetings draft — edit anything before sending.
const DRAFT = {
  subject: "Season's greetings from Paycen 🎄",
  heading: 'Happy holidays, {firstName}!',
  message: `Thank you for choosing Paycen this year. Whether you topped up airtime for family, kept the lights on or renewed your cable, we're glad to be part of your day.

As the year closes, we're wishing you and your loved ones joy, rest and a prosperous 2027.

Paycen is here whenever you need it, for airtime, data, electricity, cable and more.

Warm wishes,
The Paycen Team`,
  buttonText: 'Open Paycen',
  buttonUrl: 'https://www.paycen.ng',
  imagePath: '/email/season-greetings.png',
};

interface Overview {
  recipientCount: number;
  history: { _id: string; subject: string; recipientCount: number; sent: number; failed: number; createdAt: string }[];
}

const field = 'w-full bg-surface-2 border border-line rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60';
const label = 'block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5';

export default function EmailUsersPage() {
  const [draft, setDraft] = useState(DRAFT);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState<'preview' | 'test' | 'send' | null>(null);
  const [typed, setTyped] = useState('');

  const load = useCallback(() => {
    adminApi.emailCampaign().then((r) => setOverview(r.data.data)).catch((e) => toast.error(getErrorMessage(e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (key: keyof typeof DRAFT) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const run = async (kind: 'preview' | 'test' | 'send') => {
    setBusy(kind);
    try {
      if (kind === 'preview') setHtml((await adminApi.previewEmail(draft)).data.data.html);
      if (kind === 'test') toast.success(`Test sent to ${(await adminApi.testEmail(draft)).data.data.sentTo}`);
      if (kind === 'send' && overview) {
        const r = (await adminApi.sendEmail(draft, overview.recipientCount)).data.data;
        toast.success(`Sent to ${r.sent} people${r.failed ? `, ${r.failed} failed` : ''}`);
        setTyped('');
        load();
      }
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const confirmWord = overview ? `SEND ${overview.recipientCount}` : '';

  return (
    <div className="p-6 lg:p-8 max-w-4xl">
      <h1 className="text-white text-2xl font-black mb-1">Email Users</h1>
      <p className="text-slate-400 text-sm mb-6">
        One email to every customer with a confirmed address. Preview it, send yourself a test, then send to everyone — it can only be sent once.
      </p>

      <div className="grid lg:grid-cols-2 gap-5">
        <AdminCard className="p-5 flex flex-col gap-4">
          <div><label className={label}>Subject</label><input className={field} value={draft.subject} onChange={set('subject')} maxLength={120} /></div>
          <div><label className={label}>Heading — {'{firstName}'} becomes their name</label><input className={field} value={draft.heading} onChange={set('heading')} maxLength={120} /></div>
          <div>
            <label className={label}>Message — leave a blank line between paragraphs</label>
            <textarea className={`${field} min-h-[220px]`} value={draft.message} onChange={set('message')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={label}>Button text</label><input className={field} value={draft.buttonText} onChange={set('buttonText')} maxLength={40} /></div>
            <div><label className={label}>Button link (https)</label><input className={field} value={draft.buttonUrl} onChange={set('buttonUrl')} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={!!draft.imagePath} onChange={(e) => setDraft((d) => ({ ...d, imagePath: e.target.checked ? DRAFT.imagePath : '' }))} />
            Include the season&apos;s greetings picture
          </label>
          <div className="flex gap-2">
            <button onClick={() => run('preview')} disabled={!!busy} className="flex-1 bg-surface-2 border border-line text-white font-semibold py-2.5 rounded-xl disabled:opacity-50">
              {busy === 'preview' ? '…' : 'Preview'}
            </button>
            <button onClick={() => run('test')} disabled={!!busy} className="flex-1 bg-brand-blue text-white font-semibold py-2.5 rounded-xl disabled:opacity-50">
              {busy === 'test' ? 'Sending…' : 'Send me a test'}
            </button>
          </div>
        </AdminCard>

        <div className="flex flex-col gap-5">
          <AdminCard className="overflow-hidden">
            {html
              ? <iframe title="Email preview" srcDoc={html} className="w-full h-[560px] bg-white" sandbox="" />
              : <p className="p-8 text-slate-500 text-sm text-center">Press Preview to see the email as {`{firstName}`} would — here as "Ada".</p>}
          </AdminCard>

          <AdminCard className="p-5 flex flex-col gap-3">
            <p className="text-white font-bold">Send to everyone</p>
            <p className="text-slate-400 text-sm">
              {overview ? <>This will email <strong className="text-white">{overview.recipientCount}</strong> people. Send yourself a test first and read it on your phone.</> : 'Loading…'}
            </p>
            <input className={field} placeholder={`Type ${confirmWord} to unlock`} value={typed} onChange={(e) => setTyped(e.target.value)} />
            <button onClick={() => run('send')} disabled={!!busy || !overview || typed !== confirmWord}
              className="bg-rose-600 text-white font-bold py-3 rounded-xl disabled:opacity-40">
              {busy === 'send' ? 'Sending — keep this page open…' : 'Send to everyone'}
            </button>
          </AdminCard>

          {overview && overview.history.length > 0 && (
            <AdminCard className="p-5">
              <p className="text-white font-bold mb-2">Sent before</p>
              {overview.history.map((h) => (
                <div key={h._id} className="flex justify-between text-sm py-1.5 border-t border-line/40 first:border-0">
                  <span className="text-slate-300 truncate pr-3">{h.subject}</span>
                  <span className="text-slate-500 whitespace-nowrap">{h.sent}/{h.recipientCount} · {new Date(h.createdAt).toLocaleDateString('en-NG')}</span>
                </div>
              ))}
            </AdminCard>
          )}
        </div>
      </div>
    </div>
  );
}
