'use client';
import {
  ArrowDownLeft, ArrowUpRight, Phone, Wifi, Tv, Zap, BookOpen, PiggyBank, Wallet, Landmark,
  Gift, Undo2, Repeat, Globe, Coins, type LucideIcon,
} from 'lucide-react';
import { formatNGN, formatDate, txTypeLabel } from '@/lib/utils';
import { themeForTransaction } from '@/lib/theme';
import type { Transaction } from '@/types';
import { cn } from '@/lib/cn';

const ICONS: Record<string, LucideIcon> = {
  airtime: Phone, bulk_airtime: Phone, data: Wifi, bulk_data: Wifi, cable: Tv, electricity: Zap, exam: BookOpen,
  savings: PiggyBank, ajo_contribution: Repeat, ajo_payout: Repeat, esim: Globe,
  wallet_fund: Wallet, withdrawal: Landmark, cashback: Coins, referral_bonus: Gift, signup_bonus: Gift,
  refund: Undo2, commission: Coins,
  wallet_transfer_debit: ArrowUpRight, wallet_transfer_credit: ArrowDownLeft,
};

export function TransactionItem({ tx }: { tx: Transaction }) {
  const isCredit = tx.direction === 'credit';
  const theme = themeForTransaction(tx.type);
  const Icon = ICONS[tx.type] ?? (isCredit ? ArrowDownLeft : ArrowUpRight);
  const statusStyles = {
    success: 'text-green-600 bg-green-50 dark:bg-green-500/10',
    failed: 'text-red-500 bg-red-50 dark:bg-red-500/10',
    pending: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10',
    reversed: 'text-ink-muted bg-surface-2',
  };

  return (
    <div className="flex items-center gap-3 py-3 px-2 -mx-2 rounded-2xl border-b border-line last:border-0 hover:bg-surface-2 transition-colors">
      <div className={cn(
        'w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 text-white bg-gradient-to-br shadow-md',
        theme.gradient, theme.shadow,
      )}>
        <Icon size={19} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-ink truncate">{txTypeLabel[tx.type] ?? tx.type}</p>
        <p className="text-xs text-ink-muted truncate">{formatDate(tx.createdAt)}</p>
      </div>
      <div className="text-right flex-shrink-0">
        <p className={cn('text-sm font-extrabold', isCredit ? 'text-green-600' : 'text-ink')}>
          {isCredit ? '+' : '-'}{formatNGN(tx.amount)}
        </p>
        <span className={cn('inline-block mt-0.5 text-[10px] font-semibold capitalize px-2 py-0.5 rounded-full', statusStyles[tx.status])}>{tx.status}</span>
      </div>
    </div>
  );
}
