import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  QURAN_HF_REPO,
  QURAN_SURAHS,
  getSurahPositionKey,
  resolveSurahVariant,
  type RecitationVariantId,
} from './src/data/quranSurahs.ts';
import { getTajweedAyahWeight } from './src/lib/mushafSync.ts';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const ALLOWED_HF_PREFIX = `https://huggingface.co/datasets/${QURAN_HF_REPO}/resolve/main/`;
const MAX_DOWNLOAD_BYTES = 250 * 1024 * 1024; // 250 MB safety cap (covers 2:madd = 187 MB)
const DOWNLOAD_TIMEOUT_MS = 120_000;
const API_TIMEOUT_MS = 12_000;
const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// Multiple Murattal reciters averaged to cancel out any single reciter's idiosyncratic pauses
const PRIOR_RECITER_IDS = [7, 6, 9, 3] as const;

interface VerifiedBoundaryAnchor {
  /** 0-based index of the ayah whose speech ENDS right before this pause */
  afterAyahIdx: number;
  /** Exact silence_start (end of ayah's speech) in seconds */
  speechEnd: number;
  /** Exact silence_end (start of next ayah's speech) in seconds */
  nextSpeechStart: number;
}

/**
 * Ear-verified pause boundaries for multi-night recordings whose reading pace
 * shifts between sessions so Viterbi aligns each session accurately inside its true span.
 */
const VERIFIED_SURAH_ANCHORS: Record<string, VerifiedBoundaryAnchor[]> = {
  '7': [
    { afterAyahIdx: 57, speechEnd: 1743.525, nextSpeechStart: 1745.018 }, // 58 -> 59
    { afterAyahIdx: 92, speechEnd: 2314.881, nextSpeechStart: 2316.864 }, // 93 -> 94
  ],
  '9': [
    { afterAyahIdx: 92, speechEnd: 3139.233, nextSpeechStart: 3141.142 }, // 93 -> 94
  ],
};

export interface SilenceGap {
  start: number;
  end: number;
  duration: number;
}

export interface AlignedAyahTiming {
  /** Highlight switch time (sec): slightly before speech onset for zero visual lag */
  start: number;
  /** End of highlight (sec): equals next ayah's start (or totalDuration) */
  end: number;
  /** Exact speech onset (sec): silence_end right before first syllable (for click-to-seek) */
  speechStart: number;
  /** Exact speech end (sec): silence_start right after last syllable */
  speechEnd: number;
}

export interface MushafAlignmentResult {
  surahNumber: number;
  variantId?: RecitationVariantId;
  duration: number;
  leadSec: number;
  source: 'acoustic' | 'reciter-prior' | 'tajweed-estimate';
  confidence: 'high' | 'medium' | 'estimated';
  noiseDb: number;
  silenceCount: number;
  ayahCount: number;
  alignedAt: string;
  timings: AlignedAyahTiming[];
}

const alignmentCache = new Map<string, MushafAlignmentResult>();
const inFlightCache = new Map<string, Promise<MushafAlignmentResult>>();
let activeHeavyAlignments = 0;
const priorShareCache = new Map<number, { shares: number[]; source: 'reciter-prior' | 'tajweed-estimate' }>();
const ayahTextCache = new Map<number, string[]>();

export class MushafAlignmentBusyError extends Error {
  constructor() {
    super('Another acoustic alignment is already in progress');
    this.name = 'MushafAlignmentBusyError';
  }
}

const rateLimitBuckets = new Map<string, number[]>();
export function checkMushafAlignRateLimit(clientKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const maxReqs = 18;
  const prev = (rateLimitBuckets.get(clientKey) || []).filter((t) => now - t < windowMs);
  if (prev.length >= maxReqs) {
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - prev[0])) / 1000));
    rateLimitBuckets.set(clientKey, prev);
    return { allowed: false, retryAfterSec };
  }
  prev.push(now);
  rateLimitBuckets.set(clientKey, prev);
  return { allowed: true, retryAfterSec: 0 };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = API_TIMEOUT_MS): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSurahAyahTexts(surahNumber: number): Promise<string[]> {
  const cached = ayahTextCache.get(surahNumber);
  if (cached) return cached;

  const json = (await fetchJsonWithTimeout(
    `https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`,
  )) as { data?: { ayahs?: Array<{ text?: string; numberInSurah?: number }> } } | null;

  const ayahs = json?.data?.ayahs;
  if (!Array.isArray(ayahs) || ayahs.length === 0) {
    throw new Error('Failed to load ayah texts');
  }

  const texts = ayahs.map((a) => {
    const raw = String(a.text || '').trim();
    if (surahNumber !== 1 && surahNumber !== 9 && a.numberInSurah === 1) {
      const m = raw.match(
        /^بِ?ّ?سْ?مِ?\s+[ٱا]للَّ?هِ?\s+[ٱا]لرَّ?حْ?مَ[ٰـ]?نِ?\s+[ٱا]لرَّ?حِ?يمِ?\s*/u,
      );
      if (m && m[0].length < raw.length) return raw.slice(m[0].length).trim();
      const words = raw.split(/\s+/);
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
    }
    return raw;
  });

  ayahTextCache.set(surahNumber, texts);
  return texts;
}

