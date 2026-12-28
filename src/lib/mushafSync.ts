/**
 * Pure, testable timing and calibration helpers for VisualMushafModal.
 *
 * Uses Murattal Tajweed-proportional ayah timestamps when available (scaled to each
 * recording's exact duration), falling back to a Tajweed-aware weight estimator that
 * accounts for Huroof Muqatta'at, madd marks, shaddah/ghunnah, and waqf pauses.
 */

export interface RawReciterTimestamp {
  verse_key?: string;
  timestamp_from: number;
  timestamp_to: number;
}

export interface TimingRange {
  start: number;
  end: number;
  /** Exact detected speech onset (sec) for click-to-seek without clipping first letter */
  speechStart?: number;
  /** Exact detected speech end (sec) */
  speechEnd?: number;
}

export interface SyncAnchor {
  /** Real playback time in seconds */
  audioSec: number;
  /** Corresponding uncalibrated base time in seconds */
  baseSec: number;
}

export interface SurahCalibration {
  /** Leading Bismillah offset in seconds (0 when recording begins directly at ayah 1) */
  leadSec: number;
  /** Global fine nudge in seconds applied on top of anchor mapping */
  offsetSec: number;
  /** Monotonic piecewise-linear calibration anchors */
  anchors: SyncAnchor[];
}

export interface TimingMap {
  audioToBase: (audioSec: number) => number;
  baseToAudio: (baseSec: number) => number;
}

const KNOWN_MUQATTAAT_SECONDS = new Map<string, number>([
  ['الم', 8.5],
  ['المص', 10.5],
  ['الر', 6.5],
  ['المر', 8.5],
  ['كهيعص', 12.0],
  ['طه', 4.5],
  ['طسم', 8.0],
  ['طس', 5.5],
  ['يس', 5.0],
  ['ص', 3.8],
  ['حم', 4.8],
  ['عسق', 8.5],
  ['ق', 3.8],
  ['ن', 3.8],
]);

/**
 * Default Bismillah lead time (seconds) before Ayah 1.
 * Verified on local recordings:
 * - Surah 1 (Al-Fatihah): Bismillah IS Ayah 1 -> 0s
 * - Surah 9 (At-Tawbah): No Bismillah -> 0s
 * - Others (verified on 011-hud.mp3 & 018-al-kahf.mp3): ~3.5–4.5s Bismillah lead -> 3.5s
 */
export function getDefaultBismillahLead(surahNumber: number): number {
  if (surahNumber === 1 || surahNumber === 9) return 0;
  return 3.5;
}

export function clampLeadSec(sec: number): number {
  if (!Number.isFinite(sec)) return 0;
  return Math.max(0, Math.min(25, Math.round(sec * 2) / 2));
}

export function stripArabicDiacritics(text: string): string {
  return text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0671]/g, '').replace(/\s+/g, '');
}

/**
 * Tajweed-aware ayah weight estimator used when external reciter timestamps are unavailable.
 */
export function getTajweedAyahWeight(text: string): number {
  const bare = stripArabicDiacritics(text);
  const muqattaatSec = KNOWN_MUQATTAAT_SECONDS.get(bare);
  if (muqattaatSec !== undefined) {
    // Express ~seconds in matching character-weight units (~3.6 weight units per second)
    return muqattaatSec * 3.6;
  }

  const letters = bare.length;
  const maddMarks = (text.match(/[\u0653\u0670آ]/g) || []).length;
  const shaddah = (text.match(/\u0651/g) || []).length;
  const ghunnah = (text.match(/[نم]\u0651/g) || []).length;
  const waqfMarks = (text.match(/[\u06D6-\u06DC]/g) || []).length;

  return Math.max(
    10,
    letters + maddMarks * 2.8 + shaddah * 0.65 + ghunnah * 1.4 + waqfMarks * 1.8 + 6.5,
  );
}

/**
 * Builds monotonically increasing base [start, end] ranges spanning [lead, totalDuration].
 */
