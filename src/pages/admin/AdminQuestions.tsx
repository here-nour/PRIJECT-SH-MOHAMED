import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Globe,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import {
  deleteQuestionAdmin,
  fetchAllQuestionsAdmin,
  saveQuestionAnswerAdmin,
} from '../../services/questionsService';
import {
  BLUEPRINT_LIMITS,
  QUESTION_CATEGORY_LABELS,
  type QuestionRecord,
  type QuestionStatus,
} from '../../types/content';

const STATUS_LABELS: Record<QuestionStatus, string> = {
  pending: 'قيد الانتظار',
  answered: 'تمت الإجابة',
  archived: 'مؤرشف',
};

function formatDate(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function AdminQuestions() {
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<QuestionStatus | 'all'>('pending');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftAnswer, setDraftAnswer] = useState('');
  const [draftPublish, setDraftPublish] = useState(true);
  const [draftStatus, setDraftStatus] = useState<QuestionStatus>('answered');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuestionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchAllQuestionsAdmin();
      setQuestions(list);
      setError(null);
    } catch {
      setError('تعذّر تحميل الأسئلة من قاعدة البيانات.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) setDeleteTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deleting]);

  const counts = useMemo(() => {
    return {
      all: questions.length,
      pending: questions.filter((q) => q.status === 'pending').length,
      answered: questions.filter((q) => q.status === 'answered').length,
      archived: questions.filter((q) => q.status === 'archived').length,
    };
  }, [questions]);

  const filtered = useMemo(() => {
    if (filterStatus === 'all') return questions;
    return questions.filter((q) => q.status === filterStatus);
  }, [questions, filterStatus]);

  const openEditor = (q: QuestionRecord) => {
    if (activeId === q.id) {
      setActiveId(null);
      return;
    }
    setActiveId(q.id);
    setDraftAnswer(q.answerText);
    setDraftPublish(Boolean(q.publishedAnswerId) || !q.answerText);
    setDraftStatus(q.status === 'pending' ? 'answered' : q.status);
    setNotice(null);
    setError(null);
  };

  const handleSave = async (q: QuestionRecord) => {
    setNotice(null);
    setError(null);
    if (draftPublish && !draftAnswer.trim()) {
      setError('يرجى كتابة نص الإجابة قبل نشرها للعامة، أو إلغاء خيار النشر.');
      return;
    }
    setSavingId(q.id);
    try {
      await saveQuestionAnswerAdmin({
        question: q,
        status: draftStatus,
        answerText: draftAnswer,
        publishPublicly: draftPublish,
      });
      setNotice(
        draftPublish && draftAnswer.trim()
          ? 'تم حفظ الإجابة ونشرها للزوار بنجاح (بدون إظهار بيانات التواصل الخاصة).'
          : 'تم تحديث حالة السؤال وحفظ التعديلات.',
      );
      setActiveId(null);
      await load();
    } catch {
      setError('تعذّر حفظ الإجابة. يرجى المحاولة مرة أخرى.');
    } finally {
      setSavingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deleteQuestionAdmin(deleteTarget);
      setDeleteTarget(null);
      setNotice('تم حذف السؤال بنجاح.');
      await load();
    } catch {
      setError('تعذّر حذف السؤال.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="animate-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#11241B]">
            الأسئلة الواردة
          </h1>
          <p className="mt-1 text-sm text-[#526058]">
            راجع أسئلة الزوار وأجب عنها، مع خيار نشر الإجابة للعامة دون إظهار بيانات التواصل.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#935649]/30 bg-[#935649]/5 px-4 py-3 text-sm text-[#7B4539]">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-[#355442]/30 bg-[#355442]/10 px-4 py-3 text-sm font-medium text-[#11241B]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#234334]" />
          <span>{notice}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto">
        {(
          [
            ['pending', `قيد الانتظار (${counts.pending})`],
            ['answered', `تمت الإجابة (${counts.answered})`],
            ['archived', `مؤرشف (${counts.archived})`],
            ['all', `الكل (${counts.all})`],
          ] as [QuestionStatus | 'all', string][]
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilterStatus(val)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              filterStatus === val
                ? 'bg-[#11241B] text-[#FCF1E5]'
                : 'border border-[#D4CCC0] bg-white text-[#526058] hover:text-[#11241B]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Question List */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-[#EAE5DC]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E5E0D6] bg-white p-10 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-[#717D76]" />
          <p className="mt-3 text-sm font-bold text-[#11241B]">لا توجد أسئلة في هذا القسم حالياً</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((q) => {
            const expanded = activeId === q.id;
            return (
              <div
                key={q.id}
                className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white"
              >
                <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526058]">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          q.status === 'pending'
                            ? 'bg-[#C8AA76]/20 text-[#7A5B21]'
                            : q.status === 'answered'
                              ? 'bg-[#355442]/15 text-[#234334]'
                              : 'bg-[#EAE5DC] text-[#526058]'
                        }`}
                      >
                        {STATUS_LABELS[q.status]}
                      </span>
                      <span className="font-semibold text-[#355442]">
                        {QUESTION_CATEGORY_LABELS[q.category]}
                      </span>
                      <span>·</span>
                      <span>{q.askerName || 'بدون اسم'}</span>
                      <span>·</span>
                      <span className="tabular-nums">{formatDate(q.createdAt)}</span>
                      {q.publishedAnswerId && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#11241B] px-2 py-0.5 text-[11px] font-semibold text-[#FCF1E5]">
                          <Globe className="h-3 w-3" />
                          <span>منشور للزوار</span>
                        </span>
                      )}
                    </div>

                    <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-[#171C19]">
                      {q.questionText}
                    </p>

                    {q.contact && (
                      <p className="text-xs text-[#526058]">
                        وسيلة التواصل الخاصة:{' '}
                        <span dir="ltr" className="font-semibold text-[#11241B]">
                          {q.contact}
                        </span>
                      </p>
                    )}

                    {q.answerText && !expanded && (
                      <p className="line-clamp-2 rounded-lg bg-[#FAF8F4] px-3 py-2 text-xs text-[#37413C]">
                        <strong>الإجابة:</strong> {q.answerText}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditor(q)}
                      className="rounded-lg bg-[#11241B] px-4 py-2 text-xs font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024]"
                    >
                      {expanded ? 'إغلاق' : q.answerText ? 'تعديل الإجابة' : 'الرد الآن'}
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setDeleteTarget(q)}
                      aria-label="حذف السؤال"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4CCC0] text-[#935649] transition-colors hover:bg-[#935649]/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="space-y-4 border-t border-[#E5E0D6] bg-[#FAF8F4]/70 p-5">
                    <div>
                      <label htmlFor={`ans-${q.id}`} className="block text-xs font-bold text-[#11241B]">
                        نص الإجابة
                      </label>
                      <textarea
                        id={`ans-${q.id}`}
                        rows={4}
                        maxLength={BLUEPRINT_LIMITS.ANSWER_TEXT_MAX}
                        value={draftAnswer}
                        onChange={(e) => setDraftAnswer(e.target.value)}
                        placeholder="اكتب إجابة الشيخ هنا..."
                        className="mt-1.5 w-full resize-y rounded-lg border border-[#D4CCC0] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#171C19] focus:border-[#355442] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#11241B]">
                          <input
                            type="checkbox"
                            checked={draftPublish}
                            onChange={(e) => setDraftPublish(e.target.checked)}
                            className="h-4 w-4 rounded border-[#D4CCC0] text-[#11241B]"
                          />
                          <span>نشر السؤال والجواب في صفحة «اسأل الشيخ» للعامة</span>
                        </label>

                        <select
                          value={draftStatus}
                          onChange={(e) => setDraftStatus(e.target.value as QuestionStatus)}
                          className="h-9 rounded-lg border border-[#D4CCC0] bg-white px-3 text-xs font-medium text-[#11241B]"
                        >
                          <option value="pending">قيد الانتظار</option>
                          <option value="answered">تمت الإجابة</option>
                          <option value="archived">مؤرشف</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDraftStatus('archived');
                            setDraftPublish(false);
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-white px-3 text-xs font-medium text-[#526058] hover:text-[#11241B]"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>أرشفة</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingId === q.id}
                          onClick={() => void handleSave(q)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#11241B] px-5 text-xs font-bold text-[#FCF1E5] transition-colors hover:bg-[#173024] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{savingId === q.id ? 'جارٍ الحفظ...' : 'حفظ'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف السؤال"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E5E0D6] bg-white p-6 shadow-xl"
          >
            <h2 className="font-display text-2xl font-bold text-[#11241B]">تأكيد حذف السؤال</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#526058]">
              هل أنت متأكد من حذف هذا السؤال؟
              {deleteTarget.publishedAnswerId
                ? ' سيتم أيضًا حذف الإجابة المنشورة المرتبطة به من صفحة «اسأل الشيخ».'
                : ' لا يمكن التراجع عن هذا الإجراء.'}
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
