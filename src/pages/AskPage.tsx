import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  MessageSquarePlus,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import {
  fetchPublishedAnswersPublic,
  submitQuestionPublic,
} from '../services/questionsService';
import {
  BLUEPRINT_LIMITS,
  QUESTION_CATEGORY_LABELS,
  type PublishedAnswerRecord,
  type QuestionCategory,
} from '../types/content';
import { Reveal } from '../components/Reveal';
import { EmptyState } from '../components/EmptyState';

const CATEGORY_OPTIONS = Object.entries(QUESTION_CATEGORY_LABELS) as [
  QuestionCategory,
  string,
][];

function formatDate(d: Date | null): string {
  if (!d) return '';
  return d.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function AskPage() {
  const { settings } = useSettings();

  useSeoMeta({
    title: `اسأل الشيخ — استقبال الأسئلة — ${settings.siteName}`,
    description:
      'أرسل سؤالك العلمي أو الشرعي مباشرة إلى منصة الشيخ محمد حامد جازية بسرية تامة، وتصفّح الأسئلة والأجوبة المنشورة.',
    canonicalPath: '/ask',
  });

  const [askerName, setAskerName] = useState('');
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState<QuestionCategory>('general');
  const [questionText, setQuestionText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<PublishedAnswerRecord[]>([]);
  const [loadingAnswers, setLoadingAnswers] = useState(true);
  const [openAnswerId, setOpenAnswerId] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<QuestionCategory | 'all'>('all');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const list = await fetchPublishedAnswersPublic();
        if (!active) return;
        setAnswers(list);
        if (list.length > 0) setOpenAnswerId(list[0].id);
      } catch {
        // Keep form usable even if published list fails
      } finally {
        if (active) setLoadingAnswers(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanedQ = questionText.trim();
    if (cleanedQ.length < BLUEPRINT_LIMITS.QUESTION_TEXT_MIN) {
      setFormError('يرجى كتابة سؤالك بوضوح (10 أحرف على الأقل).');
      return;
    }

    setSubmitting(true);
    try {
      await submitQuestionPublic({
        askerName,
        contact,
        category,
        questionText: cleanedQ,
      });
      setSubmitted(true);
      setAskerName('');
      setContact('');
      setCategory('general');
      setQuestionText('');
    } catch {
      setFormError('تعذّر إرسال السؤال في الوقت الحالي. يرجى المحاولة بعد قليل.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAnswers =
    filterCat === 'all' ? answers : answers.filter((a) => a.category === filterCat);

  return (
    <div>
      {/* Header Sanctuary */}
      <section className="hero-sanctuary relative overflow-hidden border-b border-[#234334] text-[#FCF1E5]">
        <div className="hero-orb hero-orb-1" aria-hidden="true" />
        <div className="hero-orb hero-orb-2" aria-hidden="true" />

        <div className="relative mx-auto max-w-4xl px-4 py-10 text-center sm:px-6 sm:py-16 lg:px-8">
          <span className="animate-stagger-1 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C8AA76]/30 bg-[#173024]/80 text-[#C8AA76]">
            <MessageSquarePlus className="h-6 w-6" />
          </span>
          <h1 className="animate-stagger-2 mt-4 font-display text-3xl font-bold text-[#FCF1E5] sm:text-5xl">
            اسأل الشيخ
          </h1>
          <p className="animate-stagger-3 mx-auto mt-3 max-w-2xl text-sm leading-loose text-[#FCF1E5]/80 sm:text-base">
            أرسل سؤالك في العقيدة أو الفقه أو التفسير أو الحديث أو الأسرة والتزكية ليُعرض على الشيخ محمد حامد جازية ويُجاب عنه بإذن الله.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl space-y-12 px-4 py-8 sm:space-y-16 sm:px-6 sm:py-12 lg:px-8">
        {/* Question Submission Form */}
        <section
          aria-labelledby="ask-form-heading"
          className="animate-stagger-2 overflow-hidden rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-sm sm:p-8 lg:p-10"
        >
          <div className="border-b border-[#E5E0D6] pb-4">
            <h2 id="ask-form-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
              إرسال سؤال جديد
            </h2>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#526058]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#355442]" />
              <span>بيانات التواصل الخاصة بك سرية تماماً ولا تظهر لأي زائر على الموقع.</span>
            </p>
          </div>

          {submitted ? (
            <div className="py-10 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#355442]/10 text-[#234334]">
                <CheckCircle2 className="h-8 w-8" />
              </span>
              <h3 className="mt-4 font-display text-2xl font-bold text-[#11241B]">
                تم استلام سؤالك بنجاح
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#526058]">
                جزاك الله خيراً. وصل سؤالك إلى إدارة المنصة، وسيُراجع ويُجاب عنه بإذن الله.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-[#11241B] px-6 text-sm font-semibold text-[#FCF1E5] transition-all duration-200 hover:bg-[#173024] active:scale-[0.98]"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>إرسال سؤال آخر</span>
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
              {formError && (
                <div className="rounded-xl border border-[#935649]/30 bg-[#935649]/5 px-4 py-3 text-sm text-[#7B4539]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="asker-name" className="block text-sm font-semibold text-[#11241B]">
                    الاسم <span className="text-xs font-normal text-[#717D76]">(اختياري)</span>
                  </label>
                  <input
                    id="asker-name"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.ASKER_NAME_MAX}
                    value={askerName}
                    onChange={(e) => setAskerName(e.target.value)}
                    placeholder="يمكنك تركه فارغاً للسؤال بدون اسم"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#D4CCC0] bg-[#FAF8F4]/50 px-4 text-sm text-[#171C19] placeholder:text-[#717D76] transition-colors focus:border-[#355442] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ask-category" className="block text-sm font-semibold text-[#11241B]">
                    تصنيف السؤال
                  </label>
                  <select
                    id="ask-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as QuestionCategory)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#D4CCC0] bg-[#FAF8F4]/50 px-4 text-sm text-[#171C19] transition-colors focus:border-[#355442] focus:bg-white focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="asker-contact" className="block text-sm font-semibold text-[#11241B]">
                  وسيلة التواصل للرد الخاص{' '}
                  <span className="text-xs font-normal text-[#717D76]">(اختياري — بريد إلكتروني أو واتساب أو تيليجرام)</span>
                </label>
                <input
                  id="asker-contact"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CONTACT_MAX}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="مثال: email@example.com أو رقم واتساب"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D4CCC0] bg-[#FAF8F4]/50 px-4 text-sm text-[#171C19] placeholder:text-[#717D76] transition-colors focus:border-[#355442] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="question-text" className="block text-sm font-semibold text-[#11241B]">
                    نص السؤال <span className="text-[#935649]">*</span>
                  </label>
                  <span className="text-xs text-[#717D76] tabular-nums">
                    {questionText.length} / {BLUEPRINT_LIMITS.QUESTION_TEXT_MAX}
                  </span>
                </div>
                <textarea
                  id="question-text"
                  required
                  rows={5}
                  minLength={BLUEPRINT_LIMITS.QUESTION_TEXT_MIN}
                  maxLength={BLUEPRINT_LIMITS.QUESTION_TEXT_MAX}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="اكتب سؤالك هنا بوضوح واختصار..."
                  className="mt-1.5 w-full resize-y rounded-xl border border-[#D4CCC0] bg-[#FAF8F4]/50 px-4 py-3 text-sm leading-relaxed text-[#171C19] placeholder:text-[#717D76] transition-colors focus:border-[#355442] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-shimmer inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#11241B] px-7 text-sm font-bold text-[#FCF1E5] transition-all duration-200 hover:bg-[#173024] active:scale-[0.98] disabled:opacity-60 sm:w-auto"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? 'جارٍ إرسال السؤال...' : 'إرسال السؤال'}</span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Published Q&A Archive */}
        <Reveal>
          <section aria-labelledby="published-qa-heading">
            <div className="flex flex-col items-start justify-between gap-4 border-b border-[#E5E0D6] pb-4 sm:flex-row sm:items-end">
              <div>
                <h2 id="published-qa-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                  الأسئلة والأجوبة المنشورة
                </h2>
                <p className="mt-1 text-sm text-[#526058]">
                  إجابات مختارة نُشرت لتعمّ الفائدة للجميع
                </p>
              </div>

              {answers.length > 0 && (
                <select
                  aria-label="تصفية الإجابات حسب الموضوع"
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value as QuestionCategory | 'all')}
                  className="h-10 rounded-xl border border-[#D4CCC0] bg-white px-3.5 text-xs font-semibold text-[#11241B] focus:border-[#355442] focus:outline-none"
                >
                  <option value="all">جميع التصنيفات ({answers.length})</option>
                  {CATEGORY_OPTIONS.map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="mt-6">
              {loadingAnswers ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-20 animate-pulse rounded-xl bg-[#EAE5DC]" />
                  ))}
                </div>
              ) : filteredAnswers.length === 0 ? (
                <EmptyState
                  title={filterCat === 'all' ? 'لا توجد إجابات منشورة بعد' : 'لا توجد إجابات في هذا التصنيف'}
                  description="يمكنك إرسال سؤالك عبر النموذج أعلاه، وستظهر الإجابات المنشورة هنا تباعاً بإذن الله."
                  showSocialHint={false}
                />
              ) : (
                <div className="space-y-3">
                  {filteredAnswers.map((item) => {
                    const isOpen = openAnswerId === item.id;
                    return (
                      <article
                        key={item.id}
                        className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white transition-colors hover:border-[#355442]/45"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenAnswerId(isOpen ? null : item.id)}
                          aria-expanded={isOpen}
                          className="flex w-full items-start justify-between gap-4 px-5 py-4 text-right transition-colors hover:bg-[#FAF8F4]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#526058]">
                              <span className="font-semibold text-[#355442]">
                                {QUESTION_CATEGORY_LABELS[item.category]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.askerName || 'سائل'}</span>
                              {item.publishedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <time className="tabular-nums">{formatDate(item.publishedAt)}</time>
                                </>
                              )}
                            </div>
                            <h3 className="mt-1.5 text-sm font-bold leading-relaxed text-[#11241B] sm:text-base">
                              {item.questionText}
                            </h3>
                          </div>
                          <ChevronDown
                            className={`mt-1 h-5 w-5 shrink-0 text-[#526058] transition-transform duration-300 ${
                              isOpen ? 'rotate-180 text-[#11241B]' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="drawer-enter border-t border-[#E5E0D6] bg-[#FAF8F4]/70 px-5 py-4 sm:px-6 sm:py-5">
                            <p className="text-xs font-bold text-[#935649]">الجواب:</p>
                            <p className="mt-2 whitespace-pre-line text-sm leading-loose text-[#171C19] sm:text-base">
                              {item.answerText}
                            </p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