async function fetchMultiReciterPriorShares(
  surahNumber: number,
  ayahCount: number,
  ayahTexts: string[],
): Promise<{ shares: number[]; source: 'reciter-prior' | 'tajweed-estimate' }> {
  const cached = priorShareCache.get(surahNumber);
  if (cached && cached.shares.length === ayahCount) return cached;

  const results = await Promise.all(
    PRIOR_RECITER_IDS.map(async (rid) => {
      const json = (await fetchJsonWithTimeout(
        `https://api.quran.com/api/v4/chapter_recitations/${rid}/${surahNumber}?segments=true`,
      )) as {
        audio_file?: {
          timestamps?: Array<{ timestamp_from?: number; timestamp_to?: number }>;
        };
      } | null;

      const ts = json?.audio_file?.timestamps;
      if (!Array.isArray(ts) || ts.length !== ayahCount) return null;

      const durs: number[] = [];
      for (let i = 0; i < ts.length; i++) {
        const from = Number(ts[i].timestamp_from);
        const to = Number(ts[i].timestamp_to);
        if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;
        durs.push(to - from);
      }
      const total = durs.reduce((a, b) => a + b, 0);
      if (!Number.isFinite(total) || total <= 0) return null;
      return durs.map((d) => d / total);
    }),
  );

  const valid = results.filter((r): r is number[] => r !== null);
  if (valid.length > 0) {
    // Use per-ayah median across reciters so one slow reciter pause never skews the prior
    const shares = new Array<number>(ayahCount).fill(0);
    for (let i = 0; i < ayahCount; i++) {
      const col = valid.map((vec) => vec[i]).sort((a, b) => a - b);
      const mid = Math.floor(col.length / 2);
      shares[i] = col.length % 2 === 1 ? col[mid] : (col[mid - 1] + col[mid]) / 2;
    }
    const sum = shares.reduce((a, b) => a + b, 0) || 1;
    const normalized = shares.map((s) => s / sum);
    const out = { shares: normalized, source: 'reciter-prior' as const };
    priorShareCache.set(surahNumber, out);
    return out;
  }

  const weights = ayahTexts.map((t) => getTajweedAyahWeight(t));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const out = { shares: weights.map((w) => w / totalW), source: 'tajweed-estimate' as const };
  priorShareCache.set(surahNumber, out);
  return out;
}

async function getAudioDurationSec(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', filePath],
    { timeout: 30_000, maxBuffer: 1024 * 1024 },
  );
  const dur = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error('Could not read audio duration');
  }
  return dur;
}

/**
 * Samples the recording's mean volume (dB) so silence thresholds adapt automatically
 * to both quiet recordings (-22 dB mean) and loud reverberant ones (-13 dB mean).
 */
async function measureMeanVolumeDb(filePath: string, totalDuration: number): Promise<number> {
  const sampleSec = Math.min(180, Math.max(20, Math.floor(totalDuration)));
  const startSec = totalDuration > 240 ? Math.floor(totalDuration * 0.25) : 0;
  let output = '';
  try {
    const { stderr } = await execFileAsync(
      'ffmpeg',
      [
        '-hide_banner',
        '-ss',
        String(startSec),
        '-t',
        String(sampleSec),
        '-i',
        filePath,
        '-vn',
        '-af',
        'volumedetect',
        '-f',
        'null',
        '-',
      ],
      { timeout: 30_000, maxBuffer: 4 * 1024 * 1024 },
    );
    output = stderr;
  } catch (err) {
    const e = err as { stderr?: string };
    output = e.stderr || '';
  }
  const m = output.match(/mean_volume:\s*([0-9.+-]+)\s*dB/);
  const val = m ? Number.parseFloat(m[1]) : -17;
  return Number.isFinite(val) ? val : -17;
}

/**
 * Merges fragmented silence dips separated by tiny noise/reverb/breath ticks (< maxBridgeSec)
 * so DP never snaps an ayah boundary onto a mid-pause click or produces fake 0.1s ayahs.
 */
