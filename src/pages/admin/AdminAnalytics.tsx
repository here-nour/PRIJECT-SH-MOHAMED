import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpenCheck,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Film,
  FolderDown,
  Headphones,
  Info,
  Moon,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  fetchAnalyticsDashboardAdmin,
  type AnalyticsDashboardData,
  type AnalyticsItemRecord,
} from '../../services/analyticsService';
import { fetchAllVideosAdmin } from '../../services/contentService';
import type { VideoCategory, VideoRecord } from '../../types/content';
import { QURAN_SURAHS } from '../../data/quranSurahs';
import { CATEGORY_LABELS, normalizeArabic } from '../../lib/text';
import { QURAN_UNDER_REVISION, QURAN_UNDER_REVISION_LABEL } from '../../config/defaults';

type AnalyticsTab = 'overview' | 'videos' | 'quran' | 'tahajjud';
type SortDir = 'asc' | 'desc';
type VideoSortKey = 'title' | 'category' | 'plays' | 'updatedAt';
type SurahSortKey = 'number' | 'name' | 'plays' | 'downloads' | 'total' | 'updatedAt';
type TahajjudSortKey = 'title' | 'plays' | 'updatedAt';

interface MergedVideoRow {
  key: string;
  videoId: string | null;
  refId: string;
  title: string;
  category: VideoCategory | null;
  plays: number;
  lastUpdated: number | null;
}

interface MergedSurahRow {
  number: number;
  name: string;
  plays: number;
  downloads: number;
  total: number;
  lastUpdated: number | null;
}

function formatNumber(n: number): string {
  return n.toLocaleString('ar-EG');
}

function formatPercent(part: number, whole: number): string {
  if (whole <= 0 || part <= 0) return '٠٪';
  const pct = (part / whole) * 100;
  if (pct < 1) return '< ١٪';
  return `${Math.round(pct).toLocaleString('ar-EG')}٪`;
}

function formatDateTime(ms: number | null): string {
  if (!ms) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '—';
  }
}

function escapeCsvCell(value: string | number): string {
  let text = String(value ?? '');
  // Neutralize spreadsheet formula injection characters
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
  if (!active) {
    return <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-45" aria-hidden="true" />;
  }
  return dir === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 shrink-0 text-[#355442]" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#355442]" aria-hidden="true" />
  );
}

function RankBadge({ rank, highlightTop }: { rank: number; highlightTop: boolean }) {
  const isTop3 = highlightTop && rank <= 3;
  return (
    <span
      className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-md px-1.5 text-[11px] font-bold tabular-nums ${
        isTop3
          ? 'border border-[#C8AA76]/55 bg-[#FDF6E7] text-[#6E4F16]'
          : 'bg-[#F2EFE9] text-[#526058]'
      }`}
    >
      {formatNumber(rank)}
    </span>
  );
}

function MetricBarCell({
  value,
  maxValue,
  sumValue,
  barClassName,
  valueClassName,
}: {
  value: number;
  maxValue: number;
  sumValue: number;
  barClassName: string;
  valueClassName: string;
}) {
  const widthPct = maxValue > 0 && value > 0 ? Math.max(4, Math.round((value / maxValue) * 100)) : 0;
  return (
    <div className="min-w-[104px]">
      <div className="flex items-baseline justify-between gap-2">
        <span className={`text-sm font-bold tabular-nums ${valueClassName}`}>
          {formatNumber(value)}
        </span>
        {value > 0 && sumValue > 0 && (
          <span className="text-[11px] text-[#717D76] tabular-nums">
            {formatPercent(value, sumValue)}
          </span>
        )}
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F2EFE9]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClassName}`}
          style={{ width: `${widthPct}%` }}
        />
      </div>
    </div>
  );
}

function categoryBadgeClass(category: VideoCategory | null): string {
  switch (category) {
    case 'lesson':
      return 'border-[#355442]/25 bg-[#355442]/10 text-[#234334]';
    case 'lecture':
      return 'border-[#C8AA76]/45 bg-[#FDF6E7] text-[#6E4F16]';
    case 'sermon':
      return 'border-[#935649]/30 bg-[#935649]/10 text-[#7B4539]';
    default:
      return 'border-[#E5E0D6] bg-[#F2EFE9] text-[#526058]';
  }
}

