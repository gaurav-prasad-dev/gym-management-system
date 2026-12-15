import React from 'react';
import { Activity } from 'lucide-react';

export interface ActivityTimelineItem {
  id: string;
  title: string;
  detail?: string;
  date?: string | null;
  group?: string;
  icon: React.ReactNode;
  tone?: string;
}

interface ActivityTimelineProps {
  items: ActivityTimelineItem[];
  title?: string;
  emptyLabel?: string;
  compact?: boolean;
}

function parseDateValue(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatGroupDate(value?: string | null): string {
  const d = parseDateValue(value);
  if (!d) return 'Earlier';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatActivityTimestamp(value?: string | null): string {
  const d = parseDateValue(value);
  if (!d) return '—';
  const datePart = d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({
  items,
  title = 'Activity',
  emptyLabel = 'No activity yet.',
  compact = true,
}) => {
  const sortedItems = [...items].sort((a, b) => {
    const ta = parseDateValue(a.date)?.getTime() ?? 0;
    const tb = parseDateValue(b.date)?.getTime() ?? 0;
    return tb - ta;
  });

  const grouped = sortedItems.reduce<Record<string, ActivityTimelineItem[]>>((acc, item) => {
    const key = item.group || formatGroupDate(item.date);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`${
              compact ? 'h-8 w-8' : 'h-9 w-9'
            } inline-flex items-center justify-center rounded-lg border border-sky-100 bg-sky-50 text-sky-700`}
          >
            <Activity className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          </span>
          <h2
            className={`${
              compact ? 'text-[15px]' : 'text-[18px]'
            } font-bold text-slate-950`}
          >
            {title}
          </h2>
        </div>

        {items.length > 0 && (
          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold tabular-nums">
            {items.length} {items.length === 1 ? 'Event' : 'Events'}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="mt-6 text-[13px] font-medium text-slate-500">{emptyLabel}</p>
      ) : (
        <div className={compact ? 'mt-4 space-y-4' : 'mt-6 space-y-5'}>
          {Object.entries(grouped).map(([dateLabel, groupItems]) => (
            <div key={dateLabel}>
              <div
                className={`${
                  compact ? 'mb-3 text-[10px]' : 'mb-3 text-[11px]'
                } font-bold uppercase tracking-[0.22em] text-slate-500`}
              >
                {dateLabel}
              </div>

              <div className={compact ? 'space-y-3.5' : 'space-y-4'}>
                {groupItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`relative grid ${
                      compact
                        ? 'gap-3 sm:grid-cols-[24px_1fr_170px]'
                        : 'gap-4 sm:grid-cols-[28px_1fr_180px]'
                    }`}
                  >
                    {idx < groupItems.length - 1 && (
                      <span
                        className={`${
                          compact
                            ? 'left-[11px] top-6 h-[calc(100%+10px)]'
                            : 'left-[13px] top-7 h-[calc(100%+12px)]'
                        } absolute w-px bg-slate-200`}
                      />
                    )}

                    <span
                      className={`${
                        compact ? 'h-6 w-6' : 'h-7 w-7'
                      } relative z-10 flex items-center justify-center rounded-full text-white shrink-0 ${
                        item.tone || 'bg-slate-900'
                      }`}
                    >
                      {item.icon}
                    </span>

                    <div className="min-w-0">
                      <div
                        className={`${
                          compact ? 'text-[12px]' : 'text-[15px]'
                        } font-semibold text-slate-950`}
                      >
                        {item.title}
                      </div>
                      {item.detail ? (
                        <div
                          className={`mt-1 ${
                            compact ? 'text-[11px]' : 'text-[13px]'
                          } font-medium text-slate-600 break-words`}
                        >
                          {item.detail}
                        </div>
                      ) : null}
                    </div>

                    <div
                      className={`sm:text-right ${
                        compact ? 'text-[10px]' : 'text-[12px]'
                      } font-semibold text-slate-500 tabular-nums`}
                    >
                      {formatActivityTimestamp(item.date)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