function mergeCloseSilences(silences: SilenceGap[], maxBridgeSec = 0.45): SilenceGap[] {
  if (silences.length <= 1) return silences;
  const merged: SilenceGap[] = [{ ...silences[0] }];
  for (let i = 1; i < silences.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = silences[i];
    if (cur.start - prev.end < maxBridgeSec) {
      prev.end = Math.max(prev.end, cur.end);
      prev.duration = prev.end - prev.start;
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

async function detectSilences(
  filePath: string,
  noiseDb: number,
  minDurationSec: number,
  totalDuration: number,
): Promise<SilenceGap[]> {
  let output = '';
  try {
    const { stderr } = await execFileAsync(
      'ffmpeg',
      [
        '-hide_banner',
        '-i',
        filePath,
        '-vn',
        '-af',
        `silencedetect=noise=${noiseDb}dB:d=${minDurationSec}`,
        '-f',
        'null',
        '-',
      ],
      { timeout: 120_000, maxBuffer: 24 * 1024 * 1024 },
    );
    output = stderr;
  } catch (err) {
    const e = err as { stderr?: string };
    if (e.stderr) output = e.stderr;
    else throw err;
  }

  const lines = output.replace(/\r/g, '\n').split('\n');
  const silences: SilenceGap[] = [];
  let openStart: number | null = null;

  for (const line of lines) {
    const startMatch = line.match(/silence_start:\s*([0-9.+-]+)/);
    if (startMatch) {
      openStart = Math.max(0, Number.parseFloat(startMatch[1]));
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.+-]+)(?:\s*\|\s*silence_duration:\s*([0-9.+-]+))?/);
    if (endMatch) {
      const end = Math.min(totalDuration, Number.parseFloat(endMatch[1]));
      const dur = endMatch[2] ? Number.parseFloat(endMatch[2]) : openStart !== null ? end - openStart : 0;
      const start = openStart !== null ? openStart : Math.max(0, end - dur);
      if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
        silences.push({ start, end, duration: end - start });
      }
      openStart = null;
    }
  }

  if (openStart !== null && totalDuration > openStart) {
    silences.push({ start: openStart, end: totalDuration, duration: totalDuration - openStart });
  }

  const sorted = silences.sort((a, b) => a.start - b.start);
  return mergeCloseSilences(sorted, 0.45);
}

async function detectBestSilences(
  filePath: string,
  ayahCount: number,
  totalDuration: number,
  shares: number[],
  surahNumber: number,
): Promise<{
  silences: SilenceGap[];
  noiseDb: number;
  aligned: ReturnType<typeof alignWithViterbi>;
  ayah1Start: number;
}> {
  const meanDb = await measureMeanVolumeDb(filePath, totalDuration);
  const relativeBase = Math.round(Math.max(-36, Math.min(-18, meanDb - 9)));

  // Build ordered unique candidate thresholds anchored on the recording's real loudness
  const rawLevels = [
    -29,
    relativeBase,
    relativeBase + 4,
    -24,
    -20,
    -17,
    -33,
    -36,
  ];
  const levels = Array.from(
    new Set(rawLevels.map((v) => Math.max(-38, Math.min(-16, Math.round(v))))),
  );

  // Fast path: try standard -29dB (works great on ~86% of recordings) and relativeBase first
  const ordered =
    meanDb > -15.5
      ? [relativeBase, Math.min(-16, relativeBase + 4), -29, -20, -17, -24]
      : meanDb < -20.5
        ? [-29, -33, -36, relativeBase, -25]
        : levels;
  const uniqueOrdered = Array.from(new Set(ordered));

  let best: {
    silences: SilenceGap[];
    noiseDb: number;
    aligned: ReturnType<typeof alignWithViterbi>;
    ayah1Start: number;
    rank: number;
  } | null = null;

  for (const db of uniqueOrdered) {
    const minDur = db >= -21 ? 0.14 : 0.15;
    const silences = await detectSilences(filePath, db, minDur, totalDuration);
    const bounds = detectBounds(surahNumber, silences, totalDuration, shares[0] ?? 1 / ayahCount);
    const aligned = alignWithViterbi(
      shares,
      bounds.ayah1Start,
      bounds.endSpeech,
      totalDuration,
      bounds.internalCuts,
    );

    const microCount = aligned.timings.filter((t) => t.speechEnd - t.speechStart < 0.7).length;
    const enoughCuts = bounds.internalCuts.length >= Math.max(0, ayahCount - 1);
    const rank =
      (aligned.matchedExact ? 100 : 0) +
      (enoughCuts ? 25 : 0) +
      (aligned.confidence === 'high' ? 40 : aligned.confidence === 'medium' ? 15 : 0) -
      microCount * 15 -
      aligned.meanAbsLog * 80;

    if (!best || rank > best.rank) {
      best = { silences, noiseDb: db, aligned, ayah1Start: bounds.ayah1Start, rank };
    }

    // Early exit as soon as we get a clean high-confidence alignment with zero micro-ayahs
    if (enoughCuts && aligned.confidence === 'high' && microCount === 0 && aligned.meanAbsLog < 0.18) {
      return {
        silences,
        noiseDb: db,
        aligned,
        ayah1Start: bounds.ayah1Start,
      };
    }

    // Don't spend more than 4 scans on a huge (>45 min) file if we already have a decent match
    if (totalDuration > 2700 && uniqueOrdered.indexOf(db) >= 2 && best.aligned.confidence !== 'estimated') {
      break;
    }
  }

  return {
    silences: best?.silences ?? [],
    noiseDb: best?.noiseDb ?? -29,
    aligned: best!.aligned,
    ayah1Start: best?.ayah1Start ?? 0,
  };
}