export function buildBaseTimings(
  ayahTexts: string[],
  totalDuration: number,
  leadSec: number,
  reciterTimestamps?: RawReciterTimestamp[] | null,
): TimingRange[] {
  const count = ayahTexts.length;
  if (count === 0 || !Number.isFinite(totalDuration) || totalDuration <= 0) return [];

  const safeLead = Math.max(0, Math.min(totalDuration * 0.35, leadSec));
  const bodyDuration = Math.max(0.5, totalDuration - safeLead);

  if (reciterTimestamps && reciterTimestamps.length === count) {
    const startOrigin = reciterTimestamps[0].timestamp_from;
    const endTotal = reciterTimestamps[count - 1].timestamp_to;
    const rawSpan = endTotal - startOrigin;
    if (Number.isFinite(rawSpan) && rawSpan > 0) {
      const scale = bodyDuration / rawSpan;
      const out: TimingRange[] = [];
      let prevEnd = safeLead;
      for (let i = 0; i < count; i++) {
        const rawStart = (reciterTimestamps[i].timestamp_from - startOrigin) * scale + safeLead;
        const rawEnd = (reciterTimestamps[i].timestamp_to - startOrigin) * scale + safeLead;
        const start = i === 0 ? safeLead : Math.max(prevEnd, rawStart);
        const end = i === count - 1 ? totalDuration : Math.max(start + 0.05, Math.min(totalDuration, rawEnd));
        out.push({ start, end });
        prevEnd = end;
      }
      return out;
    }
  }

  const weights = ayahTexts.map((t) => getTajweedAyahWeight(t));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
  let cursor = safeLead;
  return weights.map((w, i) => {
    const span = (w / totalWeight) * bodyDuration;
    const start = cursor;
    const end = i === count - 1 ? totalDuration : start + span;
    cursor = end;
    return { start, end };
  });
}

export function sanitizeCalibration(raw: unknown, defaultLead: number): SurahCalibration {
  if (!raw || typeof raw !== 'object') {
    return { leadSec: defaultLead, offsetSec: 0, anchors: [] };
  }
  const obj = raw as Partial<SurahCalibration>;
  const leadSec = typeof obj.leadSec === 'number' ? clampLeadSec(obj.leadSec) : defaultLead;
  const offsetSec =
    typeof obj.offsetSec === 'number' && Number.isFinite(obj.offsetSec)
      ? Math.max(-600, Math.min(600, Math.round(obj.offsetSec * 20) / 20))
      : 0;
  const anchors: SyncAnchor[] = Array.isArray(obj.anchors)
    ? obj.anchors
        .filter(
          (a): a is SyncAnchor =>
            Boolean(a) &&
            typeof a.audioSec === 'number' &&
            typeof a.baseSec === 'number' &&
            Number.isFinite(a.audioSec) &&
            Number.isFinite(a.baseSec) &&
            a.audioSec >= 0 &&
            a.baseSec >= 0,
        )
        .sort((a, b) => a.audioSec - b.audioSec)
    : [];
  // Keep anchors strictly monotonic in both dimensions
  const cleanAnchors: SyncAnchor[] = [];
  for (const a of anchors) {
    const last = cleanAnchors[cleanAnchors.length - 1];
    if (!last || (a.audioSec > last.audioSec + 0.5 && a.baseSec > last.baseSec + 0.2)) {
      cleanAnchors.push(a);
    }
  }
  return { leadSec, offsetSec, anchors: cleanAnchors };
}

/**
 * Adds or updates a calibration anchor while preserving strict monotonicity in both
 * audioSec and baseSec so forward/inverse seeking never crosses or reverses.
 */
export function upsertAnchor(
  existing: SyncAnchor[],
  audioSec: number,
  baseSec: number,
  totalDuration: number,
): SyncAnchor[] {
  const safeAudio = Math.max(0, Math.min(totalDuration, audioSec));
  const safeBase = Math.max(0, Math.min(totalDuration, baseSec));

  // Replace any nearby anchor (within 6s) or conflicting non-monotonic anchors
  const filtered = existing.filter((a) => {
    if (Math.abs(a.audioSec - safeAudio) < 6) return false;
    if (a.audioSec < safeAudio && a.baseSec >= safeBase - 0.5) return false;
    if (a.audioSec > safeAudio && a.baseSec <= safeBase + 0.5) return false;
    return true;
  });

  filtered.push({ audioSec: safeAudio, baseSec: safeBase });
  filtered.sort((a, b) => a.audioSec - b.audioSec);
  return filtered.slice(0, 24);
}

/**
 * Builds a strictly monotonic bijective mapping between audio playback time and base ayah time.
 * - 0 anchors: identity + global fine offsetSec
 * - 1 anchor: constant shift preserving natural pacing around the anchored ayah
 * - 2+ anchors: piecewise-linear interpolation pinned to (0,0) and (D,D)
 */
