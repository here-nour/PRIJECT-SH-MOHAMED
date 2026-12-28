import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ExternalLink, Moon, RotateCcw, Sun, Sunrise } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import {
  ADHKAR_SOURCES,
  EVENING_ADHKAR,
  MORNING_ADHKAR,
  SLEEP_ADHKAR,
  TASBEEH_PHRASES,
  type DhikrItem,
} from '../data/adhkar';

type PageTab = 'morning' | 'evening' | 'sleep' | 'tasbeeh';

function SubhaTabIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="1.4" />
      <circle cx="16.5" cy="7" r="1.4" />
      <circle cx="18.2" cy="11.5" r="1.4" />
      <circle cx="16" cy="15.8" r="1.4" />
      <circle cx="12" cy="17.5" r="1.4" />
      <circle cx="8" cy="15.8" r="1.4" />
      <circle cx="5.8" cy="11.5" r="1.4" />
      <circle cx="7.5" cy="7" r="1.4" />
      <path d="M12 19v2.5" />
    </svg>
  );
}

const TABS: { id: PageTab; label: string; icon: typeof Sunrise | typeof SubhaTabIcon }[] = [
  { id: 'morning', label: 'أذكار الصباح', icon: Sunrise },
  { id: 'evening', label: 'أذكار المساء', icon: Moon },
  { id: 'sleep', label: 'أذكار النوم', icon: Sun },
  { id: 'tasbeeh', label: 'السبحة', icon: SubhaTabIcon },
];

