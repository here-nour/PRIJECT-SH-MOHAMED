import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calendar, Droplets, Moon, Sun, Sunrise, X } from 'lucide-react';
import { hasReminderModal } from '../data/reminderDetails';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { getActiveReminders, type DailyReminderId } from '../lib/prayerTimes';
import { useReminderModal } from './ReminderModalContext';

const DISMISS_KEY = 'mohamedgazia-dismissed-reminders';

function readDismissed(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveDismissed(keys: string[]): void {
  try {
    sessionStorage.setItem(DISMISS_KEY, JSON.stringify(keys));
  } catch {
    // ignore storage restrictions
  }
}

function ReminderIcon({ id }: { id: DailyReminderId }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-[#7A5B21]';
  switch (id) {
    case 'morning-adhkar':
      return <Sunrise className={cls} />;
    case 'duha':
      return <Sun className={cls} />;
    case 'evening-adhkar':
    case 'qiyam':
      return <Moon className={cls} />;
    case 'kahf':
      return <BookOpen className={cls} />;
    case 'friday-ghusl':
      return <Droplets className={cls} />;
    case 'fasting-mon':
    case 'fasting-thu':
    case 'fasting-white-days':
    case 'fasting-arafah':
    case 'arafah-day':
    case 'fasting-tasua':
    case 'fasting-ashura':
    case 'eid':
    case 'friday-sunnah':
    case 'friday-hour':
      return <Calendar className={cls} />;
  }
}

/**
 * Calm, dismissible reminder card rendered beneath the sticky header whenever
 * a daily or weekly worship reminder window is active, styled to match the
 * reminders box inside the Prayer Times popover.
 */
export function DailyRemindersBar() {
  const { data, now } = usePrayerTimes();
  const { openReminder } = useReminderModal();
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed());

  const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

  const visibleReminders = useMemo(() => {
    if (!data?.timings) return [];
    const active = getActiveReminders(data.timings, now);
    return active.filter((r) => !dismissed.includes(`${dateKey}:${r.id}`));
  }, [data, now, dismissed, dateKey]);

  if (visibleReminders.length === 0) return null;

  const dismissAllVisible = () => {
    const next = Array.from(
      new Set([...dismissed, ...visibleReminders.map((r) => `${dateKey}:${r.id}`)]),
    );
    setDismissed(next);
    saveDismissed(next);
  };

  return (
    <div
      role="region"
      aria-label="تذكيرات الآن"
      className="mx-auto w-full max-w-7xl px-3 pt-3 sm:px-6 lg:px-8"
    >
      <div className="space-y-1.5 rounded-xl border border-[#C8AA76]/40 bg-[#C8AA76]/12 px-3.5 py-2.5 text-[#11241B]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-[#7A5B21]">تذكيرات الآن</p>
          <button
            type="button"
            onClick={dismissAllVisible}
            aria-label="إخفاء التذكير مؤقتًا"
            title="إخفاء"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#7A5B21]/80 transition-colors hover:bg-[#C8AA76]/20 hover:text-[#11241B]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-1.5">
          {visibleReminders.map((item) => {
            const opensModal = hasReminderModal(item.id);
            const isInteractive = opensModal || Boolean(item.href);

            const content = (
              <>
                <ReminderIcon id={item.id} />
                <span className="min-w-0">
                  <span
                    className={`font-semibold text-[#11241B] ${
                      isInteractive ? 'underline decoration-[#C8AA76]/70 underline-offset-4' : ''
                    }`}
                  >
                    {item.title}
                  </span>
                  {item.untilLabel && (
                    <span className="mr-1.5 text-[11px] text-[#526058] tabular-nums">
                      — {item.untilLabel}
                    </span>
                  )}
                  <span className="mr-1.5 hidden text-[11px] text-[#526058] md:inline">
                    · {item.note}
                  </span>
                </span>
              </>
            );

            if (opensModal) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openReminder(item.id)}
                  className="flex min-h-[34px] w-full touch-manipulation items-start gap-1.5 py-0.5 text-right text-xs transition-opacity hover:opacity-80 sm:min-h-[28px] sm:items-center"
                >
                  {content}
                </button>
              );
            }

            if (item.href) {
              return (
                <Link
                  key={item.id}
                  to={item.href}
                  className="flex min-h-[34px] touch-manipulation items-start gap-1.5 py-0.5 text-xs transition-opacity hover:opacity-80 sm:min-h-[28px] sm:items-center"
                >
                  {content}
                </Link>
              );
            }

            return (
              <div
                key={item.id}
                className="flex items-start gap-1.5 text-xs sm:items-center"
              >
                {content}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
