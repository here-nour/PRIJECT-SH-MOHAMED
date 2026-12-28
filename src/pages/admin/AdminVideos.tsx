import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  createVideoAdmin,
  deleteVideoAdmin,
  fetchAllSeriesAdmin,
  fetchAllVideosAdmin,
  updateVideoAdmin,
} from '../../services/contentService';
import {
  BLUEPRINT_LIMITS,
  type ContentStatus,
  type SeriesRecord,
  type VideoCategory,
  type VideoRecord,
} from '../../types/content';
import { CATEGORY_LABELS, createSlug, formatArabicDate, normalizeArabic, todayIsoDate } from '../../lib/text';
import { parseYouTubeUrl } from '../../lib/youtube';

interface FormState {
  title: string;
  youtubeUrl: string;
  description: string;
  keywords: string;
  thumbnailUrl: string;
  category: VideoCategory;
  seriesId: string;
  episodeOrder: number;
  publicationDate: string;
  status: ContentStatus;
  featured: boolean;
}

const INITIAL_FORM: FormState = {
  title: '',
  youtubeUrl: '',
  description: '',
  keywords: '',
  thumbnailUrl: '',
  category: 'lesson',
  seriesId: '',
  episodeOrder: 0,
  publicationDate: todayIsoDate(),
  status: 'published',
  featured: false,
};

