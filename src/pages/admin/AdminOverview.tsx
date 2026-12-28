import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  Film,
  Layers,
  MessageSquare,
  Plus,
  Settings,
} from 'lucide-react';
import {
  fetchAllSeriesAdmin,
  fetchAllVideosAdmin,
  fetchPublicLibrary,
  importOfficialSeriesAdmin,
  importOfficialStandaloneVideosAdmin,
} from '../../services/contentService';
import {
  OFFICIAL_LATEST_STANDALONE_VIDEOS,
  OFFICIAL_YOUTUBE_CATALOG,
} from '../../data/officialYouTubeCatalog';
import type { SeriesRecord, VideoRecord } from '../../types/content';
import { CATEGORY_LABELS, formatArabicDate } from '../../lib/text';

export function AdminOverview() {
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [publicCounts, setPublicCounts] = useState<{ videos: number; series: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const [vids, sers, pub] = await Promise.all([
        fetchAllVideosAdmin(),
        fetchAllSeriesAdmin(),
        fetchPublicLibrary().catch(() => null),
      ]);
      setVideos(vids);
      setSeriesList(sers);
      if (pub) {
        setPublicCounts({ videos: pub.videos.length, series: pub.series.length });
      }
      setError(null);
    } catch {
      setError('تعذّر جلب الإحصاءات من قاعدة البيانات.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const handleImportSeries = async (playlistId: string | 'all' | 'standalone') => {
    setImportingKey(playlistId);
    setImportNotice(null);
    setError(null);
    try {
      // Always re-read fresh existing Firestore IDs right before importing so running twice
      // or across open tabs can never overwrite edits or create duplicate records.
      const [freshVideos, freshSeries] = await Promise.all([
        fetchAllVideosAdmin(),
        fetchAllSeriesAdmin(),
      ]);
      const existingVideoIds = new Set(freshVideos.map((v) => v.youtubeVideoId));
      const existingDocIds = new Set(freshVideos.map((v) => v.id));
      const existingSeriesIds = new Set(freshSeries.map((s) => s.id));

      let totalSeries = 0;
      let totalVideos = 0;
      let totalSkipped = 0;

      if (playlistId !== 'standalone') {
        const targets =
          playlistId === 'all'
            ? OFFICIAL_YOUTUBE_CATALOG
            : OFFICIAL_YOUTUBE_CATALOG.filter((c) => c.playlistId === playlistId);

        for (let i = 0; i < targets.length; i += 1) {
          const res = await importOfficialSeriesAdmin(
            targets[i],
            OFFICIAL_YOUTUBE_CATALOG.findIndex((c) => c.playlistId === targets[i].playlistId) + 1,
            existingVideoIds,
            existingSeriesIds,
            existingDocIds,
          );
          totalSeries += res.seriesCreated;
          totalVideos += res.videosCreated;
          totalSkipped += res.skippedDuplicates;
        }
      }

      if (playlistId === 'all' || playlistId === 'standalone') {
        const stRes = await importOfficialStandaloneVideosAdmin(existingVideoIds, existingDocIds);
        totalVideos += stRes.videosCreated;
        totalSkipped += stRes.skippedDuplicates;
      }

      if (totalSeries === 0 && totalVideos === 0) {
        setImportNotice('جميع السلاسل والمواد المختارة مستوردة بالفعل ولا توجد إضافات جديدة (لم يتم إنشاء أي تكرار).');
      } else {
        setImportNotice(
          `تم الاستيراد بنجاح: ${totalSeries} سلسلة جديدة و${totalVideos} مادة مرئية (تم تخطي ${totalSkipped} مادة موجودة مسبقًا بدون تكرار).`,
        );
      }
      await loadOverview();
    } catch {
      setError('تعذّر إتمام الاستيراد من القناة الرسمية. يرجى المحاولة مرة أخرى.');
    } finally {
      setImportingKey(null);
    }
  };

  const publishedCount = videos.filter((v) => v.status === 'published').length;
  const draftCount = videos.filter((v) => v.status === 'draft').length;
  const recentVideos = videos.slice(0, 6);
  const existingSeriesIdSet = new Set(seriesList.map((s) => s.id));
  const existingVideoIdSet = new Set(videos.map((v) => v.youtubeVideoId));
  const missingStandaloneCount = OFFICIAL_LATEST_STANDALONE_VIDEOS.filter(
    (v) => !existingVideoIdSet.has(v.youtubeVideoId),
  ).length;

  const hasMismatch =
    !loading &&
    publicCounts !== null &&
    (publishedCount !== publicCounts.videos || seriesList.filter((s) => s.status === 'published').length !== publicCounts.series);

  const publishedSeriesCount = seriesList.filter((s) => s.status === 'published').length;

  const stats = [
    { label: 'إجمالي الفيديوهات (Firestore)', value: videos.length },
    { label: 'الفيديوهات المنشورة (Firestore)', value: publishedCount },
    { label: 'المسودات (غير ظاهرة للزوار)', value: draftCount },
    { label: 'السلاسل العلمية (Firestore)', value: seriesList.length },
  ];

  return (
    <div className="animate-enter space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#11241B]">نظرة عامة</h1>
          <p className="mt-1 text-sm text-[#526058]">
            ملخص حالة المحتوى العلمي داخل منصة الشيخ محمد حامد جازية
          </p>
        </div>

        <Link
          to="/admin/videos?new=1"
          className="inline-flex h-11 items-center gap-2 rounded-md bg-[#11241B] px-5 text-sm font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024]"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة فيديو جديد</span>
        </Link>
      </div>

      {/* Live vs Firestore Mismatch Warning Banner */}
      {hasMismatch && publicCounts && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-[#C8AA76]/60 bg-[#C8AA76]/12 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#7A5B21]" />
            <div className="text-sm leading-relaxed text-[#11241B]">
              <p className="font-bold">
                تنبيه: عدد المحتوى في قاعدة البيانات (Firestore) يختلف عمّا يظهر للزوار حاليًا
              </p>
              <p className="mt-1 text-xs text-[#37413C] tabular-nums">
                في Firestore حاليًا: <strong>{publishedCount}</strong> فيديو منشور و<strong>{publishedSeriesCount}</strong> سلسلة · بينما يظهر على الموقع العام حاليًا: <strong>{publicCounts.videos}</strong> فيديو و<strong>{publicCounts.series}</strong> سلسلة (يتم استكمال الفارق تلقائيًا من الكتالوج الرسمي وتحديثات يوتيوب).
              </p>
              <p className="mt-1 text-xs text-[#526058]">
                استيراد الكل آمن ولا يكرر أي سجل موجود مسبقًا — وهو يجمع الـ {OFFICIAL_YOUTUBE_CATALOG.length} سلسلة + المواد المستقلة ({OFFICIAL_LATEST_STANDALONE_VIDEOS.length} مادة) لتصبح لوحة التحكم مطابقة للموقع العام.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={importingKey !== null || loading}
            onClick={() => void handleImportSeries('all')}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-[#11241B] px-4 text-xs font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{importingKey === 'all' ? 'جارٍ المزامنة...' : 'مزامنة الآن'}</span>
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#935649]/30 bg-[#935649]/5 px-4 py-3 text-sm text-[#7B4539]">
          {error}
        </div>
      )}

      {importNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-[#355442]/30 bg-[#355442]/10 px-4 py-3 text-sm font-medium text-[#11241B]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#234334]" />
          <span>{importNotice}</span>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-[#E5E0D6] bg-white p-5"
          >
            <p className="text-xs font-medium text-[#526058]">{stat.label}</p>
            <p className="mt-3 text-3xl font-bold text-[#11241B] tabular-nums">
              {loading ? '—' : stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Quick Import from Official YouTube Channel */}
      <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] bg-[#FAF8F4] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#11241B]">
              استيراد السلاسل الرسمية من قناة يوتيوب
            </h2>
            <p className="mt-0.5 text-xs text-[#526058]">
              سلاسل وحلقات حقيقية مستخرجة مباشرة من قناة «محمد جازية | القرآن والسنة». الاستيراد آمن تمامًا ولن يكرر أي مادة عند الضغط أكثر من مرة.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {missingStandaloneCount > 0 && (
              <button
                type="button"
                disabled={importingKey !== null || loading}
                onClick={() => void handleImportSeries('standalone')}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-[#D4CCC0] bg-white px-4 text-xs font-semibold text-[#11241B] transition-colors hover:border-[#355442] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {importingKey === 'standalone'
                    ? 'جارٍ الاستيراد...'
                    : `استيراد المستقلة (${missingStandaloneCount})`}
                </span>
              </button>
            )}
            <button
              type="button"
              disabled={importingKey !== null || loading}
              onClick={() => void handleImportSeries('all')}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-[#11241B] px-5 text-xs font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>
                {importingKey === 'all'
                  ? 'جارٍ الاستيراد...'
                  : `استيراد الكل (${OFFICIAL_YOUTUBE_CATALOG.length} سلسلة + المستقلة)`}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-px bg-[#E5E0D6] sm:grid-cols-2 lg:grid-cols-4">
          {OFFICIAL_YOUTUBE_CATALOG.map((item) => {
            const alreadyAdded = existingSeriesIdSet.has(item.id);
            const isBusy = importingKey === item.playlistId || importingKey === 'all';
            return (
              <div
                key={item.playlistId}
                className="flex flex-col justify-between gap-3 bg-white p-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#11241B]">{item.title}</p>
                  <p className="mt-1 text-xs text-[#526058] tabular-nums">
                    {item.videos.length} مادة · {CATEGORY_LABELS[item.category]}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={importingKey !== null || loading}
                  onClick={() => void handleImportSeries(item.playlistId)}
                  className={`h-9 w-full rounded-md text-xs font-semibold transition-colors disabled:opacity-50 ${
                    alreadyAdded
                      ? 'border border-[#355442]/30 bg-[#355442]/5 text-[#234334] hover:bg-[#355442]/10'
                      : 'border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] hover:border-[#11241B] hover:bg-[#11241B] hover:text-[#FCF1E5]'
                  }`}
                >
                  {isBusy ? 'جارٍ الإضافة...' : alreadyAdded ? 'مُستوردة (تحديث النواقص)' : 'استيراد السلسلة'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Link
          to="/admin/analytics"
          className="flex items-start gap-3.5 rounded-xl border border-[#C8AA76]/55 bg-[#FDF6E7] p-5 transition-colors hover:border-[#355442]"
        >
          <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-[#7A5B21]" />
          <div>
            <p className="text-sm font-bold text-[#11241B]">الإحصائيات</p>
            <p className="mt-1 text-xs leading-relaxed text-[#526058]">
              تابع عدد الاستماعات والتحميلات لكل درس وسورة والختمة الكاملة.
            </p>
          </div>
        </Link>

        <Link
          to="/admin/videos?new=1"
          className="flex items-start gap-3.5 rounded-xl border border-[#E5E0D6] bg-white p-5 transition-colors hover:border-[#355442]"
        >
          <Film className="mt-0.5 h-5 w-5 shrink-0 text-[#355442]" />
          <div>
            <p className="text-sm font-bold text-[#11241B]">إضافة درس أو خطبة</p>
            <p className="mt-1 text-xs leading-relaxed text-[#526058]">
              الصق رابط يوتيوب ليتم استخراج الفيديو والصورة المصغّرة تلقائيًا.
            </p>
          </div>
        </Link>

        <Link
          to="/admin/series?new=1"
          className="flex items-start gap-3.5 rounded-xl border border-[#E5E0D6] bg-white p-5 transition-colors hover:border-[#355442]"
        >
          <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[#935649]" />
          <div>
            <p className="text-sm font-bold text-[#11241B]">إنشاء سلسلة علمية</p>
            <p className="mt-1 text-xs leading-relaxed text-[#526058]">
              اجمع الحلقات المتتابعة تحت عنوان واحد مع إمكانية إعادة ترتيبها.
            </p>
          </div>
        </Link>

        <Link
          to="/admin/questions"
          className="flex items-start gap-3.5 rounded-xl border border-[#E5E0D6] bg-white p-5 transition-colors hover:border-[#355442]"
        >
          <MessageSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#C8AA76]" />
          <div>
            <p className="text-sm font-bold text-[#11241B]">الأسئلة الواردة</p>
            <p className="mt-1 text-xs leading-relaxed text-[#526058]">
              استعرض أسئلة الزوار وأجب عنها وانشر ما ينفع العامة.
            </p>
          </div>
        </Link>

        <Link
          to="/admin/settings"
          className="flex items-start gap-3.5 rounded-xl border border-[#E5E0D6] bg-white p-5 transition-colors hover:border-[#355442]"
        >
          <Settings className="mt-0.5 h-5 w-5 shrink-0 text-[#587863]" />
          <div>
            <p className="text-sm font-bold text-[#11241B]">تعديل إعدادات الموقع</p>
            <p className="mt-1 text-xs leading-relaxed text-[#526058]">
              حدّث نبذة المنصة والعناوين الرئيسية ودرس اليوم وروابط التواصل.
            </p>
          </div>
        </Link>
      </div>

      {/* Recently Added Videos */}
      <section className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
        <div className="flex items-center justify-between border-b border-[#E5E0D6] px-5 py-4">
          <h2 className="text-base font-bold text-[#11241B]">أحدث الفيديوهات المضافة</h2>
          <Link
            to="/admin/videos"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#234334] hover:text-[#935649]"
          >
            <span>إدارة الكل</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#526058]">جارٍ التحميل...</div>
        ) : recentVideos.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#171C19]">لا توجد فيديوهات في Firestore بعد</p>
            <p className="mt-1 text-xs text-[#526058]">
              اضغط على «استيراد الكل» بالأعلى لمزامنة المحتوى الرسمي، أو «إضافة فيديو جديد» لإضافة درس يدويًا.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-[#FAF8F4] text-xs font-semibold text-[#526058]">
                <tr>
                  <th className="px-5 py-3">العنوان</th>
                  <th className="px-5 py-3">القسم</th>
                  <th className="px-5 py-3">تاريخ النشر</th>
                  <th className="px-5 py-3">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D6]">
                {recentVideos.map((v) => (
                  <tr key={v.id} className="hover:bg-[#FAF8F4]/70">
                    <td className="px-5 py-3.5 font-medium text-[#171C19]">
                      <span className="line-clamp-1">{v.title}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#526058]">
                      {CATEGORY_LABELS[v.category]}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#526058] tabular-nums">
                      {formatArabicDate(v.publicationDate)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold">
                      {v.status === 'published' ? (
                        <span className="text-[#234334]">منشور</span>
                      ) : (
                        <span className="text-[#935649]">مسودة</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