function getDefaultTab(): PageTab {
  const h = new Date().getHours();
  if (h >= 3 && h < 13) return 'morning';
  if (h >= 13 && h < 20) return 'evening';
  return 'sleep';
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function getProgressStorageKey(tab: Exclude<PageTab, 'tasbeeh'>): string {
  return `mohamedgazia-adhkar-${tab}-${getTodayKey()}`;
}

function readProgress(tab: Exclude<PageTab, 'tasbeeh'>): Record<string, number> {
  try {
    const raw = localStorage.getItem(getProgressStorageKey(tab));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeProgress(tab: Exclude<PageTab, 'tasbeeh'>, map: Record<string, number>): void {
  try {
    localStorage.setItem(getProgressStorageKey(tab), JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function AdhkarPage() {
  const { settings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get('tab') as PageTab | null;
  const initialTab: PageTab =
    queryTab && ['morning', 'evening', 'sleep', 'tasbeeh'].includes(queryTab)
      ? queryTab
      : getDefaultTab();

  const [tab, setTab] = useState<PageTab>(initialTab);
  const [progress, setProgress] = useState<Record<string, number>>(() =>
    initialTab === 'tasbeeh' ? {} : readProgress(initialTab),
  );

  // Tasbeeh state
  const [phrase, setPhrase] = useState<string>(TASBEEH_PHRASES[0]);
  const [tasbeehTarget, setTasbeehTarget] = useState<number>(33); // 0 = open
  const [tasbeehCount, setTasbeehCount] = useState<number>(0);

  useSeoMeta({
    title: `الأذكار والسبحة — ${settings.siteName}`,
    description:
      'أذكار الصباح والمساء والنوم المأثورة من الإسلام سؤال وجواب وإسلام ويب، مع عدّاد هادئ لكل ذكر وسبحة إلكترونية بسيطة.',
    canonicalPath: '/adhkar',
  });

  useEffect(() => {
    if (queryTab && ['morning', 'evening', 'sleep', 'tasbeeh'].includes(queryTab)) {
      setTab(queryTab);
    }
  }, [queryTab]);

  useEffect(() => {
    if (tab !== 'tasbeeh') {
      setProgress(readProgress(tab));
    }
  }, [tab]);

  const items: DhikrItem[] = useMemo(() => {
    if (tab === 'morning') return MORNING_ADHKAR;
    if (tab === 'evening') return EVENING_ADHKAR;
    if (tab === 'sleep') return SLEEP_ADHKAR;
    return [];
  }, [tab]);

  const completedCount = useMemo(() => {
    return items.filter((item) => (progress[item.id] ?? 0) >= item.count).length;
  }, [items, progress]);

  const selectTab = (next: PageTab) => {
    setTab(next);
    setSearchParams(next === 'morning' ? {} : { tab: next }, { replace: true });
  };

  const handleIncrement = (item: DhikrItem) => {
    if (tab === 'tasbeeh') return;
    const current = progress[item.id] ?? 0;
    if (current >= item.count) return;
    const updated = { ...progress, [item.id]: current + 1 };
    setProgress(updated);
    writeProgress(tab, updated);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(10);
    }
  };

  const handleResetItem = (itemId: string) => {
    if (tab === 'tasbeeh') return;
    const updated = { ...progress };
    delete updated[itemId];
    setProgress(updated);
    writeProgress(tab, updated);
  };

  const handleResetAll = () => {
    if (tab === 'tasbeeh') return;
    setProgress({});
    writeProgress(tab, {});
  };

  const handleTasbeehTap = () => {
    setTasbeehCount((c) => {
      const next = c + 1;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(tasbeehTarget > 0 && next % tasbeehTarget === 0 ? 35 : 10);
      }
      return next;
    });
  };

  const percent = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;
  const activeSources =
    tab === 'sleep' ? ADHKAR_SOURCES.sleep : ADHKAR_SOURCES.morningEvening;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Header */}
      <header className="text-center">
        <p className="text-xs font-bold text-[#935649]">حصن المسلم اليومي</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#11241B] sm:text-4xl">
          الأذكار والسبحة
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#526058]">
          اضغط على كل ذكر لحساب التكرار تلقائيًا في متصفحك — أذكار الصباح والمساء والنوم مجمّعة من
          مصادرها الموثقة المذكورة أسفل الصفحة.
        </p>
      </header>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="أقسام الأذكار"
        className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(id)}
              className={`flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all active:scale-[0.98] ${
                active
                  ? 'border-[#11241B] bg-[#11241B] text-[#FCF1E5] shadow-sm'
                  : 'border-[#E5E0D6] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#C8AA76]' : 'text-[#587863]'}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Adhkar List */}
      {tab !== 'tasbeeh' ? (
        <div className="mt-6">
          {/* Progress Bar */}
          <div className="mb-5 rounded-xl border border-[#E5E0D6] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#11241B] tabular-nums">
                أنجزت {completedCount} من {items.length} ({percent}%)
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1 font-semibold text-[#526058] transition-colors hover:text-[#11241B]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>إعادة العدّ</span>
                </button>
              )}
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F2EFE9]">
              <div
                className="h-full rounded-full bg-[#355442] transition-all duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          <div className="space-y-4">
            {items.map((item) => {
              const current = progress[item.id] ?? 0;
              const remaining = Math.max(0, item.count - current);
              const done = remaining === 0;
              return (
                <article
                  key={item.id}
                  className={`select-none overflow-hidden rounded-2xl border transition-all duration-200 ${
                    done
                      ? 'border-[#355442]/35 bg-[#355442]/10'
                      : 'border-[#E5E0D6] bg-white hover:border-[#355442]/45'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleIncrement(item)}
                    aria-label={`${item.title || 'ذكر'} — ${done ? 'تم الإنجاز' : `${current} من ${item.count}`}`}
                    className={`block w-full p-5 pb-4 text-right transition-transform duration-150 focus-visible:outline-offset-[-3px] ${
                      done ? 'cursor-default' : 'cursor-pointer active:scale-[0.995]'
                    }`}
                  >
                    {item.title && (
                      <h2 className="mb-2 text-sm font-bold text-[#935649]">{item.title}</h2>
                    )}

                    <p className="whitespace-pre-line font-display text-xl leading-[2.05] text-[#11241B] sm:text-2xl">
                      {item.text}
                    </p>

                    {item.benefit && (
                      <p className="mt-3 text-xs leading-relaxed text-[#526058]">{item.benefit}</p>
                    )}
                  </button>

                  <div className="mx-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D6] pb-4 pt-3">
                    <button
                      type="button"
                      onClick={() => handleIncrement(item)}
                      disabled={done}
                      className="flex items-center gap-2 text-right disabled:cursor-default"
                    >
                      <span
                        className={`inline-flex h-8 min-w-[74px] items-center justify-center gap-1 rounded-lg px-3 text-xs font-bold tabular-nums ${
                          done
                            ? 'bg-[#355442] text-[#FCF1E5]'
                            : 'bg-[#11241B] text-[#C8AA76]'
                        }`}
                      >
                        {done ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>تم</span>
                          </>
                        ) : (
                          <span>
                            {current} / {item.count}
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-[#717D76]">{item.countLabel}</span>
                    </button>

                    <div className="flex items-center gap-3">
                      {current > 0 && (
                        <button
                          type="button"
                          onClick={() => handleResetItem(item.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#717D76] transition-colors hover:text-[#11241B]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>إعادة</span>
                        </button>
                      )}
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#587863] hover:underline"
                      >
                        <span>المصدر</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Sources Box */}
          <section className="mt-8 rounded-2xl border border-[#E5E0D6] bg-[#FAF8F4] p-5">
            <h2 className="text-xs font-bold text-[#11241B]">المصادر المعتمدة في هذا القسم</h2>
            <ul className="mt-2.5 space-y-2">
              {activeSources.map((src) => (
                <li key={src.url}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#355442] hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span>{src.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : (
        /* Quiet Tasbeeh Counter */
        <section className="mt-6 rounded-2xl border border-[#E5E0D6] bg-white p-6 text-center sm:p-10">
          <div className="flex flex-wrap justify-center gap-2">
            {TASBEEH_PHRASES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setPhrase(item);
                  setTasbeehCount(0);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  phrase === item
                    ? 'border-[#11241B] bg-[#11241B] text-[#FCF1E5]'
                    : 'border-[#E5E0D6] bg-[#FAF8F4] text-[#526058] hover:border-[#355442]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <p className="mt-7 font-display text-3xl font-bold text-[#11241B] sm:text-4xl">
            {phrase}
          </p>

          <button
            type="button"
            onClick={handleTasbeehTap}
            aria-label="اضغط للتسبيح"
            className="mx-auto mt-8 flex h-44 w-44 flex-col items-center justify-center rounded-full border-4 border-[#C8AA76]/60 bg-[#11241B] text-[#FCF1E5] shadow-xl transition-transform duration-100 active:scale-95"
          >
            <span className="font-mono text-5xl font-bold text-[#C8AA76] tabular-nums">
              {tasbeehCount}
            </span>
            <span className="mt-1.5 text-xs text-[#FCF1E5]/75">
              {tasbeehTarget > 0 ? `الهدف: ${tasbeehTarget}` : 'اضغط للتسبيح'}
            </span>
          </button>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            {[
              { value: 33, label: '33' },
              { value: 100, label: '100' },
              { value: 0, label: 'مفتوح' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setTasbeehTarget(opt.value);
                  setTasbeehCount(0);
                }}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                  tasbeehTarget === opt.value
                    ? 'border-[#355442] bg-[#355442]/15 text-[#11241B]'
                    : 'border-[#E5E0D6] bg-white text-[#526058] hover:border-[#355442]'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setTasbeehCount(0)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-semibold text-[#526058] transition-colors hover:border-[#355442] hover:text-[#11241B]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>تصفير</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
