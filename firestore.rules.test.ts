/**
 * Firestore Security Rules Test Suite — منصة الشيخ محمد حامد جازية
 *
 * Covers:
 * - All 12 "Dirty Dozen" attacks from security_spec.md
 * - Stage 2 hardened rules for /questions, /analyticsTotals, and /analyticsItems
 * - Core valid happy paths (published reads, admin writes, valid question submit, atomic analytics +1)
 *
 * How to run (requires Java JDK 11+ and Firebase CLI):
 *   npx firebase emulators:exec --only firestore "node --test firestore.rules.test.ts"
 */
import fs from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-mohamed-gazia-rules-test';
const PRIMARY_ADMIN_EMAIL = 'nourelsayed01011943391@gmail.com';
const RULES_PATH = new URL('./firestore.rules', import.meta.url);

let testEnv: RulesTestEnvironment;

function makeValidVideo(authorId: string, overrides: Record<string, unknown> = {}) {
  return {
    title: 'درس تجريبي في التفسير',
    slug: 'sample-tafseer-lesson',
    description: 'وصف الدرس التجريبي',
    keywords: 'تفسير, درس',
    youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    category: 'lesson',
    seriesId: '',
    episodeOrder: 1,
    publicationDate: '2026-01-15',
    status: 'published',
    featured: false,
    searchTokens: ['تفسير', 'درس'],
    authorId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeValidQuestion(overrides: Record<string, unknown> = {}) {
  return {
    askerName: 'سائل كريم',
    contact: '',
    category: 'general',
    questionText: 'ما حكم صلاة الضحى ومتى يبدأ وقتها بالتحديد؟',
    status: 'pending',
    answerText: '',
    publishedAnswerId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

describe('Firestore Security Rules', () => {
  before(async () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules },
    });
  });

  after(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'videos', 'pub1'), makeValidVideo('admin_uid', {
        status: 'published',
        createdAt: Timestamp.fromMillis(1700000000000),
        updatedAt: Timestamp.fromMillis(1700000000000),
      }));
      await setDoc(doc(adminDb, 'videos', 'draft1'), makeValidVideo('admin_uid', {
        status: 'draft',
        createdAt: Timestamp.fromMillis(1700000000000),
        updatedAt: Timestamp.fromMillis(1700000000000),
      }));
      await setDoc(doc(adminDb, 'admins', 'registered_admin_uid'), {
        email: 'helper@example.com',
        displayName: 'مساعد الإدارة',
        addedBy: 'primary_admin_uid',
        createdAt: Timestamp.fromMillis(1700000000000),
      });
      await setDoc(doc(adminDb, 'analyticsTotals', 'videoPlays'), {
        count: 5,
        updatedAt: Timestamp.fromMillis(1700000000000),
      });
      await setDoc(doc(adminDb, 'analyticsItems', 'vid_play_yt-dQw4w9WgXcQ'), {
        kind: 'video',
        metric: 'play',
        refId: 'yt-dQw4w9WgXcQ',
        title: 'عنوان أصلي',
        count: 5,
        updatedAt: Timestamp.fromMillis(1700000000000),
      });
    });
  });

  // ------------------------------------------------------------------
  // security_spec.md — Dirty Dozen Attacks (all must return PERMISSION_DENIED)
  // ------------------------------------------------------------------

  it('1. Denies unauthenticated read of a draft video', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'videos', 'draft1')));
  });

  it('2. Denies unauthenticated unrestricted list query on videos', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDocs(collection(db, 'videos')));
  });

  it('3. Denies unauthenticated creation of a published video', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(db, 'videos', 'v_unauth'), makeValidVideo('anon')));
  });

  it('4. Denies signed-in non-admin from creating or deleting a video', async () => {
    const db = testEnv
      .authenticatedContext('regular_user', {
        email: 'visitor@example.com',
        email_verified: true,
      })
      .firestore();
    await assertFails(setDoc(doc(db, 'videos', 'v_user'), makeValidVideo('regular_user')));
    await assertFails(deleteDoc(doc(db, 'videos', 'pub1')));
  });

  it('5. Denies admin-email spoofing when email_verified is false', async () => {
    const db = testEnv
      .authenticatedContext('spoof_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: false,
      })
      .firestore();
    await assertFails(getDoc(doc(db, 'videos', 'draft1')));
    await assertFails(setDoc(doc(db, 'videos', 'v_spoof'), makeValidVideo('spoof_uid')));
  });

  it('6. Denies shadow field injection on videos create (isVerified: true)', async () => {
    const db = testEnv
      .authenticatedContext('primary_admin_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();
    await assertFails(
      setDoc(doc(db, 'videos', 'v_shadow'), {
        ...makeValidVideo('primary_admin_uid'),
        isVerified: true,
      }),
    );
  });

  it('7. Denies value poisoning on videos update (short / oversized youtubeVideoId)', async () => {
    const db = testEnv
      .authenticatedContext('primary_admin_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();
    await assertFails(
      updateDoc(doc(db, 'videos', 'pub1'), {
        youtubeVideoId: 'short',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(db, 'videos', 'pub1'), {
        youtubeVideoId: 'a'.repeat(1024),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('8. Denies orphaned video creation referencing non-existent seriesId', async () => {
    const db = testEnv
      .authenticatedContext('primary_admin_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();
    await assertFails(
      setDoc(
        doc(db, 'videos', 'v_orphan'),
        makeValidVideo('primary_admin_uid', { seriesId: 'ghost_series_999' }),
      ),
    );
  });

  it('9. Denies identity spoofing on videos create (wrong authorId)', async () => {
    const db = testEnv
      .authenticatedContext('primary_admin_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();
    await assertFails(
      setDoc(doc(db, 'videos', 'v_spoof_author'), makeValidVideo('someone_elses_uid')),
    );
  });

  it('10. Denies timestamp forgery on videos create (non-serverTimestamp createdAt)', async () => {
    const db = testEnv
      .authenticatedContext('primary_admin_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();
    await assertFails(
      setDoc(
        doc(db, 'videos', 'v_bad_ts'),
        makeValidVideo('primary_admin_uid', { createdAt: Timestamp.fromMillis(1000) }),
      ),
    );
  });

  it('11. Denies unauthenticated read/list of /admins (PII leak)', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'admins', 'registered_admin_uid')));
    await assertFails(getDocs(collection(db, 'admins')));
  });

  it('12. Denies path ID poisoning (200-char ID or invalid characters)', async () => {
    const db = testEnv
      .authenticatedContext('primary_admin_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();
    await assertFails(
      setDoc(doc(db, 'videos', 'v'.repeat(200)), makeValidVideo('primary_admin_uid')),
    );
    await assertFails(
      setDoc(doc(db, 'videos', 'bad$id'), makeValidVideo('primary_admin_uid')),
    );
  });

  // ------------------------------------------------------------------
  // Stage 2 Hardened Rules — Questions & Analytics
  // ------------------------------------------------------------------

  it('Allows valid public question create and blocks malformed/whitespace questions', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(setDoc(doc(db, 'questions', 'q-m5xabc12-z9y8x7w6'), makeValidQuestion()));

    // Invalid document ID format
    await assertFails(setDoc(doc(db, 'questions', 'custom-arbitrary-id'), makeValidQuestion()));

    // Whitespace-only question
    await assertFails(
      setDoc(
        doc(db, 'questions', 'q-m5xabc12-space001'),
        makeValidQuestion({ questionText: ' '.repeat(25) }),
      ),
    );

    // Public cannot read inbox
    await assertFails(getDocs(collection(db, 'questions')));
  });

  it('Blocks non-atomic analytics item writes, title defacement, and invalid surah refIds', async () => {
    const db = testEnv.unauthenticatedContext().firestore();

    // Non-atomic write to analyticsItems without matching analyticsTotals +1
    await assertFails(
      updateDoc(doc(db, 'analyticsItems', 'vid_play_yt-dQw4w9WgXcQ'), {
        count: increment(1),
        updatedAt: serverTimestamp(),
      }),
    );

    // Attempted title overwrite on atomic batch update
    const badTitleBatch = writeBatch(db);
    badTitleBatch.set(
      doc(db, 'analyticsTotals', 'videoPlays'),
      { count: increment(1), updatedAt: serverTimestamp() },
      { merge: true },
    );
    badTitleBatch.update(doc(db, 'analyticsItems', 'vid_play_yt-dQw4w9WgXcQ'), {
      title: 'تم التشويه',
      count: increment(1),
      updatedAt: serverTimestamp(),
    });
    await assertFails(badTitleBatch.commit());

    // Invalid surah refId (999)
    const badSurahBatch = writeBatch(db);
    badSurahBatch.set(
      doc(db, 'analyticsTotals', 'surahPlays'),
      { count: 1, updatedAt: serverTimestamp() },
    );
    badSurahBatch.set(doc(db, 'analyticsItems', 'surah_play_999'), {
      kind: 'surah',
      metric: 'play',
      refId: '999',
      title: 'سورة وهمية',
      count: 1,
      updatedAt: serverTimestamp(),
    });
    await assertFails(badSurahBatch.commit());

    // Valid atomic update keeping title immutable
    const validBatch = writeBatch(db);
    validBatch.set(
      doc(db, 'analyticsTotals', 'videoPlays'),
      { count: increment(1), updatedAt: serverTimestamp() },
      { merge: true },
    );
    validBatch.update(doc(db, 'analyticsItems', 'vid_play_yt-dQw4w9WgXcQ'), {
      count: increment(1),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(validBatch.commit());
  });

  // ------------------------------------------------------------------
  // Happy Paths
  // ------------------------------------------------------------------

  it('Allows public reads of published videos and verified primary admin writes', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anonDb, 'videos', 'pub1')));
    await assertSucceeds(
      getDocs(query(collection(anonDb, 'videos'), where('status', '==', 'published'))),
    );

    const adminDb = testEnv
      .authenticatedContext('primary_admin_uid', {
        email: PRIMARY_ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'videos', 'draft1')));
    await assertSucceeds(
      setDoc(doc(adminDb, 'videos', 'v_valid_admin'), makeValidVideo('primary_admin_uid')),
    );
  });
});
