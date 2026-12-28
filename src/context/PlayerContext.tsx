import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useSettings } from './SettingsContext';
import {
  DEFAULT_PLAYBACK_RATES,
  clearPlaybackPosition,
  getSavedPlaybackPosition,
  loadSavedPlaybackRate,
  markVideoWatched,
  savePlaybackPosition,
  savePlaybackRate,
} from '../lib/playbackStorage';
import {
  PAUSE_QURAN_EVENT,
  PAUSE_TAHAJJUD_EVENT,
  PAUSE_VIDEO_EVENT,
} from './QuranAudioContext';

export interface PlayerTrack {
  appVideoId: string;
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string;
  seriesTitle?: string;
  youtubeUrl?: string;
}

interface YTPlayerInstance {
  loadVideoById: (id: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setPlaybackRate?: (suggestedRate: number) => void;
  getPlaybackRate?: () => number;
  getAvailablePlaybackRates?: () => number[];
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    config: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: () => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface PlayerContextValue {
  track: PlayerTrack | null;
  queue: PlayerTrack[];
  isPlaying: boolean;
  isBuffering: boolean;
  hasError: boolean;
  isMinimized: boolean;
  audioMode: boolean;
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  playbackRate: number;
  availableRates: number[];
  speedSupported: boolean;
  resumePrompt: { youtubeVideoId: string; time: number } | null;
  slotElement: HTMLElement | null;
  activeSlotVideoId: string | null;
  playTrack: (next: PlayerTrack, nextQueue?: PlayerTrack[]) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrev: () => void;
  seekBy: (deltaSeconds: number) => void;
  setPlaybackRate: (rate: number) => void;
  resumeFromSaved: () => void;
  dismissResumePrompt: () => void;
  setMinimized: (value: boolean) => void;
  setAudioMode: (value: boolean) => void;
  toggleWakeLock: () => Promise<void>;
  closePlayer: () => void;
  registerSlotElement: (appVideoId: string, el: HTMLElement | null) => void;
  attachHostElement: (el: HTMLDivElement | null) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YT API unavailable'));
      }
    };
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }
  });
  return ytApiPromise;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [queue, setQueue] = useState<PlayerTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [audioMode, setAudioMode] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState<number>(() => loadSavedPlaybackRate());
  const [availableRates, setAvailableRates] = useState<number[]>([...DEFAULT_PLAYBACK_RATES]);
  const [speedSupported, setSpeedSupported] = useState(true);
  const [resumePrompt, setResumePrompt] = useState<{ youtubeVideoId: string; time: number } | null>(null);
  const [slotElement, setSlotElement] = useState<HTMLElement | null>(null);
  const [activeSlotVideoId, setActiveSlotVideoId] = useState<string | null>(null);

  const playerRef = useRef<YTPlayerInstance | null>(null);
  const hostElRef = useRef<HTMLDivElement | null>(null);
  const currentVideoIdRef = useRef<string | null>(null);
  const activeSlotVideoIdRef = useRef<string | null>(null);
  const trackRef = useRef<PlayerTrack | null>(null);
  const queueRef = useRef<PlayerTrack[]>([]);
  const playbackRateRef = useRef<number>(playbackRate);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const wakeLockDesiredRef = useRef(false);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  const wakeLockSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;

  useEffect(() => {
    trackRef.current = track;
  }, [track]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  const attachHostElement = useCallback((el: HTMLDivElement | null) => {
    hostElRef.current = el;
  }, []);

  const registerSlotElement = useCallback((appVideoId: string, el: HTMLElement | null) => {
    if (el) {
      activeSlotVideoIdRef.current = appVideoId;
      setActiveSlotVideoId(appVideoId);
      setSlotElement(el);
    } else if (activeSlotVideoIdRef.current === appVideoId) {
      activeSlotVideoIdRef.current = null;
      setActiveSlotVideoId(null);
      setSlotElement(null);
    }
  }, []);

  const ensurePlayerAndLoad = useCallback(async (youtubeVideoId: string) => {
    window.dispatchEvent(new CustomEvent(PAUSE_QURAN_EVENT));
    window.dispatchEvent(new CustomEvent(PAUSE_TAHAJJUD_EVENT));
    setHasError(false);
    setIsBuffering(true);
    try {
      const YT = await loadYouTubeIframeApi();
      const host = hostElRef.current;
      if (!host) return;

      if (playerRef.current && currentVideoIdRef.current !== youtubeVideoId) {
        currentVideoIdRef.current = youtubeVideoId;
        playerRef.current.loadVideoById(youtubeVideoId);
        return;
      }

      if (playerRef.current && currentVideoIdRef.current === youtubeVideoId) {
        playerRef.current.playVideo();
        return;
      }

      // Fresh player instance inside the persistent host container
      const inner = document.createElement('div');
      inner.style.width = '100%';
      inner.style.height = '100%';
      host.innerHTML = '';
      host.appendChild(inner);
      currentVideoIdRef.current = youtubeVideoId;

      playerRef.current = new YT.Player(inner, {
        videoId: youtubeVideoId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          hl: 'ar',
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            const p = playerRef.current;
            if (!p) return;
            // Verify runtime playback rate API availability on youtube-nocookie embeds
            try {
              if (typeof p.getAvailablePlaybackRates === 'function' && typeof p.setPlaybackRate === 'function') {
                const rates = p.getAvailablePlaybackRates();
                if (Array.isArray(rates) && rates.length > 0) {
                  const filtered = DEFAULT_PLAYBACK_RATES.filter((r) => rates.includes(r));
                  setAvailableRates(filtered.length > 0 ? [...filtered] : rates);
                  setSpeedSupported(true);
                  const desired = playbackRateRef.current;
                  if (desired !== 1 && rates.includes(desired)) {
                    p.setPlaybackRate(desired);
                  }
                } else {
                  setSpeedSupported(false);
                }
              } else {
                setSpeedSupported(false);
              }
            } catch {
              setSpeedSupported(false);
            }
            p.playVideo();
          },
          onStateChange: (event) => {
            const state = event.data;
            if (state === YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              setIsBuffering(false);
              const active = trackRef.current;
              if (active) {
                const payload = {
                  id: active.appVideoId || active.youtubeVideoId,
                  title: active.title,
                };
                void import('../services/analyticsService')
                  .then((m) => m.trackVideoPlay(payload))
                  .catch(() => undefined);
              }
              // Re-apply preferred speed when switching videos inside the same iframe
              try {
                const p = playerRef.current;
                if (p && typeof p.setPlaybackRate === 'function' && playbackRateRef.current !== 1) {
                  p.setPlaybackRate(playbackRateRef.current);
                }
              } catch {
                // ignore
              }
            } else if (state === YT.PlayerState.PAUSED) {
              setIsPlaying(false);
              setIsBuffering(false);
              // Persist exact position immediately on pause
              try {
                const p = playerRef.current;
                const ytId = currentVideoIdRef.current;
                if (p && ytId) {
                  savePlaybackPosition(ytId, p.getCurrentTime(), p.getDuration());
                }
              } catch {
                // ignore
              }
            } else if (state === YT.PlayerState.BUFFERING) {
              setIsBuffering(true);
            } else if (state === YT.PlayerState.ENDED) {
              setIsPlaying(false);
              setIsBuffering(false);
              if (currentVideoIdRef.current) {
                clearPlaybackPosition(currentVideoIdRef.current);
                markVideoWatched(currentVideoIdRef.current, true);
              }
              setResumePrompt(null);
              // Auto-advance to next episode in queue if available
              const cur = trackRef.current;
              const list = queueRef.current;
              if (cur && list.length > 1) {
                const idx = list.findIndex((t) => t.appVideoId === cur.appVideoId);
                if (idx >= 0 && idx < list.length - 1) {
                  const nextTrack = list[idx + 1];
                  trackRef.current = nextTrack;
                  setTrack(nextTrack);
                  const saved = getSavedPlaybackPosition(nextTrack.youtubeVideoId);
                  setResumePrompt(saved ? { youtubeVideoId: nextTrack.youtubeVideoId, time: saved.time } : null);
                  void ensurePlayerAndLoad(nextTrack.youtubeVideoId);
                }
              }
            }
          },
          onError: () => {
            setIsPlaying(false);
            setIsBuffering(false);
            setHasError(true);
          },
        },
      });
    } catch {
      setIsPlaying(false);
      setIsBuffering(false);
      setHasError(true);
    }
  }, []);

  const playTrack = useCallback(
    (next: PlayerTrack, nextQueue?: PlayerTrack[]) => {
      if (nextQueue && nextQueue.length > 0) {
        setQueue(nextQueue);
      } else if (queueRef.current.length === 0) {
        setQueue([next]);
      }
      // Save current track's position before switching
      if (playerRef.current && currentVideoIdRef.current && currentVideoIdRef.current !== next.youtubeVideoId) {
        try {
          savePlaybackPosition(
            currentVideoIdRef.current,
            playerRef.current.getCurrentTime(),
            playerRef.current.getDuration(),
          );
        } catch {
          // ignore
        }
      }
      if (currentVideoIdRef.current !== next.youtubeVideoId) {
        const saved = getSavedPlaybackPosition(next.youtubeVideoId);
        setResumePrompt(saved ? { youtubeVideoId: next.youtubeVideoId, time: saved.time } : null);
      }
      trackRef.current = next;
      setTrack(next);
      setIsMinimized(false);
      void ensurePlayerAndLoad(next.youtubeVideoId);
    },
    [ensurePlayerAndLoad],
  );

  const togglePlayPause = useCallback(() => {
    const p = playerRef.current;
    if (!p) {
      if (trackRef.current) {
        void ensurePlayerAndLoad(trackRef.current.youtubeVideoId);
      }
      return;
    }
    try {
      if (isPlaying) {
        p.pauseVideo();
      } else {
        p.playVideo();
      }
    } catch {
      // ignore if player not ready
    }
  }, [isPlaying, ensurePlayerAndLoad]);

  const playNext = useCallback(() => {
    const cur = trackRef.current;
    const list = queueRef.current;
    if (!cur || list.length < 2) return;
    if (playerRef.current && currentVideoIdRef.current) {
      try {
        savePlaybackPosition(
          currentVideoIdRef.current,
          playerRef.current.getCurrentTime(),
          playerRef.current.getDuration(),
        );
      } catch {
        // ignore
      }
    }
    const idx = list.findIndex((t) => t.appVideoId === cur.appVideoId);
    const nextIdx = idx >= 0 ? (idx + 1) % list.length : 0;
    const nextTrack = list[nextIdx];
    const saved = getSavedPlaybackPosition(nextTrack.youtubeVideoId);
    setResumePrompt(saved ? { youtubeVideoId: nextTrack.youtubeVideoId, time: saved.time } : null);
    trackRef.current = nextTrack;
    setTrack(nextTrack);
    void ensurePlayerAndLoad(nextTrack.youtubeVideoId);
  }, [ensurePlayerAndLoad]);

  const playPrev = useCallback(() => {
    const cur = trackRef.current;
    const list = queueRef.current;
    if (!cur || list.length < 2) return;
    if (playerRef.current && currentVideoIdRef.current) {
      try {
        savePlaybackPosition(
          currentVideoIdRef.current,
          playerRef.current.getCurrentTime(),
          playerRef.current.getDuration(),
        );
      } catch {
        // ignore
      }
    }
    const idx = list.findIndex((t) => t.appVideoId === cur.appVideoId);
    const prevIdx = idx > 0 ? idx - 1 : list.length - 1;
    const prevTrack = list[prevIdx];
    const saved = getSavedPlaybackPosition(prevTrack.youtubeVideoId);
    setResumePrompt(saved ? { youtubeVideoId: prevTrack.youtubeVideoId, time: saved.time } : null);
    trackRef.current = prevTrack;
    setTrack(prevTrack);
    void ensurePlayerAndLoad(prevTrack.youtubeVideoId);
  }, [ensurePlayerAndLoad]);

  const seekBy = useCallback((deltaSeconds: number) => {
    const p = playerRef.current;
    if (!p) return;
    try {
      const now = p.getCurrentTime();
      const dur = p.getDuration();
      const target = Math.max(0, Math.min(dur > 0 ? dur : now + deltaSeconds, now + deltaSeconds));
      p.seekTo(target, true);
    } catch {
      // ignore
    }
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    playbackRateRef.current = rate;
    savePlaybackRate(rate);
    const p = playerRef.current;
    if (!p) return;
    try {
      if (typeof p.setPlaybackRate === 'function') {
        p.setPlaybackRate(rate);
      }
    } catch {
      // ignore if YouTube embed blocks rate change
    }
  }, []);

  const resumeFromSaved = useCallback(() => {
    if (!resumePrompt) return;
    const p = playerRef.current;
    if (p && currentVideoIdRef.current === resumePrompt.youtubeVideoId) {
      try {
        p.seekTo(resumePrompt.time, true);
        p.playVideo();
      } catch {
        // ignore
      }
    }
    setResumePrompt(null);
  }, [resumePrompt]);

  const dismissResumePrompt = useCallback(() => {
    if (resumePrompt) {
      clearPlaybackPosition(resumePrompt.youtubeVideoId);
    }
    setResumePrompt(null);
  }, [resumePrompt]);

  const releaseWakeLock = useCallback(async () => {
    wakeLockDesiredRef.current = false;
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // ignore
      }
      wakeLockRef.current = null;
    }
    setWakeLockActive(false);
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (!wakeLockSupported) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener('release', () => {
        wakeLockRef.current = null;
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
    }
  }, [wakeLockSupported]);

  const toggleWakeLock = useCallback(async () => {
    if (wakeLockActive || wakeLockDesiredRef.current) {
      await releaseWakeLock();
    } else {
      wakeLockDesiredRef.current = true;
      await acquireWakeLock();
    }
  }, [wakeLockActive, releaseWakeLock, acquireWakeLock]);

  const closePlayer = useCallback(() => {
    if (playerRef.current) {
      try {
        if (currentVideoIdRef.current) {
          savePlaybackPosition(
            currentVideoIdRef.current,
            playerRef.current.getCurrentTime(),
            playerRef.current.getDuration(),
          );
        }
        playerRef.current.stopVideo();
        playerRef.current.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    }
    if (hostElRef.current) {
      hostElRef.current.innerHTML = '';
    }
    currentVideoIdRef.current = null;
    setTrack(null);
    setResumePrompt(null);
    setIsPlaying(false);
    setIsBuffering(false);
    setHasError(false);
    setIsMinimized(false);
    setAudioMode(false);
    void releaseWakeLock();
  }, [releaseWakeLock]);

  // Pause YouTube video whenever Quran audio starts playing
  useEffect(() => {
    const onPauseVideo = () => {
      try {
        playerRef.current?.pauseVideo();
      } catch {
        // ignore if player not ready
      }
    };
    window.addEventListener(PAUSE_VIDEO_EVENT, onPauseVideo);
    return () => window.removeEventListener(PAUSE_VIDEO_EVENT, onPauseVideo);
  }, []);

  // Re-acquire wake lock automatically when returning to the tab if enabled
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && wakeLockDesiredRef.current && !wakeLockRef.current) {
        void acquireWakeLock();
      }
      // Note: intentionally NEVER pause playback on document.hidden so background listening continues where browser allows.
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [acquireWakeLock]);

  // Register Media Session API metadata & lock-screen controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) {
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: settings.sheikhName,
        album: track.seriesTitle || settings.siteName,
        artwork: [
          { src: track.thumbnailUrl, sizes: '480x360', type: 'image/jpeg' },
          { src: '/assets/sheikh-portrait.jpg', sizes: '512x512', type: 'image/jpeg' },
        ],
      });
    } catch {
      // ignore on unsupported browsers
    }

    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // unsupported action
      }
    };

    safeSet('play', () => playerRef.current?.playVideo());
    safeSet('pause', () => playerRef.current?.pauseVideo());
    safeSet('stop', () => closePlayer());
    safeSet('previoustrack', queue.length > 1 ? () => playPrev() : null);
    safeSet('nexttrack', queue.length > 1 ? () => playNext() : null);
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
  }, [track, queue.length, settings.sheikhName, settings.siteName, playPrev, playNext, seekBy, closePlayer]);

  // Sync playback state & position with lock-screen media controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) {
      return;
    }
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // ignore
    }

    if (!isPlaying) return;
    let tick = 0;
    const timer = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      tick += 1;
      try {
        const duration = p.getDuration();
        const position = p.getCurrentTime();
        // Throttled save every ~6 seconds (every 3rd interval tick)
        if (tick % 3 === 0 && currentVideoIdRef.current && duration > 0 && position >= 0) {
          savePlaybackPosition(currentVideoIdRef.current, position, duration);
        }
        if (
          typeof navigator.mediaSession.setPositionState === 'function' &&
          duration > 0 &&
          position >= 0 &&
          position <= duration
        ) {
          navigator.mediaSession.setPositionState({
            duration,
            playbackRate: playbackRateRef.current || 1,
            position,
          });
        }
      } catch {
        // ignore
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [isPlaying, track]);

  // Save final position when tab/browser closes
  useEffect(() => {
    const onBeforeUnload = () => {
      const p = playerRef.current;
      const ytId = currentVideoIdRef.current;
      if (!p || !ytId) return;
      try {
        savePlaybackPosition(ytId, p.getCurrentTime(), p.getDuration());
      } catch {
        // ignore
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  useEffect(() => {
    return () => {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
      }
    };
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        track,
        queue,
        isPlaying,
        isBuffering,
        hasError,
        isMinimized,
        audioMode,
        wakeLockActive,
        wakeLockSupported,
        playbackRate,
        availableRates,
        speedSupported,
        resumePrompt,
        slotElement,
        activeSlotVideoId,
        playTrack,
        togglePlayPause,
        playNext,
        playPrev,
        seekBy,
        setPlaybackRate,
        resumeFromSaved,
        dismissResumePrompt,
        setMinimized: setIsMinimized,
        setAudioMode,
        toggleWakeLock,
        closePlayer,
        registerSlotElement,
        attachHostElement,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
