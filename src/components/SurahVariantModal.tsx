import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, FolderDown, Pause, Play, X } from 'lucide-react';
import {
  formatAudioSize,
  formatSurahDuration,
  resolveSurahVariant,
  type QuranRecitationVariant,
  type QuranSurah,
  type RecitationVariantId,
} from '../data/quranSurahs';
import { formatPlaybackTime } from '../lib/playbackStorage';
import { BrandLogo } from './BrandLogo';

import { QURAN_UNDER_REVISION, QURAN_UNDER_REVISION_LABEL } from '../config/defaults';
import { trackSurahDownload } from '../services/analyticsService';

export function triggerSurahDownload(
  surah: Pick<QuranSurah, 'downloadUrl' | 'fileName'> &
    Partial<Pick<QuranSurah, 'number' | 'name'>>,
  opts?: { skipTracking?: boolean },
) {
  if (QURAN_UNDER_REVISION) return;
  if (!opts?.skipTracking && typeof surah.number === 'number') {
    trackSurahDownload({
      number: surah.number,
      name: surah.name || `سورة رقم ${surah.number}`,
    });
  }
  const clickAnchor = (href: string, revokeAfter = false) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = surah.fileName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (revokeAfter) {
      window.setTimeout(() => URL.revokeObjectURL(href), 60_000);
    }
  };

  if (surah.downloadUrl.startsWith('/assets/quran/')) {
    void fetch(surah.downloadUrl, { credentials: 'include' })
      .then(async (res) => {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || !ct.includes('audio')) {
          throw new Error('Unexpected response type');
        }
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        clickAnchor(blobUrl, true);
      })
      .catch(() => {
        clickAnchor(surah.downloadUrl, false);
      });
    return;
  }

  clickAnchor(surah.downloadUrl, false);
}

export function triggerBothVariantsDownload(surah: QuranSurah) {
  if (QURAN_UNDER_REVISION) return;
  if (!surah.variants || surah.variants.length === 0) {
    triggerSurahDownload(surah);
    return;
  }
  trackSurahDownload(surah);
  surah.variants.forEach((variant, idx) => {
    const resolved = resolveSurahVariant(surah, variant.id);
    if (idx === 0) {
      triggerSurahDownload(resolved, { skipTracking: true });
    } else {
      window.setTimeout(() => triggerSurahDownload(resolved, { skipTracking: true }), idx * 1400);
    }
  });
}

interface SurahVariantModalProps {
  surah: QuranSurah | null;
  mode: 'play' | 'download';
  activeVariantId?: RecitationVariantId | null;
  isPlayingCurrent?: boolean;
  getSavedTime?: (num: number, variantId: RecitationVariantId) => number;
  onSelectPlay: (resolved: QuranSurah) => void;
  onDownloadSingle: (resolved: QuranSurah) => void;
  onDownloadBoth: (surah: QuranSurah) => void;
  onClose: () => void;
}

