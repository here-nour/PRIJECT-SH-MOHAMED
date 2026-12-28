import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Loader2,
  Minus,
  Moon,
  MousePointerClick,
  Navigation,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { useQuranAudio } from '../context/QuranAudioContext';
import { getSurahPositionKey, type RecitationVariantId } from '../data/quranSurahs';
import {
  fetchMushafAlignment,
  getCachedMushafAlignment,
  type StoredAcousticAlignment,
} from '../lib/mushafAlignmentClient';
import { formatPlaybackTime } from '../lib/playbackStorage';
import {
  buildBaseTimings,
  buildTimingMap,
  findActiveAyahIndex,
  getDefaultBismillahLead,
  getSeekTargetForRange,
  sanitizeCalibration,
  scaleAlignedRanges,
  upsertAnchor,
  type RawReciterTimestamp,
  type SurahCalibration,
  type TimingRange,
} from '../lib/mushafSync';

interface AyahItem {
  numberInSurah: number;
  text: string;
  page: number;
  juz: number;
}

interface SurahData {
  number: number;
  name: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahs: AyahItem[];
}

type ViewMode = 'mushaf' | 'ayah';
type ThemeMode = 'warm' | 'dark';

const CALIBRATION_STORAGE_KEY = 'mushaf_cal_v3';
const PREFS_STORAGE_KEY = 'mushaf_prefs_v3';

const BASMALAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const surahTextCache = new Map<number, SurahData>();
const timingCache = new Map<number, RawReciterTimestamp[]>();

function toArabicDigits(num: number): string {
  return String(num).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function formatOffsetLabel(sec: number): string {
  if (Math.abs(sec) < 0.01) return '0ث';
  const sign = sec > 0 ? '+' : '';
  const rounded = Math.round(sec * 10) / 10;
  return `${sign}${rounded}ث`;
}

function stripLeadingBasmalah(text: string, surahNumber: number, ayahNumber: number): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) return text.trim();
  const normalized = text.trim();
  const match = normalized.match(
    /^بِ?سْ?مِ?\s+[ٱا]للَّ?هِ?\s+[ٱا]لرَّ?حْ?مَ[ٰـ]?نِ?\s+[ٱا]لرَّ?حِ?يمِ?\s*/u,
  );
  if (match && match[0].length < normalized.length) {
    return normalized.slice(match[0].length).trim();
  }
  const words = normalized.split(/\s+/);
  if (words.length > 4) {
    const bare = (w: string) =>
      w.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0671]/g, '').replace(/[أإآٱ]/g, 'ا');
    if (
      bare(words[0]) === 'بسم' &&
      bare(words[1]) === 'الله' &&
      bare(words[2]) === 'الرحمن' &&
      bare(words[3]) === 'الرحيم'
    ) {
      return words.slice(4).join(' ').trim();
    }
  }
  return normalized;
}

function readAllCalibrations(): Record<string, SurahCalibration> {
  try {
    const raw = window.localStorage.getItem(CALIBRATION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SurahCalibration>) : {};
  } catch {
    return {};
  }
}