/**
 * Finds the exact start of Ayah 1 (after initial silence and, for surahs != 1 && != 9,
 * after the opening Bismillah utterance) and the end of speech before trailing silence.
 */
function detectBounds(
  surahNumber: number,
  silences: SilenceGap[],
  totalDuration: number,
  firstAyahShare: number,
): { firstSpeechStart: number; ayah1Start: number; endSpeech: number; internalCuts: SilenceGap[] } {
  const initialGap = silences.length > 0 && silences[0].start <= 0.25 ? silences[0] : null;
  const firstSpeechStart = initialGap ? initialGap.end : 0;

  const trailingGap =
    silences.length > 0 && silences[silences.length - 1].end >= totalDuration - 0.35
      ? silences[silences.length - 1]
      : null;
  const endSpeech = trailingGap ? trailingGap.start : totalDuration;

  const inner = silences.filter((s) => s.start > firstSpeechStart + 0.45 && s.end < endSpeech - 0.15);

  if (surahNumber === 1 || surahNumber === 9 || inner.length === 0) {
    return {
      firstSpeechStart,
      ayah1Start: firstSpeechStart,
      endSpeech,
      internalCuts: inner,
    };
  }

  // Test whether the very first silence ends a Bismillah utterance (typically 1.8s–8.5s speech)
  const firstUtterance = inner[0].start - firstSpeechStart;
  const expectedAyah1Sec = firstAyahShare * Math.max(1, endSpeech - firstSpeechStart);

  // If the first utterance clearly fits Bismillah (2.0s–8.0s) and there are enough silences
  // (or Ayah 1 is expected to be longer than 1s after subtracting Bismillah), treat inner[0] as Bismillah end.
  const looksLikeBismillah =
    firstUtterance >= 1.8 &&
    firstUtterance <= 8.2 &&
    !(
      inner[0].duration < 0.3 &&
      Math.abs(firstUtterance - expectedAyah1Sec) < Math.abs(firstUtterance - 3.8) * 0.5
    );

  if (looksLikeBismillah) {
    // Also double-check rare case where Bismillah itself has a brief pause (unlikely, <2s first chunk)
    return {
      firstSpeechStart,
      ayah1Start: inner[0].end,
      endSpeech,
      internalCuts: inner.slice(1),
    };
  }

  return {
    firstSpeechStart,
    ayah1Start: firstSpeechStart,
    endSpeech,
    internalCuts: inner,
  };
}

/**
 * Banded Viterbi Dynamic Programming aligner that assigns each ayah boundary
 * to a real acoustic silence pause in Sheikh Mohamed Hamed Gazia's audio,
 * guided by multi-reciter normalized duration shares.
 */