export function AdminAnalytics() {
  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [allVideos, setAllVideos] = useState<VideoRecord[]>([]);
  const [videosLoadError, setVideosLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<AnalyticsTab>('overview');
  const [query, setQuery] = useState('');
  const [videoCategoryFilter, setVideoCategoryFilter] = useState<VideoCategory | 'all'>('all');
  const [showAllVideos, setShowAllVideos] = useState(false);
  const [showAllSurahs, setShowAllSurahs] = useState(false);

  const [videoSort, setVideoSort] = useState<{ key: VideoSortKey; dir: SortDir }>({
    key: 'plays',
    dir: 'desc',
  });
  const [surahSort, setSurahSort] = useState<{ key: SurahSortKey; dir: SortDir }>({
    key: 'total',
    dir: 'desc',
  });
  const [tahajjudSort, setTahajjudSort] = useState<{ key: TahajjudSortKey; dir: SortDir }>({
    key: 'plays',
    dir: 'desc',
  });

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    setVideosLoadError(false);

    try {
      const [dashboard, videosResult] = await Promise.all([
        fetchAnalyticsDashboardAdmin(),
        fetchAllVideosAdmin()
          .then((list) => ({ list, ok: true as const }))
          .catch(() => ({ list: [] as VideoRecord[], ok: false as const })),
      ]);
      setData(dashboard);
      setAllVideos(videosResult.list);
      setVideosLoadError(!videosResult.ok);
    } catch {
      setError('تعذّر جلب إحصاءات الاستخدام حاليًا. يرجى التأكد من الصلاحيات ثم المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  const videosMap = useMemo(() => {
    const map: Record<string, VideoRecord> = {};
    allVideos.forEach((v) => {
      map[v.id] = v;
      if (v.youtubeVideoId) {
        map[v.youtubeVideoId] = v;
      }
    });
    return map;
  }, [allVideos]);

  const toggleVideoSort = (key: VideoSortKey) => {
    setVideoSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'title' || key === 'category' ? 'asc' : 'desc' },
    );
  };

  const toggleSurahSort = (key: SurahSortKey) => {
    setSurahSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'number' || key === 'name' ? 'asc' : 'desc' },
    );
  };

  const toggleTahajjudSort = (key: TahajjudSortKey) => {
    setTahajjudSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'title' ? 'asc' : 'desc' },
    );
  };

  const mergedVideoRows = useMemo<MergedVideoRow[]>(() => {
    const byKey = new Map<string, MergedVideoRow>();

    if (data) {
      data.items
        .filter((i) => i.kind === 'video' && i.metric === 'play')
        .forEach((item) => {
          const vid = videosMap[item.refId];
          const rowKey = vid ? `vid:${vid.id}` : `ref:${item.refId}`;
          const existing = byKey.get(rowKey);
          if (existing) {
            existing.plays += item.count;
            if (item.updatedAt && (!existing.lastUpdated || item.updatedAt > existing.lastUpdated)) {
              existing.lastUpdated = item.updatedAt;
            }
          } else {
            byKey.set(rowKey, {
              key: rowKey,
              videoId: vid?.id ?? null,
              refId: item.refId,
              title: vid?.title || item.title,
              category: vid?.category ?? null,
              plays: item.count,
              lastUpdated: item.updatedAt,
            });
          }
        });
    }

    if (showAllVideos) {
      allVideos.forEach((vid) => {
        if (vid.status !== 'published') return;
        const rowKey = `vid:${vid.id}`;
        if (!byKey.has(rowKey)) {
          byKey.set(rowKey, {
            key: rowKey,
            videoId: vid.id,
            refId: vid.id,
            title: vid.title,
            category: vid.category,
            plays: 0,
            lastUpdated: null,
          });
        }
      });
    }

    const q = normalizeArabic(query);
    let rows = Array.from(byKey.values());
    if (videoCategoryFilter !== 'all') {
      rows = rows.filter((r) => r.category === videoCategoryFilter);
    }
    if (q) {
      rows = rows.filter(
        (r) =>
          normalizeArabic(r.title).includes(q) ||
          normalizeArabic(r.refId).includes(q) ||
          (r.category ? normalizeArabic(CATEGORY_LABELS[r.category]).includes(q) : false),
      );
    }

    const factor = videoSort.dir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      switch (videoSort.key) {
        case 'title':
          return a.title.localeCompare(b.title, 'ar') * factor;
        case 'category': {
          const ca = a.category ? CATEGORY_LABELS[a.category] : 'ي';
          const cb = b.category ? CATEGORY_LABELS[b.category] : 'ي';
          return (ca.localeCompare(cb, 'ar') || b.plays - a.plays) * factor;
        }
        case 'updatedAt':
          return ((a.lastUpdated ?? 0) - (b.lastUpdated ?? 0) || a.plays - b.plays) * factor;
        case 'plays':
        default:
          return (
            (a.plays - b.plays) * factor ||
            (b.lastUpdated ?? 0) - (a.lastUpdated ?? 0) ||
            a.title.localeCompare(b.title, 'ar')
          );
      }
    });

    return rows;
  }, [data, allVideos, videosMap, showAllVideos, videoCategoryFilter, query, videoSort]);

  const surahRows = useMemo<MergedSurahRow[]>(() => {
    const map = new Map<number, MergedSurahRow>();
    QURAN_SURAHS.forEach((s) => {
      map.set(s.number, {
        number: s.number,
        name: s.name,
        plays: 0,
        downloads: 0,
        total: 0,
        lastUpdated: null,
      });
    });

    if (data) {
      data.items
        .filter((i) => i.kind === 'surah')
        .forEach((item) => {
          const num = Number.parseInt(item.refId, 10);
          if (!Number.isInteger(num) || num < 1 || num > 114) return;
          const existing = map.get(num);
          if (!existing) return;
          if (item.metric === 'play') existing.plays += item.count;
          else if (item.metric === 'download') existing.downloads += item.count;
          existing.total = existing.plays + existing.downloads;
          if (item.updatedAt && (!existing.lastUpdated || item.updatedAt > existing.lastUpdated)) {
            existing.lastUpdated = item.updatedAt;
          }
        });
    }

    const q = normalizeArabic(query);
    let rows = Array.from(map.values());
    if (!showAllSurahs && !q) {
      rows = rows.filter((r) => r.total > 0);
    }
    if (q) {
      rows = rows.filter(
        (r) =>
          normalizeArabic(r.name).includes(q) ||
          String(r.number) === q.trim() ||
          String(r.number).padStart(3, '0').includes(q.trim()),
      );
    }

    const factor = surahSort.dir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      switch (surahSort.key) {
        case 'number':
          return (a.number - b.number) * factor;
        case 'name':
          return a.name.localeCompare(b.name, 'ar') * factor;
        case 'plays':
          return ((a.plays - b.plays) * factor) || a.number - b.number;
        case 'downloads':
          return ((a.downloads - b.downloads) * factor) || a.number - b.number;
        case 'updatedAt':
          return ((a.lastUpdated ?? 0) - (b.lastUpdated ?? 0)) * factor || a.number - b.number;
        case 'total':
        default:
          return ((a.total - b.total) * factor) || b.downloads - a.downloads || a.number - b.number;
      }
    });

    return rows;
  }, [data, query, showAllSurahs, surahSort]);

  const tahajjudRows = useMemo<AnalyticsItemRecord[]>(() => {
    if (!data) return [];
    const list = data.items.filter((i) => i.kind === 'tahajjud' && i.metric === 'play');
    const q = normalizeArabic(query);
    const filtered = q ? list.filter((item) => normalizeArabic(item.title).includes(q)) : list;
    const factor = tahajjudSort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (tahajjudSort.key) {
        case 'title':
          return a.title.localeCompare(b.title, 'ar') * factor;
        case 'updatedAt':
          return ((a.updatedAt ?? 0) - (b.updatedAt ?? 0)) * factor || b.count - a.count;
        case 'plays':
        default:
          return ((a.count - b.count) * factor) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
      }
    });
  }, [data, query, tahajjudSort]);

  const videoStats = useMemo(() => {
    const sum = mergedVideoRows.reduce((acc, r) => acc + r.plays, 0);
    const max = mergedVideoRows.reduce((acc, r) => Math.max(acc, r.plays), 0);
    const activeCount = mergedVideoRows.filter((r) => r.plays > 0).length;
    return { sum, max, activeCount };
  }, [mergedVideoRows]);

  const surahStats = useMemo(() => {
    const playsSum = surahRows.reduce((acc, r) => acc + r.plays, 0);
    const downloadsSum = surahRows.reduce((acc, r) => acc + r.downloads, 0);
    const totalSum = surahRows.reduce((acc, r) => acc + r.total, 0);
    const playsMax = surahRows.reduce((acc, r) => Math.max(acc, r.plays), 0);
    const downloadsMax = surahRows.reduce((acc, r) => Math.max(acc, r.downloads), 0);
    const totalMax = surahRows.reduce((acc, r) => Math.max(acc, r.total), 0);
    return { playsSum, downloadsSum, totalSum, playsMax, downloadsMax, totalMax };
  }, [surahRows]);

  const tahajjudStats = useMemo(() => {
    const sum = tahajjudRows.reduce((acc, r) => acc + r.count, 0);
    const max = tahajjudRows.reduce((acc, r) => Math.max(acc, r.count), 0);
    return { sum, max };
  }, [tahajjudRows]);

  const totals = data?.totals ?? {
    videoPlays: 0,
    surahPlays: 0,
    surahDownloads: 0,
    khatmahDownloads: 0,
    tahajjudPlays: 0,
  };

  const grandTotal =
    totals.videoPlays +
    totals.surahPlays +
    totals.surahDownloads +
    totals.khatmahDownloads +
    totals.tahajjudPlays;

  const khatmahItem = data?.items.find((i) => i.kind === 'khatmah' && i.refId === 'full');

  const mergedVideoCount = useMemo(() => {
    const keys = new Set<string>();
    (data?.items ?? [])
      .filter((i) => i.kind === 'video' && i.metric === 'play')
      .forEach((item) => {
        const vid = videosMap[item.refId];
        keys.add(vid ? `vid:${vid.id}` : `ref:${item.refId}`);
      });
    return keys.size;
  }, [data, videosMap]);

  const topVideos = useMemo(() => {
    const byKey = new Map<string, AnalyticsItemRecord>();
    (data?.items ?? [])
      .filter((i) => i.kind === 'video' && i.metric === 'play')
      .forEach((item) => {
        const vid = videosMap[item.refId];
        const key = vid ? `vid:${vid.id}` : `ref:${item.refId}`;
        const existing = byKey.get(key);
        if (existing) {
          existing.count += item.count;
          if (item.updatedAt && (!existing.updatedAt || item.updatedAt > existing.updatedAt)) {
            existing.updatedAt = item.updatedAt;
          }
        } else {
          byKey.set(key, { ...item, refId: vid?.id ?? item.refId, title: vid?.title || item.title });
        }
      });
    return Array.from(byKey.values())
      .sort((a, b) => b.count - a.count || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .slice(0, 6);
  }, [data, videosMap]);
  const topVideosMax = topVideos[0]?.count ?? 0;

  const topSurahs = useMemo(() => {
    const map = new Map<number, MergedSurahRow>();
    (data?.items ?? [])
      .filter((i) => i.kind === 'surah')
      .forEach((item) => {
        const num = Number.parseInt(item.refId, 10);
        if (!Number.isInteger(num) || num < 1 || num > 114) return;
        const surahMeta = QURAN_SURAHS.find((s) => s.number === num);
        const cur = map.get(num) ?? {
          number: num,
          name: surahMeta?.name || item.title,
          plays: 0,
          downloads: 0,
          total: 0,
          lastUpdated: null,
        };
        if (item.metric === 'play') cur.plays += item.count;
        else if (item.metric === 'download') cur.downloads += item.count;
        cur.total = cur.plays + cur.downloads;
        if (item.updatedAt && (!cur.lastUpdated || item.updatedAt > cur.lastUpdated)) {
          cur.lastUpdated = item.updatedAt;
        }
        map.set(num, cur);
      });
    return Array.from(map.values())
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total || b.downloads - a.downloads || b.plays - a.plays)
      .slice(0, 6);
  }, [data]);
  const topSurahsMax = topSurahs[0]?.total ?? 0;

  const topTahajjud = useMemo(
    () =>
      (data?.items ?? [])
        .filter((i) => i.kind === 'tahajjud' && i.metric === 'play')
        .sort((a, b) => b.count - a.count || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
        .slice(0, 5),
    [data],
  );
  const topTahajjudMax = topTahajjud[0]?.count ?? 0;

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (tab === 'videos') {
      downloadCsvFile(
        `analytics-lessons-${dateStamp}.csv`,
        ['الترتيب', 'العنوان', 'التصنيف', 'عدد الاستماعات', 'النسبة', 'آخر تفاعل'],
        mergedVideoRows.map((row, idx) => [
          idx + 1,
          row.title,
          row.category ? CATEGORY_LABELS[row.category] : 'غير محدد',
          row.plays,
          videoStats.sum > 0 ? `${Math.round((row.plays / videoStats.sum) * 100)}%` : '0%',
          formatDateTime(row.lastUpdated),
        ]),
      );
      return;
    }
    if (tab === 'quran') {
      downloadCsvFile(
        `analytics-quran-${dateStamp}.csv`,
        ['الترتيب', 'رقم السورة', 'اسم السورة', 'الاستماعات', 'التحميلات المنفردة', 'الإجمالي', 'آخر تفاعل'],
        surahRows.map((row, idx) => [
          idx + 1,
          row.number,
          row.name,
          row.plays,
          row.downloads,
          row.total,
          formatDateTime(row.lastUpdated),
        ]),
      );
      return;
    }
    if (tab === 'tahajjud') {
      downloadCsvFile(
        `analytics-tahajjud-${dateStamp}.csv`,
        ['الترتيب', 'التلاوة', 'عدد الاستماعات', 'النسبة', 'آخر تفاعل'],
        tahajjudRows.map((row, idx) => [
          idx + 1,
          row.title,
          row.count,
          tahajjudStats.sum > 0 ? `${Math.round((row.count / tahajjudStats.sum) * 100)}%` : '0%',
          formatDateTime(row.updatedAt),
        ]),
      );
    }
  };

  const canExport =
    !loading &&
    ((tab === 'videos' && mergedVideoRows.length > 0) ||
      (tab === 'quran' && surahRows.length > 0) ||
      (tab === 'tahajjud' && tahajjudRows.length > 0));

  const kpiCards = [
    {
      label: 'استماعات ومشاهدات الدروس',
      value: totals.videoPlays,
      icon: Film,
      accent: 'text-[#355442]',
      highlight: false,
      targetTab: 'videos' as AnalyticsTab,
    },
    {
      label: 'استماعات التلاوات',
      value: totals.surahPlays,
      icon: Headphones,
      accent: 'text-[#355442]',
      highlight: false,
      targetTab: 'quran' as AnalyticsTab,
    },
    {
      label: 'تحميلات السور المنفردة',
      value: totals.surahDownloads,
      icon: Download,
      accent: 'text-[#587863]',
      highlight: false,
      targetTab: 'quran' as AnalyticsTab,
    },
    {
      label: 'تحميلات الختمة الكاملة',
      value: totals.khatmahDownloads,
      icon: FolderDown,
      accent: 'text-[#7A5B21]',
      highlight: true,
      targetTab: 'quran' as AnalyticsTab,
    },
    {
      label: 'استماعات التهجد',
      value: totals.tahajjudPlays,
      icon: Moon,
      accent: 'text-[#526058]',
      highlight: false,
      targetTab: 'tahajjud' as AnalyticsTab,
    },
  ];

  const tabs: { id: AnalyticsTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'نظرة شاملة' },
    {
      id: 'videos',
      label: 'الدروس والخطب',
      count: mergedVideoCount,
    },
    {
      id: 'quran',
      label: 'القرآن الكريم',
      count: new Set(
        (data?.items ?? [])
          .filter((i) => i.kind === 'surah')
          .map((i) => Number.parseInt(i.refId, 10))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114),
      ).size,
    },
    {
      id: 'tahajjud',
      label: 'التهجد',
      count: data?.items.filter((i) => i.kind === 'tahajjud' && i.metric === 'play').length,
    },
  ];

  return (
    <div className="animate-enter space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#11241B]">
            إحصاءات الاستماع والتحميل
          </h1>
          <p className="mt-1 text-sm text-[#526058]">
            {loading
              ? 'جارٍ قراءة الإحصاءات من قاعدة البيانات...'
              : `إجمالي التفاعلات المسجّلة: ${formatNumber(grandTotal)} · آخر تحديث: ${formatDateTime(data?.loadedAt ?? null)}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab !== 'overview' && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!canExport}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#355442]/35 bg-[#355442]/10 px-4 text-sm font-semibold text-[#11241B] transition-colors hover:border-[#355442] hover:bg-[#355442]/15 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#355442]" />
              <span>تصدير CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadAnalytics(true)}
            disabled={loading || refreshing}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D4CCC0] bg-white px-4 text-sm font-semibold text-[#11241B] transition-colors hover:border-[#355442] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 text-[#355442] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'جارٍ التحديث...' : 'تحديث'}</span>
          </button>
        </div>
      </div>

      {/* Info Notice (dark-mode safe tokens) */}
      <div className="flex items-start gap-3 rounded-xl border border-[#C8AA76]/45 bg-[#FDF6E7] px-4 py-3.5 text-xs leading-relaxed text-[#6E4F16]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7A5B21]" />
        <p>
          يُحسب الاستماع مرة واحدة لكل زائر في الجلسة الواحدة لمنع تكرار العدّ عند الإيقاف والاستئناف،
          وتُسجّل تحميلات الختمة الكاملة منفصلةً عن تحميلات السور المنفردة. يمكنك الضغط على عنوان أي
          عمود للترتيب، أو تصدير التقرير بصيغة CSV لفتحه في Excel.
          {QURAN_UNDER_REVISION && (
            <>
              {' '}
              حالة قسم القرآن حاليًا: <strong>{QURAN_UNDER_REVISION_LABEL}</strong>، لذلك ستبقى أعداد
              استماع وتحميل التلاوات ثابتة حتى يُعاد فتح القسم.
            </>
          )}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[#935649]/35 bg-[#935649]/10 px-4 py-3 text-sm text-[#7B4539]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {videosLoadError && !error && (
        <p className="rounded-xl border border-[#C8AA76]/50 bg-[#FDF6E7] px-4 py-2.5 text-xs font-medium text-[#6E4F16]">
          تعذّر جلب تفاصيل تصنيف الدروس حاليًا؛ الإحصاءات معروضة كما هي مسجّلة في قاعدة البيانات.
        </p>
      )}

      {data?.truncated && (
        <p className="rounded-xl border border-[#C8AA76]/50 bg-[#FDF6E7] px-4 py-2.5 text-xs font-medium text-[#6E4F16]">
          تم عرض أول 500 سجل تفصيلي؛ الإجماليات بالأعلى دقيقة بالكامل وتشمل جميع التفاعلات.
        </p>
      )}

      {/* KPI Totals — clickable shortcuts to jump straight to details */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {kpiCards.map(({ label, value, icon: Icon, accent, highlight, targetTab }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              setTab(targetTab);
              setQuery('');
            }}
            className={`group rounded-xl border p-5 text-right transition-all hover:border-[#355442] active:scale-[0.99] ${
              highlight
                ? 'border-[#C8AA76]/55 bg-[#FDF6E7]'
                : 'border-[#E5E0D6] bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className={`text-xs font-semibold ${highlight ? 'text-[#6E4F16]' : 'text-[#526058]'}`}>
                {label}
              </p>
              <Icon className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${accent}`} />
            </div>
            <p className={`mt-3 text-3xl font-bold tabular-nums ${highlight ? 'text-[#52380B]' : 'text-[#11241B]'}`}>
              {loading ? '—' : formatNumber(value)}
            </p>
            {!loading && grandTotal > 0 && value > 0 && (
              <p className={`mt-1 text-[11px] font-medium tabular-nums ${highlight ? 'text-[#6E4F16]' : 'text-[#717D76]'}`}>
                {formatPercent(value, grandTotal)} من الإجمالي
              </p>
            )}
          </button>
        ))}
      </div>

      {/* Tabs + Controls Toolbar */}
      <div className="space-y-3 border-b border-[#E5E0D6] pb-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="أقسام الإحصاءات">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(t.id);
                    setQuery('');
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#11241B] text-[#FCF1E5]'
                      : 'border border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                  }`}
                >
                  <span>{t.label}</span>
                  {typeof t.count === 'number' && !loading && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active ? 'bg-white/15 text-[#FCF1E5]' : 'bg-[#F2EFE9] text-[#526058]'
                      }`}
                    >
                      {formatNumber(t.count)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {tab !== 'overview' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#717D76]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    tab === 'quran'
                      ? 'ابحث باسم أو رقم السورة...'
                      : tab === 'videos'
                        ? 'ابحث باسم الدرس أو الخطبة...'
                        : 'ابحث باسم التلاوة...'
                  }
                  className="h-9 w-full rounded-lg border border-[#D4CCC0] bg-white pr-9 pl-8 text-xs text-[#11241B] placeholder:text-[#717D76] focus:border-[#355442] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#717D76] hover:text-[#11241B]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {tab === 'videos' && (
                <>
                  <select
                    aria-label="تصفية حسب القسم"
                    value={videoCategoryFilter}
                    onChange={(e) => setVideoCategoryFilter(e.target.value as VideoCategory | 'all')}
                    className="h-9 rounded-lg border border-[#D4CCC0] bg-white px-3 text-xs font-semibold text-[#11241B] focus:border-[#355442] focus:outline-none"
                  >
                    <option value="all">جميع الأقسام</option>
                    <option value="lesson">{CATEGORY_LABELS.lesson}</option>
                    <option value="lecture">{CATEGORY_LABELS.lecture}</option>
                    <option value="sermon">{CATEGORY_LABELS.sermon}</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAllVideos((v) => !v)}
                    className={`h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      showAllVideos
                        ? 'border-[#355442] bg-[#355442]/10 text-[#11241B]'
                        : 'border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442]'
                    }`}
                  >
                    {showAllVideos ? 'عرض الكل (شامل 0)' : 'ذات تفاعل فقط'}
                  </button>
                </>
              )}

              {tab === 'quran' && (
                <button
                  type="button"
                  onClick={() => setShowAllSurahs((v) => !v)}
                  className={`h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    showAllSurahs
                      ? 'border-[#355442] bg-[#355442]/10 text-[#11241B]'
                      : 'border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442]'
                  }`}
                >
                  {showAllSurahs ? 'عرض الكل (114)' : 'ذات تفاعل فقط'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Top Lessons */}
          <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E0D6] px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#11241B]">
                <Film className="h-4 w-4 text-[#355442]" />
                <span>الأكثر استماعًا من الدروس</span>
              </h2>
              <button
                type="button"
                onClick={() => setTab('videos')}
                className="text-xs font-semibold text-[#234334] hover:text-[#935649]"
              >
                عرض الجدول الكامل
              </button>
            </div>
            {loading ? (
              <div className="p-8 text-center text-sm text-[#526058]">جارٍ التحميل...</div>
            ) : topVideos.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#526058]">
                لا توجد استماعات مسجّلة للدروس بعد.
              </div>
            ) : (
              <ul className="divide-y divide-[#E5E0D6]">
                {topVideos.map((item, idx) => {
                  const vid = videosMap[item.refId];
                  const title = vid?.title || item.title;
                  const pct = topVideosMax > 0 ? Math.max(5, Math.round((item.count / topVideosMax) * 100)) : 0;
                  return (
                    <li key={item.id} className="px-5 py-3.5 transition-colors hover:bg-[#FAF8F4]">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <RankBadge rank={idx + 1} highlightTop />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#171C19]">{title}</p>
                            <p className="mt-0.5 text-[11px] text-[#717D76]">
                              {vid ? `${CATEGORY_LABELS[vid.category]} · ` : ''}
                              آخر تشغيل: {formatDateTime(item.updatedAt)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-[#11241B] tabular-nums">
                          {formatNumber(item.count)}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F2EFE9]">
                        <div
                          className="h-full rounded-full bg-[#355442] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Top Surahs + Khatmah Summary */}
          <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E0D6] px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#11241B]">
                <BookOpenCheck className="h-4 w-4 text-[#355442]" />
                <span>القرآن الكريم والختمة</span>
              </h2>
              <button
                type="button"
                onClick={() => setTab('quran')}
                className="text-xs font-semibold text-[#234334] hover:text-[#935649]"
              >
                جدول السور الكامل
              </button>
            </div>

            <div className="border-b border-[#E5E0D6] bg-[#FDF6E7] px-5 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FolderDown className="h-4 w-4 shrink-0 text-[#7A5B21]" />
                  <div>
                    <p className="text-sm font-bold text-[#52380B]">تحميل الختمة الكاملة</p>
                    <p className="text-[11px] text-[#6E4F16]">
                      آخر تحميل: {formatDateTime(khatmahItem?.updatedAt ?? null)}
                    </p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-[#52380B] tabular-nums">
                  {loading ? '—' : formatNumber(totals.khatmahDownloads)}
                </span>
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-[#526058]">جارٍ التحميل...</div>
            ) : topSurahs.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#526058]">
                لا توجد استماعات أو تحميلات مسجّلة للسور بعد.
              </div>
            ) : (
              <ul className="divide-y divide-[#E5E0D6]">
                {topSurahs.map((s, idx) => {
                  const pct = topSurahsMax > 0 ? Math.max(5, Math.round((s.total / topSurahsMax) * 100)) : 0;
                  return (
                    <li key={s.number} className="px-5 py-3 transition-colors hover:bg-[#FAF8F4]">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <RankBadge rank={idx + 1} highlightTop />
                          <span className="truncate text-sm font-semibold text-[#171C19]">
                            {s.name}{' '}
                            <span className="text-[11px] font-normal text-[#717D76] tabular-nums">
                              ({formatNumber(s.number)})
                            </span>
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3.5 text-xs text-[#526058] tabular-nums">
                          <span className="inline-flex items-center gap-1" title="الاستماعات">
                            <Headphones className="h-3.5 w-3.5 text-[#355442]" />
                            {formatNumber(s.plays)}
                          </span>
                          <span className="inline-flex items-center gap-1" title="التحميلات">
                            <Download className="h-3.5 w-3.5 text-[#7A5B21]" />
                            {formatNumber(s.downloads)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-[#F2EFE9]">
                        <div
                          className="h-full bg-[#355442] transition-all duration-300"
                          style={{ width: `${s.total > 0 ? Math.round((s.plays / s.total) * pct) : 0}%` }}
                        />
                        <div
                          className="h-full bg-[#C8AA76] transition-all duration-300"
                          style={{ width: `${s.total > 0 ? Math.round((s.downloads / s.total) * pct) : 0}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Top Tahajjud */}
          {topTahajjud.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white lg:col-span-2">
              <div className="flex items-center justify-between border-b border-[#E5E0D6] px-5 py-4">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#11241B]">
                  <Moon className="h-4 w-4 text-[#355442]" />
                  <span>الأكثر استماعًا من تلاوات التهجد</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('tahajjud')}
                  className="text-xs font-semibold text-[#234334] hover:text-[#935649]"
                >
                  عرض الجدول الكامل
                </button>
              </div>
              <ul className="divide-y divide-[#E5E0D6]">
                {topTahajjud.map((item, idx) => {
                  const pct = topTahajjudMax > 0 ? Math.max(5, Math.round((item.count / topTahajjudMax) * 100)) : 0;
                  return (
                    <li key={item.id} className="px-5 py-3.5 transition-colors hover:bg-[#FAF8F4]">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <RankBadge rank={idx + 1} highlightTop />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#171C19]">{item.title}</p>
                            <p className="mt-0.5 text-[11px] text-[#717D76]">
                              آخر تشغيل: {formatDateTime(item.updatedAt)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-[#11241B] tabular-nums">
                          {formatNumber(item.count)}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F2EFE9]">
                        <div
                          className="h-full rounded-full bg-[#587863] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Videos Tab */}
      {tab === 'videos' && (
        <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white shadow-sm">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#526058]">جارٍ التحميل...</div>
          ) : mergedVideoRows.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-[#526058]">
                {query || videoCategoryFilter !== 'all'
                  ? 'لا توجد دروس مطابقة لعوامل البحث والتصفية.'
                  : 'لا توجد استماعات أو مشاهدات مسجّلة للدروس بعد.'}
              </p>
              {!query && videoCategoryFilter === 'all' && !showAllVideos && allVideos.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllVideos(true)}
                  className="mt-3 text-xs font-semibold text-[#355442] underline underline-offset-4 hover:text-[#11241B]"
                >
                  عرض جميع الدروس المنشورة (حتى صفر استماع)
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-right text-sm">
                <thead className="border-b border-[#E5E0D6] bg-[#FAF8F4] text-xs font-bold text-[#526058]">
                  <tr>
                    <th className="w-12 px-4 py-3.5 text-center">#</th>
                    <th className="sticky right-0 z-10 bg-[#FAF8F4] px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleVideoSort('title')}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                      >
                        <span>الدرس / المحاضرة / الخطبة</span>
                        <SortIcon active={videoSort.key === 'title'} dir={videoSort.dir} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleVideoSort('category')}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                      >
                        <span>القسم</span>
                        <SortIcon active={videoSort.key === 'category'} dir={videoSort.dir} />
                      </button>
                    </th>
                    <th className="w-44 px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleVideoSort('plays')}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                      >
                        <span>الاستماعات / المشاهدات</span>
                        <SortIcon active={videoSort.key === 'plays'} dir={videoSort.dir} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleVideoSort('updatedAt')}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                      >
                        <span>آخر تفاعل</span>
                        <SortIcon active={videoSort.key === 'updatedAt'} dir={videoSort.dir} />
                      </button>
                    </th>
                    <th className="w-20 px-4 py-3.5 text-center">عرض</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D6]">
                  {mergedVideoRows.map((row, idx) => (
                    <tr
                      key={row.key}
                      className="transition-colors hover:bg-[#FAF8F4]"
                    >
                      <td className="px-4 py-3.5 text-center">
                        <RankBadge
                          rank={idx + 1}
                          highlightTop={videoSort.key === 'plays' && videoSort.dir === 'desc' && row.plays > 0}
                        />
                      </td>
                      <td className="sticky right-0 z-10 max-w-[300px] bg-white px-4 py-3.5 font-semibold text-[#171C19]">
                        <p className="line-clamp-2 leading-snug">{row.title}</p>
                        {row.plays === 0 && (
                          <span className="mt-1 inline-block text-[11px] font-normal text-[#717D76]">
                            لم يُسجّل استماع بعد
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${categoryBadgeClass(row.category)}`}
                        >
                          {row.category ? CATEGORY_LABELS[row.category] : 'غير مصنّف'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <MetricBarCell
                          value={row.plays}
                          maxValue={videoStats.max}
                          sumValue={videoStats.sum}
                          barClassName="bg-[#355442]"
                          valueClassName={row.plays > 0 ? 'text-[#11241B]' : 'text-[#717D76]'}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#526058] tabular-nums">
                        {formatDateTime(row.lastUpdated)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-center">
                        {row.videoId ? (
                          <Link
                            to={`/video/${row.videoId}`}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D6] bg-white px-2.5 py-1 text-xs font-semibold text-[#355442] transition-colors hover:border-[#355442]"
                          >
                            <span>فتح</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : (
                          <span className="text-xs text-[#717D76]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-[#E5E0D6] bg-[#FAF8F4] text-xs font-bold text-[#11241B]">
                  <tr>
                    <td className="px-4 py-3.5 text-center text-[#526058]">—</td>
                    <td className="sticky right-0 z-10 bg-[#FAF8F4] px-4 py-3.5">
                      الإجمالي الظاهر ({formatNumber(mergedVideoRows.length)} مادة ·{' '}
                      {formatNumber(videoStats.activeCount)} لها تفاعل)
                    </td>
                    <td className="px-4 py-3.5 text-[#526058]">—</td>
                    <td className="px-4 py-3.5 text-sm font-bold text-[#11241B] tabular-nums">
                      {formatNumber(videoStats.sum)}
                    </td>
                    <td className="px-4 py-3.5 text-[#526058]" colSpan={2}>
                      —
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Quran Tab */}
      {tab === 'quran' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C8AA76]/55 bg-[#FDF6E7] px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C8AA76]/40 bg-white text-[#7A5B21]">
                <FolderDown className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#52380B]">تحميلات ختمة المصحف المرتل كاملة</h2>
                <p className="text-xs text-[#6E4F16]">
                  مفصولة عن تحميلات السور المنفردة · آخر تحميل:{' '}
                  {formatDateTime(khatmahItem?.updatedAt ?? null)}
                </p>
              </div>
            </div>
            <p className="text-3xl font-bold text-[#52380B] tabular-nums">
              {loading ? '—' : formatNumber(totals.khatmahDownloads)}
            </p>
          </div>

          <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white shadow-sm">
            {loading ? (
              <div className="p-10 text-center text-sm text-[#526058]">جارٍ التحميل...</div>
            ) : surahRows.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-[#526058]">
                  {query
                    ? 'لا توجد سور مطابقة للبحث.'
                    : 'لا توجد استماعات أو تحميلات مسجّلة للسور بعد.'}
                </p>
                {!query && !showAllSurahs && (
                  <button
                    type="button"
                    onClick={() => setShowAllSurahs(true)}
                    className="mt-3 text-xs font-semibold text-[#355442] underline underline-offset-4 hover:text-[#11241B]"
                  >
                    عرض قائمة الـ 114 سورة كاملة
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-right text-sm">
                  <thead className="border-b border-[#E5E0D6] bg-[#FAF8F4] text-xs font-bold text-[#526058]">
                    <tr>
                      <th className="w-12 px-4 py-3.5 text-center">#</th>
                      <th className="w-20 px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSurahSort('number')}
                          className="inline-flex items-center gap-1 transition-colors hover:text-[#11241B]"
                        >
                          <span>رقم</span>
                          <SortIcon active={surahSort.key === 'number'} dir={surahSort.dir} />
                        </button>
                      </th>
                      <th className="sticky right-0 z-10 bg-[#FAF8F4] px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSurahSort('name')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                        >
                          <span>السورة</span>
                          <SortIcon active={surahSort.key === 'name'} dir={surahSort.dir} />
                        </button>
                      </th>
                      <th className="w-40 px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSurahSort('plays')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                        >
                          <Headphones className="h-3.5 w-3.5 text-[#355442]" />
                          <span>الاستماعات</span>
                          <SortIcon active={surahSort.key === 'plays'} dir={surahSort.dir} />
                        </button>
                      </th>
                      <th className="w-40 px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSurahSort('downloads')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                        >
                          <Download className="h-3.5 w-3.5 text-[#7A5B21]" />
                          <span>التحميلات</span>
                          <SortIcon active={surahSort.key === 'downloads'} dir={surahSort.dir} />
                        </button>
                      </th>
                      <th className="w-40 px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSurahSort('total')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                        >
                          <span>الإجمالي</span>
                          <SortIcon active={surahSort.key === 'total'} dir={surahSort.dir} />
                        </button>
                      </th>
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSurahSort('updatedAt')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                        >
                          <span>آخر تفاعل</span>
                          <SortIcon active={surahSort.key === 'updatedAt'} dir={surahSort.dir} />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D6]">
                    {surahRows.map((row, idx) => (
                      <tr key={row.number} className="transition-colors hover:bg-[#FAF8F4]">
                        <td className="px-4 py-3 text-center">
                          <RankBadge
                            rank={idx + 1}
                            highlightTop={surahSort.key === 'total' && surahSort.dir === 'desc' && row.total > 0}
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-[#717D76] tabular-nums">
                          {formatNumber(row.number)}
                        </td>
                        <td className="sticky right-0 z-10 whitespace-nowrap bg-white px-4 py-3 font-semibold text-[#171C19]">
                          {row.name}
                        </td>
                        <td className="px-4 py-3">
                          <MetricBarCell
                            value={row.plays}
                            maxValue={surahStats.playsMax}
                            sumValue={surahStats.playsSum}
                            barClassName="bg-[#355442]"
                            valueClassName={row.plays > 0 ? 'text-[#355442]' : 'text-[#717D76]'}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <MetricBarCell
                            value={row.downloads}
                            maxValue={surahStats.downloadsMax}
                            sumValue={surahStats.downloadsSum}
                            barClassName="bg-[#C8AA76]"
                            valueClassName={row.downloads > 0 ? 'text-[#7A5B21]' : 'text-[#717D76]'}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <MetricBarCell
                            value={row.total}
                            maxValue={surahStats.totalMax}
                            sumValue={surahStats.totalSum}
                            barClassName="bg-[#11241B]"
                            valueClassName={row.total > 0 ? 'text-[#11241B]' : 'text-[#717D76]'}
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-[#526058] tabular-nums">
                          {formatDateTime(row.lastUpdated)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-[#E5E0D6] bg-[#FAF8F4] text-xs font-bold text-[#11241B]">
                    <tr>
                      <td className="px-4 py-3.5 text-center text-[#526058]">—</td>
                      <td className="px-4 py-3.5 text-[#526058]">—</td>
                      <td className="sticky right-0 z-10 bg-[#FAF8F4] px-4 py-3.5">
                        الإجمالي ({formatNumber(surahRows.length)} سورة)
                      </td>
                      <td className="px-4 py-3.5 text-sm font-bold text-[#355442] tabular-nums">
                        {formatNumber(surahStats.playsSum)}
                      </td>
                      <td className="px-4 py-3.5 text-sm font-bold text-[#7A5B21] tabular-nums">
                        {formatNumber(surahStats.downloadsSum)}
                      </td>
                      <td className="px-4 py-3.5 text-sm font-bold text-[#11241B] tabular-nums">
                        {formatNumber(surahStats.totalSum)}
                      </td>
                      <td className="px-4 py-3.5 text-[#526058]">—</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tahajjud Tab */}
      {tab === 'tahajjud' && (
        <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white shadow-sm">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#526058]">جارٍ التحميل...</div>
          ) : tahajjudRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#526058]">
              {query
                ? 'لا توجد تلاوات تهجد مطابقة للبحث.'
                : 'لا توجد استماعات مسجّلة لتلاوات التهجد بعد.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-right text-sm">
                <thead className="border-b border-[#E5E0D6] bg-[#FAF8F4] text-xs font-bold text-[#526058]">
                  <tr>
                    <th className="w-12 px-4 py-3.5 text-center">#</th>
                    <th className="sticky right-0 z-10 bg-[#FAF8F4] px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleTahajjudSort('title')}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                      >
                        <span>تلاوة التهجد</span>
                        <SortIcon active={tahajjudSort.key === 'title'} dir={tahajjudSort.dir} />
                      </button>
                    </th>
                    <th className="w-48 px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleTahajjudSort('plays')}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                      >
                        <span>عدد الاستماعات</span>
                        <SortIcon active={tahajjudSort.key === 'plays'} dir={tahajjudSort.dir} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleTahajjudSort('updatedAt')}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[#11241B]"
                      >
                        <span>آخر تفاعل</span>
                        <SortIcon active={tahajjudSort.key === 'updatedAt'} dir={tahajjudSort.dir} />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D6]">
                  {tahajjudRows.map((item, idx) => (
                    <tr key={item.id} className="transition-colors hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3.5 text-center">
                        <RankBadge
                          rank={idx + 1}
                          highlightTop={tahajjudSort.key === 'plays' && tahajjudSort.dir === 'desc'}
                        />
                      </td>
                      <td className="sticky right-0 z-10 bg-white px-4 py-3.5 font-semibold text-[#171C19]">
                        <p className="line-clamp-2 leading-snug">{item.title}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <MetricBarCell
                          value={item.count}
                          maxValue={tahajjudStats.max}
                          sumValue={tahajjudStats.sum}
                          barClassName="bg-[#587863]"
                          valueClassName="text-[#11241B]"
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#526058] tabular-nums">
                        {formatDateTime(item.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-[#E5E0D6] bg-[#FAF8F4] text-xs font-bold text-[#11241B]">
                  <tr>
                    <td className="px-4 py-3.5 text-center text-[#526058]">—</td>
                    <td className="sticky right-0 z-10 bg-[#FAF8F4] px-4 py-3.5">
                      الإجمالي الظاهر ({formatNumber(tahajjudRows.length)} تلاوة)
                    </td>
                    <td className="px-4 py-3.5 text-sm font-bold text-[#11241B] tabular-nums">
                      {formatNumber(tahajjudStats.sum)}
                    </td>
                    <td className="px-4 py-3.5 text-[#526058]">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
