import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const STORAGE_KEY = 'mohamedgazia-favorites';

interface FavoritesPayload {
  videoIds: string[];
  seriesIds: string[];
}

interface FavoritesContextValue {
  videoIds: string[];
  seriesIds: string[];
  totalCount: number;
  storageAvailable: boolean;
  isVideoSaved: (videoId: string) => boolean;
  isSeriesSaved: (seriesId: string) => boolean;
  toggleVideo: (videoId: string) => void;
  toggleSeries: (seriesId: string) => void;
  clearAll: () => void;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

function readFavorites(): { payload: FavoritesPayload; available: boolean } {
  if (typeof window === 'undefined') {
    return { payload: { videoIds: [], seriesIds: [] }, available: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { payload: { videoIds: [], seriesIds: [] }, available: true };
    const parsed = JSON.parse(raw) as Partial<FavoritesPayload>;
    const videoIds = Array.isArray(parsed.videoIds)
      ? Array.from(new Set(parsed.videoIds.filter((x): x is string => typeof x === 'string' && x.length > 0))).slice(0, 300)
      : [];
    const seriesIds = Array.isArray(parsed.seriesIds)
      ? Array.from(new Set(parsed.seriesIds.filter((x): x is string => typeof x === 'string' && x.length > 0))).slice(0, 100)
      : [];
    return { payload: { videoIds, seriesIds }, available: true };
  } catch {
    return { payload: { videoIds: [], seriesIds: [] }, available: false };
  }
}

function writeFavorites(payload: FavoritesPayload): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FavoritesPayload>(() => readFavorites().payload);
  const [storageAvailable, setStorageAvailable] = useState<boolean>(() => readFavorites().available);

  // Sync changes across open browser tabs gracefully
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = readFavorites();
        setState(next.payload);
        setStorageAvailable(next.available);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const videoSet = useMemo(() => new Set(state.videoIds), [state.videoIds]);
  const seriesSet = useMemo(() => new Set(state.seriesIds), [state.seriesIds]);

  const toggleVideo = useCallback((videoId: string) => {
    setState((prev) => {
      const exists = prev.videoIds.includes(videoId);
      const next: FavoritesPayload = {
        ...prev,
        videoIds: exists
          ? prev.videoIds.filter((id) => id !== videoId)
          : [videoId, ...prev.videoIds].slice(0, 300),
      };
      const ok = writeFavorites(next);
      setStorageAvailable(ok);
      return next;
    });
  }, []);

  const toggleSeries = useCallback((seriesId: string) => {
    setState((prev) => {
      const exists = prev.seriesIds.includes(seriesId);
      const next: FavoritesPayload = {
        ...prev,
        seriesIds: exists
          ? prev.seriesIds.filter((id) => id !== seriesId)
          : [seriesId, ...prev.seriesIds].slice(0, 100),
      };
      const ok = writeFavorites(next);
      setStorageAvailable(ok);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    const empty: FavoritesPayload = { videoIds: [], seriesIds: [] };
    writeFavorites(empty);
    setState(empty);
  }, []);

  const isVideoSaved = useCallback((videoId: string) => videoSet.has(videoId), [videoSet]);
  const isSeriesSaved = useCallback((seriesId: string) => seriesSet.has(seriesId), [seriesSet]);

  return (
    <FavoritesContext.Provider
      value={{
        videoIds: state.videoIds,
        seriesIds: state.seriesIds,
        totalCount: state.videoIds.length + state.seriesIds.length,
        storageAvailable,
        isVideoSaved,
        isSeriesSaved,
        toggleVideo,
        toggleSeries,
        clearAll,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used inside FavoritesProvider');
  return ctx;
}