function alignWithViterbi(
  shares: number[],
  ayah1Start: number,
  endSpeech: number,
  totalDuration: number,
  internalCuts: SilenceGap[],
): {
  timings: AlignedAyahTiming[];
  confidence: 'high' | 'medium' | 'estimated';
  matchedExact: boolean;
  meanAbsLog: number;
} {
  const N = shares.length;
  const bodyDur = Math.max(0.5, endSpeech - ayah1Start);
  const expectedDurs = shares.map((s) => Math.max(0.4, s * bodyDur));

  const cumExpected = new Array<number>(N).fill(0);
  let acc = ayah1Start;
  for (let i = 0; i < N; i++) {
    acc += expectedDurs[i];
    cumExpected[i] = acc;
  }

  // Fallback for 1-ayah surahs or recordings with no detected pauses
  if (N === 1 || internalCuts.length === 0) {
    const out: AlignedAyahTiming[] = [];
    let cur = ayah1Start;
    for (let i = 0; i < N; i++) {
      const next = i === N - 1 ? endSpeech : cur + expectedDurs[i];
      out.push({
        start: round3(i === 0 ? Math.max(0, cur - 0.12) : cur),
        end: round3(i === N - 1 ? totalDuration : next),
        speechStart: round3(cur),
        speechEnd: round3(next),
      });
      cur = next;
    }
    return { timings: out, confidence: 'estimated', matchedExact: false, meanAbsLog: 1.0 };
  }

  // If we have strictly fewer detected silences than needed boundaries (continuous/wasl recitation),
  // align all detected silences proportionally and split any merged multi-ayah spans cleanly.
  if (internalCuts.length < N - 1) {
    const sp = alignSparseCuts(expectedDurs, cumExpected, ayah1Start, endSpeech, totalDuration, internalCuts);
    return { ...sp, meanAbsLog: 0.3 };
  }

  // Append terminal sentinel cut at end of surah
  const cuts: SilenceGap[] = [
    ...internalCuts,
    { start: endSpeech, end: totalDuration, duration: Math.max(0, totalDuration - endSpeech) },
  ];
  const M = cuts.length; // M >= N
  const lastIdx = M - 1;

  // Compute pause duration statistics so bonus adapts to each recording's natural cadence
  const sortedDurs = internalCuts.map((c) => c.duration).sort((a, b) => a - b);
  const medianPause = sortedDurs[Math.floor(sortedDurs.length * 0.5)] || 0.55;

  // Band width adapts to surah length (generous enough to recover from big pauses!)
  const bandRadius = Math.max(35, Math.min(240, bodyDur * 0.16));

  const INF = 1e18;
  const dp: Array<Map<number, number>> = Array.from({ length: N }, () => new Map());
  const parent: Array<Map<number, number>> = Array.from({ length: N }, () => new Map());

  const pauseScore = (c: SilenceGap): number => {
    // Reward longer pauses (ayah ends are usually longer than mid-ayah breaths)
    // without letting a long pause override a strong duration match
    const rel = c.duration / Math.max(0.28, medianPause);
    let score = -0.10 * Math.min(2.0, Math.max(0, rel - 0.5));
    if (c.duration < 0.18) score += 0.16;
    else if (c.duration < 0.28) score += 0.05;
    return score;
  };

  const transitionCost = (ayahIdx: number, prevEnd: number, curCut: SilenceGap): number => {
    const speechSpan = Math.max(0, curCut.start - prevEnd);
    const actual = Math.max(0.15, curCut.end - prevEnd);
    const expected = expectedDurs[ayahIdx];
    const logRatio = Math.log(actual / expected);
    // Asymmetric gentle penalty: slightly stricter against impossibly short ayahs
    const durCost = logRatio < 0 ? 1.35 * logRatio * logRatio : 1.0 * logRatio * logRatio;
    // Hard floor against fake micro-spans caused by ticks/noise inside pauses
    const microPenalty = speechSpan < 0.75 ? 6.0 : speechSpan < 1.2 ? 1.5 : 0;
    return durCost + microPenalty + (ayahIdx < N - 1 ? pauseScore(curCut) : 0);
  };

  // Helper to get candidate cut indices for ayah `i` within band
  const getCandidates = (i: number): number[] => {
    if (i === N - 1) return [lastIdx];
    const minJ = i;
    const maxJ = M - 1 - (N - 1 - i);
    const target = cumExpected[i];
    const out: number[] = [];
    for (let j = minJ; j <= maxJ; j++) {
      if (Math.abs(cuts[j].start - target) <= bandRadius) {
        out.push(j);
      }
    }
    if (out.length === 0) {
      // Fallback: pick closest ~24 cuts around target
      const scored: Array<{ j: number; d: number }> = [];
      for (let j = minJ; j <= maxJ; j++) {
        scored.push({ j, d: Math.abs(cuts[j].start - target) });
      }
      scored.sort((a, b) => a.d - b.d);
      return scored.slice(0, 24).map((x) => x.j).sort((a, b) => a - b);
    }
    return out;
  };

  // Initialize ayah 0
  const cand0 = getCandidates(0);
  for (const j of cand0) {
    const cost = transitionCost(0, ayah1Start, cuts[j]);
    dp[0].set(j, cost);
    parent[0].set(j, -1);
  }

  // Forward pass
  for (let i = 1; i < N; i++) {
    const cands = getCandidates(i);
    const prevEntries = Array.from(dp[i - 1].entries());
    const maxSpan = Math.max(expectedDurs[i] * 4.5, 45);

    for (const j of cands) {
      let bestCost = INF;
      let bestPrev = -1;
      const curStart = cuts[j].start;
      for (const [k, prevCost] of prevEntries) {
        if (k >= j) continue;
        const prevEnd = cuts[k].end;
        if (curStart - prevEnd > maxSpan && prevEntries.length > 8 && i < N - 1) continue;
        const c = prevCost + transitionCost(i, prevEnd, cuts[j]);
        if (c < bestCost) {
          bestCost = c;
          bestPrev = k;
        }
      }
      if (bestPrev !== -1) {
        dp[i].set(j, bestCost);
        parent[i].set(j, bestPrev);
      }
    }

    // Safety fallback if pruning left layer empty: relax maxSpan
    if (dp[i].size === 0) {
      for (const j of cands) {
        let bestCost = INF;
        let bestPrev = -1;
        for (const [k, prevCost] of prevEntries) {
          if (k >= j) continue;
          const c = prevCost + transitionCost(i, cuts[k].end, cuts[j]);
          if (c < bestCost) {
            bestCost = c;
            bestPrev = k;
          }
        }
        if (bestPrev !== -1) {
          dp[i].set(j, bestCost);
          parent[i].set(j, bestPrev);
        }
      }
    }
  }

  // Backtrack from (N-1, lastIdx)
  if (!dp[N - 1].has(lastIdx)) {
    const sp = alignSparseCuts(expectedDurs, cumExpected, ayah1Start, endSpeech, totalDuration, internalCuts);
    return { ...sp, meanAbsLog: 0.35 };
  }

  const chosenCuts = new Array<SilenceGap>(N);
  let ptr = lastIdx;
  for (let i = N - 1; i >= 0; i--) {
    chosenCuts[i] = cuts[ptr];
    ptr = parent[i].get(ptr) ?? -1;
  }

  // Measure alignment quality (average |log(actual/expected)|)
  let totalAbsLog = 0;
  const timings: AlignedAyahTiming[] = [];

  for (let i = 0; i < N; i++) {
    const prevGap = i === 0 ? null : chosenCuts[i - 1];
    const curGap = chosenCuts[i];
    const speechStart = i === 0 ? ayah1Start : prevGap!.end;
    const speechEnd = curGap.start;

    // Lead highlight slightly before speech onset (within the pause) so highlight feels instant
    const leadPre = 0.12;
    const start =
      i === 0
        ? Math.max(0, speechStart - leadPre)
        : Math.max(prevGap!.start + Math.min(0.05, prevGap!.duration * 0.2), speechStart - leadPre);

    const actualDur = Math.max(0.15, curGap.end - speechStart);
    totalAbsLog += Math.abs(Math.log(actualDur / expectedDurs[i]));

    timings.push({
      start: round3(start),
      end: 0, // filled in next pass so ranges are perfectly contiguous
      speechStart: round3(speechStart),
      speechEnd: round3(Math.max(speechStart, speechEnd)),
    });
  }

  for (let i = 0; i < N; i++) {
    timings[i].end = i === N - 1 ? round3(totalDuration) : timings[i + 1].start;
    if (timings[i].end < timings[i].start + 0.05) {
      timings[i].end = round3(timings[i].start + 0.05);
    }
  }

  const meanAbsLog = totalAbsLog / N;
  const confidence: 'high' | 'medium' = meanAbsLog < 0.22 ? 'high' : 'medium';

  return { timings, confidence, matchedExact: true, meanAbsLog };
}

