import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BASMALA_AUDIO_URL,
  QURAN_SURAHS,
  getSurahPositionKey,
  isValidRecitationVariant,
  resolveSurahVariant,
  surahNeedsBasmalaIntro,
  type QuranSurah,
  type RecitationVariantId,
} from '../data/quranSurahs';
import { useSettings } from './SettingsContext';
import { QURAN_UNDER_REVISION } from '../config/defaults';
import { prefetchMushafAlignment } from '../lib/mushafAlignmentClient';

export const PAUSE_QURAN_EVENT = 'mohamedgazia-pause-quran';
export const PAUSE_VIDEO_EVENT = 'mohamedgazia-pause-video';
export const PAUSE_TAHAJJUD_EVENT = 'mohamedgazia-pause-tahajjud';

const QURAN_POSITIONS_KEY = 'mohamedgazia-quran-positions';
const QURAN_LISTENED_KEY = 'mohamedgazia-quran-listened';
const QURAN_FAVORITES_KEY = 'mohamedgazia-quran-favorites';
const QURAN_LAST_KEY = 'mohamedgazia-quran-last';
const QURAN_LAST_VARIANT_KEY = 'mohamedgazia-quran-last-variant';
const QURAN_RATE_KEY = 'mohamedgazia-quran-rate';
const ALLOWED_RATES = [0.75, 1, 1.25, 1.5] as const;

export type SleepTimerMode = 'off' | 'end-of-surah' | 'countdown';
export type SleepTimerOption = number | 'end-of-surah' | null;

type PositionsMap = Record<string, number>;

function readPositions(): PositionsMap {
  try {
    const raw = window.localStorage.getItem(QURAN_POSITIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as PositionsMap)
      : {};
  } catch {
    return {};
  }
}

function readPositionFor(
  map: PositionsMap,
  surahNumber: number,
  variantId?: RecitationVariantId | null,
): number {
  const key = getSurahPositionKey(surahNumber, variantId);
  if (typeof map[key] === 'number') return map[key];
  // Backward-compatibility: legacy numeric key maps to default 'qasr' variant
  if (variantId === 'qasr' && typeof map[String(surahNumber)] === 'number') {
    return map[String(surahNumber)];
  }
  return 0;
}

function writePosition(
  surah: Pick<QuranSurah, 'number' | 'variantId'>,
  time: number,
): PositionsMap {
  const map = readPositions();
  const key = getSurahPositionKey(surah);
  try {
    if (!Number.isFinite(time) || time < 5) {
      let changed = false;
      if (map[key]) {
        delete map[key];
        changed = true;
      }
      if (surah.variantId === 'qasr' && map[String(surah.number)]) {
        delete map[String(surah.number)];
        changed = true;
      }
      if (changed) {
        window.localStorage.setItem(QURAN_POSITIONS_KEY, JSON.stringify(map));
      }
      return map;
    }
    map[key] = Math.floor(time);
    window.localStorage.setItem(QURAN_POSITIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
  return map;
}

function readNumberSet(key: string): Set<number> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((n) => typeof n === 'number' && n >= 1 && n <= 114));
  } catch {
    return new Set();
  }
}

function writeNumberSet(key: string, set: Set<number>) {
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set).sort((a, b) => a - b)));
  } catch {
    // ignore storage errors
  }
}

function readLastSurahNumber(): number | null {
  try {
    const raw = window.localStorage.getItem(QURAN_LAST_KEY);
    const num = raw ? Number(raw) : NaN;
    if (!Number.isInteger(num) || num < 1 || num > 114) return null;
    const surah = QURAN_SURAHS.find((s) => s.number === num);
    return surah && !surah.comingSoon && surah.streamUrl ? num : null;
  } catch {
    return null;
  }
}

