import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookMarked, BookOpen, ExternalLink, X } from 'lucide-react';
import type { ReminderDetailContent } from '../data/reminderDetails';
import type { DailyReminderId } from '../lib/prayerTimes';

interface ReminderInfoModalProps {
  detail: ReminderDetailContent | null;
  onClose: () => void;
  onSelectReminder?: (id: DailyReminderId) => void;
}

export function ReminderInfoModal({ detail, onClose, onSelectReminder }: ReminderInfoModalProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!detail) return;
    bodyRef.current?.scrollTo({ top: 0 });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [detail, onClose]);

  if (!detail || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={detail.title}
    >
      <button
        type="button"
        aria-label="إغلاق التذكير"
        onClick={onClose}
        className="backdrop-enter absolute inset-0 bg-[#0C1A13]/55 backdrop-blur-[3px]"
      />

      <div className="drawer-enter relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[#DFD5C3] bg-[#FAF6EE] text-[#11241B] shadow-2xl sm:max-w-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#234334] bg-[#11241B] px-5 py-4 text-[#FCF1E5]">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#C8AA76]">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{detail.badge}</span>
            </p>
            <h2 className="mt-1 font-display text-xl font-bold leading-snug sm:text-2xl">
              {detail.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#FCF1E5]/75">{detail.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-lg text-[#FCF1E5]/75 transition-colors hover:bg-[#1A3528] hover:text-[#FCF1E5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div
          ref={bodyRef}
          className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-5"
        >
          {detail.hadiths.length > 0 && (
            <div className="space-y-3">
              {detail.hadiths.map((hadith, idx) => (
                <article
                  key={idx}
                  className="rounded-xl border border-[#C8AA76]/40 bg-[#C8AA76]/12 px-4 py-3.5"
                >
                  <p className="font-display text-base leading-[1.95] text-[#11241B] sm:text-lg">
                    {hadith.text}
                  </p>
                  <p className="mt-2 border-t border-[#C8AA76]/30 pt-2 text-[11px] font-medium text-[#526058]">
                    {hadith.meta}
                  </p>
                </article>
              ))}
            </div>
          )}

          {detail.highlights && detail.highlights.length > 0 && (
            <div className="rounded-xl border border-[#E5DDD0] bg-white px-4 py-3.5">
              {detail.highlightsTitle && (
                <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#7A5B21]">
                  <BookMarked className="h-3.5 w-3.5" />
                  <span>{detail.highlightsTitle}</span>
                </h3>
              )}
              <ul className="space-y-2 text-sm leading-relaxed text-[#2C3A33]">
                {detail.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C8AA76]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {detail.relatedReminder && onSelectReminder && (
            <button
              type="button"
              onClick={() => onSelectReminder(detail.relatedReminder!.id)}
              className="flex min-h-[44px] w-full touch-manipulation items-center justify-between gap-2 rounded-xl border border-[#C8AA76]/50 bg-[#C8AA76]/15 px-4 py-3 text-right text-xs font-bold text-[#11241B] transition-colors hover:bg-[#C8AA76]/25"
            >
              <span>{detail.relatedReminder.label}</span>
              <ArrowLeft className="h-4 w-4 shrink-0 text-[#7A5B21]" />
            </button>
          )}

          {detail.sections && detail.sections.length > 0 && (
            <div className="space-y-4">
              {detail.sections.map((section, sIdx) => (
                <section
                  key={sIdx}
                  className="space-y-3 rounded-xl border border-[#E5DDD0] bg-white p-4"
                >
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#11241B]">
                    <BookMarked className="h-4 w-4 shrink-0 text-[#7A5B21]" />
                    <span>{section.title}</span>
                  </h3>

                  <ul className="space-y-2 text-sm leading-relaxed text-[#2C3A33]">
                    {section.points.map((point, pIdx) => (
                      <li key={pIdx} className="flex items-start gap-2">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C8AA76]"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  {section.sources.length > 0 && (
                    <div className="space-y-1.5 border-t border-[#E5DDD0] pt-3">
                      <p className="text-[11px] font-bold text-[#7A5B21]">المصادر والفتاوى</p>
                      <ul className="space-y-1.5">
                        {section.sources.map((src) => (
                          <li key={`${sIdx}-${src.url}`}>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-[42px] touch-manipulation items-center justify-between gap-3 rounded-lg border border-[#DFD5C3] bg-[#FAF6EE] px-3 py-2 text-xs transition-colors hover:border-[#355442] hover:bg-[#F5F1E8]"
                            >
                              <div className="min-w-0">
                                <span className="block font-semibold leading-snug text-[#11241B] sm:truncate">
                                  {src.label}
                                </span>
                                <span className="text-[11px] text-[#7A5B21]">{src.site}</span>
                              </div>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#526058]" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}

          {detail.sources.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#7A5B21]">المصادر والفتاوى الموثوقة</h3>
              <ul className="space-y-1.5">
                {detail.sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] touch-manipulation items-center justify-between gap-3 rounded-xl border border-[#DFD5C3] bg-white px-3.5 py-2.5 text-xs transition-colors hover:border-[#355442] hover:bg-[#F5F1E8]"
                    >
                      <div className="min-w-0">
                        <span className="block font-semibold leading-snug text-[#11241B] sm:truncate">
                          {src.label}
                        </span>
                        <span className="text-[11px] text-[#7A5B21]">{src.site}</span>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#526058]" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