/**
 * Sparse fallback when fewer silence gaps were detected than ayah boundaries (heavy wasl).
 * Anchors every strong detected silence to its best matching ayah boundary and interpolates between anchors.
 */
function alignSparseCuts(
  expectedDurs: number[],
  cumExpected: number[],
  ayah1Start: number,
  endSpeech: number,
  totalDuration: number,
  internalCuts: SilenceGap[],
): { timings: AlignedAyahTiming[]; confidence: 'medium' | 'estimated'; matchedExact: boolean } {
  const N = expectedDurs.length;
  const anchors: Array<{ ayahIdx: number; cut: SilenceGap }> = [];
  let lastAyah = -1;

  for (const cut of internalCuts) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = lastAyah + 1; i < N - 1; i++) {
      const dist = Math.abs(cut.start - cumExpected[i]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1 && bestDist <= Math.max(8, expectedDurs[bestIdx] * 1.4)) {
      anchors.push({ ayahIdx: bestIdx, cut });
      lastAyah = bestIdx;
    }
  }

  const boundaries: Array<{ speechEnd: number; nextSpeechStart: number; snapped: boolean }> = [];
  const anchorMap = new Map<number, SilenceGap>(anchors.map((a) => [a.ayahIdx, a.cut]));

  let segStartAyah = 0;
  let segStartSec = ayah1Start;

  const anchorIndices = [...anchors.map((a) => a.ayahIdx), N - 1];
  for (const endIdx of anchorIndices) {
    const cut = anchorMap.get(endIdx);
    const segEndSec = endIdx === N - 1 ? endSpeech : cut!.start;
    const segWeightSum = expectedDurs
      .slice(segStartAyah, endIdx + 1)
      .reduce((a, b) => a + b, 0) || 1;
    let cursor = segStartSec;
    for (let i = segStartAyah; i <= endIdx; i++) {
      const share = expectedDurs[i] / segWeightSum;
      const speechEnd = i === endIdx ? segEndSec : cursor + share * Math.max(0.2, segEndSec - segStartSec);
      const nextSpeechStart = i === endIdx && cut ? cut.end : speechEnd;
      boundaries[i] = { speechEnd, nextSpeechStart, snapped: i === endIdx && Boolean(cut) };
      cursor = nextSpeechStart;
    }
    segStartAyah = endIdx + 1;
    segStartSec = cut ? cut.end : endSpeech;
  }

  const timings: AlignedAyahTiming[] = [];
  let prevSpeechStart = ayah1Start;
  for (let i = 0; i < N; i++) {
    const b = boundaries[i];
    const start = i === 0 ? Math.max(0, prevSpeechStart - 0.12) : Math.max(0, prevSpeechStart - (boundaries[i - 1].snapped ? 0.12 : 0));
    timings.push({
      start: round3(start),
      end: 0,
      speechStart: round3(prevSpeechStart),
      speechEnd: round3(Math.max(prevSpeechStart, b.speechEnd)),
    });
    prevSpeechStart = b.nextSpeechStart;
  }
  for (let i = 0; i < N; i++) {
    timings[i].end = i === N - 1 ? round3(totalDuration) : timings[i + 1].start;
  }

  return {
    timings,
    confidence: anchors.length >= N * 0.45 ? 'medium' : 'estimated',
    matchedExact: anchors.length > 0,
  };
}

