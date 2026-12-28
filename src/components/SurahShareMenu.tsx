import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { SocialIcon } from './SocialIcons';
import type { QuranSurah } from '../data/quranSurahs';

interface SurahShareMenuProps {
  surah: QuranSurah;
  sheikhName: string;
  compact?: boolean;
}

export function SurahShareMenu({ surah, sheikhName, compact = true }: SurahShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const variantQuery = surah.variantId ? `&variant=${surah.variantId}` : '';
  const displayName = surah.variantLabel ? `${surah.name} (${surah.variantLabel})` : surah.name;
  const shareUrl = `${origin}/quran?surah=${surah.number}${variantQuery}`;
  const shareText = `استمع إلى ${displayName} بصوت ${sheikhName}\n${shareUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(
    `استمع إلى ${displayName} بصوت ${sheikhName}`,
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for older browsers
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`مشاركة ${surah.name}`}
        title={`مشاركة ${surah.name}`}
        className={
          compact
            ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] transition-colors hover:border-[#355442] hover:text-[#11241B]'
            : 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#11241B] transition-colors hover:border-[#355442]'
        }
      >
        <Share2 className="h-3.5 w-3.5 text-[#355442]" />
        {!compact && <span>مشاركة</span>}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-30 mb-2 w-44 overflow-hidden rounded-xl border border-[#E5E0D6] bg-white p-1.5 shadow-xl"
        >
          <a
            role="menuitem"
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#171C19] transition-colors hover:bg-[#25D366]/12 hover:text-[#15803D]"
          >
            <SocialIcon name="whatsapp" className="h-4 w-4 text-[#25D366]" />
            <span>واتساب</span>
          </a>

          <a
            role="menuitem"
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#171C19] transition-colors hover:bg-[#229ED9]/12 hover:text-[#0F6FA3]"
          >
            <SocialIcon name="telegram" className="h-4 w-4 text-[#229ED9]" />
            <span>تيليجرام</span>
          </a>

          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCopy()}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#171C19] transition-colors hover:bg-[#FAF8F4]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#355442]" />
                <span className="text-[#355442]">تم نسخ الرابط</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#526058]" />
                <span>نسخ رابط السورة</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
