import { cn } from '@/lib/cn';

// Every admin page defined its own local STATUS_COLORS/ROLE_COLORS-style
// map of these exact five shades — same colors, redeclared per file. One
// shared tone vocabulary instead, so a new badge reaches for `tone` rather
// than reinventing which shade of green "success" is this week.
const TONES = {
  success: 'bg-green-500/10 text-green-400 border-green-500/20',
  danger:  'bg-red-500/10 text-red-400 border-red-500/20',
  warning: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  info:    'bg-blue-500/10 text-blue-400 border-blue-500/20',
  neutral: 'bg-surface-3/40 text-ink-muted border-line-2/40',
} as const;

export type AdminBadgeTone = keyof typeof TONES;

export function AdminBadge({ tone, children, className }: { tone: AdminBadgeTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('text-xs px-2 py-0.5 rounded-full border font-medium capitalize', TONES[tone], className)}>
      {children}
    </span>
  );
}
