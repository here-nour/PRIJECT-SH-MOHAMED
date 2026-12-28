import { useEffect, useRef, useState } from 'react';
import { NotebookPen, Trash2 } from 'lucide-react';

const NOTES_STORAGE_KEY = 'mohamedgazia-video-notes';

function readAllNotes(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeNote(videoId: string, text: string): boolean {
  try {
    const all = readAllNotes();
    if (text.trim().length === 0) {
      delete all[videoId];
    } else {
      all[videoId] = text;
    }
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

/**
 * Private per-video personal notes stored solely in the visitor's browser localStorage.
 * Fails gracefully in restricted private-browsing contexts without throwing errors.
 */
export function VideoNotes({ videoId }: { videoId: string }) {
  const [text, setText] = useState('');
  const [savedState, setSavedState] = useState<'idle' | 'saved' | 'unavailable'>('idle');
  const dirtyRef = useRef(false);

  useEffect(() => {
    const all = readAllNotes();
    dirtyRef.current = false;
    setText(all[videoId] ?? '');
    setSavedState('idle');
  }, [videoId]);

  useEffect(() => {
    if (!dirtyRef.current) return;
    const timer = window.setTimeout(() => {
      const ok = writeNote(videoId, text);
      dirtyRef.current = false;
      setSavedState(ok ? 'saved' : 'unavailable');
    }, 350);
    return () => {
      window.clearTimeout(timer);
      if (dirtyRef.current) {
        writeNote(videoId, text);
        dirtyRef.current = false;
      }
    };
  }, [videoId, text]);

  const handleClear = () => {
    dirtyRef.current = false;
    setText('');
    const ok = writeNote(videoId, '');
    setSavedState(ok ? 'idle' : 'unavailable');
  };

  return (
    <section
      aria-labelledby="video-notes-heading"
      className="mt-8 rounded-xl border border-[#E5E0D6] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <NotebookPen className="h-4 w-4 text-[#355442]" />
          <h2 id="video-notes-heading" className="text-sm font-bold text-[#11241B]">
            ملاحظاتي وفوائدي من المادة
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          {savedState === 'saved' && text.trim().length > 0 && (
            <span className="font-semibold text-[#587863]">تم الحفظ في متصفحك</span>
          )}
          {savedState === 'unavailable' && (
            <span className="font-semibold text-[#935649]">الحفظ غير متاح في هذا المتصفح</span>
          )}
          {text.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 font-semibold text-[#717D76] transition-colors hover:text-[#935649]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          )}
        </div>
      </div>

      <textarea
        value={text}
        maxLength={4000}
        onChange={(e) => {
          dirtyRef.current = true;
          setText(e.target.value);
        }}
        rows={4}
        placeholder="اكتب الفوائد أو التوقيتات المهمة التي تريد الرجوع إليها لاحقًا..."
        aria-label="ملاحظاتك الخاصة عن هذا الدرس"
        className="mt-3 w-full resize-y rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm leading-relaxed text-[#11241B] placeholder:text-[#717D76] focus:border-[#355442] focus:outline-none"
      />

      <p className="mt-2 text-[11px] text-[#717D76]">
        تُحفظ ملاحظاتك على جهازك فقط دون الحاجة لتسجيل حساب، ولا يطّلع عليها أحد سواك.
      </p>
    </section>
  );
}