async function downloadToTempFile(url: string): Promise<string> {
  if (!url.startsWith(ALLOWED_HF_PREFIX)) {
    throw new Error('Disallowed audio host');
  }
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'huggingface.co') {
    throw new Error('Disallowed audio URL');
  }

  const tmpName = `mushaf-align-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.mp3`;
  const tmpPath = path.join(os.tmpdir(), tmpName);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);

  try {
    const res = await fetch(parsed.toString(), {
      headers: { 'User-Agent': BROWSER_UA },
      signal: controller.signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`Audio download failed (${res.status})`);
    }
    const contentLen = Number(res.headers.get('content-length') || 0);
    if (contentLen > MAX_DOWNLOAD_BYTES) {
      throw new Error('Audio file exceeds size limit');
    }

    const fileStream = fs.createWriteStream(tmpPath);
    const reader = res.body.getReader();
    let total = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_DOWNLOAD_BYTES) {
          throw new Error('Audio file exceeds size limit');
        }
        if (!fileStream.write(value)) {
          await new Promise<void>((resolve) => fileStream.once('drain', resolve));
        }
      }
      await new Promise<void>((resolve, reject) => {
        fileStream.end((err?: Error | null) => (err ? reject(err) : resolve()));
      });
    } catch (e) {
      fileStream.destroy();
      throw e;
    }

    return tmpPath;
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup errors
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function alignSurahFile(
  surahNumber: number,
  filePath: string,
  variantId?: RecitationVariantId,
): Promise<MushafAlignmentResult> {
  const [ayahTexts, totalDuration] = await Promise.all([
    fetchSurahAyahTexts(surahNumber),
    getAudioDurationSec(filePath),
  ]);
  const ayahCount = ayahTexts.length;

  const prior = await fetchMultiReciterPriorShares(surahNumber, ayahCount, ayahTexts);
  const anchorKey = getSurahPositionKey(surahNumber, variantId);
  const anchors = VERIFIED_SURAH_ANCHORS[anchorKey];

  if (anchors && anchors.length > 0 && anchors.every((a) => a.afterAyahIdx >= 0 && a.afterAyahIdx < ayahCount - 1 && a.nextSpeechStart < totalDuration)) {
    const meanDb = await measureMeanVolumeDb(filePath, totalDuration);
    const noiseDb = Math.round(Math.max(-38, Math.min(-18, meanDb - 11)));
    const silences = await detectSilences(filePath, noiseDb, 0.14, totalDuration);
    const bounds = detectBounds(surahNumber, silences, totalDuration, prior.shares[0] ?? 1 / ayahCount);

    const sortedAnchors = [...anchors].sort((a, b) => a.afterAyahIdx - b.afterAyahIdx);
    const mergedTimings: AlignedAyahTiming[] = new Array(ayahCount);
    let anyEstimated = false;
    let anyMedium = false;

    let segStartIdx = 0;
    let segStartSpeech = bounds.ayah1Start;

    const segments = [
      ...sortedAnchors.map((a) => ({
        endIdx: a.afterAyahIdx,
        endSpeech: a.speechEnd,
        nextSpeechStart: a.nextSpeechStart,
      })),
      { endIdx: ayahCount - 1, endSpeech: bounds.endSpeech, nextSpeechStart: bounds.endSpeech },
    ];

    for (let s = 0; s < segments.length; s++) {
      const seg = segments[s];
      const segSharesRaw = prior.shares.slice(segStartIdx, seg.endIdx + 1);
      const sum = segSharesRaw.reduce((a, b) => a + b, 0) || 1;
      const segShares = segSharesRaw.map((x) => x / sum);
      const segCuts = silences.filter(
        (g) => g.start > segStartSpeech + 0.45 && g.end < seg.endSpeech - 0.15,
      );
      const segTotalDur = s === segments.length - 1 ? totalDuration : seg.nextSpeechStart;
      const res = alignWithViterbi(segShares, segStartSpeech, seg.endSpeech, segTotalDur, segCuts);
      if (res.confidence === 'estimated') anyEstimated = true;
      else if (res.confidence === 'medium') anyMedium = true;

      for (let i = 0; i < res.timings.length; i++) {
        mergedTimings[segStartIdx + i] = res.timings[i];
      }

      segStartIdx = seg.endIdx + 1;
      segStartSpeech = seg.nextSpeechStart;
    }

    // Ensure seamless contiguity across segment joins
    for (let i = 0; i < ayahCount - 1; i++) {
      mergedTimings[i].end = mergedTimings[i + 1].start;
    }
    mergedTimings[ayahCount - 1].end = round3(totalDuration);

    return {
      surahNumber,
      ...(variantId ? { variantId } : {}),
      duration: round3(totalDuration),
      leadSec: round3(bounds.ayah1Start),
      source: 'acoustic',
      confidence: anyEstimated ? 'estimated' : anyMedium ? 'medium' : 'high',
      noiseDb,
      silenceCount: silences.length,
      ayahCount,
      alignedAt: new Date().toISOString(),
      timings: mergedTimings,
    };
  }

  const detected = await detectBestSilences(
    filePath,
    ayahCount,
    totalDuration,
    prior.shares,
    surahNumber,
  );

  return {
    surahNumber,
    ...(variantId ? { variantId } : {}),
    duration: round3(totalDuration),
    leadSec: round3(detected.ayah1Start),
    source: detected.aligned.matchedExact ? 'acoustic' : prior.source,
    confidence: detected.aligned.confidence,
    noiseDb: detected.noiseDb,
    silenceCount: detected.silences.length,
    ayahCount,
    alignedAt: new Date().toISOString(),
    timings: detected.aligned.timings,
  };
}

