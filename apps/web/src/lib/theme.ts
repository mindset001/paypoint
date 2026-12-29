// The colour each kind of thing gets, everywhere it appears — service tiles,
// transaction rows, landing page — so a colour always means the same thing.
// Full class names (no string building) so Tailwind can see them.
export interface Swatch {
  gradient: string; // icon tile background
  shadow: string;   // soft coloured glow under the tile
  tint: string;     // pale background + text, for small badges
}

const swatch = (gradient: string, shadow: string, tint: string): Swatch => ({ gradient, shadow, tint });

export const serviceTheme: Record<string, Swatch> = {
  airtime:        swatch('from-amber-400 to-orange-500',  'shadow-orange-500/30',  'bg-amber-50 text-amber-600 dark:bg-amber-500/10'),
  data:           swatch('from-sky-400 to-blue-600',      'shadow-blue-500/30',    'bg-blue-50 text-blue-600 dark:bg-blue-500/10'),
  'bulk-airtime': swatch('from-yellow-400 to-amber-500',  'shadow-amber-500/30',   'bg-yellow-50 text-yellow-600 dark:bg-yellow-500/10'),
  'bulk-data':    swatch('from-cyan-400 to-teal-500',     'shadow-teal-500/30',    'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/10'),
  cable:          swatch('from-fuchsia-400 to-purple-600', 'shadow-purple-500/30', 'bg-purple-50 text-purple-600 dark:bg-purple-500/10'),
  electricity:    swatch('from-orange-400 to-rose-500',   'shadow-rose-500/30',    'bg-orange-50 text-orange-600 dark:bg-orange-500/10'),
  exam:           swatch('from-emerald-400 to-green-600', 'shadow-green-500/30',   'bg-green-50 text-green-600 dark:bg-green-500/10'),
  savings:        swatch('from-pink-400 to-rose-500',     'shadow-pink-500/30',    'bg-pink-50 text-pink-600 dark:bg-pink-500/10'),
  ajo:            swatch('from-indigo-400 to-violet-600', 'shadow-violet-500/30',  'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10'),
  esim:           swatch('from-teal-400 to-cyan-600',     'shadow-cyan-500/30',    'bg-teal-50 text-teal-600 dark:bg-teal-500/10'),
};

export const neutralTheme = swatch('from-slate-400 to-slate-500', 'shadow-slate-500/20', 'bg-surface-2 text-ink-muted');

// Which service a transaction type belongs to.
const serviceOfType: Record<string, string> = {
  airtime: 'airtime', bulk_airtime: 'bulk-airtime', data: 'data', bulk_data: 'bulk-data',
  cable: 'cable', electricity: 'electricity', exam: 'exam', esim: 'esim',
  savings: 'savings', ajo_contribution: 'ajo', ajo_payout: 'ajo',
};

// Money in and out that isn't a service purchase.
const moneyTheme: Record<string, Swatch> = {
  wallet_fund:            swatch('from-emerald-400 to-green-500', 'shadow-green-500/30',  'bg-green-50 text-green-600'),
  wallet_transfer_credit: swatch('from-emerald-400 to-green-500', 'shadow-green-500/30',  'bg-green-50 text-green-600'),
  wallet_transfer_debit:  swatch('from-sky-400 to-indigo-500',    'shadow-indigo-500/30', 'bg-indigo-50 text-indigo-600'),
  withdrawal:             swatch('from-teal-400 to-emerald-600',  'shadow-teal-500/30',   'bg-teal-50 text-teal-600'),
  cashback:               swatch('from-yellow-300 to-amber-500',  'shadow-amber-500/30',  'bg-amber-50 text-amber-600'),
  referral_bonus:         swatch('from-pink-400 to-fuchsia-500',  'shadow-pink-500/30',   'bg-pink-50 text-pink-600'),
  signup_bonus:           swatch('from-pink-400 to-fuchsia-500',  'shadow-pink-500/30',   'bg-pink-50 text-pink-600'),
  refund:                 swatch('from-slate-400 to-blue-500',    'shadow-blue-500/20',   'bg-blue-50 text-blue-600'),
  commission:             swatch('from-yellow-300 to-amber-500',  'shadow-amber-500/30',  'bg-amber-50 text-amber-600'),
};

export const themeForTransaction = (type: string): Swatch =>
  serviceTheme[serviceOfType[type]] ?? moneyTheme[type] ?? neutralTheme;

// "Good morning" etc., from the viewer's own clock.
export const greeting = (date = new Date()) => {
  const hour = date.getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};