export function buildTimingMap(totalDuration: number, calibration: SurahCalibration): TimingMap {
  const D = Math.max(1, Number.isFinite(totalDuration) ? totalDuration : 1);
  const fine = Number.isFinite(calibration.offsetSec) ? calibration.offsetSec : 0;
  const anchors = calibration.anchors.filter(
    (a) => a.audioSec >= 0 && a.audioSec <= D && a.baseSec >= 0 && a.baseSec <= D,
  );

  if (anchors.length === 0) {
    return {
      audioToBase: (t) => Math.max(0, Math.min(D, t + fine)),
      baseToAudio: (b) => Math.max(0, Math.min(D, b - fine)),
    };
  }

  if (anchors.length === 1) {
    const shift = anchors[0].baseSec - anchors[0].audioSec;
    return {
      audioToBase: (t) => Math.max(0, Math.min(D, t + shift + fine)),
      baseToAudio: (b) => Math.max(0, Math.min(D, b - shift - fine)),
    };
  }

  const knots: SyncAnchor[] = [
    { audioSec: 0, baseSec: 0 },
    ...anchors,
    { audioSec: D, baseSec: D },
  ];

  // Ensure endpoints remain strictly monotonic even if user anchored right near 0 or D
  const mono: SyncAnchor[] = [];
  for (const k of knots) {
    const prev = mono[mono.length - 1];
    if (!prev || (k.audioSec > prev.audioSec && k.baseSec > prev.baseSec)) {
      mono.push(k);
    } else if (k.audioSec === D && prev.audioSec < D) {
      mono.push({ audioSec: D, baseSec: Math.max(prev.baseSec + 0.01, D) });
    }
  }
  if (mono.length < 2) {
    return {
      audioToBase: (t) => Math.max(0, Math.min(D, t + fine)),
      baseToAudio: (b) => Math.max(0, Math.min(D, b - fine)),
    };
  }

  const interpolate = (val: number, srcKey: 'audioSec' | 'baseSec', dstKey: 'audioSec' | 'baseSec') => {
    const clamped = Math.max(mono[0][srcKey], Math.min(mono[mono.length - 1][srcKey], val));
    for (let i = 1; i < mono.length; i++) {
      if (clamped <= mono[i][srcKey]) {
        const p0 = mono[i - 1];
        const p1 = mono[i];
        const span = p1[srcKey] - p0[srcKey];
        if (span <= 0) return p0[dstKey];
        const frac = (clamped - p0[srcKey]) / span;
        return p0[dstKey] + frac * (p1[dstKey] - p0[dstKey]);
      }
    }
    return mono[mono.length - 1][dstKey];
  };

  return {
    audioToBase: (t) => Math.max(0, Math.min(D, interpolate(t + fine, 'audioSec', 'baseSec'))),
    baseToAudio: (b) => Math.max(0, Math.min(D, interpolate(b, 'baseSec', 'audioSec') - fine)),
  };
}

export function findActiveAyahIndex(ranges: TimingRange[], baseSec: number): number {
  if (ranges.length === 0) return 0;
  const target = Math.max(0, baseSec);
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (target < ranges[mid].end) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

/**
 * Returns the ideal audio playback timestamp when the user taps an ayah:
 * jumps right before the exact speech onset so the first consonant is never clipped
 * and rounding never lands inside the previous ayah.
 */
export function getSeekTargetForRange(range: TimingRange): number {
  if (typeof range.speechStart === 'number' && Number.isFinite(range.speechStart)) {
    return Math.max(range.start + 0.01, range.speechStart - 0.05);
  }
  return Math.max(0, range.start + 0.02);
}

/**
 * Scales pre-aligned acoustic timings smoothly if the loaded audio duration differs slightly
 * (e.g., different MP3 encoder padding or VBR header estimation across browsers).
 */
export function scaleAlignedRanges(ranges: TimingRange[], alignedDuration: number, actualDuration: number): TimingRange[] {
  if (ranges.length === 0 || !Number.isFinite(actualDuration) || actualDuration <= 0) return ranges;
  if (!Number.isFinite(alignedDuration) || alignedDuration <= 0) return ranges;
  const ratio = actualDuration / alignedDuration;
  // Ignore negligible sub-0.2% header jitter so exact millisecond timestamps stay untouched
  if (Math.abs(ratio - 1) < 0.002) return ranges;
  return ranges.map((r) => ({
    start: r.start * ratio,
    end: r.end * ratio,
    ...(typeof r.speechStart === 'number' ? { speechStart: r.speechStart * ratio } : {}),
    ...(typeof r.speechEnd === 'number' ? { speechEnd: r.speechEnd * ratio } : {}),
  }));
}