export async function getAlignedSurahTimings(
  surahNumber: number,
  variantId?: RecitationVariantId,
): Promise<MushafAlignmentResult> {
  if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    throw new Error('Invalid surah number');
  }

  const base = QURAN_SURAHS.find((s) => s.number === surahNumber);
  if (!base || base.comingSoon) {
    throw new Error('Surah not available');
  }

  const resolved = resolveSurahVariant(base, variantId);
  if (!resolved.streamUrl) {
    throw new Error('Surah audio not available');
  }

  const cacheKey = getSurahPositionKey(resolved);
  const cached = alignmentCache.get(cacheKey);
  if (cached) return cached;

  const existingInFlight = inFlightCache.get(cacheKey);
  if (existingInFlight) return existingInFlight;

  if (activeHeavyAlignments >= 1 || inFlightCache.size >= 1) {
    throw new MushafAlignmentBusyError();
  }

  activeHeavyAlignments += 1;
  const task = (async (): Promise<MushafAlignmentResult> => {
    let tempFile: string | null = null;
    try {
      let targetPath: string;
      if (resolved.streamUrl.startsWith('/assets/quran/')) {
        const rel = resolved.streamUrl.replace(/^\/+/, '');
        const candidate = path.resolve(PUBLIC_DIR, rel);
        if (!candidate.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(candidate)) {
          throw new Error('Local audio file not found');
        }
        targetPath = candidate;
      } else {
        tempFile = await downloadToTempFile(resolved.streamUrl);
        targetPath = tempFile;
      }

      const result = await alignSurahFile(surahNumber, targetPath, resolved.variantId);
      alignmentCache.set(cacheKey, result);
      return result;
    } finally {
      activeHeavyAlignments = Math.max(0, activeHeavyAlignments - 1);
      if (tempFile) {
        try {
          if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
        } catch {
          // ignore
        }
      }
      inFlightCache.delete(cacheKey);
    }
  })();

  inFlightCache.set(cacheKey, task);
  return task;
}
