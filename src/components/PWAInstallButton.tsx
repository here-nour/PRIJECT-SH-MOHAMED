import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'drawer' | 'footer';
}

export function PWAInstallButton({ variant = 'drawer' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const baseClass =
    variant === 'footer'
      ? 'inline-flex h-10 items-center gap-2 rounded-lg border border-[#FCF1E5]/20 bg-[#173024] px-4 text-xs font-semibold text-[#FCF1E5] transition-colors hover:border-[#C8AA76]/50'
      : 'flex min-h-[48px] w-full items-center gap-2.5 rounded-xl border border-[#D4CCC0] bg-white px-4 text-sm font-semibold text-[#11241B] transition-colors active:scale-[0.98]';

  if (isInstallable) {
    return (
      <button type="button" onClick={() => void install()} className={baseClass}>
        <Download className={`h-4 w-4 ${variant === 'footer' ? 'text-[#C8AA76]' : 'text-[#355442]'}`} />
        <span>تثبيت التطبيق على جهازك</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseClass}>
          <Share className={`h-4 w-4 ${variant === 'footer' ? 'text-[#C8AA76]' : 'text-[#355442]'}`} />
          <span>إضافة للشاشة الرئيسية</span>
        </button>

        {showIOSGuide &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="تثبيت المنصة على آيفون أو آيباد"
              className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0C1A13]/65 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xs"
              onClick={() => setShowIOSGuide(false)}
            >
              <div
                className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#E5E0D6] bg-white p-6 text-[#11241B] shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-xl font-bold">إضافة المنصة للشاشة الرئيسية</h3>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label="إغلاق"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4CCC0] text-[#526058]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#37413C]">
                  <li>1. اضغط على زر <strong>المشاركة (Share)</strong> أسفل متصفح Safari.</li>
                  <li>2. مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                  <li>3. اضغط على <strong>إضافة (Add)</strong> للوصول السريع للمنصة مثل التطبيقات.</li>
                </ol>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-5 h-10 w-full rounded-xl bg-[#11241B] text-sm font-bold text-[#FCF1E5]"
                >
                  حسنًا
                </button>
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return null;
}