export function SurahVariantModal({
  surah,
  mode,
  activeVariantId,
  isPlayingCurrent = false,
  getSavedTime,
  onSelectPlay,
  onDownloadSingle,
  onDownloadBoth,
  onClose,
}: SurahVariantModalProps) {
  useEffect(() => {
    if (!surah) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [surah, onClose]);

  if (QURAN_UNDER_REVISION || !surah || !surah.variants || surah.variants.length === 0) {
    return null;
  }

  const totalBothBytes = surah.variants.reduce((sum, v) => sum + v.sizeBytes, 0);

  const handleChoose = (variant: QuranRecitationVariant) => {
    const resolved = resolveSurahVariant(surah, variant.id);
    if (mode === 'play') {
      onSelectPlay(resolved);
    } else {
      onDownloadSingle(resolved);
    }
    onClose();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="surah-variant-modal-title"
      className="fixed inset-0 z-[95] flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="إغلاق النافذة"
        onClick={onClose}
        className="absolute inset-0 bg-[#0C1A13]/65 backdrop-blur-[2px]"
      />

      <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E5E0D6] bg-white shadow-2xl">
        {/* Header band */}
        <div className="relative flex items-center gap-3.5 border-b border-[#234334] bg-gradient-to-br from-[#1B3A2C] via-[#11241B] to-[#0A1610] px-5 py-4 text-[#FCF1E5]">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#C8AA76]/40 bg-[#11241B]/70 p-1.5">
            <BrandLogo onDark className="w-9" alt={surah.name} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-[#C8AA76]">
              {mode === 'play' ? 'اختر نسخة التلاوة للاستماع' : 'اختر النسخة المطلوب تحميلها'}
            </p>
            <h2
              id="surah-variant-modal-title"
              className="mt-0.5 truncate font-display text-2xl font-bold leading-tight text-[#FCF1E5]"
            >
              {surah.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#FCF1E5]/20 text-[#FCF1E5]/80 transition-colors hover:border-[#FCF1E5]/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Options */}
        <div className="space-y-3 p-5">
          {surah.variants.map((variant) => {
            const isActiveVariant = activeVariantId === variant.id;
            const isPlayingThis = isActiveVariant && isPlayingCurrent && mode === 'play';
            const savedSec =
              mode === 'play' && getSavedTime ? getSavedTime(surah.number, variant.id) : 0;
            const hasResume =
              !isActiveVariant &&
              savedSec >= 5 &&
              (variant.durationSeconds <= 0 || savedSec < variant.durationSeconds - 5);

            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => handleChoose(variant)}
                className={`group flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-right transition-all duration-200 active:scale-[0.99] ${
                  isActiveVariant && mode === 'play'
                    ? 'border-[#355442] bg-[#355442]/[0.07] ring-1 ring-[#355442]/30'
                    : 'border-[#E5E0D6] bg-[#FAF8F4] hover:border-[#355442] hover:bg-white'
                }`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-sm transition-colors ${
                    isPlayingThis
                      ? 'bg-[#355442] text-[#FCF1E5]'
                      : mode === 'play'
                        ? 'bg-[#11241B] text-[#FCF1E5] group-hover:bg-[#355442]'
                        : 'border border-[#D4CCC0] bg-white text-[#355442] group-hover:border-[#355442] group-hover:bg-[#355442] group-hover:text-[#FCF1E5]'
                  }`}
                >
                  {mode === 'play' ? (
                    isPlayingThis ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 -translate-x-0.5 fill-current" />
                    )
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-xl font-bold text-[#11241B]">
                      {variant.label}
                    </span>
                    {isActiveVariant && mode === 'play' && (
                      <span className="text-[11px] font-bold text-[#355442]">
                        {isPlayingCurrent ? '· يعمل الآن' : '· متوقف'}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#526058] tabular-nums">
                    <span dir="ltr" className="font-semibold text-[#355442]">
                      {formatSurahDuration(variant.durationSeconds)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatAudioSize(variant.sizeBytes)}</span>
                    {hasResume && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#7A5B21]">
                          متابعة من {formatPlaybackTime(savedSec)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {mode === 'download' && (
            QURAN_UNDER_REVISION ? (
              <p className="mt-1 rounded-xl border border-[#C8AA76]/55 bg-[#FDF6E7] px-4 py-3 text-center text-xs font-bold text-[#6E4F16]">
                التحميل متوقف مؤقتًا — {QURAN_UNDER_REVISION_LABEL}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onDownloadBoth(surah);
                  onClose();
                }}
                className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#11241B] px-4 text-sm font-bold text-[#FCF1E5] transition-colors hover:bg-[#173024] active:scale-[0.99]"
              >
                <FolderDown className="h-4 w-4 text-[#C8AA76]" />
                <span>تحميل النسختين معًا</span>
                <span className="text-xs font-medium text-[#C8AA76] tabular-nums">
                  ({formatAudioSize(totalBothBytes)})
                </span>
              </button>
            )
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