function writeCalibration(key: string, cal: SurahCalibration) {
  try {
    const all = readAllCalibrations();
    all[key] = cal;
    window.localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

function removeCalibration(key: string) {
  try {
    const all = readAllCalibrations();
    delete all[key];
    window.localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

interface MushafPrefs {
  viewMode: ViewMode;
  theme: ThemeMode;
  fontSize: number;
  clickToSeek: boolean;
  autoScroll: boolean;
}

function getDefaultFontSize(): number {
  if (typeof window === 'undefined') return 28;
  const w = window.innerWidth;
  if (w < 420) return 24;
  if (w < 768) return 26;
  return 30;
}

function readPrefs(): MushafPrefs {
  const fallback: MushafPrefs = {
    viewMode: 'mushaf',
    theme: 'warm',
    fontSize: getDefaultFontSize(),
    clickToSeek: true,
    autoScroll: true,
  };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<MushafPrefs>;
    return {
      viewMode: p.viewMode === 'ayah' ? 'ayah' : 'mushaf',
      theme: p.theme === 'dark' ? 'dark' : 'warm',
      fontSize:
        typeof p.fontSize === 'number' && Number.isFinite(p.fontSize)
          ? Math.max(18, Math.min(46, Math.round(p.fontSize)))
          : fallback.fontSize,
      clickToSeek: typeof p.clickToSeek === 'boolean' ? p.clickToSeek : true,
      autoScroll: typeof p.autoScroll === 'boolean' ? p.autoScroll : true,
    };
  } catch {
    return fallback;
  }
}

function writePrefs(prefs: MushafPrefs) {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

interface VisualMushafModalProps {
  open: boolean;
  onClose: () => void;
}

export function VisualMushafModal({ open, onClose }: VisualMushafModalProps) {
  const {
    currentSurah,
    isPlaying,
    isBuffering,
    isPlayingBasmalaIntro,
    currentTime,
    duration,
    togglePlayPause,
    seekTo,
    seekBy,
    getExactTime,
    getAudioElement,
  } = useQuranAudio();

  const [prefs, setPrefs] = useState<MushafPrefs>(() => readPrefs());
  const [surahData, setSurahData] = useState<SurahData | null>(null);
  const [reciterTimings, setReciterTimings] = useState<RawReciterTimestamp[] | null>(null);
  const [acousticData, setAcousticData] = useState<StoredAcousticAlignment | null>(null);
  const [aligning, setAligning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedAyah, setSelectedAyah] = useState<number | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [calibration, setCalibration] = useState<SurahCalibration>({
    leadSec: 3.5,
    offsetSec: 0,
    anchors: [],
  });
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const alignSeqRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const ayahRefs = useRef<Map<number, HTMLElement>>(new Map());
  const syncPanelRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledAyahRef = useRef<number | null>(null);
  const manualScrollPauseUntilRef = useRef(0);
  const isProgrammaticScrollRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);

  // Optimistic seek lock so tapping an ayah highlights immediately with zero flash back
  const optimisticLockRef = useRef<{ index: number; untilMs: number } | null>(null);

  // Direct DOM refs updated at 60fps inside requestAnimationFrame (zero React re-renders per frame!)
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const progressThumbRef = useRef<HTMLSpanElement | null>(null);
  const currentTimeLabelRef = useRef<HTMLSpanElement | null>(null);
  const rangeInputRef = useRef<HTMLInputElement | null>(null);
  const activeIndexRef = useRef(0);
  const lastRenderedSecRef = useRef(-1);

  const surahNumber = currentSurah?.number ?? null;
  const variantId = currentSurah?.variantId;
  const positionKey = currentSurah ? getSurahPositionKey(currentSurah) : '';
  const effectiveDuration = duration > 0 ? duration : currentSurah?.durationSeconds ?? 0;

  const updatePrefs = useCallback((patch: Partial<MushafPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      writePrefs(next);
      return next;
    });
  }, []);

  const flashNotice = useCallback((msg: string) => {
    setSyncNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setSyncNotice(null), 2100);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Load saved calibration when surah/variant changes
  useEffect(() => {
    if (!surahNumber || !positionKey) return;
    const defaultLead = getDefaultBismillahLead(surahNumber);
    const all = readAllCalibrations();
    setCalibration(sanitizeCalibration(all[positionKey], defaultLead));
    setSelectedAyah(null);
    lastScrolledAyahRef.current = null;
    optimisticLockRef.current = null;
    manualScrollPauseUntilRef.current = 0;
  }, [surahNumber, positionKey]);

  // Close sync popover on outside click/touch
  useEffect(() => {
    if (!syncOpen) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (syncPanelRef.current && !syncPanelRef.current.contains(e.target as Node)) {
        setSyncOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [syncOpen]);

  // Lock body scroll & wire keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (syncOpen) {
          setSyncOpen(false);
        } else {
          onClose();
        }
        return;
      }
      if (e.key === ' ' || e.code === 'Space') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === 'button' ||
          tag === 'input' ||
          tag === 'select' ||
          tag === 'textarea' ||
          tag === 'a' ||
          target?.getAttribute('role') === 'button'
        ) {
          return;
        }
        e.preventDefault();
        togglePlayPause();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, syncOpen, onClose, togglePlayPause]);

  // Reset scroll tracking every time modal reopens so scrubbing outside always centers accurately
  useEffect(() => {
    if (!open) return;
    lastScrolledAyahRef.current = null;
    manualScrollPauseUntilRef.current = 0;
    optimisticLockRef.current = null;
  }, [open, positionKey]);

  // Fetch exact acoustic alignment via shared cache (already prefetched on play!)
  const fetchAcousticAlignment = useCallback(
    async (num: number, key: string, variant?: RecitationVariantId) => {
      const aSeq = ++alignSeqRef.current;

      const cached = getCachedMushafAlignment(key);
      if (cached) {
        setAcousticData(cached);
        setAligning(false);
        return;
      }

      setAcousticData(null);
      setAligning(true);
      try {
        const result = await fetchMushafAlignment(num, variant);
        if (aSeq !== alignSeqRef.current) return;
        if (result) {
          setAcousticData(result);
        }
      } finally {
        if (aSeq === alignSeqRef.current) {
          setAligning(false);
        }
      }
    },
    [],
  );

  // Fetch surah Uthmani text + fallback reciter timing + exact Sheikh acoustic alignment
  const loadSurahContent = useCallback(
    async (num: number, key: string, variant?: RecitationVariantId, forceRetry = false) => {
      const seq = ++requestSeqRef.current;
      setError(null);

      // Start acoustic alignment immediately in parallel
      void fetchAcousticAlignment(num, key, variant);

      if (!forceRetry && surahTextCache.has(num)) {
        setSurahData(surahTextCache.get(num) ?? null);
        setReciterTimings(timingCache.get(num) ?? null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setSurahData(null);
      setReciterTimings(null);

      try {
        const textPromise = fetch(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`).then(
          async (res) => {
            if (!res.ok) throw new Error('تعذّر تحميل نص السورة.');
            const json = await res.json();
            const d = json?.data;
            if (!d || !Array.isArray(d.ayahs)) throw new Error('بيانات السورة غير مكتملة.');
            const parsed: SurahData = {
              number: d.number,
              name: d.name,
              revelationType: d.revelationType,
              ayahs: d.ayahs.map((a: AyahItem) => ({
                numberInSurah: a.numberInSurah,
                text: stripLeadingBasmalah(a.text, d.number, a.numberInSurah),
                page: a.page,
                juz: a.juz,
              })),
            };
            return parsed;
          },
        );

        // Only fetch fallback external reciter timestamps if we don't already have precomputed/cached acoustic timings
        const hasAcousticAlready = Boolean(getCachedMushafAlignment(key));
        const timingPromise = hasAcousticAlready
          ? Promise.resolve(null)
          : fetch(`https://api.quran.com/api/v4/chapter_recitations/7/${num}?segments=true`)
              .then(async (res) => {
                if (!res.ok) return null;
                const json = await res.json();
                const ts = json?.audio_file?.timestamps;
                return Array.isArray(ts) ? (ts as RawReciterTimestamp[]) : null;
              })
              .catch(() => null);

        const [parsedText, parsedTimings] = await Promise.all([textPromise, timingPromise]);
        if (seq !== requestSeqRef.current) return;

        surahTextCache.set(num, parsedText);
        if (parsedTimings && parsedTimings.length === parsedText.ayahs.length) {
          timingCache.set(num, parsedTimings);
          setReciterTimings(parsedTimings);
        } else {
          setReciterTimings(null);
        }
        setSurahData(parsedText);
        setLoading(false);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : 'تعذّر فتح المصحف حاليًا. حاول مرة أخرى.');
        setLoading(false);
      }
    },
    [fetchAcousticAlignment],
  );

  useEffect(() => {
    if (!open || !surahNumber || !positionKey) return;
    void loadSurahContent(surahNumber, positionKey, variantId);
  }, [open, surahNumber, positionKey, variantId, loadSurahContent]);

  const activeSurahData =
    surahData && surahNumber && surahData.number === surahNumber ? surahData : null;

  // Check if we have verified acoustic timings matching this exact surah & ayah count
  const matchedAcoustic = useMemo(() => {
    if (
      acousticData &&
      activeSurahData &&
      acousticData.surahNumber === activeSurahData.number &&
      acousticData.timings.length === activeSurahData.ayahs.length
    ) {
      return acousticData;
    }
    return null;
  }, [acousticData, activeSurahData]);

  // Base timings: prefer exact acoustic timings measured on Sheikh Gazia's audio
  const baseTimings = useMemo<TimingRange[]>(() => {
    if (!activeSurahData) return [];
    if (matchedAcoustic) {
      const targetDur = effectiveDuration > 0 ? effectiveDuration : matchedAcoustic.duration;
      return scaleAlignedRanges(matchedAcoustic.timings, matchedAcoustic.duration, targetDur);
    }
    if (effectiveDuration <= 0) return [];
    const texts = activeSurahData.ayahs.map((a) => a.text);
    const matchingReciter =
      reciterTimings && reciterTimings.length === texts.length ? reciterTimings : null;
    return buildBaseTimings(texts, effectiveDuration, calibration.leadSec, matchingReciter);
  }, [activeSurahData, matchedAcoustic, effectiveDuration, calibration.leadSec, reciterTimings]);

  const timingMap = useMemo(
    () =>
      buildTimingMap(
        effectiveDuration > 0 ? effectiveDuration : matchedAcoustic?.duration ?? 1,
        calibration,
      ),
    [effectiveDuration, matchedAcoustic, calibration],
  );

  // Refs so the 60fps rAF loop always reads latest values without restarting the loop
  const baseTimingsRef = useRef<TimingRange[]>(baseTimings);
  const timingMapRef = useRef(timingMap);
  const durationRef = useRef(effectiveDuration);

  useEffect(() => {
    baseTimingsRef.current = baseTimings;
    timingMapRef.current = timingMap;
    durationRef.current =
      effectiveDuration > 0 ? effectiveDuration : matchedAcoustic?.duration ?? 0;
  }, [baseTimings, timingMap, effectiveDuration, matchedAcoustic]);

  // Sync a single exact timestamp to DOM refs + activeIndex immediately
  const syncClockNow = useCallback(
    (explicitSec?: number) => {
      const liveSec =
        typeof explicitSec === 'number' && Number.isFinite(explicitSec)
          ? explicitSec
          : getExactTime();
      const dur = durationRef.current;

      // Update seek bar & time label via direct DOM mutation (zero React overhead)
      const pct = dur > 0 ? Math.min(100, Math.max(0, (liveSec / dur) * 100)) : 0;
      if (progressFillRef.current) {
        progressFillRef.current.style.width = `${pct}%`;
      }
      if (progressThumbRef.current) {
        progressThumbRef.current.style.left = `${pct}%`;
      }
      if (rangeInputRef.current && dur > 0 && document.activeElement !== rangeInputRef.current) {
        rangeInputRef.current.value = String(Math.min(liveSec, dur));
      }
      const wholeSec = Math.floor(liveSec);
      if (currentTimeLabelRef.current && wholeSec !== lastRenderedSecRef.current) {
        lastRenderedSecRef.current = wholeSec;
        currentTimeLabelRef.current.textContent = formatPlaybackTime(liveSec);
      }

      // Compute exact active ayah index
      const ranges = baseTimingsRef.current;
      if (ranges.length === 0) return;

      const lock = optimisticLockRef.current;
      if (lock && Date.now() < lock.untilMs) {
        if (activeIndexRef.current !== lock.index) {
          activeIndexRef.current = lock.index;
          setActiveIndex(lock.index);
        }
        return;
      } else if (lock) {
        optimisticLockRef.current = null;
      }

      const baseSec = timingMapRef.current.audioToBase(liveSec);
      const nextIdx = findActiveAyahIndex(ranges, baseSec);
      if (nextIdx !== activeIndexRef.current) {
        activeIndexRef.current = nextIdx;
        setActiveIndex(nextIdx);
      }
    },
    [getExactTime],
  );

  // Immediately re-sync whenever timings/calibration/surah/context currentTime change
  useEffect(() => {
    if (!open) return;
    syncClockNow();
  }, [open, baseTimings, timingMap, currentTime, syncClockNow]);

  // High-precision 60fps requestAnimationFrame loop + direct HTMLAudioElement event listeners
  useEffect(() => {
    if (!open) return;

    const audio = getAudioElement();
    let rafId: number | null = null;
    let alive = true;

    const tick = () => {
      if (!alive) return;
      syncClockNow();
      if (audio && !audio.paused) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (!alive || rafId !== null) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onSeeked = () => {
      optimisticLockRef.current = null;
      syncClockNow();
      if (audio && !audio.paused) startLoop();
    };
    const onPlay = () => {
      syncClockNow();
      startLoop();
    };
    const onPause = () => {
      stopLoop();
      syncClockNow();
    };
    const onRateOrMeta = () => {
      syncClockNow();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClockNow();
        if (audio && !audio.paused) startLoop();
      }
    };

    if (audio) {
      audio.addEventListener('play', onPlay);
      audio.addEventListener('playing', onPlay);
      audio.addEventListener('pause', onPause);
      audio.addEventListener('seeked', onSeeked);
      audio.addEventListener('seeking', onRateOrMeta);
      audio.addEventListener('ratechange', onRateOrMeta);
      audio.addEventListener('loadedmetadata', onRateOrMeta);
      if (!audio.paused) startLoop();
      else syncClockNow();
    } else {
      syncClockNow();
    }
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      alive = false;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibility);
      if (audio) {
        audio.removeEventListener('play', onPlay);
        audio.removeEventListener('playing', onPlay);
        audio.removeEventListener('pause', onPause);
        audio.removeEventListener('seeked', onSeeked);
        audio.removeEventListener('seeking', onRateOrMeta);
        audio.removeEventListener('ratechange', onRateOrMeta);
        audio.removeEventListener('loadedmetadata', onRateOrMeta);
      }
    };
  }, [open, getAudioElement, syncClockNow, isPlaying]);

  const activeAyah = activeSurahData?.ayahs[activeIndex] ?? null;
  const waitingForExact = aligning && !matchedAcoustic;
  const suppressAyahHighlight = waitingForExact || isPlayingBasmalaIntro;
  const hasManualCal =
    Math.abs(calibration.offsetSec) > 0.01 || calibration.anchors.length > 0;

  // Pause auto-scroll briefly if user scrolls manually so page never fights their thumb
  const handleManualScrollIntent = useCallback(() => {
    if (!isProgrammaticScrollRef.current) {
      manualScrollPauseUntilRef.current = Date.now() + 3800;
    }
  }, []);

  // Auto-scroll to keep the active orange ayah comfortably in view (waits for exact alignment)
  useEffect(() => {
    if (!open || !prefs.autoScroll || !activeAyah || suppressAyahHighlight) return;
    if (Date.now() < manualScrollPauseUntilRef.current) return;
    if (lastScrolledAyahRef.current === activeAyah.numberInSurah) return;
    lastScrolledAyahRef.current = activeAyah.numberInSurah;

    const container = scrollContainerRef.current;
    const el = ayahRefs.current.get(activeAyah.numberInSurah);
    if (!container || !el) return;

    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const relTop = eRect.top - cRect.top;
    const relBottom = eRect.bottom - cRect.top;

    // Only scroll if the active ayah is near/outside the edges
    if (relTop < 44 || relBottom > cRect.height - 64) {
      const targetTop = Math.max(0, container.scrollTop + relTop - cRect.height * 0.3);
      isProgrammaticScrollRef.current = true;
      container.scrollTo({ top: targetTop, behavior: 'smooth' });
      window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 450);
    }
  }, [open, prefs.autoScroll, activeAyah, prefs.viewMode, waitingForExact]);

  const jumpToAyahIndex = useCallback(
    (index: number) => {
      if (!activeSurahData || baseTimings.length === 0) return;
      const safeIdx = Math.max(0, Math.min(activeSurahData.ayahs.length - 1, index));
      const range = baseTimings[safeIdx];
      if (!range) return;

      // Exact speech onset minus 50ms cushion: never clips first consonant, never lands on prev ayah
      const audioTarget = timingMap.baseToAudio(getSeekTargetForRange(range));

      // Lock highlight instantaneously on the tapped ayah until browser completes seek
      optimisticLockRef.current = { index: safeIdx, untilMs: Date.now() + 500 };
      activeIndexRef.current = safeIdx;
      setActiveIndex(safeIdx);
      manualScrollPauseUntilRef.current = 0;
      lastScrolledAyahRef.current = null;

      syncClockNow(audioTarget);
      seekTo(audioTarget, { play: true });
    },
    [activeSurahData, baseTimings, timingMap, seekTo, syncClockNow],
  );

  const handleAyahClick = useCallback(
    (index: number, ayahNum: number) => {
      setSelectedAyah(ayahNum);
      if (prefs.clickToSeek) {
        jumpToAyahIndex(index);
      }
    },
    [prefs.clickToSeek, jumpToAyahIndex],
  );

  const persistCal = useCallback(
    (next: SurahCalibration) => {
      setCalibration(next);
      if (positionKey) writeCalibration(positionKey, next);
    },
    [positionKey],
  );

  const handleAnchorHere = useCallback(
    (ayahNum: number) => {
      if (!activeSurahData || baseTimings.length === 0) return;
      const idx = activeSurahData.ayahs.findIndex((a) => a.numberInSurah === ayahNum);
      if (idx < 0 || !baseTimings[idx]) return;
      const liveTime = getExactTime();
      const targetBase = baseTimings[idx].speechStart ?? baseTimings[idx].start;
      const nextAnchors = upsertAnchor(
        calibration.anchors,
        liveTime,
        targetBase,
        effectiveDuration > 0 ? effectiveDuration : matchedAcoustic?.duration ?? 1,
      );
      persistCal({ ...calibration, offsetSec: 0, anchors: nextAnchors });
      flashNotice(`تم تثبيت المزامنة على الآية ${toArabicDigits(ayahNum)}`);
    },
    [
      activeSurahData,
      baseTimings,
      calibration,
      getExactTime,
      effectiveDuration,
      matchedAcoustic,
      persistCal,
      flashNotice,
    ],
  );

  const handleNudge = useCallback(
    (delta: number) => {
      const raw = calibration.offsetSec + delta;
      const nextOffset = Math.max(-600, Math.min(600, Math.round(raw * 20) / 20));
      persistCal({ ...calibration, offsetSec: nextOffset });
      flashNotice(`الإزاحة: ${formatOffsetLabel(nextOffset)}`);
    },
    [calibration, persistCal, flashNotice],
  );

  const handleToggleLead = useCallback(() => {
    const defLead = matchedAcoustic?.leadSec ?? (surahNumber ? getDefaultBismillahLead(surahNumber) : 3.5);
    const nextLead = calibration.leadSec > 0 ? 0 : defLead > 0 ? defLead : 3.5;
    persistCal({ ...calibration, leadSec: nextLead });
    flashNotice(nextLead > 0 ? `مع بسملة (${nextLead.toFixed(1)}ث)` : 'بدون بسملة');
  }, [calibration, matchedAcoustic, surahNumber, persistCal, flashNotice]);

  const handleResetCal = useCallback(() => {
    if (!surahNumber) return;
    const def: SurahCalibration = {
      leadSec: getDefaultBismillahLead(surahNumber),
      offsetSec: 0,
      anchors: [],
    };
    setCalibration(def);
    if (positionKey) removeCalibration(positionKey);
    flashNotice('تمت إعادة ضبط المزامنة');
  }, [surahNumber, positionKey, flashNotice]);

  const scrollToActive = useCallback(() => {
    if (!activeAyah) return;
    const container = scrollContainerRef.current;
    const el = ayahRefs.current.get(activeAyah.numberInSurah);
    if (!container || !el) return;
    manualScrollPauseUntilRef.current = 0;
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    isProgrammaticScrollRef.current = true;
    container.scrollTo({
      top: Math.max(0, container.scrollTop + (eRect.top - cRect.top) - cRect.height * 0.3),
      behavior: 'smooth',
    });
    window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 450);
  }, [activeAyah]);

  if (!open || !currentSurah || typeof document === 'undefined') {
    return null;
  }

  const isDark = prefs.theme === 'dark';
  const showBasmalah = currentSurah.number !== 1 && currentSurah.number !== 9;
  const anchorTargetAyah = selectedAyah ?? activeAyah?.numberInSurah ?? 1;
  const initialLiveSec = getExactTime();
  const initialPct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (initialLiveSec / effectiveDuration) * 100)) : 0;
  const isAcousticExact = matchedAcoustic?.source === 'acoustic';

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`المصحف — ${currentSurah.name}`}
      dir="rtl"
      className={`fixed inset-0 z-[120] flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden ${
        isDark ? 'bg-[#0F1512] text-[#F5EFE2]' : 'bg-[#F5ECD7] text-[#1D1B16]'
      }`}
    >
      {/* Responsive Top Header (compact 2-row on narrow phones, single clean row on tablets/desktop, slim on landscape) */}
      <header
        className={`relative z-20 shrink-0 select-none border-b pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] pt-[max(8px,env(safe-area-inset-top))] pb-2 sm:px-5 sm:py-2.5 [@media(max-height:500px)]:py-1.5 ${
          isDark ? 'border-[#25332C] bg-[#131B17]' : 'border-[#DCCEA9] bg-[#EFE3C6]'
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          {/* Identity Row */}
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق المصحف"
                title="إغلاق (Esc)"
                className={`flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl border transition-colors ${
                  isDark
                    ? 'border-[#2D3E35] bg-[#1A251F] text-[#F5EFE2] hover:bg-[#24332B]'
                    : 'border-[#D1BF92] bg-[#FAF3E3] text-[#2A2418] hover:bg-white'
                }`}
              >
                <X className="h-4 w-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate font-display text-lg font-bold leading-tight sm:text-xl">
                    {currentSurah.name}
                  </h2>
                  {aligning ? (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                        isDark
                          ? 'border-[#C8AA76]/40 bg-[#C8AA76]/15 text-[#F2DCAB]'
                          : 'border-[#C9A863]/60 bg-[#F3E7C8] text-[#6F5520]'
                      }`}
                    >
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                      <span>جارٍ الضبط</span>
                    </span>
                  ) : isAcousticExact ? (
                    <span
                      title="مزامنة صوتية مضبوطة مباشرة على سكتات التلاوة"
                      className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                        isDark
                          ? 'border-[#4ADE80]/35 bg-[#14532D]/40 text-[#86EFAC]'
                          : 'border-[#15803D]/30 bg-[#DCFCE7] text-[#166534]'
                      }`}
                    >
                      دقة صوتية
                    </span>
                  ) : null}
                  {hasManualCal && (
                    <button
                      type="button"
                      onClick={() => setSyncOpen(true)}
                      title="توجد معايرة يدوية مفعّلة لهذه السورة — اضغط للتعديل أو إعادة الضبط"
                      className={`inline-flex shrink-0 touch-manipulation items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                        isDark
                          ? 'border-[#FB923C]/50 bg-[#EA580C]/25 text-[#FDBA74]'
                          : 'border-[#EA580C]/50 bg-[#FFEDD5] text-[#C2410C]'
                      }`}
                    >
                      معايرة يدوية
                    </button>
                  )}
                </div>
                <p
                  className={`truncate text-[11px] font-semibold tabular-nums ${
                    isDark ? 'text-[#C8B99B]' : 'text-[#6A5A3A]'
                  }`}
                >
                  {waitingForExact
                    ? 'جارٍ مطابقة سكتات التلاوة بدقة...'
                    : activeAyah
                      ? `الآية ${toArabicDigits(activeAyah.numberInSurah)} من ${toArabicDigits(
                          activeSurahData?.ayahs.length ?? 0,
                        )} · ص ${toArabicDigits(activeAyah.page)} · ج ${toArabicDigits(activeAyah.juz)}`
                      : currentSurah.revelation === 'makki'
                        ? 'مكية'
                        : 'مدنية'}
                </p>
              </div>
            </div>

            {/* Theme toggle stays pinned right on narrow phones for thumb reach */}
            <button
              type="button"
              onClick={() => updatePrefs({ theme: isDark ? 'warm' : 'dark' })}
              aria-label={isDark ? 'الوضع النهاري الدافئ' : 'الوضع الليلي'}
              title={isDark ? 'الوضع الدافئ' : 'الوضع الليلي'}
              className={`flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl border transition-colors sm:hidden ${
                isDark
                  ? 'border-[#2D3E35] bg-[#1A251F] text-[#F2DCAB]'
                  : 'border-[#D1BF92] bg-[#FAF3E3] text-[#4A3E27]'
              }`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          {/* Controls Strip (scrollable horizontally on tiny 320px screens, never wraps into 3 lines!) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:overflow-visible sm:pb-0">
            {/* Primary Toggle: Click ayah to jump Sheikh's recitation */}
            <button
              type="button"
              onClick={() => updatePrefs({ clickToSeek: !prefs.clickToSeek })}
              aria-pressed={prefs.clickToSeek}
              title="عند التفعيل: الضغط على أي آية ينقل الشيخ إليها فورًا"
              className={`inline-flex h-8 shrink-0 touch-manipulation items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold transition-colors sm:h-9 sm:px-3 sm:text-xs ${
                prefs.clickToSeek
                  ? 'border-[#EA580C] bg-[#EA580C] text-white shadow-sm'
                  : isDark
                    ? 'border-[#2D3E35] bg-[#1A251F] text-[#CFC4AE] hover:border-[#EA580C]/60'
                    : 'border-[#D1BF92] bg-[#FAF3E3] text-[#5B4E34] hover:border-[#EA580C]/60'
              }`}
            >
              <MousePointerClick className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">انتقال عند الضغط</span>
              <span className="sm:hidden">{prefs.clickToSeek ? 'انتقال تلقائي' : 'تحديد فقط'}</span>
            </button>

            {/* Auto-scroll follow toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !prefs.autoScroll;
                updatePrefs({ autoScroll: next });
                if (next) {
                  lastScrolledAyahRef.current = null;
                  window.setTimeout(scrollToActive, 30);
                }
              }}
              aria-pressed={prefs.autoScroll}
              title="التمرير التلقائي مع الآية المقروءة"
              className={`inline-flex h-8 shrink-0 touch-manipulation items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-colors sm:h-9 sm:text-xs ${
                prefs.autoScroll
                  ? isDark
                    ? 'border-[#C8AA76]/70 bg-[#C8AA76]/20 text-[#F2DCAB]'
                    : 'border-[#B68B46] bg-[#1D3529] text-[#FCF1E5]'
                  : isDark
                    ? 'border-[#2D3E35] bg-[#1A251F] text-[#CFC4AE]'
                    : 'border-[#D1BF92] bg-[#FAF3E3] text-[#5B4E34]'
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>تتبع</span>
            </button>

            {/* View Mode */}
            <div
              role="group"
              aria-label="طريقة العرض"
              className={`inline-flex h-8 shrink-0 overflow-hidden rounded-xl border sm:h-9 ${
                isDark ? 'border-[#2D3E35] bg-[#1A251F]' : 'border-[#D1BF92] bg-[#FAF3E3]'
              }`}
            >
              <button
                type="button"
                onClick={() => updatePrefs({ viewMode: 'mushaf' })}
                aria-pressed={prefs.viewMode === 'mushaf'}
                title="عرض المصحف"
                className={`inline-flex h-full touch-manipulation items-center gap-1 px-2 text-[11px] font-bold transition-colors sm:px-2.5 sm:text-xs ${
                  prefs.viewMode === 'mushaf'
                    ? isDark
                      ? 'bg-[#C8AA76] text-[#111914]'
                      : 'bg-[#1D3529] text-[#FCF1E5]'
                    : isDark
                      ? 'text-[#CFC4AE]'
                      : 'text-[#5B4E34]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>مصحف</span>
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ viewMode: 'ayah' })}
                aria-pressed={prefs.viewMode === 'ayah'}
                title="عرض آية بآية"
                className={`inline-flex h-full touch-manipulation items-center gap-1 px-2 text-[11px] font-bold transition-colors sm:px-2.5 sm:text-xs ${
                  prefs.viewMode === 'ayah'
                    ? isDark
                      ? 'bg-[#C8AA76] text-[#111914]'
                      : 'bg-[#1D3529] text-[#FCF1E5]'
                    : isDark
                      ? 'text-[#CFC4AE]'
                      : 'text-[#5B4E34]'
                }`}
              >
                <AlignRight className="h-3.5 w-3.5" />
                <span>آيات</span>
              </button>
            </div>

            {/* Font Size */}
            <div
              className={`hidden h-9 shrink-0 items-center rounded-xl border sm:inline-flex ${
                isDark ? 'border-[#2D3E35] bg-[#1A251F]' : 'border-[#D1BF92] bg-[#FAF3E3]'
              }`}
            >
              <button
                type="button"
                onClick={() => updatePrefs({ fontSize: Math.max(18, prefs.fontSize - 2) })}
                aria-label="تصغير الخط"
                className="flex h-full w-8 touch-manipulation items-center justify-center opacity-80 hover:opacity-100"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-7 text-center text-[11px] font-bold tabular-nums">
                {prefs.fontSize}
              </span>
              <button
                type="button"
                onClick={() => updatePrefs({ fontSize: Math.min(46, prefs.fontSize + 2) })}
                aria-label="تكبير الخط"
                className="flex h-full w-8 touch-manipulation items-center justify-center opacity-80 hover:opacity-100"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Sync Calibration Popover */}
            <div ref={syncPanelRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setSyncOpen((v) => !v)}
                aria-expanded={syncOpen}
                title="ضبط دقيق لمزامنة التلاوة"
                className={`inline-flex h-8 touch-manipulation items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-colors sm:h-9 sm:text-xs ${
                  syncOpen || Math.abs(calibration.offsetSec) > 0.01 || calibration.anchors.length > 0
                    ? isDark
                      ? 'border-[#EA580C]/70 bg-[#EA580C]/20 text-[#FDBA74]'
                      : 'border-[#EA580C]/70 bg-[#EA580C]/15 text-[#C2410C]'
                    : isDark
                      ? 'border-[#2D3E35] bg-[#1A251F] text-[#CFC4AE]'
                      : 'border-[#D1BF92] bg-[#FAF3E3] text-[#5B4E34]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>ضبط</span>
              </button>

              {syncOpen && (
                <>
                  {/* Mobile backdrop so centered sheet never overlaps notched/landscape headers */}
                  <div
                    className="fixed inset-0 z-40 bg-black/45 sm:hidden"
                    onClick={() => setSyncOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    className={`fixed left-1/2 top-1/2 z-50 w-[min(92vw,340px)] max-h-[84dvh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border p-4 shadow-2xl sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-[304px] sm:translate-x-0 sm:translate-y-0 sm:max-h-none ${
                      isDark
                        ? 'border-[#2D3E35] bg-[#17201B] text-[#F5EFE2]'
                        : 'border-[#D1BF92] bg-[#FCF7EA] text-[#1D1B16]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold">ضبط المزامنة الدقيقة</p>
                      <button
                        type="button"
                        onClick={() => setSyncOpen(false)}
                        aria-label="إغلاق لوحة الضبط"
                        className="flex h-7 w-7 items-center justify-center rounded-lg opacity-70 hover:opacity-100 sm:hidden"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  <p
                    className={`mt-1 text-[11px] leading-relaxed ${
                      isDark ? 'text-[#BEB29A]' : 'text-[#6A5A3A]'
                    }`}
                  >
                    المزامنة مضبوطة تلقائيًا على سكتات تلاوة الشيخ. لو احتجت تعديل لحظي، ثبّت هنا أو
                    حرّك بنصف ثانية.
                  </p>

                  <button
                    type="button"
                    onClick={() => handleAnchorHere(anchorTargetAyah)}
                    className="mt-3 flex h-9 w-full touch-manipulation items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] text-xs font-bold text-white transition-colors hover:bg-[#C2410C]"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>تثبيت المزامنة على الآية {toArabicDigits(anchorTargetAyah)}</span>
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-1" dir="ltr">
                    {[-2, -0.5, 0.5, 2].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleNudge(d)}
                        className={`h-8 flex-1 touch-manipulation rounded-lg border text-[11px] font-bold tabular-nums transition-colors ${
                          isDark
                            ? 'border-[#2D3E35] bg-[#111914] hover:border-[#EA580C]'
                            : 'border-[#D1BF92] bg-white hover:border-[#EA580C]'
                        }`}
                      >
                        {formatOffsetLabel(d)}
                      </button>
                    ))}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                    {!matchedAcoustic && (
                      <button
                        type="button"
                        onClick={handleToggleLead}
                        className={`h-8 flex-1 touch-manipulation rounded-lg border px-2 font-semibold ${
                          isDark ? 'border-[#2D3E35] bg-[#111914]' : 'border-[#D1BF92] bg-white'
                        }`}
                      >
                        {calibration.leadSec > 0 ? 'بداية: مع بسملة' : 'بداية: بدون بسملة'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetCal}
                      className={`h-8 touch-manipulation rounded-lg border px-3 font-semibold ${
                        matchedAcoustic ? 'flex-1' : ''
                      } ${
                        isDark
                          ? 'border-[#4B322C] text-[#F1B4A8] hover:bg-[#4B322C]/30'
                          : 'border-[#DFC2BA] text-[#935649] hover:bg-[#935649]/10'
                      }`}
                    >
                      إعادة ضبط
                    </button>
                  </div>

                  <div
                    className={`mt-2.5 flex items-center justify-between border-t pt-2 text-[10px] font-semibold tabular-nums ${
                      isDark ? 'border-[#25332C] text-[#A89B82]' : 'border-[#E2D6B8] text-[#7A6949]'
                    }`}
                  >
                    <span>الإزاحة: {formatOffsetLabel(calibration.offsetSec)}</span>
                    <span>نقاط التثبيت: {toArabicDigits(calibration.anchors.length)}</span>
                  </div>

                  {/* Mobile font controls inside popover */}
                  <div
                    className={`mt-2.5 flex items-center justify-between border-t pt-2 sm:hidden ${
                      isDark ? 'border-[#25332C]' : 'border-[#E2D6B8]'
                    }`}
                  >
                    <span className="text-[11px] font-bold">حجم الخط</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updatePrefs({ fontSize: Math.max(18, prefs.fontSize - 2) })}
                        className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-lg border ${
                          isDark ? 'border-[#2D3E35]' : 'border-[#D1BF92]'
                        }`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-bold tabular-nums">
                        {prefs.fontSize}
                      </span>
                      <button
                        type="button"
                        onClick={() => updatePrefs({ fontSize: Math.min(46, prefs.fontSize + 2) })}
                        className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-lg border ${
                          isDark ? 'border-[#2D3E35]' : 'border-[#D1BF92]'
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
                </>
              )}
            </div>

            {/* Theme Toggle (tablet/desktop) */}
            <button
              type="button"
              onClick={() => updatePrefs({ theme: isDark ? 'warm' : 'dark' })}
              aria-label={isDark ? 'الوضع النهاري الدافئ' : 'الوضع الليلي'}
              title={isDark ? 'الوضع الدافئ' : 'الوضع الليلي'}
              className={`hidden h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl border transition-colors sm:flex ${
                isDark
                  ? 'border-[#2D3E35] bg-[#1A251F] text-[#F2DCAB]'
                  : 'border-[#D1BF92] bg-[#FAF3E3] text-[#4A3E27]'
              }`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Brief floating status toast inside Mushaf */}
      {syncNotice && (
        <div className="pointer-events-none fixed left-1/2 top-24 z-[130] -translate-x-1/2 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-bold text-white shadow-lg">
          {syncNotice}
        </div>
      )}

      {/* Main Scrollable Mushaf Canvas */}
      <main
        ref={scrollContainerRef}
        onWheel={handleManualScrollIntent}
        onTouchMove={handleManualScrollIntent}
        className="flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2.5 py-4 sm:px-6 sm:py-7"
      >
        <div className="mx-auto max-w-4xl">
          {loading ? (
            <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#EA580C]" />
              <p className={`text-sm font-semibold ${isDark ? 'text-[#C8B99B]' : 'text-[#6A5A3A]'}`}>
                جارٍ فتح {currentSurah.name}...
              </p>
            </div>
          ) : error ? (
            <div
              className={`mx-auto my-12 max-w-md rounded-2xl border p-6 text-center ${
                isDark ? 'border-[#3B2E2A] bg-[#191F1C]' : 'border-[#DECFA9] bg-[#FCF7EA]'
              }`}
            >
              <p className="font-display text-xl font-bold">{error}</p>
              <button
                type="button"
                onClick={() =>
                  surahNumber &&
                  positionKey &&
                  void loadSurahContent(surahNumber, positionKey, variantId, true)
                }
                className="mt-4 h-10 touch-manipulation rounded-xl bg-[#EA580C] px-5 text-xs font-bold text-white hover:bg-[#C2410C]"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : activeSurahData ? (
            <div
              className={`rounded-2xl border p-3.5 shadow-sm sm:rounded-3xl sm:p-8 md:p-10 ${
                isDark
                  ? 'border-[#2B3931] bg-[#151D19]'
                  : 'border-[#D7C494] bg-[#FCF7EA] shadow-[0_8px_40px_rgba(90,65,20,0.08)]'
              }`}
            >
              {/* Ornamental Surah Header Banner */}
              <div
                className={`mb-5 rounded-2xl border-2 px-4 py-3.5 text-center sm:mb-8 sm:py-5 ${
                  isDark
                    ? 'border-[#C8AA76]/40 bg-[#1B2620]'
                    : 'border-[#C9A863]/70 bg-[#F3E7C8]'
                }`}
              >
                <div className="flex items-center justify-center gap-3 text-xs font-semibold opacity-75">
                  <span>{activeSurahData.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</span>
                  <span aria-hidden="true">·</span>
                  <span>آياتها {toArabicDigits(activeSurahData.ayahs.length)}</span>
                </div>
                <h3
                  className={`mt-1 font-quran text-2xl font-bold sm:text-4xl ${
                    isDark ? 'text-[#F5E1B5]' : 'text-[#1B2D22]'
                  }`}
                >
                  {activeSurahData.name}
                </h3>
              </div>

              {/* Basmalah */}
              {showBasmalah && (
                <p
                  className={`mx-auto mb-5 w-fit rounded-xl px-4 py-1.5 text-center font-quran text-xl transition-colors duration-150 sm:mb-8 sm:text-3xl ${
                    isPlayingBasmalaIntro
                      ? isDark
                        ? 'bg-[#EA580C]/40 text-[#FFF7ED] ring-1 ring-[#FB923C]/80'
                        : 'bg-[#FFEDD5] text-[#7C2D12] ring-1 ring-[#EA580C]/65'
                      : isDark
                        ? 'text-[#EEDCB0]'
                        : 'text-[#24392C]'
                  }`}
                >
                  {BASMALAH_TEXT}
                </p>
              )}

              {/* Reading Body */}
              {prefs.viewMode === 'mushaf' ? (
                <div
                  className="font-quran text-right leading-[2.3] sm:text-justify sm:leading-[2.4]"
                  style={{ fontSize: `${prefs.fontSize}px` }}
                >
                  {activeSurahData.ayahs.map((ayah, idx) => {
                    const isActive = !suppressAyahHighlight && idx === activeIndex;
                    const isSelected = selectedAyah === ayah.numberInSurah && !isActive;
                    return (
                      <span
                        key={ayah.numberInSurah}
                        ref={(el) => {
                          if (el) ayahRefs.current.set(ayah.numberInSurah, el);
                          else ayahRefs.current.delete(ayah.numberInSurah);
                        }}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleAyahClick(idx, ayah.numberInSurah)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleAyahClick(idx, ayah.numberInSurah);
                          }
                        }}
                        title={
                          prefs.clickToSeek
                            ? `اضغط للانتقال إلى الآية ${ayah.numberInSurah}`
                            : `الآية ${ayah.numberInSurah}`
                        }
                        className={`cursor-pointer touch-manipulation rounded-xl px-1 py-0.5 transition-colors duration-75 sm:px-1.5 ${
                          isActive
                            ? isDark
                              ? 'bg-[#EA580C]/40 text-[#FFF7ED] ring-1 ring-[#FB923C]/80'
                              : 'bg-[#FFEDD5] text-[#7C2D12] ring-1 ring-[#EA580C]/65'
                            : isSelected
                              ? isDark
                                ? 'bg-[#C8AA76]/15 ring-1 ring-[#C8AA76]/40'
                                : 'bg-[#F0E3C2] ring-1 ring-[#C8AA76]/60'
                              : isDark
                                ? 'active:bg-[#EA580C]/20 sm:hover:bg-[#EA580C]/15'
                                : 'active:bg-[#FFEDD5]/80 sm:hover:bg-[#FFF1DF]'
                        }`}
                      >
                        {ayah.text}{' '}
                        <span
                          className={`mx-0.5 inline-flex h-[1.3em] min-w-[1.3em] items-center justify-center rounded-full px-1 align-middle font-sans text-[0.44em] font-bold leading-none transition-colors duration-75 sm:mx-1 ${
                            isActive
                              ? 'bg-[#EA580C] text-white shadow-sm'
                              : isDark
                                ? 'border border-[#C8AA76]/45 text-[#E8CF96]'
                                : 'border border-[#B69450]/60 text-[#6F5520]'
                          }`}
                        >
                          {toArabicDigits(ayah.numberInSurah)}
                        </span>{' '}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5 sm:space-y-3">
                  {activeSurahData.ayahs.map((ayah, idx) => {
                    const isActive = !suppressAyahHighlight && idx === activeIndex;
                    const isSelected = selectedAyah === ayah.numberInSurah && !isActive;
                    return (
                      <div
                        key={ayah.numberInSurah}
                        ref={(el) => {
                          if (el) ayahRefs.current.set(ayah.numberInSurah, el);
                          else ayahRefs.current.delete(ayah.numberInSurah);
                        }}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleAyahClick(idx, ayah.numberInSurah)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleAyahClick(idx, ayah.numberInSurah);
                          }
                        }}
                        className={`cursor-pointer touch-manipulation rounded-2xl border p-3.5 transition-colors duration-75 sm:p-5 ${
                          isActive
                            ? isDark
                              ? 'border-[#FB923C] bg-[#EA580C]/28 shadow-[0_0_0_1px_rgba(251,146,60,0.45)]'
                              : 'border-[#EA580C] border-r-4 bg-[#FFF0DB] shadow-sm'
                            : isSelected
                              ? isDark
                                ? 'border-[#C8AA76]/60 bg-[#1F2B24]'
                                : 'border-[#C8AA76] bg-[#F4E9CC]'
                              : isDark
                                ? 'border-[#25332C] bg-[#19231D] sm:hover:border-[#EA580C]/45'
                                : 'border-[#E6DAB9] bg-[#FAF4E4] sm:hover:border-[#EA580C]/45'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 sm:gap-3">
                          <span
                            className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums sm:mt-1.5 sm:h-8 sm:w-8 sm:text-xs ${
                              isActive
                                ? 'bg-[#EA580C] text-white'
                                : isDark
                                  ? 'border border-[#C8AA76]/40 text-[#E8CF96]'
                                  : 'border border-[#B69450]/60 text-[#6F5520]'
                            }`}
                          >
                            {toArabicDigits(ayah.numberInSurah)}
                          </span>
                          <p
                            className={`min-w-0 flex-1 font-quran leading-[2.1] sm:leading-[2.2] ${
                              isActive
                                ? isDark
                                  ? 'text-[#FFF7ED]'
                                  : 'text-[#7C2D12]'
                                : ''
                            }`}
                            style={{ fontSize: `${prefs.fontSize}px` }}
                          >
                            {ayah.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Subtle helper hint */}
              <p
                className={`mt-5 text-center text-[11px] font-medium sm:mt-6 ${
                  isDark ? 'text-[#9A8E77]' : 'text-[#7E6D4C]'
                }`}
              >
                {prefs.clickToSeek
                  ? 'اضغط على أي آية لينتقل إليها الشيخ تلقائيًا.'
                  : 'وضع التحديد مفعّل — فعّل «انتقال عند الضغط» من الأعلى لينتقل الشيخ للآية.'}
              </p>
            </div>
          ) : null}
        </div>
      </main>

      {/* Bottom Audio Playback Bar (direct 60fps progress updates via refs) */}
      <footer
        className={`shrink-0 select-none border-t pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] pb-[max(10px,env(safe-area-inset-bottom))] pt-2 sm:px-6 [@media(max-height:500px)]:py-1.5 ${
          isDark ? 'border-[#25332C] bg-[#131B17]' : 'border-[#DCCEA9] bg-[#EFE3C6]'
        }`}
      >
        <div className="mx-auto max-w-4xl">
          {/* Seek Bar */}
          <div className="flex items-center gap-2.5" dir="ltr">
            <span
              ref={currentTimeLabelRef}
              className={`w-12 text-left text-[11px] font-bold tabular-nums ${
                isDark ? 'text-[#C8B99B]' : 'text-[#5C4E33]'
              }`}
            >
              {formatPlaybackTime(initialLiveSec)}
            </span>
            <div className="group relative flex h-6 flex-1 items-center">
              <div
                className={`pointer-events-none h-1.5 w-full overflow-hidden rounded-full ${
                  isDark ? 'bg-[#25332C]' : 'bg-[#D7C494]'
                }`}
              >
                <div
                  ref={progressFillRef}
                  className="h-full rounded-full bg-[#EA580C]"
                  style={{ width: `${initialPct}%` }}
                />
              </div>
              <span
                ref={progressThumbRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#EA580C] shadow"
                style={{ left: `${initialPct}%` }}
              />
              <input
                ref={rangeInputRef}
                type="range"
                min={0}
                max={effectiveDuration > 0 ? effectiveDuration : 100}
                step={0.1}
                defaultValue={effectiveDuration > 0 ? Math.min(initialLiveSec, effectiveDuration) : 0}
                disabled={effectiveDuration <= 0}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  optimisticLockRef.current = null;
                  syncClockNow(val);
                  seekTo(val);
                }}
                aria-label="شريط تقدم التلاوة"
                className="absolute inset-0 h-full w-full cursor-pointer touch-manipulation opacity-0"
              />
            </div>
            <span
              className={`w-12 text-right text-[11px] font-bold tabular-nums ${
                isDark ? 'text-[#C8B99B]' : 'text-[#5C4E33]'
              }`}
            >
              {effectiveDuration > 0 ? formatPlaybackTime(effectiveDuration) : '--:--'}
            </span>
          </div>

          {/* Controls */}
          <div className="mt-1.5 flex items-center justify-center gap-2 sm:mt-2 sm:gap-3">
            <button
              type="button"
              onClick={() => jumpToAyahIndex(activeIndex - 1)}
              disabled={!activeSurahData || activeIndex <= 0}
              title="الآية السابقة"
              aria-label="الآية السابقة"
              className={`inline-flex h-9 touch-manipulation items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition-colors disabled:opacity-40 ${
                isDark
                  ? 'border-[#2D3E35] bg-[#1A251F] hover:border-[#EA580C]'
                  : 'border-[#D1BF92] bg-[#FAF3E3] hover:border-[#EA580C]'
              }`}
            >
              <ChevronRight className="h-4 w-4" />
              <span className="hidden sm:inline">السابقة</span>
            </button>

            <button
              type="button"
              onClick={() => seekBy(-15)}
              disabled={effectiveDuration <= 0}
              aria-label="تأخير 15 ثانية"
              className={`flex h-9 w-9 touch-manipulation items-center justify-center rounded-full border transition-colors disabled:opacity-40 ${
                isDark
                  ? 'border-[#2D3E35] bg-[#1A251F] hover:border-[#EA580C]'
                  : 'border-[#D1BF92] bg-[#FAF3E3] hover:border-[#EA580C]'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full bg-[#EA580C] text-white shadow-md transition-transform hover:bg-[#C2410C] active:scale-95"
            >
              {isBuffering ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 -translate-x-0.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={() => seekBy(15)}
              disabled={effectiveDuration <= 0}
              aria-label="تقديم 15 ثانية"
              className={`flex h-9 w-9 touch-manipulation items-center justify-center rounded-full border transition-colors disabled:opacity-40 ${
                isDark
                  ? 'border-[#2D3E35] bg-[#1A251F] hover:border-[#EA580C]'
                  : 'border-[#D1BF92] bg-[#FAF3E3] hover:border-[#EA580C]'
              }`}
            >
              <RotateCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => jumpToAyahIndex(activeIndex + 1)}
              disabled={!activeSurahData || activeIndex >= activeSurahData.ayahs.length - 1}
              title="الآية التالية"
              aria-label="الآية التالية"
              className={`inline-flex h-9 touch-manipulation items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition-colors disabled:opacity-40 ${
                isDark
                  ? 'border-[#2D3E35] bg-[#1A251F] hover:border-[#EA580C]'
                  : 'border-[#D1BF92] bg-[#FAF3E3] hover:border-[#EA580C]'
              }`}
            >
              <span className="hidden sm:inline">التالية</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );

  return createPortal(modalNode, document.body);
}
