import { cn } from '@/lib/cn';

// The one card shell every admin page was hand-rolling as a raw
// `bg-surface-2/60 border border-line/50 rounded-2xl` div (24 occurrences
// across 11 pages before this). Deliberately just the shell — headers,
// padding and internal layout stay with the caller, since those vary too
// much (table headers, stat cards, section headers) to force into one prop
// shape without fighting every call site.
export function AdminCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('bg-surface-2/60 border border-line/50 rounded-2xl', className)}>{children}</div>;
}