export function AdminVideos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | VideoCategory>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | ContentStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VideoRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [vids, sers] = await Promise.all([
        fetchAllVideosAdmin(),
        fetchAllSeriesAdmin(),
      ]);
      setVideos(vids);
      setSeriesList(sers);
      setLoadError(null);
    } catch {
      setLoadError('تعذّر جلب قائمة الفيديوهات من قاعدة البيانات. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!modalOpen && !deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
      } else if (modalOpen && !saving) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, deleteTarget, saving, deleting]);

  const seriesMap = useMemo(() => {
    const map = new Map<string, string>();
    seriesList.forEach((s) => map.set(s.id, s.title));
    return map;
  }, [seriesList]);

  const parsedYouTube = useMemo(
    () => parseYouTubeUrl(form.youtubeUrl),
    [form.youtubeUrl],
  );

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...INITIAL_FORM, publicationDate: todayIsoDate() });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (video: VideoRecord) => {
    setEditingId(video.id);
    setForm({
      title: video.title,
      youtubeUrl: video.youtubeUrl,
      description: video.description,
      keywords: video.keywords,
      thumbnailUrl: video.thumbnailUrl,
      category: video.category,
      seriesId: video.seriesId,
      episodeOrder: video.episodeOrder,
      publicationDate: video.publicationDate || todayIsoDate(),
      status: video.status,
      featured: video.featured,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const showNotice = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ text, type });
    setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 4500);
  };

  const handleSubmit = async (e: FormEvent, overrideStatus?: ContentStatus) => {
    e.preventDefault();
    setFormError(null);

    if (!form.title.trim()) {
      setFormError('يرجى إدخال عنوان الفيديو.');
      return;
    }

    const yt = parseYouTubeUrl(form.youtubeUrl);
    if (!yt.valid) {
      setFormError(yt.error || 'رابط يوتيوب غير صالح.');
      return;
    }

    const finalThumb = form.thumbnailUrl.trim() && /^https?:\/\//i.test(form.thumbnailUrl.trim())
      ? form.thumbnailUrl.trim()
      : yt.thumbnailUrl;

    const finalStatus = overrideStatus ?? form.status;

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
        slug: createSlug(form.title),
        description: form.description.trim().slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX),
        keywords: form.keywords.trim().slice(0, BLUEPRINT_LIMITS.KEYWORDS_MAX),
        youtubeUrl: yt.normalizedUrl,
        youtubeVideoId: yt.videoId,
        thumbnailUrl: finalThumb.slice(0, BLUEPRINT_LIMITS.THUMB_URL_MAX),
        category: form.category,
        seriesId: form.seriesId,
        episodeOrder: Math.max(0, Math.min(BLUEPRINT_LIMITS.ORDER_MAX, Math.floor(Number(form.episodeOrder) || 0))),
        publicationDate: form.publicationDate || todayIsoDate(),
        status: finalStatus,
        featured: form.featured,
      };

      if (editingId) {
        await updateVideoAdmin(editingId, payload);
        showNotice('تم تحديث الفيديو بنجاح.');
      } else {
        await createVideoAdmin(payload);
        showNotice(finalStatus === 'published' ? 'تم نشر الفيديو على الموقع بنجاح.' : 'تم حفظ الفيديو كمسودة.');
      }

      setModalOpen(false);
      await loadData();
    } catch {
      setFormError('تعذّر حفظ الفيديو في قاعدة البيانات. يرجى التحقق من البيانات والمحاولة مجددًا.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (video: VideoRecord) => {
    const nextStatus: ContentStatus = video.status === 'published' ? 'draft' : 'published';
    try {
      await updateVideoAdmin(video.id, {
        title: video.title,
        slug: video.slug,
        description: video.description,
        keywords: video.keywords,
        youtubeUrl: video.youtubeUrl,
        youtubeVideoId: video.youtubeVideoId,
        thumbnailUrl: video.thumbnailUrl,
        category: video.category,
        seriesId: video.seriesId,
        episodeOrder: video.episodeOrder,
        publicationDate: video.publicationDate,
        status: nextStatus,
        featured: video.featured,
      });
      setVideos((prev) =>
        prev.map((v) => (v.id === video.id ? { ...v, status: nextStatus } : v)),
      );
      showNotice(nextStatus === 'published' ? 'أصبح الفيديو منشورًا للزوار.' : 'تم تحويل الفيديو إلى مسودة خاصة.');
    } catch {
      showNotice('تعذّر تغيير حالة النشر.', 'error');
    }
  };

  const toggleFeatured = async (video: VideoRecord) => {
    const nextFeatured = !video.featured;
    try {
      await updateVideoAdmin(video.id, {
        title: video.title,
        slug: video.slug,
        description: video.description,
        keywords: video.keywords,
        youtubeUrl: video.youtubeUrl,
        youtubeVideoId: video.youtubeVideoId,
        thumbnailUrl: video.thumbnailUrl,
        category: video.category,
        seriesId: video.seriesId,
        episodeOrder: video.episodeOrder,
        publicationDate: video.publicationDate,
        status: video.status,
        featured: nextFeatured,
      });
      setVideos((prev) =>
        prev.map((v) => (v.id === video.id ? { ...v, featured: nextFeatured } : v)),
      );
    } catch {
      showNotice('تعذّر تحديث التمييز.', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteVideoAdmin(deleteTarget.id);
      setVideos((prev) => prev.filter((v) => v.id !== deleteTarget.id));
      setDeleteTarget(null);
      showNotice('تم حذف الفيديو.');
    } catch {
      showNotice('تعذّر حذف الفيديو.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    return videos.filter((v) => {
      if (filterCategory !== 'all' && v.category !== filterCategory) return false;
      if (filterStatus !== 'all' && v.status !== filterStatus) return false;
      if (!q) return true;
      return normalizeArabic(`${v.title} ${v.description} ${v.keywords}`).includes(q);
    });
  }, [videos, searchQuery, filterCategory, filterStatus]);

  return (
    <div className="animate-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#11241B]">إدارة الفيديوهات</h1>
          <p className="mt-1 text-sm text-[#526058]">
            إضافة الدروس والمحاضرات وخطب الجمعة عبر روابط يوتيوب وتنظيمها ونشرها.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-11 items-center gap-2 rounded-md bg-[#11241B] px-5 text-sm font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024]"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة فيديو</span>
        </button>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[#935649]/35 bg-[#935649]/10 px-4 py-3 text-sm text-[#7B4539]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'border-[#935649]/35 bg-[#935649]/10 text-[#7B4539]'
              : 'border-[#355442]/30 bg-[#355442]/10 text-[#11241B]'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#935649]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#234334]" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#717D76]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالعنوان أو الوصف..."
            className="h-10 w-full rounded-md border border-[#D4CCC0] bg-white pl-4 pr-10 text-sm focus:border-[#355442] focus:outline-none"
          />
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value as 'all' | VideoCategory)}
          className="h-10 rounded-md border border-[#D4CCC0] bg-white px-3 text-sm focus:border-[#355442] focus:outline-none"
        >
          <option value="all">جميع الأقسام</option>
          <option value="lesson">الدروس</option>
          <option value="lecture">المحاضرات</option>
          <option value="sermon">خطب الجمعة</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'all' | ContentStatus)}
          className="h-10 rounded-md border border-[#D4CCC0] bg-white px-3 text-sm focus:border-[#355442] focus:outline-none"
        >
          <option value="all">جميع الحالات</option>
          <option value="published">منشور</option>
          <option value="draft">مسودة</option>
        </select>
      </div>

      {/* Videos Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#526058]">جارٍ تحميل الفيديوهات...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-[#171C19]">لا توجد فيديوهات مطابقة</p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#11241B] px-4 py-2 text-xs font-semibold text-[#FCF1E5]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>إضافة أول فيديو</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-[#FAF8F4] text-xs font-semibold text-[#526058]">
                <tr>
                  <th className="px-4 py-3">الفيديو</th>
                  <th className="px-4 py-3">القسم</th>
                  <th className="px-4 py-3">السلسلة</th>
                  <th className="px-4 py-3">التاريخ</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-4 py-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D6]">
                {filtered.map((video) => (
                  <tr key={video.id} className="hover:bg-[#FAF8F4]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={video.thumbnailUrl}
                          alt={video.title}
                          referrerPolicy="no-referrer"
                          className="h-12 w-20 shrink-0 rounded object-cover bg-[#11241B]"
                        />
                        <div className="min-w-0">
                          <p className="max-w-xs truncate font-semibold text-[#171C19]">
                            {video.title}
                          </p>
                          <p className="text-xs text-[#717D76]" dir="ltr">
                            {video.youtubeVideoId}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#526058]">
                      {CATEGORY_LABELS[video.category]}
                    </td>
                    <td className="max-w-[160px] truncate px-4 py-3 text-xs text-[#526058]">
                      {video.seriesId ? seriesMap.get(video.seriesId) || '—' : 'منفرد'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#526058] tabular-nums">
                      {formatArabicDate(video.publicationDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void toggleStatus(video)}
                        className={`text-xs font-semibold underline-offset-4 hover:underline ${
                          video.status === 'published' ? 'text-[#234334]' : 'text-[#935649]'
                        }`}
                      >
                        {video.status === 'published' ? 'منشور' : 'مسودة'}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void toggleFeatured(video)}
                          title={video.featured ? 'إزالة من المختارات' : 'تمييز في الرئيسية'}
                          aria-label={video.featured ? 'إزالة من المختارات' : 'تمييز في الرئيسية'}
                          className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                            video.featured
                              ? 'text-[#B5945B] hover:bg-[#B5945B]/10'
                              : 'text-[#717D76] hover:bg-[#F2EFE9]'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${video.featured ? 'fill-current' : ''}`} />
                        </button>
                        {video.status === 'published' && (
                          <Link
                            to={`/video/${video.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="معاينة في الموقع"
                            aria-label="معاينة في الموقع"
                            className="flex h-8 w-8 items-center justify-center rounded-md text-[#526058] hover:bg-[#F2EFE9] hover:text-[#11241B]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(video)}
                          title="تعديل"
                          aria-label={`تعديل ${video.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#355442] hover:bg-[#F2EFE9]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(video)}
                          title="حذف"
                          aria-label={`حذف ${video.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#935649] hover:bg-[#935649]/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Video Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'تعديل الفيديو' : 'إضافة فيديو جديد'}
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 sm:py-10"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-[#E5E0D6] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E0D6] px-6 py-4">
              <h2 className="font-display text-2xl font-bold text-[#11241B]">
                {editingId ? 'تعديل الفيديو' : 'إضافة فيديو جديد'}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-md text-[#526058] hover:bg-[#F2EFE9] disabled:opacity-50"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 p-6">
              {formError && (
                <div className="rounded-lg border border-[#935649]/40 bg-[#935649]/10 px-4 py-3 text-xs font-medium text-[#7B4539]">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="video-title" className="block text-sm font-semibold text-[#171C19]">
                  عنوان الفيديو <span className="text-[#935649]">*</span>
                </label>
                <input
                  id="video-title"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="مثال: شرح حديث إنما الأعمال بالنيات"
                  className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-sm focus:border-[#355442] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="video-url" className="block text-sm font-semibold text-[#171C19]">
                  رابط فيديو يوتيوب <span className="text-[#935649]">*</span>
                </label>
                <input
                  id="video-url"
                  type="url"
                  dir="ltr"
                  required
                  value={form.youtubeUrl}
                  onChange={(e) => setForm((f) => ({ ...f, youtubeUrl: e.target.value }))}
                  placeholder="https://www.youtube.com/watch?v=... أو https://youtu.be/..."
                  className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-left text-sm focus:border-[#355442] focus:outline-none"
                />

                {form.youtubeUrl.trim() && (
                  <div className="mt-3">
                    {parsedYouTube.valid ? (
                      <div className="flex flex-col gap-3 rounded-lg border border-[#355442]/25 bg-[#FAF8F4] p-3 sm:flex-row sm:items-center">
                        <img
                          src={
                            form.thumbnailUrl.trim() && /^https?:\/\//i.test(form.thumbnailUrl.trim())
                              ? form.thumbnailUrl.trim()
                              : parsedYouTube.thumbnailUrl
                          }
                          alt="معاينة الصورة المصغرة"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (img.src !== parsedYouTube.thumbnailUrl) {
                              img.src = parsedYouTube.thumbnailUrl;
                            }
                          }}
                          className="aspect-video w-full shrink-0 rounded object-cover sm:w-36"
                        />
                        <div className="min-w-0 text-xs leading-relaxed text-[#37413C]">
                          <p className="font-bold text-[#234334]">تم التعرف على الفيديو بنجاح</p>
                          <p className="mt-1 text-[#526058]" dir="ltr">
                            معرّف الفيديو: {parsedYouTube.videoId}
                          </p>
                          <p className="mt-1 text-[#526058]">
                            سيُعرض عبر المشغّل الآمن داخل الموقع مباشرة.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs font-medium text-[#935649]">
                        {parsedYouTube.error}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="video-category" className="block text-sm font-semibold text-[#171C19]">
                    القسم
                  </label>
                  <select
                    id="video-category"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as VideoCategory }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] bg-white px-3 text-sm focus:border-[#355442] focus:outline-none"
                  >
                    <option value="lesson">درس علمي</option>
                    <option value="lecture">محاضرة</option>
                    <option value="sermon">خطبة جمعة</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="video-date" className="block text-sm font-semibold text-[#171C19]">
                    تاريخ النشر
                  </label>
                  <input
                    id="video-date"
                    type="date"
                    required
                    value={form.publicationDate}
                    onChange={(e) => setForm((f) => ({ ...f, publicationDate: e.target.value }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3 text-sm focus:border-[#355442] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="video-series" className="block text-sm font-semibold text-[#171C19]">
                    السلسلة العلمية (اختياري)
                  </label>
                  <select
                    id="video-series"
                    value={form.seriesId}
                    onChange={(e) => setForm((f) => ({ ...f, seriesId: e.target.value }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] bg-white px-3 text-sm focus:border-[#355442] focus:outline-none"
                  >
                    <option value="">مادة منفردة (بدون سلسلة)</option>
                    {seriesList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="video-order" className="block text-sm font-semibold text-[#171C19]">
                    ترتيب الحلقة
                  </label>
                  <input
                    id="video-order"
                    type="number"
                    min={0}
                    max={BLUEPRINT_LIMITS.ORDER_MAX}
                    value={form.episodeOrder}
                    onChange={(e) => setForm((f) => ({ ...f, episodeOrder: Number(e.target.value) }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3 text-sm tabular-nums focus:border-[#355442] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="video-desc" className="block text-sm font-semibold text-[#171C19]">
                  الوصف
                </label>
                <textarea
                  id="video-desc"
                  rows={4}
                  maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="وصف مختصر لمحاور الدرس أو الخطبة..."
                  className="mt-1.5 w-full rounded-md border border-[#D4CCC0] p-3 text-sm leading-relaxed focus:border-[#355442] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="video-keywords" className="block text-sm font-semibold text-[#171C19]">
                    كلمات مفتاحية للبحث (اختياري)
                  </label>
                  <input
                    id="video-keywords"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.KEYWORDS_MAX}
                    value={form.keywords}
                    onChange={(e) => setForm((f) => ({ ...f, keywords: e.target.value }))}
                    placeholder="تفسير، عقيدة، فقه..."
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4CCC0] px-3 text-sm focus:border-[#355442] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="video-thumb" className="block text-sm font-semibold text-[#171C19]">
                    صورة مصغّرة مخصصة (اختياري)
                  </label>
                  <input
                    id="video-thumb"
                    type="url"
                    dir="ltr"
                    value={form.thumbnailUrl}
                    onChange={(e) => setForm((f) => ({ ...f, thumbnailUrl: e.target.value }))}
                    placeholder="تُستخدم صورة يوتيوب تلقائيًا"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4CCC0] px-3 text-left text-sm focus:border-[#355442] focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#171C19]">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                  className="h-4 w-4 rounded border-[#D4CCC0] text-[#11241B] focus:ring-[#355442]"
                />
                <span>تمييز هذا الفيديو في الصفحة الرئيسية (ضمن الدروس المختارة)</span>
              </label>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E5E0D6] pt-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-md border border-[#D4CCC0] px-5 text-sm font-medium text-[#171C19] hover:bg-[#F2EFE9]"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => void handleSubmit(e, 'draft')}
                  className="h-10 rounded-md border border-[#935649] px-5 text-sm font-semibold text-[#935649] transition-colors hover:bg-[#935649]/10 disabled:opacity-60"
                >
                  حفظ كمسودة
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => void handleSubmit(e, 'published')}
                  className="h-10 rounded-md bg-[#11241B] px-6 text-sm font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024] disabled:opacity-60"
                >
                  {saving ? 'جارٍ الحفظ...' : editingId ? 'حفظ ونشر' : 'نشر الفيديو'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف الفيديو"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E5E0D6] bg-white p-6 shadow-xl"
          >
            <h2 className="font-display text-2xl font-bold text-[#11241B]">تأكيد حذف الفيديو</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#526058]">
              هل أنت متأكد من حذف «{deleteTarget.title}»؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-10 rounded-md border border-[#D4CCC0] px-4 text-sm font-medium text-[#171C19] hover:bg-[#F2EFE9] disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="h-10 rounded-md bg-[#935649] px-5 text-sm font-semibold text-white hover:bg-[#7B4539] disabled:opacity-60"
              >
                {deleting ? 'جارٍ الحذف...' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