function readLastSurahVariant(): RecitationVariantId | null {
  try {
    const raw = window.localStorage.getItem(QURAN_LAST_VARIANT_KEY);
    return isValidRecitationVariant(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeLastSurah(num: number, variantId?: RecitationVariantId | null) {
  try {
    window.localStorage.setItem(QURAN_LAST_KEY, String(num));
    if (isValidRecitationVariant(variantId)) {
      window.localStorage.setItem(QURAN_LAST_VARIANT_KEY, variantId);
    } else {
      window.localStorage.removeItem(QURAN_LAST_VARIANT_KEY);
    }
  } catch {
    // ignore
  }
}

function clearLastSurahStorage() {
  try {
    window.localStorage.removeItem(QURAN_LAST_KEY);
    window.localStorage.removeItem(QURAN_LAST_VARIANT_KEY);
  } catch {
    // ignore
  }
}

function readRate(): number {
  try {
    const raw = window.localStorage.getItem(QURAN_RATE_KEY);
    const num = raw ? Number(raw) : 1;
    return ALLOWED_RATES.includes(num as (typeof ALLOWED_RATES)[number]) ? num : 1;
  } catch {
    return 1;
  }
}

export const QURAN_PLAYBACK_RATES = ALLOWED_RATES;
export const QURAN_SLEEP_MINUTES = [15, 30, 60] as const;
export const QURAN_LOOP_LIMITS = [3, 5, 10] as const;

interface QuranAudioContextValue {
  currentSurah: QuranSurah | null;
  lastSurahNumber: number | null;
  lastSurahVariant: RecitationVariantId | null;
  isPlaying: boolean;
  isBuffering: boolean;
  isPlayingBasmalaIntro: boolean;
  hasError: boolean;
  currentTime: number;
  duration: number;
  repeatOne: boolean;
  playbackRate: number;
  listenedSurahs: Set<number>;
  favoriteSurahs: Set<number>;
  savedPositions: PositionsMap;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSeconds: number;
  loopStart: number | null;
  loopEnd: number | null;
  loopRepeatLimit: number | null;
  loopCompletedCount: number;
  playSurah: (surah: QuranSurah) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrev: () => void;
  seekTo: (seconds: number, options?: { play?: boolean }) => void;
  seekBy: (deltaSeconds: number) => void;
  toggleRepeatOne: () => void;
  setPlaybackRate: (rate: number) => void;
  setSleepTimer: (option: SleepTimerOption) => void;
  setLoopStartAt: (seconds?: number) => void;
  setLoopEndAt: (seconds?: number) => void;
  setLoopRepeatLimit: (limit: number | null) => void;
  clearLoop: () => void;
  closePlayer: () => void;
  isSurahListened: (num: number) => boolean;
  toggleSurahListened: (num: number) => void;
  isSurahFavorite: (num: number) => boolean;
  toggleSurahFavorite: (num: number) => void;
  getSavedSurahTime: (num: number, variantId?: RecitationVariantId | null) => number;
  clearSurahHistory: (num: number, variantId?: RecitationVariantId | null) => void;
  clearAllQuranHistory: () => void;
  /** Reads the live HTMLAudioElement.currentTime without waiting for throttled timeupdate events */
  getExactTime: () => number;
  /** Returns the underlying HTMLAudioElement for direct zero-lag event/rAF tracking */
  getAudioElement: () => HTMLAudioElement | null;
}

const QuranAudioContext = createContext<QuranAudioContextValue | null>(null);

export function QuranAudioProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const basmalaAudioRef = useRef<HTMLAudioElement | null>(null);
  const basmalaActiveRef = useRef(false);
  const currentSurahRef = useRef<QuranSurah | null>(null);
  const repeatOneRef = useRef(false);
  const sleepTimerModeRef = useRef<SleepTimerMode>('off');
  const sleepDeadlineRef = useRef<number | null>(null);
  const rateRef = useRef(1);
  const lastSaveTickRef = useRef(0);
  const pendingSeekRef = useRef<number | null>(null);
  const restoreTokenRef = useRef(0);

  const [currentSurah, setCurrentSurah] = useState<QuranSurah | null>(null);
  const [lastSurahNumber, setLastSurahNumber] = useState<number | null>(() => readLastSurahNumber());
  const [lastSurahVariant, setLastSurahVariant] = useState<RecitationVariantId | null>(() =>
    readLastSurahVariant(),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPlayingBasmalaIntro, setIsPlayingBasmalaIntro] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatOne, setRepeatOne] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState<number>(() => readRate());
  const [listenedSurahs, setListenedSurahs] = useState<Set<number>>(() =>
    readNumberSet(QURAN_LISTENED_KEY),
  );
  const [favoriteSurahs, setFavoriteSurahs] = useState<Set<number>>(() =>
    readNumberSet(QURAN_FAVORITES_KEY),
  );
  const [savedPositions, setSavedPositions] = useState<PositionsMap>(() => readPositions());
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepRemainingSeconds, setSleepRemainingSeconds] = useState(0);
  const [loopStart, setLoopStart] = useState<number | null>(null);
  const [loopEnd, setLoopEnd] = useState<number | null>(null);
  const [loopRepeatLimit, setLoopRepeatLimitState] = useState<number | null>(null);
  const [loopCompletedCount, setLoopCompletedCount] = useState(0);

  const loopStartRef = useRef<number | null>(null);
  const loopEndRef = useRef<number | null>(null);
  const loopLimitRef = useRef<number | null>(null);
  const loopCountRef = useRef(0);

  useEffect(() => {
    loopStartRef.current = loopStart;
  }, [loopStart]);

  useEffect(() => {
    loopEndRef.current = loopEnd;
  }, [loopEnd]);

  useEffect(() => {
    loopLimitRef.current = loopRepeatLimit;
  }, [loopRepeatLimit]);

  useEffect(() => {
    loopCountRef.current = loopCompletedCount;
  }, [loopCompletedCount]);

  useEffect(() => {
    currentSurahRef.current = currentSurah;
  }, [currentSurah]);

  useEffect(() => {
    repeatOneRef.current = repeatOne;
  }, [repeatOne]);

  useEffect(() => {
    sleepTimerModeRef.current = sleepTimerMode;
  }, [sleepTimerMode]);

  useEffect(() => {
    rateRef.current = playbackRate;
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const persistPosition = useCallback(
    (surah: Pick<QuranSurah, 'number' | 'variantId'>, time: number) => {
      const nextMap = writePosition(surah, time);
      setSavedPositions({ ...nextMap });
    },
    [],
  );

  const clearSleepTimer = useCallback(() => {
    sleepDeadlineRef.current = null;
    sleepTimerModeRef.current = 'off';
    setSleepTimerMode('off');
    setSleepRemainingSeconds(0);
  }, []);

  const clearLoop = useCallback(() => {
    loopStartRef.current = null;
    loopEndRef.current = null;
    loopCountRef.current = 0;
    setLoopStart(null);
    setLoopEnd(null);
    setLoopCompletedCount(0);
  }, []);

  const setLoopStartAt = useCallback((seconds?: number) => {
    const audio = audioRef.current;
    const raw = typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : audio?.currentTime ?? 0;
    const val = Math.max(0, Math.floor(raw));
    loopStartRef.current = val;
    loopCountRef.current = 0;
    setLoopStart(val);
    setLoopCompletedCount(0);
    if (loopEndRef.current !== null && loopEndRef.current <= val + 1) {
      loopEndRef.current = null;
      setLoopEnd(null);
    }
  }, []);

  const setLoopEndAt = useCallback((seconds?: number) => {
    const audio = audioRef.current;
    const raw = typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : audio?.currentTime ?? 0;
    const val = Math.max(0, Math.floor(raw));
    if (loopStartRef.current === null) {
      loopStartRef.current = val;
      setLoopStart(val);
      return;
    }
    if (val <= loopStartRef.current + 1) {
      return;
    }
    loopEndRef.current = val;
    loopCountRef.current = 0;
    setLoopEnd(val);
    setLoopCompletedCount(0);
  }, []);

  const setLoopRepeatLimit = useCallback((limit: number | null) => {
    loopLimitRef.current = limit;
    loopCountRef.current = 0;
    setLoopRepeatLimitState(limit);
    setLoopCompletedCount(0);
  }, []);

  const setSleepTimer = useCallback(
    (option: SleepTimerOption) => {
      if (!option) {
        clearSleepTimer();
        return;
      }
      if (option === 'end-of-surah') {
        sleepDeadlineRef.current = null;
        sleepTimerModeRef.current = 'end-of-surah';
        setSleepTimerMode('end-of-surah');
        setSleepRemainingSeconds(0);
        return;
      }
      const totalSeconds = Math.max(60, Math.round(option * 60));
      sleepDeadlineRef.current = Date.now() + totalSeconds * 1000;
      sleepTimerModeRef.current = 'countdown';
      setSleepTimerMode('countdown');
      setSleepRemainingSeconds(totalSeconds);
    },
    [clearSleepTimer],
  );

  // Countdown tick for sleep timer
  useEffect(() => {
    if (sleepTimerMode !== 'countdown') return;
    const id = window.setInterval(() => {
      const deadline = sleepDeadlineRef.current;
      if (!deadline) return;
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSleepRemainingSeconds(remaining);
      if (remaining <= 0) {
        const audio = audioRef.current;
        if (audio && !audio.paused) {
          audio.pause();
        }
        clearSleepTimer();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepTimerMode, clearSleepTimer]);

  const markListened = useCallback((surahNumber: number, listened = true) => {
    setListenedSurahs((prev) => {
      const has = prev.has(surahNumber);
      if (listened === has) return prev;
      const next = new Set(prev);
      if (listened) next.add(surahNumber);
      else next.delete(surahNumber);
      writeNumberSet(QURAN_LISTENED_KEY, next);
      return next;
    });
  }, []);

  const toggleSurahListened = useCallback((surahNumber: number) => {
    setListenedSurahs((prev) => {
      const next = new Set(prev);
      if (next.has(surahNumber)) next.delete(surahNumber);
      else next.add(surahNumber);
      writeNumberSet(QURAN_LISTENED_KEY, next);
      return next;
    });
  }, []);

  const isSurahListened = useCallback(
    (num: number) => listenedSurahs.has(num),
    [listenedSurahs],
  );

  const toggleSurahFavorite = useCallback((surahNumber: number) => {
    setFavoriteSurahs((prev) => {
      const next = new Set(prev);
      if (next.has(surahNumber)) next.delete(surahNumber);
      else next.add(surahNumber);
      writeNumberSet(QURAN_FAVORITES_KEY, next);
      return next;
    });
  }, []);

  const isSurahFavorite = useCallback(
    (num: number) => favoriteSurahs.has(num),
    [favoriteSurahs],
  );

  const getSavedSurahTime = useCallback(
    (num: number, variantId?: RecitationVariantId | null) =>
      readPositionFor(savedPositions, num, variantId),
    [savedPositions],
  );

  const clearSurahHistory = useCallback(
    (surahNumber: number, variantId?: RecitationVariantId | null) => {
      setSavedPositions((prev) => {
        const next: PositionsMap = { ...prev };
        let changed = false;
        if (variantId) {
          const vKey = getSurahPositionKey(surahNumber, variantId);
          if (vKey in next) {
            delete next[vKey];
            changed = true;
          }
          if (variantId === 'qasr' && String(surahNumber) in next) {
            delete next[String(surahNumber)];
            changed = true;
          }
        } else {
          for (const key of Object.keys(next)) {
            if (key === String(surahNumber) || key.startsWith(`${surahNumber}:`)) {
              delete next[key];
              changed = true;
            }
          }
        }
        if (changed) {
          try {
            window.localStorage.setItem(QURAN_POSITIONS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        }
        return prev;
      });

      setListenedSurahs((prev) => {
        if (!prev.has(surahNumber)) return prev;
        const next = new Set(prev);
        next.delete(surahNumber);
        writeNumberSet(QURAN_LISTENED_KEY, next);
        return next;
      });

      setLastSurahNumber((prevNum) => {
        if (prevNum !== surahNumber) return prevNum;
        if (variantId && lastSurahVariant && lastSurahVariant !== variantId) {
          return prevNum;
        }
        clearLastSurahStorage();
        setLastSurahVariant(null);
        return null;
      });

      const audio = audioRef.current;
      const cur = currentSurahRef.current;
      if (
        audio &&
        cur &&
        cur.number === surahNumber &&
        (!variantId || cur.variantId === variantId) &&
        audio.paused
      ) {
        try {
          audio.currentTime = 0;
        } catch {
          // ignore
        }
        setCurrentTime(0);
      }
    },
    [lastSurahVariant],
  );

  const clearAllQuranHistory = useCallback(() => {
    try {
      window.localStorage.removeItem(QURAN_POSITIONS_KEY);
      window.localStorage.removeItem(QURAN_LISTENED_KEY);
    } catch {
      // ignore
    }
    clearLastSurahStorage();
    setSavedPositions({});
    setListenedSurahs(new Set());
    setLastSurahNumber(null);
    setLastSurahVariant(null);

    const audio = audioRef.current;
    if (audio && audio.paused && currentSurahRef.current) {
      try {
        audio.currentTime = 0;
      } catch {
        // ignore
      }
      setCurrentTime(0);
    }
  }, []);

  const stopBasmalaIntro = useCallback(() => {
    const basmala = basmalaAudioRef.current;
    if (basmala && !basmala.paused) {
      basmala.pause();
    }
    if (basmala) {
      try {
        basmala.currentTime = 0;
      } catch {
        // ignore
      }
    }
    basmalaActiveRef.current = false;
    setIsPlayingBasmalaIntro(false);
  }, []);

  const loadAndPlay = useCallback(
    (rawSurah: QuranSurah) => {
      if (QURAN_UNDER_REVISION) return;
      const audio = audioRef.current;
      const surah = resolveSurahVariant(rawSurah, rawSurah.variantId);
      if (!audio || surah.comingSoon || !surah.streamUrl) return;

      // Pause any active YouTube video or SoundCloud Tahajjud so audio never collides
      window.dispatchEvent(new CustomEvent(PAUSE_VIDEO_EVENT));
      window.dispatchEvent(new CustomEvent(PAUSE_TAHAJJUD_EVENT));

      // Cancel any running Basmala intro before switching or replaying
      stopBasmalaIntro();

      // Persist previous surah's playback position before switching
      const prevSurah = currentSurahRef.current;
      const prevKey = prevSurah ? getSurahPositionKey(prevSurah) : null;
      const nextKey = getSurahPositionKey(surah);
      if (prevSurah && prevKey !== nextKey && audio.currentTime > 5) {
        persistPosition(prevSurah, audio.currentTime);
      }

      const savedTime = readPositionFor(readPositions(), surah.number, surah.variantId);
      const isSame =
        prevKey === nextKey &&
        (audio.getAttribute('src') === surah.streamUrl || audio.src === surah.streamUrl);

      setHasError(false);
      setCurrentSurah(surah);
      currentSurahRef.current = surah;
      setLastSurahNumber(surah.number);
      setLastSurahVariant(surah.variantId ?? null);
      writeLastSurah(surah.number, surah.variantId ?? null);

      // Silently warm exact acoustic ayah timings so opening the Mushaf is instant and accurate
      prefetchMushafAlignment(surah.number, surah.variantId ?? null);

      if (!isSame) {
        clearLoop();
        const myToken = ++restoreTokenRef.current;
        pendingSeekRef.current = null;
        setIsBuffering(true);
        setCurrentTime(savedTime);
        setDuration(surah.durationSeconds || 0);
        audio.src = surah.streamUrl;
        audio.playbackRate = rateRef.current;
        audio.load();
        if (savedTime > 5) {
          const restoreOnReady = () => {
            if (restoreTokenRef.current !== myToken || pendingSeekRef.current !== null) return;
            try {
              if (Number.isFinite(audio.duration) && savedTime < audio.duration - 5) {
                audio.currentTime = savedTime;
                setCurrentTime(savedTime);
              }
            } catch {
              // ignore seek errors before ready
            }
          };
          audio.addEventListener('loadedmetadata', restoreOnReady, { once: true });
        }
      }

      const shouldPlayBasmala =
        surahNeedsBasmalaIntro(surah) &&
        (!isSame ? savedTime <= 5 : audio.currentTime < 1);

      const startMainAudio = () => {
        audio
          .play()
          .then(() => {
            void import('../services/analyticsService')
              .then((m) => m.trackSurahPlay(surah))
              .catch(() => undefined);
          })
          .catch(() => {
            setIsPlaying(false);
            setIsBuffering(false);
          });
      };

      const basmala = basmalaAudioRef.current;
      if (shouldPlayBasmala && basmala) {
        audio.pause();
        basmalaActiveRef.current = true;
        setIsPlayingBasmalaIntro(true);
        setIsBuffering(false);
        basmala.playbackRate = rateRef.current;
        try {
          basmala.currentTime = 0;
        } catch {
          // ignore
        }
        basmala
          .play()
          .then(() => {
            setIsPlaying(true);
            void import('../services/analyticsService')
              .then((m) => m.trackSurahPlay(surah))
              .catch(() => undefined);
          })
          .catch(() => {
            stopBasmalaIntro();
            startMainAudio();
          });
        return;
      }

      startMainAudio();
    },
    [persistPosition, clearLoop, stopBasmalaIntro],
  );

  const playSurah = useCallback(
    (rawSurah: QuranSurah) => {
      if (QURAN_UNDER_REVISION) return;
      const surah = resolveSurahVariant(rawSurah, rawSurah.variantId);
      if (surah.comingSoon || !surah.streamUrl) return;
      const audio = audioRef.current;
      const basmala = basmalaAudioRef.current;
      const cur = currentSurahRef.current;
      if (
        cur &&
        getSurahPositionKey(cur) === getSurahPositionKey(surah) &&
        audio
      ) {
        if (basmalaActiveRef.current && basmala) {
          if (basmala.paused) {
            window.dispatchEvent(new CustomEvent(PAUSE_VIDEO_EVENT));
            window.dispatchEvent(new CustomEvent(PAUSE_TAHAJJUD_EVENT));
            setHasError(false);
            basmala.play().catch(() => {
              stopBasmalaIntro();
              setIsPlaying(false);
            });
          } else {
            basmala.pause();
          }
          return;
        }
        if (audio.paused) {
          window.dispatchEvent(new CustomEvent(PAUSE_VIDEO_EVENT));
          window.dispatchEvent(new CustomEvent(PAUSE_TAHAJJUD_EVENT));
          setHasError(false);
          audio.play().catch(() => {
            setIsPlaying(false);
            setIsBuffering(false);
          });
        } else {
          audio.pause();
        }
        return;
      }
      loadAndPlay(surah);
    },
    [loadAndPlay, stopBasmalaIntro],
  );

  const togglePlayPause = useCallback(() => {
    if (QURAN_UNDER_REVISION) return;
    const audio = audioRef.current;
    const basmala = basmalaAudioRef.current;
    if (!audio || !currentSurahRef.current) return;
    if (basmalaActiveRef.current && basmala) {
      if (basmala.paused) {
        window.dispatchEvent(new CustomEvent(PAUSE_VIDEO_EVENT));
        window.dispatchEvent(new CustomEvent(PAUSE_TAHAJJUD_EVENT));
        setHasError(false);
        basmala.play().catch(() => {
          stopBasmalaIntro();
          setIsPlaying(false);
        });
      } else {
        basmala.pause();
      }
      return;
    }
    if (audio.paused) {
      window.dispatchEvent(new CustomEvent(PAUSE_VIDEO_EVENT));
      window.dispatchEvent(new CustomEvent(PAUSE_TAHAJJUD_EVENT));
      setHasError(false);
      audio.play().catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
      });
    } else {
      audio.pause();
    }
  }, [stopBasmalaIntro]);

  const playNext = useCallback(() => {
    if (QURAN_UNDER_REVISION) return;
    const cur = currentSurahRef.current;
    if (!cur) return;
    const playable = QURAN_SURAHS.filter((s) => !s.comingSoon && Boolean(s.streamUrl));
    if (playable.length === 0) return;
    const idx = playable.findIndex((s) => s.number === cur.number);
    const next = playable[(idx + 1) % playable.length];
    loadAndPlay(next);
  }, [loadAndPlay]);

  const playPrev = useCallback(() => {
    if (QURAN_UNDER_REVISION) return;
    const cur = currentSurahRef.current;
    if (!cur) return;
    const playable = QURAN_SURAHS.filter((s) => !s.comingSoon && Boolean(s.streamUrl));
    if (playable.length === 0) return;
    const idx = playable.findIndex((s) => s.number === cur.number);
    const prev = playable[(idx - 1 + playable.length) % playable.length];
    loadAndPlay(prev);
  }, [loadAndPlay]);

  const seekTo = useCallback((seconds: number, options?: { play?: boolean }) => {
    if (QURAN_UNDER_REVISION) return;
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;

    // Seeking into the surah always cancels the Basmala intro and jumps to the recording
    if (basmalaActiveRef.current) {
      stopBasmalaIntro();
    }

    // Cancel any pending resume-position restore so manual seeks always win
    restoreTokenRef.current += 1;

    const maxDur =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : currentSurahRef.current?.durationSeconds && currentSurahRef.current.durationSeconds > 0
          ? currentSurahRef.current.durationSeconds
          : Math.max(0, seconds);
    const clamped = Math.max(0, Math.min(maxDur, seconds));

    setCurrentTime(clamped);

    if (audio.readyState < 1) {
      pendingSeekRef.current = clamped;
    } else {
      pendingSeekRef.current = null;
      try {
        audio.currentTime = clamped;
      } catch {
        pendingSeekRef.current = clamped;
      }
    }

    if (options?.play && audio.paused && currentSurahRef.current) {
      window.dispatchEvent(new CustomEvent(PAUSE_VIDEO_EVENT));
      window.dispatchEvent(new CustomEvent(PAUSE_TAHAJJUD_EVENT));
      setHasError(false);
      audio.play().catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
      });
    }
  }, [stopBasmalaIntro]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      seekTo(audio.currentTime + deltaSeconds);
    },
    [seekTo],
  );

  const toggleRepeatOne = useCallback(() => {
    setRepeatOne((r) => !r);
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (basmalaAudioRef.current) {
      basmalaAudioRef.current.playbackRate = rate;
    }
    try {
      window.localStorage.setItem(QURAN_RATE_KEY, String(rate));
    } catch {
      // ignore
    }
  }, []);

  const getExactTime = useCallback(() => {
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.currentTime)) {
      return audio.currentTime;
    }
    return 0;
  }, []);

  const getAudioElement = useCallback(() => audioRef.current, []);

  const closePlayer = useCallback(() => {
    stopBasmalaIntro();
    const audio = audioRef.current;
    const cur = currentSurahRef.current;
    if (audio && cur) {
      persistPosition(cur, audio.currentTime);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    clearSleepTimer();
    clearLoop();
    setCurrentSurah(null);
    currentSurahRef.current = null;
    setIsPlaying(false);
    setIsBuffering(false);
    setHasError(false);
    setCurrentTime(0);
    setDuration(0);
  }, [stopBasmalaIntro, clearSleepTimer, clearLoop, persistPosition]);

  // Create persistent single HTML5 audio element
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;

    const basmala = new Audio(BASMALA_AUDIO_URL);
    basmala.preload = 'none';
    basmalaAudioRef.current = basmala;

    const onBasmalaPlay = () => {
      if (!basmalaActiveRef.current) return;
      setIsPlaying(true);
      setHasError(false);
    };
    const onBasmalaPause = () => {
      if (!basmalaActiveRef.current) return;
      setIsPlaying(false);
    };
    const handoffFromBasmala = () => {
      if (!basmalaActiveRef.current) return;
      basmalaActiveRef.current = false;
      setIsPlayingBasmalaIntro(false);
      if (!currentSurahRef.current || QURAN_UNDER_REVISION) return;
      try {
        audio.currentTime = 0;
      } catch {
        // ignore
      }
      audio.playbackRate = rateRef.current;
      audio.play().catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
      });
    };
    basmala.addEventListener('play', onBasmalaPlay);
    basmala.addEventListener('pause', onBasmalaPause);
    basmala.addEventListener('ended', handoffFromBasmala);
    basmala.addEventListener('error', handoffFromBasmala);

    const onPlay = () => {
      setIsPlaying(true);
      setHasError(false);
    };
    const onPlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      const cur = currentSurahRef.current;
      if (cur && audio.currentTime > 5) {
        persistPosition(cur, audio.currentTime);
      }
    };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onLoadedMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      if (pendingSeekRef.current !== null) {
        const target = pendingSeekRef.current;
        pendingSeekRef.current = null;
        try {
          const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : target;
          const clamped = Math.max(0, Math.min(maxDur, target));
          audio.currentTime = clamped;
          setCurrentTime(clamped);
        } catch {
          // ignore seek error
        }
      }
    };
    const onSeeked = () => {
      if (Number.isFinite(audio.currentTime)) {
        setCurrentTime(audio.currentTime);
      }
    };
    const onTimeUpdate = () => {
      const a = loopStartRef.current;
      const b = loopEndRef.current;
      if (a !== null && b !== null && b > a + 1 && !audio.paused && audio.currentTime >= b) {
        const limit = loopLimitRef.current;
        const nextCount = loopCountRef.current + 1;
        if (limit !== null && nextCount >= limit) {
          audio.pause();
          loopCountRef.current = 0;
          setLoopCompletedCount(0);
          return;
        }
        loopCountRef.current = nextCount;
        setLoopCompletedCount(nextCount);
        try {
          audio.currentTime = a;
          setCurrentTime(a);
        } catch {
          // ignore seek errors
        }
        return;
      }

      setCurrentTime(audio.currentTime);
      const now = Date.now();
      const cur = currentSurahRef.current;
      if (cur && now - lastSaveTickRef.current > 5000 && audio.currentTime > 5) {
        lastSaveTickRef.current = now;
        persistPosition(cur, audio.currentTime);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      const cur = currentSurahRef.current;
      if (cur) {
        persistPosition(cur, 0);
        markListened(cur.number, true);
        if (sleepTimerModeRef.current === 'end-of-surah') {
          clearSleepTimer();
          return;
        }
        if (QURAN_UNDER_REVISION) return;
        if (repeatOneRef.current) {
          audio.currentTime = 0;
          audio.play().catch(() => undefined);
        } else {
          const playable = QURAN_SURAHS.filter((s) => !s.comingSoon && Boolean(s.streamUrl));
          const idx = playable.findIndex((s) => s.number === cur.number);
          if (idx >= 0 && idx < playable.length - 1) {
            loadAndPlay(playable[idx + 1]);
          }
        }
      }
    };
    const onError = () => {
      if (!currentSurahRef.current) return;
      setIsPlaying(false);
      setIsBuffering(false);
      setHasError(true);
    };

    const onExternalPause = () => {
      if (basmalaActiveRef.current && !basmala.paused) basmala.pause();
      if (!audio.paused) audio.pause();
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('seeked', onSeeked);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    window.addEventListener(PAUSE_QURAN_EVENT, onExternalPause);

    return () => {
      window.removeEventListener(PAUSE_QURAN_EVENT, onExternalPause);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('seeked', onSeeked);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.removeAttribute('src');
      audioRef.current = null;
      basmala.removeEventListener('play', onBasmalaPlay);
      basmala.removeEventListener('pause', onBasmalaPause);
      basmala.removeEventListener('ended', handoffFromBasmala);
      basmala.removeEventListener('error', handoffFromBasmala);
      basmala.pause();
      basmala.removeAttribute('src');
      basmalaAudioRef.current = null;
      basmalaActiveRef.current = false;
    };
  }, [loadAndPlay, markListened, persistPosition, clearSleepTimer]);

  // Save final position before unload
  useEffect(() => {
    const onBeforeUnload = () => {
      const audio = audioRef.current;
      const cur = currentSurahRef.current;
      if (audio && cur && audio.currentTime > 5) {
        writePosition(cur, audio.currentTime);
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Media Session API lock-screen controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentSurah) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentSurah.variantLabel
          ? `${currentSurah.name} (${currentSurah.variantLabel})`
          : currentSurah.name,
        artist: settings.sheikhName,
        album: 'القرآن الكريم — المصحف المرتل',
        artwork: [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }],
      });
    } catch {
      // ignore
    }

    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // unsupported
      }
    };

    safeSet('play', () => togglePlayPause());
    safeSet('pause', () => togglePlayPause());
    safeSet('stop', () => closePlayer());
    safeSet('previoustrack', () => playPrev());
    safeSet('nexttrack', () => playNext());
    safeSet('seekbackward', () => seekBy(-15));
    safeSet('seekforward', () => seekBy(15));

    return () => {
      safeSet('play', null);
      safeSet('pause', null);
      safeSet('stop', null);
      safeSet('previoustrack', null);
      safeSet('nexttrack', null);
      safeSet('seekbackward', null);
      safeSet('seekforward', null);
    };
  }, [currentSurah, settings.sheikhName, togglePlayPause, closePlayer, playPrev, playNext, seekBy]);

  return (
    <QuranAudioContext.Provider
      value={{
        currentSurah,
        lastSurahNumber,
        lastSurahVariant,
        isPlaying,
        isBuffering,
        isPlayingBasmalaIntro,
        hasError,
        currentTime,
        duration,
        repeatOne,
        playbackRate,
        listenedSurahs,
        favoriteSurahs,
        savedPositions,
        sleepTimerMode,
        sleepRemainingSeconds,
        loopStart,
        loopEnd,
        loopRepeatLimit,
        loopCompletedCount,
        playSurah,
        togglePlayPause,
        playNext,
        playPrev,
        seekTo,
        seekBy,
        toggleRepeatOne,
        setPlaybackRate,
        setSleepTimer,
        setLoopStartAt,
        setLoopEndAt,
        setLoopRepeatLimit,
        clearLoop,
        closePlayer,
        isSurahListened,
        toggleSurahListened,
        isSurahFavorite,
        toggleSurahFavorite,
        getSavedSurahTime,
        clearSurahHistory,
        clearAllQuranHistory,
        getExactTime,
        getAudioElement,
      }}
    >
      {children}
    </QuranAudioContext.Provider>
  );
}

export function useQuranAudio() {
  const ctx = useContext(QuranAudioContext);
  if (!ctx) throw new Error('useQuranAudio must be used inside QuranAudioProvider');
  return ctx;
}
