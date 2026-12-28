import { useCallback, useEffect, useState } from 'react';
import {
  WATCHED_CHANGE_EVENT,
  getWatchedVideoIds,
  markVideoWatched,
  toggleVideoWatched,
} from '../lib/playbackStorage';

/**
 * Reactive localStorage-backed hook tracking lessons/recitations the visitor has listened to.
 * Synchronizes immediately across components in the same tab and across open browser tabs.
 */
export function useWatchedVideos() {
  const [watchedIds, setWatchedIds] = useState<Set<string>>(() => getWatchedVideoIds());

  useEffect(() => {
    const sync = () => {
      setWatchedIds(getWatchedVideoIds());
    };
    window.addEventListener(WATCHED_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(WATCHED_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const isWatched = useCallback(
    (youtubeVideoId: string) => watchedIds.has(youtubeVideoId),
    [watchedIds],
  );

  const toggleWatched = useCallback((youtubeVideoId: string) => {
    toggleVideoWatched(youtubeVideoId);
  }, []);

  const setWatched = useCallback((youtubeVideoId: string, watched: boolean) => {
    markVideoWatched(youtubeVideoId, watched);
  }, []);

  return {
    watchedIds,
    isWatched,
    toggleWatched,
    setWatched,
  };
}
