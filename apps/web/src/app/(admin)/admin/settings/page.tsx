'use client';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Gift, RefreshCw, Percent, Eye, UserPlus, Wifi, ShieldCheck, ScanFace } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/utils';

interface BonusByTier {
  basic: number;
  standard: number;
  premium: number;
}

const TIER_LABELS: Record<keyof BonusByTier, string> = {
  basic: 'Basic',
  standard: 'Standard',
  premium: 'Premium',
};

function SettingsCard({ icon: Icon, title, sub, children }: { icon: typeof Gift; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface-2/60 border border-line/50 rounded-2xl p-5">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 bg-brand-blue/10 border border-brand-blue/20 rounded-xl flex items-center justify-center flex-shrink-0">
          <Icon size={18} className="text-brand-blue" />
        </div>
        <div>
          <p className="text-white font-semibold">{title}</p>
          <p className="text-slate-500 text-xs mt-0.5">{sub}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

interface TierLimits {
  dailyLimitNGN: number;
  weeklyLimitNGN: number;
}

const TIER_SETTINGS_LABEL: Record<1 | 2, string> = { 1: 'Tier 1 — NIN verified', 2: 'Tier 2 — BVN verified' };

function TierLimitsCard() {
  const [values, setValues] = useState<Record<1 | 2, TierLimits>>({
    1: { dailyLimitNGN: 0, weeklyLimitNGN: 0 },
    2: { dailyLimitNGN: 0, weeklyLimitNGN: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<1 | 2 | null>(null);

  useEffect(() => {
    adminApi.getTierLimitsSettings()
      .then((r) => setValues(r.data.data))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async (tier: 1 | 2) => {
    setSaving(tier);
    try {
      const r = await adminApi.updateTierLimitsSettings(tier, values[tier]);
      setValues((v) => ({ ...v, [tier]: r.data.data }));
      toast.success(`${TIER_SETTINGS_LABEL[tier]} limits updated`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(null);
    }
  };

  return (
    <SettingsCard icon={ShieldCheck} title="Tiered Transaction Limits" sub="How much a user can spend per day/week, based on which identity check they've passed — unverified accounts can't transact at all.">
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(2)].map((_, i) => <div key={i} className="h-24 bg-surface-3/50 rounded-xl" />)}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {([1, 2] as const).map((tier) => (
            <div key={tier} className="border border-line rounded-xl p-4">
              <p className="text-slate-300 text-sm font-semibold mb-3">{TIER_SETTINGS_LABEL[tier]}</p>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">Daily limit</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">₦</span>
                    <input
                      type="number" min={0} step="1"
                      value={values[tier].dailyLimitNGN}
                      onChange={(e) => setValues((v) => ({ ...v, [tier]: { ...v[tier], dailyLimitNGN: Number(e.target.value) } }))}
                      className="w-full bg-surface-2 border border-line rounded-xl pl-8 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">Weekly limit</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">₦</span>
                    <input
                      type="number" min={0} step="1"
                      value={values[tier].weeklyLimitNGN}
                      onChange={(e) => setValues((v) => ({ ...v, [tier]: { ...v[tier], weeklyLimitNGN: Number(e.target.value) } }))}
                      className="w-full bg-surface-2 border border-line rounded-xl pl-8 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
                    />
                  </div>
                </div>
              </div>
              <button onClick={() => onSave(tier)} disabled={saving === tier}
                className="w-full bg-brand-blue text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm">
                {saving === tier ? 'Saving…' : `Save ${TIER_SETTINGS_LABEL[tier]}`}
              </button>
            </div>
          ))}
        </div>
      )}
    </SettingsCard>
  );
}

function ReferralBonusCard() {
  const [values, setValues] = useState<BonusByTier>({ basic: 0, standard: 0, premium: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.getReferralBonusSettings()
      .then((r) => setValues(r.data.data))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async () => {
    setSaving(true);
    try {
      const r = await adminApi.updateReferralBonusSettings(values);
      setValues(r.data.data);
      toast.success('Referral bonus settings updated');
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard icon={Gift} title="Referral Bonus by Tier" sub="Paid to the referrer when their referee completes their first successful transaction.">
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(3)].map((_, i) => <div key={i} className="h-11 bg-surface-3/50 rounded-xl" />)}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {(Object.keys(TIER_LABELS) as (keyof BonusByTier)[]).map((tier) => (
            <div key={tier}>
              <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">
                {TIER_LABELS[tier]} tier
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">₦</span>
                <input
                  type="number" min={0} step="1"
                  value={values[tier]}
                  onChange={(e) => setValues((v) => ({ ...v, [tier]: Number(e.target.value) }))}
                  className="w-full bg-surface-2 border border-line rounded-xl pl-8 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
                />
              </div>
            </div>
          ))}
          <button onClick={onSave} disabled={saving}
            className="mt-1 w-full bg-brand-blue text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}
    </SettingsCard>
  );
}

interface CashbackRates { customer: number; agent: number }

function FaceCheckCard() {
  const [values, setValues] = useState<{ enabled: boolean; requireAll: boolean; payoutThresholdNGN: number } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.faceCheckSettings()
      .then((r) => setValues(r.data.data))
      .catch((e) => toast.error(getErrorMessage(e)));
  }, []);

  const onSave = async () => {
    if (!values) return;
    setSaving(true);
    try {
      const r = await adminApi.updateFaceCheckSettings(values);
      setValues(r.data.data);
      toast.success('Face check settings updated');
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard icon={ScanFace} title="Face Check" sub="A live selfie matched to the NIN/BVN photo. Required when new accounts are set up. Each check is charged to your Dojah balance.">
      {!values ? <div className="h-24 bg-surface-3/50 rounded-xl animate-pulse" /> : (
        <div className="flex flex-col gap-4 text-sm text-slate-300">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={values.enabled} onChange={(e) => setValues({ ...values, enabled: e.target.checked })} />
            <span>Turn on face checks (NIN/BVN + selfie required for new accounts, prompts for current users, large payments)</span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={values.requireAll} disabled={!values.enabled} onChange={(e) => setValues({ ...values, requireAll: e.target.checked })} />
            <span>Block all spending until a user has passed a face check</span>
          </label>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">
              Selfie needed for transfers and withdrawals from (₦ in 24 hours)
            </label>
            <input
              type="number" min={0} value={values.payoutThresholdNGN}
              onChange={(e) => setValues({ ...values, payoutThresholdNGN: Number(e.target.value) })}
              className="w-full bg-surface-2 border border-line rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-blue/60"
            />
          </div>
          <button onClick={onSave} disabled={saving}
            className="w-full bg-brand-blue text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <FaceReminder enabled={values.enabled} />
        </div>
      )}
    </SettingsCard>
  );
}

// Pop-up reminder to users who haven't done the face check yet.
function FaceReminder({ enabled }: { enabled: boolean }) {
  const [stats, setStats] = useState<{ users: number; verified: number; notVerified: number; dueForReminder: number } | null>(null);
  const [deadline, setDeadline] = useState('');
  const [sending, setSending] = useState(false);

  const load = () => adminApi.faceReminderStats().then((r) => setStats(r.data.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const send = async () => {
    if (!stats || !window.confirm(`Send a pop-up reminder to ${stats.dueForReminder} users?`)) return;
    setSending(true);
    try {
      const r = await adminApi.sendFaceReminders(deadline.trim() || undefined);
      toast.success(`Reminder sent to ${r.data.data.sent} users`);
      load();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  if (!stats) return null;
  return (
    <div className="border-t border-line pt-4 flex flex-col gap-3">
      <p className="text-slate-300">
        <strong className="text-white">{stats.verified}</strong> of {stats.users} users have completed face verification.
      </p>
      <input
        value={deadline} onChange={(e) => setDeadline(e.target.value)} maxLength={40}
        placeholder="Optional deadline, e.g. 5 January (otherwise a gentle reminder)"
        className="w-full bg-surface-2 border border-line rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60"
      />
      <button onClick={send} disabled={sending || !enabled || stats.dueForReminder === 0}
        className="w-full bg-surface-2 border border-line text-white font-semibold py-3 rounded-xl hover:bg-surface-3 disabled:opacity-40 transition-colors">
        {sending ? 'Sending…' : `Remind ${stats.dueForReminder} users`}
      </button>
      <p className="text-slate-500 text-xs">
        {enabled ? 'Skips anyone reminded in the last 7 days.' : 'Turn on and save face checks first.'}
      </p>
    </div>
  );
}

function CashbackCard() {
  const [values, setValues] = useState<CashbackRates>({ customer: 0, agent: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.getCashbackSettings()
      .then((r) => setValues(r.data.data))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async () => {
    setSaving(true);
    try {
      const r = await adminApi.updateCashbackSettings(values);
      setValues(r.data.data);
      toast.success('Cashback settings updated');
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard icon={Percent} title="Cashback Rate" sub="Percent of each VTU purchase credited back to the buyer's wallet. Set to 0 to turn off.">
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(2)].map((_, i) => <div key={i} className="h-11 bg-surface-3/50 rounded-xl" />)}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">Regular users</label>
            <div className="relative">
              <input
                type="number" min={0} max={100} step="0.1"
                value={values.customer}
                onChange={(e) => setValues((v) => ({ ...v, customer: Number(e.target.value) }))}
                className="w-full bg-surface-2 border border-line rounded-xl pl-4 pr-8 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">%</span>
            </div>
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">Resellers</label>
            <div className="relative">
              <input
                type="number" min={0} max={100} step="0.1"
                value={values.agent}
                onChange={(e) => setValues((v) => ({ ...v, agent: Number(e.target.value) }))}
                className="w-full bg-surface-2 border border-line rounded-xl pl-4 pr-8 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">%</span>
            </div>
          </div>
          <button onClick={onSave} disabled={saving}
            className="mt-1 w-full bg-brand-blue text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}
    </SettingsCard>
  );
}

interface EsimPricing { usdToNgnRate: number; markupPercent: number }

function EsimPricingCard() {
  const [values, setValues] = useState<EsimPricing>({ usdToNgnRate: 0, markupPercent: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.getEsimPricingSettings()
      .then((r) => setValues(r.data.data))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async () => {
    setSaving(true);
    try {
      const r = await adminApi.updateEsimPricingSettings(values);
      setValues(r.data.data);
      toast.success('eSIM pricing updated');
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard icon={Wifi} title="eSIM Pricing" sub="The USD→NGN rate and markup applied on top of eSIM Access's raw cost — both are where eSIM margin comes from.">
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(2)].map((_, i) => <div key={i} className="h-11 bg-surface-3/50 rounded-xl" />)}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">USD → NGN rate</label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">₦</span>
              <input
                type="number" min={1} step="1"
                value={values.usdToNgnRate}
                onChange={(e) => setValues((v) => ({ ...v, usdToNgnRate: Number(e.target.value) }))}
                className="w-full bg-surface-2 border border-line rounded-xl pl-8 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase tracking-wide mb-1.5">Markup</label>
            <div className="relative">
              <input
                type="number" min={0} step="0.5"
                value={values.markupPercent}
                onChange={(e) => setValues((v) => ({ ...v, markupPercent: Number(e.target.value) }))}
                className="w-full bg-surface-2 border border-line rounded-xl pl-4 pr-8 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">%</span>
            </div>
          </div>
          <button onClick={onSave} disabled={saving}
            className="mt-1 w-full bg-brand-blue text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}
    </SettingsCard>
  );
}

function SignupBonusCard() {
  const [amount, setAmount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.getSignupBonusSettings()
      .then((r) => setAmount(r.data.data.amount))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async () => {
    setSaving(true);
    try {
      const r = await adminApi.updateSignupBonusSettings(amount);
      setAmount(r.data.data.amount);
      toast.success('Signup bonus updated');
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard icon={UserPlus} title="Signup Bonus" sub="Paid to a new user (who registered with a referral code) once their first qualifying purchase lands — not instantly at signup, to prevent bonus farming. Set to 0 to disable.">
      {loading ? (
        <div className="h-11 bg-surface-3/50 rounded-xl animate-pulse" />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">₦</span>
            <input
              type="number" min={0} step="1"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full bg-surface-2 border border-line rounded-xl pl-8 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-blue/60 transition-colors"
            />
          </div>
          <button onClick={onSave} disabled={saving}
            className="w-full bg-brand-blue text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}
    </SettingsCard>
  );
}

type FeatureStatus = 'live' | 'coming_soon' | 'hidden';
interface FeatureFlags {
  exam: FeatureStatus; reseller: FeatureStatus; savings: FeatureStatus; withdrawal: FeatureStatus;
  ajo: FeatureStatus; esim: FeatureStatus;
  paystack: FeatureStatus; flutterwave: FeatureStatus; monnify: FeatureStatus;
  kyc_bvn: FeatureStatus; kyc_nin: FeatureStatus; kyc_number: FeatureStatus;
}

const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  exam: 'coming_soon', reseller: 'coming_soon', savings: 'live', withdrawal: 'live',
  ajo: 'live', esim: 'coming_soon',
  paystack: 'live', flutterwave: 'coming_soon', monnify: 'coming_soon',
  kyc_bvn: 'live', kyc_nin: 'live', kyc_number: 'coming_soon',
};

const FEATURE_LABELS: Record<keyof FeatureFlags, { label: string; sub: string }> = {
  exam:        { label: 'Exam Pins',       sub: 'WAEC, NECO, NABTEB, JAMB purchases' },
  savings:     { label: 'Savings',         sub: 'Locking money away for a goal' },
  ajo:         { label: 'Ajo',             sub: 'Solo and group contribution/savings circles' },
  esim:        { label: 'eSIM',            sub: 'Travel data eSIMs — still coming_soon until a provider order is live-tested' },
  reseller:    { label: 'Reseller Program', sub: 'The "Become a Reseller" section on support' },
  withdrawal:  { label: 'Bank Withdrawal', sub: 'Moving wallet balance out to a bank account (Paystack transfer)' },
  paystack:    { label: 'Paystack',        sub: 'Card, bank transfer, USSD funding' },
  flutterwave: { label: 'Flutterwave',     sub: 'Card, bank transfer, USSD funding' },
  monnify:     { label: 'Monnify',         sub: 'Bank transfer / virtual account funding' },
  kyc_bvn:     { label: 'BVN Verification', sub: 'Identity check via Bank Verification Number' },
  kyc_nin:     { label: 'NIN Verification', sub: 'Identity check via National ID Number' },
  kyc_number:  { label: 'Phone Number Verification', sub: 'No automated lookup — goes to manual KYC review' },
};

const FEATURE_GROUPS: { key: keyof FeatureFlags }[][] = [
  [{ key: 'exam' }, { key: 'savings' }, { key: 'ajo' }, { key: 'esim' }, { key: 'withdrawal' }, { key: 'reseller' }],
  [{ key: 'paystack' }, { key: 'flutterwave' }, { key: 'monnify' }],
  [{ key: 'kyc_bvn' }, { key: 'kyc_nin' }, { key: 'kyc_number' }],
];

const STATUS_OPTIONS: { value: FeatureStatus; label: string }[] = [
  { value: 'live', label: 'Live' },
  { value: 'coming_soon', label: 'Coming Soon' },
  { value: 'hidden', label: 'Hidden' },
];

const STATUS_PILL: Record<FeatureStatus, string> = {
  live: 'bg-green-500/15 text-green-400 border-green-500/30',
  coming_soon: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  hidden: 'bg-slate-600/20 text-slate-400 border-line-2/40',
};

function FeatureFlagsCard({ title, sub, keys }: { title: string; sub: string; keys: (keyof FeatureFlags)[] }) {
  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FEATURE_FLAGS);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<keyof FeatureFlags | null>(null);

  useEffect(() => {
    adminApi.getFeatureFlags()
      .then((r) => setFlags(r.data.data))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const setStatus = async (key: keyof FeatureFlags, status: FeatureStatus) => {
    if (status === flags[key]) return;
    setBusyKey(key);
    try {
      const r = await adminApi.updateFeatureFlags({ [key]: status });
      setFlags(r.data.data);
      toast.success(`${FEATURE_LABELS[key].label} set to ${STATUS_OPTIONS.find((o) => o.value === status)?.label}`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <SettingsCard icon={Eye} title={title} sub={sub}>
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {keys.map((k) => <div key={k} className="h-16 bg-surface-3/50 rounded-xl" />)}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {keys.map((key) => (
            <div key={key} className="flex flex-col gap-2.5 px-4 py-3 bg-surface-2 border border-line rounded-xl">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-white text-sm font-semibold">{FEATURE_LABELS[key].label}</p>
                  <p className="text-slate-500 text-xs mt-0.5">{FEATURE_LABELS[key].sub}</p>
                </div>
                <span className={`flex-shrink-0 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full border ${STATUS_PILL[flags[key]]}`}>
                  {STATUS_OPTIONS.find((o) => o.value === flags[key])?.label}
                </span>
              </div>
              <div className="flex gap-1.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setStatus(key, opt.value)}
                    disabled={busyKey === key}
                    className={`flex-1 text-xs font-semibold py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                      flags[key] === opt.value
                        ? 'bg-brand-blue border-brand-blue text-white'
                        : 'bg-surface border-line text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </SettingsCard>
  );
}

export default function AdminSettingsPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="p-6 lg:p-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-black">Settings</h1>
          <p className="text-slate-400 text-sm mt-0.5">Platform-wide configuration</p>
        </div>
        <button onClick={() => setRefreshKey((k) => k + 1)} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm transition-colors">
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div key={refreshKey} className="flex flex-col gap-5">
        <FeatureFlagsCard
          title="Feature Visibility"
          sub="Live, Coming Soon (visible but disabled), or Hidden (not shown at all) — no deploy needed."
          keys={FEATURE_GROUPS[0].map((g) => g.key)}
        />
        <FeatureFlagsCard
          title="Payment Providers"
          sub="Which funding providers customers can pick on the Fund Wallet page."
          keys={FEATURE_GROUPS[1].map((g) => g.key)}
        />
        <FeatureFlagsCard
          title="Identity Verification"
          sub="Which KYC methods customers can submit on the Identity Verification page."
          keys={FEATURE_GROUPS[2].map((g) => g.key)}
        />
        <FaceCheckCard />
        <TierLimitsCard />
        <CashbackCard />
        <EsimPricingCard />
        <SignupBonusCard />
        <ReferralBonusCard />
      </div>
    </div>
  );
}
