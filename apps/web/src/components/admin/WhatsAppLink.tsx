'use client';
import { cn } from '@/lib/cn';

// Nigerian local numbers are stored as "0801..." — wa.me needs the full
// international form with no leading zero ("234801..."). Already-
// international or unrecognized formats pass through untouched.
function toWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return '234' + digits.slice(1);
  return digits;
}

// A plain <span>, not a real <a> — several call sites already sit inside
// their own clickable row (a Next.js <Link> for the whole row, or a
// div onClick opening a detail panel), and nesting a real anchor inside
// another anchor is invalid HTML. window.open() + stopPropagation() works
// identically whether there's an ancestor link/handler to stop or not.
export function WhatsAppLink({ phone, className }: { phone?: string | null; className?: string }) {
  if (!phone) return <>—</>;

  const open = () => window.open(`https://wa.me/${toWhatsAppDigits(phone)}`, '_blank', 'noopener,noreferrer');

  return (
    <span
      role="link"
      tabIndex={0}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); open(); } }}
      title={`Message ${phone} on WhatsApp`}
      className={cn('cursor-pointer hover:text-green-400 hover:underline transition-colors', className)}
    >
      {phone}
    </span>
  );
}
