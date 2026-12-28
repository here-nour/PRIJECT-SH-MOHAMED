import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  ListOrdered,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  createSeriesAdmin,
  deleteSeriesAdmin,
  fetchAllSeriesAdmin,
  fetchAllVideosAdmin,
  reorderSeriesEpisodesAdmin,
  updateSeriesAdmin,
  updateVideoAdmin,
} from '../../services/contentService';
import {
  BLUEPRINT_LIMITS,
  type ContentStatus,
  type SeriesCategory,
  type SeriesRecord,
  type VideoRecord,
} from '../../types/content';
import { SERIES_CATEGORY_LABELS, createSlug } from '../../lib/text';
import { BrandLogo } from '../../components/BrandLogo';

interface SeriesFormState {
  title: string;
  description: string;
  coverUrl: string;
  category: SeriesCategory;
  status: ContentStatus;
  featured: boolean;
  order: number;
}

const EMPTY_FORM: SeriesFormState = {
  title: '',
  description: '',
  coverUrl: '',
  category: 'series',
  status: 'published',
  featured: false,
  order: 1,
};

export function AdminSeries() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SeriesFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [managingSeries, setManagingSeries] = useState<SeriesRecord | null>(null);
  const [orderedEpisodeIds, setOrderedEpisodeIds] = useState<string[]>([]);
  const [selectedVideoToAdd, setSelectedVideoToAdd] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SeriesRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const showNotice = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ text, type });
    setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 4500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [sers, vids] = await Promise.all([
        fetchAllSeriesAdmin(),
        fetchAllVideosAdmin(),
      ]);
      setSeriesList(sers);
      setVideos(vids);
      setLoadError(null);
    } catch {
      setLoadError('تعذّر جلب السلاسل العلمية من قاعدة البيانات. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (!loading && searchParams.get('new') === '1') {
      setEditingId(null);
      setForm({ ...EMPTY_FORM, order: seriesList.length + 1 });
      setFormError(null);
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [loading, searchParams, seriesList.length, setSearchParams]);

  useEffect(() => {
    if (!modalOpen && !managingSeries && !deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
      } else if (managingSeries && !savingOrder) {
        setManagingSeries(null);
      } else if (modalOpen && !saving) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, managingSeries, deleteTarget, saving, savingOrder, deleting]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, order: seriesList.length + 1 });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (series: SeriesRecord) => {
    setEditingId(series.id);
    setForm({
      title: series.title,
      description: series.description,
      coverUrl: series.coverUrl,
      category: series.category,
      status: series.status,
      featured: series.featured,
      order: series.order,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEpisodeManager = (series: SeriesRecord) => {
    setManagingSeries(series);
    const eps = videos
      .filter((v) => v.seriesId === series.id)
      .sort((a, b) => a.episodeOrder - b.episodeOrder || a.publicationDate.localeCompare(b.publicationDate));
    setOrderedEpisodeIds(eps.map((e) => e.id));
    setSelectedVideoToAdd('');
  };

  const handleSaveSeries = async (e: FormEvent, overrideStatus?: ContentStatus) => {
    e.preventDefault();
    setFormError(null);
    if (!form.title.trim()) {
      setFormError('يرجى إدخال عنوان السلسلة العلمية.');
      return;
    }

    const trimmedCover = form.coverUrl.trim();
    if (trimmedCover && !/^https?:\/\/.+/i.test(trimmedCover)) {
      setFormError('يجب أن يبدأ رابط صورة الغلاف بـ https:// أو http://.');
      return;
    }

    const finalStatus = overrideStatus ?? form.status;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
        slug: createSlug(form.title),
        description: form.description.trim().slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX),
        coverUrl: trimmedCover,
        category: form.category,
        status: finalStatus,
        featured: form.featured,
        order: Math.max(0, Math.min(BLUEPRINT_LIMITS.ORDER_MAX, Math.floor(Number(form.order) || 0))),
      };
      if (editingId) {
        await updateSeriesAdmin(editingId, payload);
        showNotice('تم تحديث السلسلة العلمية.');
      } else {
        await createSeriesAdmin(payload);
        showNotice('تم إنشاء السلسلة العلمية بنجاح.');
      }
      setModalOpen(false);
      await loadData();
    } catch {
      setFormError('تعذّر حفظ السلسلة. يرجى التحقق من صحة البيانات.');
    } finally {
      setSaving(false);
    }
  };

  const moveEpisode = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= orderedEpisodeIds.length) return;
    setOrderedEpisodeIds((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const saveEpisodeOrder = async () => {
    if (!managingSeries) return;
    setSavingOrder(true);
    try {
      await reorderSeriesEpisodesAdmin(orderedEpisodeIds);
      showNotice('تم حفظ ترتيب الحلقات بنجاح.');
      await loadData();
      setManagingSeries(null);
    } catch {
      showNotice('تعذّر حفظ ترتيب الحلقات.', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const attachVideoToSeries = async () => {
    if (!managingSeries || !selectedVideoToAdd) return;
    const video = videos.find((v) => v.id === selectedVideoToAdd);
    if (!video) return;
    try {
      const nextOrder = orderedEpisodeIds.length + 1;
      await updateVideoAdmin(video.id, {
        title: video.title,
        slug: video.slug,
        description: video.description,
        keywords: video.keywords,
        youtubeUrl: video.youtubeUrl,
        youtubeVideoId: video.youtubeVideoId,
        thumbnailUrl: video.thumbnailUrl,
        category: video.category,
        seriesId: managingSeries.id,
        episodeOrder: nextOrder,
        publicationDate: video.publicationDate,
        status: video.status,
        featured: video.featured,
      });
      setOrderedEpisodeIds((prev) => [...prev, video.id]);
      setVideos((prev) =>
        prev.map((v) =>
          v.id === video.id ? { ...v, seriesId: managingSeries.id, episodeOrder: nextOrder } : v,
        ),
      );
      setSelectedVideoToAdd('');
      showNotice('أُضيف الفيديو إلى السلسلة.');
    } catch {
      showNotice('تعذّر إضافة الفيديو إلى السلسلة.', 'error');
    }
  };

  const detachVideoFromSeries = async (videoId: string) => {
    const video = videos.find((v) => v.id === videoId);
    if (!video) return;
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
        seriesId: '',
        episodeOrder: 0,
        publicationDate: video.publicationDate,
        status: video.status,
        featured: video.featured,
      });
      setOrderedEpisodeIds((prev) => prev.filter((id) => id !== videoId));
      setVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, seriesId: '', episodeOrder: 0 } : v)),
      );
      showNotice('أُزيل الفيديو من السلسلة (لم يُحذف من المكتبة).');
    } catch {
      showNotice('تعذّر إزالة الفيديو من السلسلة.', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSeriesAdmin(deleteTarget.id);
      setDeleteTarget(null);
      showNotice('تم حذف السلسلة العلمية.');
      await loadData();
    } catch {
      showNotice('تعذّر حذف السلسلة العلمية.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const availableVideosToAdd = managingSeries
    ? videos.filter((v) => v.seriesId !== managingSeries.id)
    : [];

  return (
    <div className="animate-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#11241B]">السلاسل العلمية</h1>
          <p className="mt-1 text-sm text-[#526058]">
            إنشاء السلاسل وإضافة الحلقات وإعادة ترتيبها بسهولة دون الحاجة لأي برمجة.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-11 items-center gap-2 rounded-md bg-[#11241B] px-5 text-sm font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024]"
        >
          <Plus className="h-4 w-4" />
          <span>سلسلة جديدة</span>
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

      {loading ? (
        <div className="rounded-xl border border-[#E5E0D6] bg-white p-10 text-center text-sm text-[#526058]">
          جارٍ تحميل السلاسل...
        </div>
      ) : seriesList.length === 0 ? (
        <div className="rounded-xl border border-[#E5E0D6] bg-white p-12 text-center">
          <p className="text-sm font-semibold text-[#171C19]">لا توجد سلاسل علمية بعد</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#11241B] px-4 py-2 text-xs font-semibold text-[#FCF1E5]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إنشاء أول سلسلة</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {seriesList.map((series) => {
            const epCount = videos.filter((v) => v.seriesId === series.id).length;
            return (
              <div
                key={series.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E5E0D6] bg-white"
              >
                <div className="flex gap-4 p-5">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-[#11241B]">
                    {series.coverUrl ? (
                      <img
                        src={series.coverUrl}
                        alt={series.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <BrandLogo onDark className="w-9" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#526058]">
                      <span>{SERIES_CATEGORY_LABELS[series.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{epCount} حلقة</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          series.status === 'published'
                            ? 'font-semibold text-[#234334]'
                            : 'font-semibold text-[#935649]'
                        }
                      >
                        {series.status === 'published' ? 'منشورة' : 'مسودة'}
                      </span>
                    </div>
                    <h2 className="mt-1.5 truncate text-base font-bold text-[#11241B]">
                      {series.title}
                    </h2>
                    {series.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#526058]">
                        {series.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D6] bg-[#FAF8F4] px-5 py-3">
                  <button
                    type="button"
                    onClick={() => openEpisodeManager(series)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#11241B] hover:text-[#355442]"
                  >
                    <ListOrdered className="h-4 w-4" />
                    <span>إدارة وترتيب الحلقات</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {series.status === 'published' && (
                      <Link
                        to={`/series/${series.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="عرض في الموقع"
                        aria-label={`عرض سلسلة ${series.title} في الموقع`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#526058] hover:bg-white"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(series)}
                      title="تعديل"
                      aria-label={`تعديل ${series.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#355442] hover:bg-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(series)}
                      title="حذف"
                      aria-label={`حذف ${series.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#935649] hover:bg-[#935649]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Series Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'تعديل السلسلة العلمية' : 'إنشاء سلسلة علمية جديدة'}
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 sm:py-10"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[#E5E0D6] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E0D6] px-6 py-4">
              <h2 className="font-display text-2xl font-bold text-[#11241B]">
                {editingId ? 'تعديل السلسلة العلمية' : 'إنشاء سلسلة علمية جديدة'}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق"
                className="flex h-9 w-9 items-center justify-center rounded-md text-[#526058] hover:bg-[#F2EFE9] disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveSeries(e)} className="space-y-5 p-6">
              {formError && (
                <div className="rounded-lg border border-[#935649]/40 bg-[#935649]/10 px-4 py-3 text-xs font-medium text-[#7B4539]">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="series-title" className="block text-sm font-semibold text-[#171C19]">
                  عنوان السلسلة <span className="text-[#935649]">*</span>
                </label>
                <input
                  id="series-title"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-sm focus:border-[#355442] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="series-desc" className="block text-sm font-semibold text-[#171C19]">
                  وصف السلسلة
                </label>
                <textarea
                  id="series-desc"
                  rows={4}
                  maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="mt-1.5 w-full rounded-md border border-[#D4CCC0] p-3 text-sm leading-relaxed focus:border-[#355442] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="series-cat" className="block text-sm font-semibold text-[#171C19]">
                    التصنيف
                  </label>
                  <select
                    id="series-cat"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as SeriesCategory }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] bg-white px-3 text-sm focus:border-[#355442] focus:outline-none"
                  >
                    <option value="series">سلسلة علمية</option>
                    <option value="lesson">سلسلة دروس</option>
                    <option value="lecture">سلسلة محاضرات</option>
                    <option value="sermon">سلسلة خطب</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="series-order" className="block text-sm font-semibold text-[#171C19]">
                    ترتيب العرض
                  </label>
                  <input
                    id="series-order"
                    type="number"
                    min={0}
                    max={BLUEPRINT_LIMITS.ORDER_MAX}
                    value={form.order}
                    onChange={(e) => setForm((f) => ({ ...f, order: Number(e.target.value) }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3 text-sm tabular-nums focus:border-[#355442] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="series-cover" className="block text-sm font-semibold text-[#171C19]">
                  رابط صورة الغلاف (اختياري)
                </label>
                <input
                  id="series-cover"
                  type="url"
                  dir="ltr"
                  value={form.coverUrl}
                  onChange={(e) => setForm((f) => ({ ...f, coverUrl: e.target.value }))}
                  placeholder="اتركه فارغًا لاستخدام الغلاف الرسمي بالشعار"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4CCC0] px-3 text-left text-sm focus:border-[#355442] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E5E0D6] pt-5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-md border border-[#D4CCC0] px-5 text-sm font-medium text-[#171C19] hover:bg-[#F2EFE9] disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => void handleSaveSeries(e, 'draft')}
                  className="h-10 rounded-md border border-[#935649] px-5 text-sm font-semibold text-[#935649] hover:bg-[#935649]/10 disabled:opacity-60"
                >
                  حفظ كمسودة
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => void handleSaveSeries(e, 'published')}
                  className="h-10 rounded-md bg-[#11241B] px-6 text-sm font-semibold text-[#FCF1E5] hover:bg-[#173024] disabled:opacity-60"
                >
                  {saving ? 'جارٍ الحفظ...' : 'حفظ ونشر'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Episode Reorder & Assignment Modal */}
      {managingSeries && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ترتيب حلقات ${managingSeries.title}`}
          onClick={() => {
            if (!savingOrder) setManagingSeries(null);
          }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 sm:py-10"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-[#E5E0D6] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E0D6] px-6 py-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#11241B]">
                  ترتيب حلقات السلسلة
                </h2>
                <p className="text-xs text-[#526058]">{managingSeries.title}</p>
              </div>
              <button
                type="button"
                disabled={savingOrder}
                onClick={() => setManagingSeries(null)}
                aria-label="إغلاق"
                className="flex h-9 w-9 items-center justify-center rounded-md text-[#526058] hover:bg-[#F2EFE9] disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              {/* Attach existing video */}
              {availableVideosToAdd.length > 0 && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={selectedVideoToAdd}
                    onChange={(e) => setSelectedVideoToAdd(e.target.value)}
                    className="h-10 flex-1 rounded-md border border-[#D4CCC0] bg-white px-3 text-sm"
                  >
                    <option value="">اختر فيديو لإضافته إلى هذه السلسلة...</option>
                    {availableVideosToAdd.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedVideoToAdd}
                    onClick={() => void attachVideoToSeries()}
                    className="h-10 rounded-md bg-[#355442] px-4 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    إضافة حلقة
                  </button>
                </div>
              )}

              {/* Ordered Episodes */}
              {orderedEpisodeIds.length === 0 ? (
                <p className="rounded-lg bg-[#FAF8F4] py-8 text-center text-sm text-[#526058]">
                  لا توجد حلقات مرتبطة بهذه السلسلة بعد.
                </p>
              ) : (
                <ol className="divide-y divide-[#E5E0D6] rounded-lg border border-[#E5E0D6]">
                  {orderedEpisodeIds.map((vidId, idx) => {
                    const ep = videos.find((v) => v.id === vidId);
                    if (!ep) return null;
                    return (
                      <li key={vidId} className="flex items-center gap-3 p-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#F2EFE9] text-xs font-bold text-[#11241B] tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#171C19]">
                          {ep.title}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveEpisode(idx, -1)}
                            title="تقديم للأعلى"
                            aria-label={`تقديم ${ep.title} للأعلى`}
                            className="flex h-8 w-8 items-center justify-center rounded border border-[#D4CCC0] text-[#11241B] disabled:opacity-30"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === orderedEpisodeIds.length - 1}
                            onClick={() => moveEpisode(idx, 1)}
                            title="تأخير للأسفل"
                            aria-label={`تأخير ${ep.title} للأسفل`}
                            className="flex h-8 w-8 items-center justify-center rounded border border-[#D4CCC0] text-[#11241B] disabled:opacity-30"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void detachVideoFromSeries(vidId)}
                            title="إزالة من السلسلة"
                            aria-label={`إزالة ${ep.title} من السلسلة`}
                            className="flex h-8 w-8 items-center justify-center rounded text-[#935649] hover:bg-[#935649]/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-[#E5E0D6] pt-4">
                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={() => setManagingSeries(null)}
                  className="h-10 rounded-md border border-[#D4CCC0] px-5 text-sm font-medium text-[#171C19] hover:bg-[#F2EFE9] disabled:opacity-50"
                >
                  إغلاق
                </button>
                <button
                  type="button"
                  disabled={savingOrder || orderedEpisodeIds.length === 0}
                  onClick={() => void saveEpisodeOrder()}
                  className="h-10 rounded-md bg-[#11241B] px-6 text-sm font-semibold text-[#FCF1E5] disabled:opacity-50"
                >
                  {savingOrder ? 'جارٍ الحفظ...' : 'حفظ الترتيب'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف السلسلة"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E5E0D6] bg-white p-6 shadow-xl"
          >
            <h2 className="font-display text-2xl font-bold text-[#11241B]">تأكيد حذف السلسلة</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#526058]">
              سيؤدي حذف «{deleteTarget.title}» إلى فصل الحلقات المرتبطة بها فقط دون حذف الفيديوهات نفسها من المكتبة.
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
