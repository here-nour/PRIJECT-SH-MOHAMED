import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Send, Share2 } from 'lucide-react';

interface ShareButtonProps {
  title: string;
  url: string;
  subtitle?: string;
}

/**
 * Compact "Share the benefit" menu with direct WhatsApp, Telegram, and Copy Link actions.
 * Uses plain anchor links (no window.open) so it works smoothly inside iframes and mobile browsers.
 */
export function ShareButton({ title, url, subtitle }: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const shareText = subtitle ? `${title}\n${subtitle}\n${url}` : `${title}\n${url}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(
    subtitle ? `${title} — ${subtitle}` : title,
  )}`;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement('textarea');
        input.value = url;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fail silently if clipboard is unavailable
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="مشاركة الفائدة"
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-all duration-200 active:scale-95 ${
          open
            ? 'border-[#11241B] bg-[#11241B] text-[#FCF1E5]'
            : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
        }`}
      >
        <Share2 className="h-3.5 w-3.5" />
        <span>مشاركة</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="خيارات المشاركة"
          className="drawer-enter absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-xl border border-[#E5E0D6] bg-white p-1.5 shadow-xl sm:left-0 sm:right-auto"
        >
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#11241B] transition-colors hover:bg-[#FAF8F4]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#355442]" />
            <span>مشاركة عبر واتساب</span>
          </a>
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#11241B] transition-colors hover:bg-[#FAF8F4]"
          >
            <Send className="h-3.5 w-3.5 text-[#355442]" />
            <span>مشاركة عبر تيليجرام</span>
          </a>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-semibold text-[#11241B] transition-colors hover:bg-[#FAF8F4]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#355442]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#526058]" />
            )}
            <span>{copied ? 'تم نسخ الرابط' : 'نسخ الرابط'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
