import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type PublishedAnswerRecord,
  type QuestionCategory,
  type QuestionInput,
  type QuestionRecord,
  type QuestionStatus,
} from '../types/content';

const VALID_CATEGORIES: QuestionCategory[] = [
  'general',
  'aqeedah',
  'fiqh',
  'quran',
  'hadith',
  'family',
  'ethics',
];

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function mapQuestion(id: string, data: DocumentData): QuestionRecord {
  const cat = VALID_CATEGORIES.includes(data.category) ? data.category : 'general';
  const status: QuestionStatus =
    data.status === 'answered' || data.status === 'archived' ? data.status : 'pending';
  return {
    id,
    askerName: String(data.askerName ?? ''),
    contact: String(data.contact ?? ''),
    category: cat,
    questionText: String(data.questionText ?? ''),
    status,
    answerText: String(data.answerText ?? ''),
    publishedAnswerId: String(data.publishedAnswerId ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapPublishedAnswer(id: string, data: DocumentData): PublishedAnswerRecord {
  const cat = VALID_CATEGORIES.includes(data.category) ? data.category : 'general';
  return {
    id,
    askerName: String(data.askerName ?? ''),
    category: cat,
    questionText: String(data.questionText ?? ''),
    answerText: String(data.answerText ?? ''),
    authorId: String(data.authorId ?? ''),
    publishedAt: toDate(data.publishedAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function submitQuestionPublic(input: QuestionInput): Promise<string> {
  const questionText = clamp(input.questionText, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX);
  if (questionText.length < BLUEPRINT_LIMITS.QUESTION_TEXT_MIN) {
    throw new Error('يرجى كتابة سؤال واضح لا يقل عن 10 أحرف.');
  }
  const category: QuestionCategory = VALID_CATEGORIES.includes(input.category)
    ? input.category
    : 'general';
  const id = makeDocId('q');
  const path = `questions/${id}`;
  try {
    await setDoc(doc(db, 'questions', id), {
      askerName: clamp(input.askerName, BLUEPRINT_LIMITS.ASKER_NAME_MAX),
      contact: clamp(input.contact, BLUEPRINT_LIMITS.CONTACT_MAX),
      category,
      questionText,
      status: 'pending',
      answerText: '',
      publishedAnswerId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchPublishedAnswersPublic(): Promise<PublishedAnswerRecord[]> {
  const path = 'publishedAnswers';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('publishedAt', 'desc'), limit(60)),
    );
    return snap.docs.map((d) => mapPublishedAnswer(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllQuestionsAdmin(): Promise<QuestionRecord[]> {
  const path = 'questions';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(150)),
    );
    return snap.docs.map((d) => mapQuestion(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveQuestionAnswerAdmin(params: {
  question: QuestionRecord;
  status: QuestionStatus;
  answerText: string;
  publishPublicly: boolean;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول كمسؤول أولاً.');

  const { question, status, publishPublicly } = params;
  const cleanedAnswer = clamp(params.answerText, BLUEPRINT_LIMITS.ANSWER_TEXT_MAX);
  const path = `questions/${question.id}`;

  try {
    const batch = writeBatch(db);
    let nextPublishedId = question.publishedAnswerId;

    if (publishPublicly && cleanedAnswer.length > 0) {
      if (!nextPublishedId) {
        nextPublishedId = makeDocId('ans');
        batch.set(doc(db, 'publishedAnswers', nextPublishedId), {
          askerName: clamp(question.askerName || 'سائل', BLUEPRINT_LIMITS.ASKER_NAME_MAX),
          category: question.category,
          questionText: clamp(question.questionText, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX),
          answerText: cleanedAnswer,
          authorId: uid,
          publishedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'publishedAnswers', nextPublishedId), {
          askerName: clamp(question.askerName || 'سائل', BLUEPRINT_LIMITS.ASKER_NAME_MAX),
          category: question.category,
          questionText: clamp(question.questionText, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX),
          answerText: cleanedAnswer,
          updatedAt: serverTimestamp(),
        });
      }
    } else if (!publishPublicly && nextPublishedId) {
      batch.delete(doc(db, 'publishedAnswers', nextPublishedId));
      nextPublishedId = '';
    }

    batch.update(doc(db, 'questions', question.id), {
      status,
      answerText: cleanedAnswer,
      publishedAnswerId: nextPublishedId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteQuestionAdmin(question: QuestionRecord): Promise<void> {
  const path = `questions/${question.id}`;
  try {
    const batch = writeBatch(db);
    if (question.publishedAnswerId) {
      batch.delete(doc(db, 'publishedAnswers', question.publishedAnswerId));
    }
    batch.delete(doc(db, 'questions', question.id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
