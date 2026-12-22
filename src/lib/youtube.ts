const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export interface ParsedYouTubeResult {
  valid: boolean;
  videoId: string;
  normalizedUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
  fallbackThumbnailUrl: string;
  error?: string;
}

/**
 * Extracts a YouTube 11-character video ID from:
 * - Standard watch links: https://www.youtube.com/watch?v=VIDEO_ID
 * - Short links: https://youtu.be/VIDEO_ID
 * - Shorts links: https://www.youtube.com/shorts/VIDEO_ID
 * - Embed / nocookie links: https://www.youtube.com/embed/VIDEO_ID
 * - Live links: https://www.youtube.com/live/VIDEO_ID
 * - Mobile / channel video links containing `?v=VIDEO_ID`
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Reject bare strings without http/https scheme unless clearly a YouTube domain
  let urlCandidate = trimmed;
  if (!/^https?:\/\//i.test(urlCandidate)) {
    if (/^(www\.|m\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\//i.test(urlCandidate)) {
      urlCandidate = `https://${urlCandidate}`;
    } else {
      return null;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(urlCandidate);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);

  // youtu.be/VIDEO_ID
  if (host === 'youtu.be') {
    const id = segments[0] ?? '';
    return VIDEO_ID_REGEX.test(id) ? id : null;
  }

  // youtube.com / youtube-nocookie.com
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const vParam = parsed.searchParams.get('v');
    if (vParam && VIDEO_ID_REGEX.test(vParam)) {
      return vParam;
    }

    if (segments.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(segments[0])) {
      const id = segments[1];
      return VIDEO_ID_REGEX.test(id) ? id : null;
    }
  }

  return null;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&hl=ar`;
}

export function getYouTubeThumbnailUrl(videoId: string, quality: 'hqdefault' | 'maxresdefault' | 'mqdefault' = 'hqdefault'): string {
  return `https://i.ytimg.com/vi/${videoId}/${quality}.jpg`;
}

export function parseYouTubeUrl(rawUrl: string): ParsedYouTubeResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      videoId: '',
      normalizedUrl: '',
      embedUrl: '',
      thumbnailUrl: '',
      fallbackThumbnailUrl: '',
      error: 'يرجى لصق رابط فيديو يوتيوب صحيح.',
    };
  }

  const lower = trimmed.toLowerCase();
  const videoId = extractYouTubeVideoId(trimmed);

  if (!videoId) {
    if (lower.includes('/channel/') || lower.includes('/@') || lower.includes('/playlist')) {
      return {
        valid: false,
        videoId: '',
        normalizedUrl: '',
        embedUrl: '',
        thumbnailUrl: '',
        fallbackThumbnailUrl: '',
        error: 'هذا رابط قناة أو قائمة تشغيل وليس رابط فيديو محدد. يرجى فتح الفيديو المطلوب ونسخ رابطه المباشر.',
      };
    }

    return {
      valid: false,
      videoId: '',
      normalizedUrl: '',
      embedUrl: '',
      thumbnailUrl: '',
      fallbackThumbnailUrl: '',
      error: 'تعذّر التعرف على معرّف الفيديو من هذا الرابط. الروابط المدعومة: youtube.com/watch?v=... و youtu.be/... و youtube.com/shorts/...',
    };
  }

  return {
    valid: true,
    videoId,
    normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: getYouTubeEmbedUrl(videoId),
    thumbnailUrl: getYouTubeThumbnailUrl(videoId, 'hqdefault'),
    fallbackThumbnailUrl: getYouTubeThumbnailUrl(videoId, 'mqdefault'),
  };
}
