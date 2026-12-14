import React from 'react';

export type StatusVariant =
  | 'active'
  | 'inactive'
  | 'frozen'
  | 'expired'
  | 'upcoming'
  | 'none'
  | 'archived'
  | 'pending'
  | 'booked'
  | 'refunded'
  | 'converted'
  | 'paid'
  | 'successful'
  | 'completed'
  | 'partially_paid'
  | 'issued'
  | 'overdue'
  | 'failed'
  | 'cancelled'
  | 'void';

interface StatusBadgeProps {
  status: string;
  variant?: StatusVariant;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, variant, className = '' }) => {
  const normalized = (variant || status || '').toLowerCase();

  let dotColor = 'bg-emerald-500';
  let textColor = 'text-emerald-700';
  let bgColor = 'bg-emerald-50/80 border-emerald-200/60';

  if (
    normalized === 'active' ||
    normalized === 'converted' ||
    normalized === 'paid' ||
    normalized === 'successful' ||
    normalized === 'completed'
  ) {
    dotColor = 'bg-emerald-500';
    textColor = 'text-emerald-700';
    bgColor = 'bg-emerald-50/80 border-emerald-200/60';
  } else if (
    normalized === 'inactive' ||
    normalized === 'pending' ||
    normalized === 'partially_paid'
  ) {
    dotColor = 'bg-amber-500';
    textColor = 'text-amber-700';
    bgColor = 'bg-amber-50/80 border-amber-200/60';
  } else if (
    normalized === 'archived' ||
    normalized === 'expired' ||
    normalized === 'refunded' ||
    normalized === 'overdue' ||
    normalized === 'failed' ||
    normalized === 'cancelled' ||
    normalized === 'void'
  ) {
    dotColor = 'bg-rose-500';
    textColor = 'text-rose-700';
    bgColor = 'bg-rose-50/80 border-rose-200/60';
  } else if (
    normalized === 'frozen' ||
    normalized === 'upcoming' ||
    normalized === 'booked' ||
    normalized === 'issued'
  ) {
    dotColor = 'bg-sky-500';
    textColor = 'text-sky-700';
    bgColor = 'bg-sky-50/80 border-sky-200/60';
  } else if (normalized === 'none') {
    dotColor = 'bg-slate-400';
    textColor = 'text-slate-600';
    bgColor = 'bg-slate-100/80 border-slate-200/80';
  }

  const label = status.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border shadow-xs ${bgColor} ${textColor} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{label}</span>
    </span>
  );
};
