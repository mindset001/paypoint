'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Phone, Wifi, Tv, Zap, BookOpen, PiggyBank, PhoneForwarded, Layers, Repeat, Globe, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { serviceTheme, neutralTheme } from '@/lib/theme';

const icons: Record<string, LucideIcon> = {
  phone: Phone,
  wifi: Wifi,
  tv: Tv,
  zap: Zap,
  book: BookOpen,
  piggyBank: PiggyBank,
  phoneForwarded: PhoneForwarded,
  layers: Layers,
  repeat: Repeat,
  globe: Globe,
};


interface ServiceCardProps {
  id: string;
  name: string;
  icon: string;
  comingSoon?: boolean;
}

export function ServiceCard({ id, name, icon, comingSoon }: ServiceCardProps) {
  const Icon = icons[icon] ?? Phone;
  const theme = serviceTheme[id] ?? neutralTheme;
  const content = (
    <>
      <div className={cn(
        'w-14 h-14 rounded-2xl flex items-center justify-center',
        comingSoon ? 'bg-surface-2 text-ink-muted/60' : `bg-gradient-to-br ${theme.gradient} text-white shadow-lg ${theme.shadow}`,
      )}>
        <Icon size={24} />
      </div>
      <span className={cn('text-xs font-semibold text-center leading-tight', comingSoon ? 'text-ink-muted/60' : 'text-ink')}>{name}</span>
      {comingSoon && (
        <span className="text-[9px] font-bold uppercase tracking-wide text-amber-600 bg-amber-50 dark:bg-amber-500/10 px-1.5 py-0.5 rounded-full -mt-1">
          Soon
        </span>
      )}
    </>
  );

  if (comingSoon) {
    return (
      <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-surface shadow-sm opacity-70 cursor-not-allowed">
        {content}
      </div>
    );
  }

  return (
    <motion.div
      whileHover={{ y: -4, rotateX: -6, scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 300, damping: 18 }}
      style={{ perspective: 400 }}
    >
      <Link
        href={`/${id}`}
        className={cn(
          'flex flex-col items-center gap-2 p-3 rounded-3xl bg-surface shadow-soft transition-shadow duration-200',
          'hover:shadow-card',
        )}
      >
        {content}
      </Link>
    </motion.div>
  );
}
