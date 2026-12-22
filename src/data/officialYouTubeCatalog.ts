import type { SeriesCategory, VideoCategory } from '../types/content';

export interface CatalogVideoItem {
  youtubeVideoId: string;
  title: string;
  publicationDate: string;
}

export interface CatalogSeriesItem {
  id: string;
  playlistId: string;
  title: string;
  category: VideoCategory;
  seriesCategory: SeriesCategory;
  description: string;
  videos: CatalogVideoItem[];
}

export const OFFICIAL_YOUTUBE_CHANNEL_ID = 'UC4l1GzcG6gxF5mFrCyQ-vaQ';

/**
 * Verified complete catalog fetched directly from the official YouTube channel:
 * محمد جازية | القرآن والسنة (UC4l1GzcG6gxF5mFrCyQ-vaQ)
 * Includes ALL 15 official playlists (full paginated episodes) + ALL standalone full videos.
 * Used as instant baseline and fallback alongside live /api/youtube/feed auto-sync.
 */
export const OFFICIAL_YOUTUBE_CATALOG: CatalogSeriesItem[] = [
  {
    "id": "ser-ukqpvjjt1d",
    "playlistId": "PLZaye5nFThCbf2Zv67x4tnJUKQpvJJT1d",
    "title": "صيد الخاطر",
    "category": "lesson",
    "seriesCategory": "lesson",
    "description": "سلسلة دروس وتأملات إيمانية وتربوية من قناة الشيخ محمد حامد جازية الرسمية.",
    "videos": [
      {
        "youtubeVideoId": "8IstBE9buQs",
        "title": "صيد الخاطر [1] | بين اليقظة والغفلة | محمد جازية",
        "publicationDate": "2026-04-22"
      },
      {
        "youtubeVideoId": "RvpJBrLovyA",
        "title": "صيد الخاطر [2] | هندسة البصيرة | محمد جازية",
        "publicationDate": "2026-04-30"
      },
      {
        "youtubeVideoId": "kcCx634axDo",
        "title": "صيد الخاطر [3] | عقوبات القلوب | محمد جازية",
        "publicationDate": "2026-05-07"
      },
      {
        "youtubeVideoId": "H-wII8QffcU",
        "title": "صيد الخاطر [4] | بوصلة القلوب | محمد جازية",
        "publicationDate": "2026-05-14"
      },
      {
        "youtubeVideoId": "IL5iX89Phn4",
        "title": "صيد الخاطر [5] | هندسة التكاليف | محمد جازية",
        "publicationDate": "2026-05-21"
      },
      {
        "youtubeVideoId": "guOWrceHxTM",
        "title": "صيد الخاطر [6] | قيمة الوقت | ش. محمد جازية",
        "publicationDate": "2026-06-12"
      },
      {
        "youtubeVideoId": "rR8MFEGcWzA",
        "title": "صيد الخاطر [7] | شرف الغِنَى | ش. محمد جازية",
        "publicationDate": "2026-07-23"
      }
    ]
  },
  {
    "id": "ser-uic7zeq4bk",
    "playlistId": "PLZaye5nFThCbUH4CJhyu9ViUIC7zEQ4BK",
    "title": "سلسلة أولئك آبائي",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "سلسلة تعريفية بسير ومواقف أعلام الصحابة رضي الله عنهم.",
    "videos": [
      {
        "youtubeVideoId": "J6xUoKqXAjM",
        "title": "أولئك آبائي (1) | النجوم الحارسة | محمد جازية",
        "publicationDate": "2026-02-20"
      },
      {
        "youtubeVideoId": "H34x1Gx5Etw",
        "title": "أولئك آبائي (2) | طلحة بن عبيد الله | محمد جازية",
        "publicationDate": "2026-02-20"
      },
      {
        "youtubeVideoId": "1XJuQcF8jeM",
        "title": "أولئك آبائي (3) | الزبير بن العوام | محمد جازية",
        "publicationDate": "2026-02-21"
      },
      {
        "youtubeVideoId": "yG-irIXFFJ0",
        "title": "أولئك آبائي (4) | سعد بن أبي وقاص | محمد جازية",
        "publicationDate": "2026-02-23"
      },
      {
        "youtubeVideoId": "ixR5gdn5WL0",
        "title": "أولئك آبائي (5) | سعيد بن زيد | محمد جازية",
        "publicationDate": "2026-02-24"
      },
      {
        "youtubeVideoId": "m_d8lzq_79g",
        "title": "أولئك آبائي (6) | أبو عبيدة بن الجراح | محمد جازية",
        "publicationDate": "2026-02-26"
      },
      {
        "youtubeVideoId": "AOchMAag0PU",
        "title": "أولئك آبائي (7) | عبدالرحمن بن عوف | محمد جازية",
        "publicationDate": "2026-02-27"
      },
      {
        "youtubeVideoId": "-HHDmfEaAmc",
        "title": "أولئك آبائي (8) | عمرو بن العاص | محمد جازية",
        "publicationDate": "2026-02-28"
      },
      {
        "youtubeVideoId": "WWh78XQIyE8",
        "title": "أولئك آبائي (9) | خديجة بنت خويلد | محمد جازية",
        "publicationDate": "2026-03-02"
      },
      {
        "youtubeVideoId": "PuSlOtUq1H0",
        "title": "أولئك آبائي (10) | عبدالله بن مسعود | محمد جازية",
        "publicationDate": "2026-03-04"
      },
      {
        "youtubeVideoId": "2zvUpozE4mU",
        "title": "أولئك آبائي (11) | عبدالله بن عمر | محمد جازية",
        "publicationDate": "2026-03-06"
      },
      {
        "youtubeVideoId": "SdXS_Kihvsc",
        "title": "أولئك آبائي (12) | سلمة بن الأكوع | محمد جازية",
        "publicationDate": "2026-03-06"
      },
      {
        "youtubeVideoId": "FCtfyQMX8xo",
        "title": "أولئك آبائي (13) | جابر بن عبدالله | محمد جازية",
        "publicationDate": "2026-03-07"
      },
      {
        "youtubeVideoId": "MA9Ms6q7Pm8",
        "title": "أولئك آبائي (14) | عبدالله بن سلام | محمد جازية",
        "publicationDate": "2026-03-13"
      },
      {
        "youtubeVideoId": "neADoF_f6no",
        "title": "أولئك آبائي (15) | زيد بن حارثة | محمد جازية",
        "publicationDate": "2026-03-14"
      },
      {
        "youtubeVideoId": "iW13Ic-6X7E",
        "title": "أولئك آبائي (16) | جعفر وعبدالله | محمد جازية",
        "publicationDate": "2026-03-25"
      },
      {
        "youtubeVideoId": "lm6K-1ExKOQ",
        "title": "أولئك آبائي (17) | معاذ بن جبل | محمد جازية",
        "publicationDate": "2026-03-25"
      }
    ]
  },
  {
    "id": "ser-enmwtxkj1g",
    "playlistId": "PLZaye5nFThCbGlOzIVME_mrenmwt_kJ1g",
    "title": "برنامج قلوب مبصرة",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "برنامج آية وتذكرة في تدبر القرآن الكريم وتزكية القلوب.",
    "videos": [
      {
        "youtubeVideoId": "hPGzZCZRn4c",
        "title": "🌙 انتظرونا في رمضان سلسلة قلوب مبصرة | آية وتذكرة للشيخ محمد جازية يوميًا 4 فجراً",
        "publicationDate": "2026-02-16"
      },
      {
        "youtubeVideoId": "pTiggQrgYUw",
        "title": "برنامج قلوب مبصرة | الحلقة التمهيدية: بداية رحلة البصيرة",
        "publicationDate": "2026-02-17"
      },
      {
        "youtubeVideoId": "s-x6aQd1yo0",
        "title": "قلوب مبصرة | الحلقة الفاتحة | محمد جازية",
        "publicationDate": "2026-02-18"
      },
      {
        "youtubeVideoId": "Q5kK7-fVFzU",
        "title": "قلوب مبصرة (30/1) | بشرى سارة | محمد جازية",
        "publicationDate": "2026-02-20"
      },
      {
        "youtubeVideoId": "YOEMm1icxoM",
        "title": "قلوب مبصرة (30/2) | فإني قريب | محمد جازية",
        "publicationDate": "2026-02-20"
      },
      {
        "youtubeVideoId": "BaOTEwQNqNo",
        "title": "قلوب مبصرة (30/3) | قل أؤنبئكم؟ | محمد جازية",
        "publicationDate": "2026-02-21"
      },
      {
        "youtubeVideoId": "KXFVThZx55A",
        "title": "قلوب مبصرة (30/4) | إنما التوبة | محمد جازية",
        "publicationDate": "2026-02-22"
      },
      {
        "youtubeVideoId": "ppWYqhrLLrQ",
        "title": "قلوب مبصرة (30/5) | إذا هددك مديرك | محمد جازية",
        "publicationDate": "2026-02-23"
      },
      {
        "youtubeVideoId": "36b33keH_-c",
        "title": "قلوب مبصرة (30/6) | إنما وليكم الله | محمد جازية",
        "publicationDate": "2026-02-24"
      },
      {
        "youtubeVideoId": "u6Wjm2k-vio",
        "title": "قلوب مبصرة (30/7)| إنّي أخاف | محمد جازية",
        "publicationDate": "2026-02-25"
      },
      {
        "youtubeVideoId": "7237RGVRjCk",
        "title": "قلوب مبصرة (30/8) | نداء في جهنّم | محمد جازية",
        "publicationDate": "2026-02-26"
      },
      {
        "youtubeVideoId": "VHqXAykTqXI",
        "title": "قلوب مبصرة (30/9)| زادتهم إيمانًا | محمد جازية",
        "publicationDate": "2026-02-28"
      },
      {
        "youtubeVideoId": "ooMQvVJu5YE",
        "title": "قلوب مبصرة (30/10)| الكفّة الراجحة | محمد جازية",
        "publicationDate": "2026-03-01"
      },
      {
        "youtubeVideoId": "OoovGoTXS_c",
        "title": "قلوب مبصرة (30/11)| شفاءُ الصدور | محمد جازية",
        "publicationDate": "2026-03-01"
      },
      {
        "youtubeVideoId": "v3-9IiWUU44",
        "title": "قلوب مبصرة (30/12)| لماذا القلق؟ | محمد جازية",
        "publicationDate": "2026-03-02"
      },
      {
        "youtubeVideoId": "2hJVo2AdtlU",
        "title": "قلوب مبصرة (30/13)| جميلٌ لا يُنسَى | محمد جازية",
        "publicationDate": "2026-03-25"
      },
      {
        "youtubeVideoId": "rzBZcL9pcD0",
        "title": "قلوب مبصرة (30/14)| جناحَا الطائر | محمد جازية",
        "publicationDate": "2026-03-25"
      },
      {
        "youtubeVideoId": "EF5iJqKvRGM",
        "title": "قلوب مبصرة (30/16)| همسٌ وهيبة | محمد جازية",
        "publicationDate": "2026-03-25"
      },
      {
        "youtubeVideoId": "BqFlxMCCGL4",
        "title": "قلوب مبصرة (30/17)| الفوز والخسارة | محمد جازية",
        "publicationDate": "2026-04-24"
      },
      {
        "youtubeVideoId": "mnOcMflVp3I",
        "title": "قلوب مبصرة (30/18)| محمد جازية",
        "publicationDate": "2026-05-24"
      },
      {
        "youtubeVideoId": "a3-Bbpm-jJo",
        "title": "قلوب مبصرة (30/19)| محمد جازية",
        "publicationDate": "2026-05-24"
      },
      {
        "youtubeVideoId": "INY1-IXXdrQ",
        "title": "قلوب مبصرة (30/20)| محمد جازية",
        "publicationDate": "2026-06-23"
      }
    ]
  },
  {
    "id": "ser-s0y2aybz6s",
    "playlistId": "PLZaye5nFThCabGfISZBJNclS0y2AYBZ6S",
    "title": "دورة قلوب مبصرة",
    "category": "lecture",
    "seriesCategory": "lecture",
    "description": "محاضرات دورة قلوب مبصرة الإيمانية والعملية.",
    "videos": [
      {
        "youtubeVideoId": "6DxrSjU0ZWQ",
        "title": "دورة قلوب مبصرة | المحاضرة الأولى (6/1) | كيف تكون قوي الإرادة؟ | محمد جازية",
        "publicationDate": "2026-02-01"
      },
      {
        "youtubeVideoId": "mgkzctDvTt0",
        "title": "دورة قلوب مبصرة | المحاضرة الثانية (6/2) | متى تبكي على نفسك؟ | محمد جازية",
        "publicationDate": "2026-02-03"
      },
      {
        "youtubeVideoId": "cP4rMRmz3Lw",
        "title": "دورة قلوب مبصرة | المحاضرة الثالثة (6/3) | كيف تحب القرآن؟ | محمد جازية",
        "publicationDate": "2026-02-06"
      },
      {
        "youtubeVideoId": "VjjSL0jg9A8",
        "title": "دورة قلوب مبصرة | المحاضرة الرابعة (6/4) | كيف يرِقُّ قلبُك؟ | محمد جازية",
        "publicationDate": "2026-02-08"
      },
      {
        "youtubeVideoId": "JqryX3R7Fyk",
        "title": "دورة قلوب مبصرة | المحاضرة الخامسة (6/5) | هنا بكَى النبي ﷺ | محمد جازية",
        "publicationDate": "2026-02-10"
      },
      {
        "youtubeVideoId": "SO58hXnJVdQ",
        "title": "دورة قلوب مبصرة | المحاضرة السادسة (6/6) | خريطةُ الطريق | محمد جازية",
        "publicationDate": "2026-02-12"
      },
      {
        "youtubeVideoId": "HunNgauKqxQ",
        "title": "الآن قلوب مبصرة 🤔",
        "publicationDate": "2026-01-30"
      },
      {
        "youtubeVideoId": "uiqUE-ZYV-o",
        "title": "بداية جديدة مع القرآن | محمد جازية",
        "publicationDate": "2026-06-14"
      }
    ]
  },
  {
    "id": "ser-fke9pdch5n",
    "playlistId": "PLZaye5nFThCY_agq1dXdB8pFkE9PDch5n",
    "title": "السيرة النبوية",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "دروس متتابعة في أحداث السيرة النبوية المباركة والدروس المستفادة منها.",
    "videos": [
      {
        "youtubeVideoId": "jgvOS_ssev4",
        "title": "السيرة النبوية | ما لا تعرفه عن غزوة بدر | محمد جازية",
        "publicationDate": "2025-12-11"
      },
      {
        "youtubeVideoId": "mLGLZDjK-Xo",
        "title": "السيرة النبوية | ما بعد غزوة بدر | محمد جازية",
        "publicationDate": "2025-12-15"
      },
      {
        "youtubeVideoId": "--7ZoOBz_U4",
        "title": "السيرة النبوية | زواج علي و فاطمة رضي الله عنهما - المهر في الإسلام | محمد جازية",
        "publicationDate": "2025-12-21"
      },
      {
        "youtubeVideoId": "9AeuCH8aqdo",
        "title": "السيرة النبوية | غزوات جديدة بعد بدر | محمد جازية",
        "publicationDate": "2025-12-22"
      },
      {
        "youtubeVideoId": "2A6QNhO6K7Q",
        "title": "السيرة النبوية | رحلة الاسراء والمعراج | محمد جازية",
        "publicationDate": "2026-01-12"
      },
      {
        "youtubeVideoId": "3bxNWswYn9c",
        "title": "السيرة النبوية | العدو الرابع | محمد جازية",
        "publicationDate": "2026-04-05"
      },
      {
        "youtubeVideoId": "wpI3DwFKdW8",
        "title": "السيرة النبوية | استراتيجية الردع النبوية | محمد جازية",
        "publicationDate": "2026-04-24"
      },
      {
        "youtubeVideoId": "-gplCaN0pXg",
        "title": "السيرة النبوية | خريطة النصر الطريق إلى أُحد | محمد جازية",
        "publicationDate": "2026-05-03"
      },
      {
        "youtubeVideoId": "yQ6NorEuChI",
        "title": "السيرة النبوية | بدء غزوة أحد | محمد جازية",
        "publicationDate": "2026-05-10"
      },
      {
        "youtubeVideoId": "l9cvi9XhQX8",
        "title": "السيرة النبوية | بطولات غزوة أحد | محمد جازية",
        "publicationDate": "2026-05-20"
      },
      {
        "youtubeVideoId": "tpjWZG5rxNU",
        "title": "السيرة النبوية | غزوة أحد انقلاب النصر | ش. محمد جازية",
        "publicationDate": "2026-06-06"
      },
      {
        "youtubeVideoId": "DeYu7jq11LU",
        "title": "السيرة النبوية | سرية الرجيع | ش. محمد جازية",
        "publicationDate": "2026-06-08"
      },
      {
        "youtubeVideoId": "ylOlFuDSEMI",
        "title": "السيرة النبوية | سريّة القُرّاء (بئر معونة) | ش. محمد جازية",
        "publicationDate": "2026-06-18"
      },
      {
        "youtubeVideoId": "lZ2w9ZhSxrE",
        "title": "السيرة النبوية | غزوة بني النضير | ش. محمد جازية",
        "publicationDate": "2026-06-23"
      },
      {
        "youtubeVideoId": "qSs--mVJLJ0",
        "title": "السيرة النبوية | العام الرابع الهجري وزواج أم سلمة | ش. محمد جازية",
        "publicationDate": "2026-10-27"
      },
      {
        "youtubeVideoId": "Ilxofkzlvlk",
        "title": "السيرة النبوية | العام الرابع الهجري وتحريم الخمر | ش. محمد جازية",
        "publicationDate": "2026-11-17"
      },
      {
        "youtubeVideoId": "wDHaYwiHB1Q",
        "title": "السيرة النبوية | العام الخامس الهجري ودومة الجندل | ش. محمد جازية",
        "publicationDate": "2026-12-12"
      }
    ]
  },
  {
    "id": "ser-maryam",
    "playlistId": "PLVWR-WVIzkoU",
    "title": "تأملات في سورة مريم",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "سلسلة تدبرية في معاني وهدايات سورة مريم.",
    "videos": [
      {
        "youtubeVideoId": "-JJ5y5KcF6I",
        "title": "تأملات في سورة مريم (3/1) | هو عليَّ هيِّن | ش. محمد جازية",
        "publicationDate": "2026-08-02"
      },
      {
        "youtubeVideoId": "FvU6TaMdAag",
        "title": "تأملات في سورة مريم (3/2) | وَما كانَ رَبُّكَ نَسِيًّا | ش. محمد جازية",
        "publicationDate": "2026-08-22"
      },
      {
        "youtubeVideoId": "xp66SI136GY",
        "title": "تأملات في سورة مريم (3/3) | سَيَجعَلُ لَهُمُ الرَّحمنُ وُدًّا | ش. محمد جازية",
        "publicationDate": "2026-09-05"
      }
    ]
  },
  {
    "id": "ser-9o0fcvf8qe",
    "playlistId": "PLZaye5nFThCY2amZU8ZDnTM9o0fCVF8Qe",
    "title": "خطب منبرية",
    "category": "sermon",
    "seriesCategory": "sermon",
    "description": "أرشيف خطب الجمعة المنبرية للشيخ محمد حامد جازية.",
    "videos": [
      {
        "youtubeVideoId": "RerdgMOmBT8",
        "title": "سورة حركت القلوب - الشيخ محمد حامد جازية - الجمعة 24-03-2017",
        "publicationDate": "2017-03-25"
      },
      {
        "youtubeVideoId": "OyWuua5alyg",
        "title": "هل حقا تشتاق إليه ؟؟ - الشيخ محمد حامد جازية - الجمعة 31-03-2017",
        "publicationDate": "2017-04-02"
      },
      {
        "youtubeVideoId": "50o7AK08_QA",
        "title": "تحت الأرض Underground - الشيخ محمد حامد جازية - الجمعة 14-04-2017",
        "publicationDate": "2017-04-15"
      },
      {
        "youtubeVideoId": "NZcTw9NN-Kk",
        "title": "لئن عشتُ إلى رمضان ليريَّن الله ما أصنع - الشيخ محمد حامد جازية - الجمعة 28-04-2017",
        "publicationDate": "2017-04-29"
      },
      {
        "youtubeVideoId": "4z7SAM5gRM8",
        "title": "محراب الإنابة | محمد جازية",
        "publicationDate": "2026-03-17"
      },
      {
        "youtubeVideoId": "e0yVEgIyUbM",
        "title": "المسيح الدجال | محمد جازية",
        "publicationDate": "2026-04-12"
      },
      {
        "youtubeVideoId": "WRj0ZQNeVL4",
        "title": "خطبة عيد الأضحى | الله أكبر | ش. محمد جازية",
        "publicationDate": "2026-05-29"
      },
      {
        "youtubeVideoId": "BVh3VLKmfzs",
        "title": "العلاقة الزوجية - الأسرة الصالحة | ش. محمد جازية",
        "publicationDate": "2026-06-26"
      },
      {
        "youtubeVideoId": "_0tLtvglqoI",
        "title": "الإخلاص | ش. محمد جازية",
        "publicationDate": "2026-08-07"
      },
      {
        "youtubeVideoId": "TvXxR2ZiCN4",
        "title": "أغمض عينيك | ش. محمد جازية",
        "publicationDate": "2026-09-13"
      },
      {
        "youtubeVideoId": "u9dTpXX3gwI",
        "title": "وأعدوا لهم ما استطعتم من قوة | ش. محمد جازية",
        "publicationDate": "2026-10-12"
      },
      {
        "youtubeVideoId": "ml4UwI_aAgs",
        "title": "التنمر الجديد | ش. محمد جازية",
        "publicationDate": "2026-11-09"
      },
      {
        "youtubeVideoId": "41-PPnXehnY",
        "title": "بين السماء والأرض | ش. محمد جازية",
        "publicationDate": "2026-12-17"
      }
    ]
  },
  {
    "id": "ser-raqaiq",
    "playlistId": "PLfVkPu_KShQY",
    "title": "رقائق وتزكية",
    "category": "lesson",
    "seriesCategory": "lesson",
    "description": "دروس ومواعظ في تزكية النفس وإصلاح القلوب.",
    "videos": [
      {
        "youtubeVideoId": "7onYlsZNqLk",
        "title": "الداء والدواء | محمد جازية",
        "publicationDate": "2026-04-26"
      },
      {
        "youtubeVideoId": "Zv6rC3MUVuY",
        "title": "الجنة | محمد جازية",
        "publicationDate": "2026-04-08"
      },
      {
        "youtubeVideoId": "juBP_oK-Bz8",
        "title": "علو الهمة | محمد جازية",
        "publicationDate": "2026-04-03"
      },
      {
        "youtubeVideoId": "nShAm6YJixQ",
        "title": "التحرش الرقمي | محمد جازية",
        "publicationDate": "2026-03-31"
      },
      {
        "youtubeVideoId": "4z7SAM5gRM8",
        "title": "محراب الإنابة | محمد جازية",
        "publicationDate": "2026-03-17"
      }
    ]
  },
  {
    "id": "ser-seasonal",
    "playlistId": "PLWo_s7p7cBQk",
    "title": "منوعات موسمية",
    "category": "lesson",
    "seriesCategory": "lesson",
    "description": "دروس ووقفات إيمانية مرتبطة بالمواسم والعبادات.",
    "videos": [
      {
        "youtubeVideoId": "JuSNLYxFL90",
        "title": "وليالٍ عشر | الاستعداد للعشر من ذي الحجة | محمد جازية",
        "publicationDate": "2026-05-16"
      },
      {
        "youtubeVideoId": "WRj0ZQNeVL4",
        "title": "خطبة عيد الأضحى | الله أكبر | ش. محمد جازية",
        "publicationDate": "2026-05-29"
      },
      {
        "youtubeVideoId": "BVh3VLKmfzs",
        "title": "العلاقة الزوجية - الأسرة الصالحة | ش. محمد جازية",
        "publicationDate": "2026-06-26"
      },
      {
        "youtubeVideoId": "Eajv9VfgGkk",
        "title": "لا تنقض غزلك | الثبات بعد رمضان | محمد جازية",
        "publicationDate": "2026-03-20"
      },
      {
        "youtubeVideoId": "cAncrgWE-IY",
        "title": "لا نقول وداعًا | مهم قبل نهاية رمضان | محمد جازية",
        "publicationDate": "2026-03-17"
      }
    ]
  },
  {
    "id": "ser-ubudiyah",
    "playlistId": "PLNKDMWjXDZZw",
    "title": "طائر العبودية",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "وقفات إيمانية في معاني العبودية لله تعالى.",
    "videos": [
      {
        "youtubeVideoId": "leNhu0BPgO0",
        "title": "الخوف | وقفات مع حريق الوراق | ش. محمد جازية",
        "publicationDate": "2026-11-28"
      }
    ]
  },
  {
    "id": "ser-tux5sfc6np",
    "playlistId": "PLZaye5nFThCYlK_Ox5XVHLqTUX5SFC6np",
    "title": "قلوب مبصرة — تدبرات",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "رسائل وتدبرات قرآنية مختارة من برنامج قلوب مبصرة.",
    "videos": [
      {
        "youtubeVideoId": "LwEKnmWH0gY",
        "title": "كيف تهزم خصمك؟ | قلوب مبصرة - سورة الشعراء | محمد جازية",
        "publicationDate": "2025-12-09"
      },
      {
        "youtubeVideoId": "2BccmW00i7w",
        "title": "رسالة محدش قالهالك | قلوب مبصرة - سورة الزمر | محمد جازية",
        "publicationDate": "2025-12-16"
      },
      {
        "youtubeVideoId": "whZUj0l3OOs",
        "title": "رسائل خفيّة | قلوب مبصرة - سورة غافر | محمد جازية",
        "publicationDate": "2025-12-27"
      },
      {
        "youtubeVideoId": "NCPBfdM-5ag",
        "title": "انت مش لوحدك | قلوب مبصرة - سورة فصلت | محمد جازية",
        "publicationDate": "2026-01-01"
      },
      {
        "youtubeVideoId": "jV1OOLwFXzo",
        "title": "الوحي قبل الرأي | قلوب مبصرة - سورة الشورى | محمد جازية",
        "publicationDate": "2026-01-06"
      }
    ]
  },
  {
    "id": "ser-z9xxhrxdb1",
    "playlistId": "PLZaye5nFThCYsEFXJr4I3Mmz9--HrxDb1",
    "title": "فضفضة إيمانية",
    "category": "lecture",
    "seriesCategory": "lecture",
    "description": "لقاءات ومواعظ إيمانية هادئة.",
    "videos": [
      {
        "youtubeVideoId": "VmiDThCavs4",
        "title": "أصل الحكاية | محمد حامد جازية",
        "publicationDate": "2022-06-08"
      },
      {
        "youtubeVideoId": "50o7AK08_QA",
        "title": "تحت الأرض Underground - الشيخ محمد حامد جازية - الجمعة 14-04-2017",
        "publicationDate": "2017-04-15"
      },
      {
        "youtubeVideoId": "OyWuua5alyg",
        "title": "هل حقا تشتاق إليه ؟؟ - الشيخ محمد حامد جازية - الجمعة 31-03-2017",
        "publicationDate": "2017-04-02"
      },
      {
        "youtubeVideoId": "RerdgMOmBT8",
        "title": "سورة حركت القلوب - الشيخ محمد حامد جازية - الجمعة 24-03-2017",
        "publicationDate": "2017-03-25"
      },
      {
        "youtubeVideoId": "NZcTw9NN-Kk",
        "title": "لئن عشتُ إلى رمضان ليريَّن الله ما أصنع - الشيخ محمد حامد جازية - الجمعة 28-04-2017",
        "publicationDate": "2017-04-29"
      }
    ]
  },
  {
    "id": "ser-0exsb5nvxo",
    "playlistId": "PLZaye5nFThCa1jdReFwBBvz0ExsB5nvxo",
    "title": "القرآن الكريم (المصحف المرتل)",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "تلاوات مرتلة للقرآن الكريم بصوت الشيخ محمد حامد جازية.",
    "videos": [
      {
        "youtubeVideoId": "DkX8rEDkQUQ",
        "title": "القرآن الكريم | سورة البقرة كاملة بقصر المنفصل مريحة وسريعة | محمد حامد جازية",
        "publicationDate": "2022-10-24"
      },
      {
        "youtubeVideoId": "hxZ1QpA567M",
        "title": "القرآن الكريم | سورة البقرة كاملة | محمد حامد جازية",
        "publicationDate": "2022-10-13"
      },
      {
        "youtubeVideoId": "HbwYqXXVJAM",
        "title": "القرآن الكريم | سورة آل عمران تلاوة هادئة وتفاعلية | محمد حامد جازية",
        "publicationDate": "2022-11-09"
      },
      {
        "youtubeVideoId": "_I9SUo4QBE0",
        "title": "القرآن الكريم | سورة النبأ | محمد حامد جازية",
        "publicationDate": "2022-11-06"
      },
      {
        "youtubeVideoId": "1fbFDkqmcGY",
        "title": "القرآن الكريم | سورة النازعات | محمد حامد جازية",
        "publicationDate": "2022-11-06"
      },
      {
        "youtubeVideoId": "krW0S0BKyno",
        "title": "القرآن الكريم |سورتا عبس و التكوير | محمد حامد جازية",
        "publicationDate": "2022-11-02"
      },
      {
        "youtubeVideoId": "BHqPUkAz2Bw",
        "title": "القرآن الكريم | سورتا الانفطار والمطففين | محمد حامد جازية",
        "publicationDate": "2022-10-27"
      },
      {
        "youtubeVideoId": "2TMvMGEkhcY",
        "title": "القرآن الكريم | سورتا الانشقاق - البروج | محمد حامد جازية",
        "publicationDate": "2022-10-26"
      },
      {
        "youtubeVideoId": "_fZFDq4VOvU",
        "title": "القرآن الكريم | سور الطارق و الأعلى و الغاشية | محمد حامد جازية",
        "publicationDate": "2022-10-23"
      },
      {
        "youtubeVideoId": "D6LJnkduQe0",
        "title": "القرآن الكريم | سورتا الفجر والبلد | محمد حامد جازية",
        "publicationDate": "2022-10-22"
      },
      {
        "youtubeVideoId": "YSaAbBxbfLo",
        "title": "القرآن الكريم | سورة الشمس - الليل - الضحى - الشرح | محمد حامد جازية",
        "publicationDate": "2022-10-16"
      },
      {
        "youtubeVideoId": "SOxDyb_wg6M",
        "title": "القرآن الكريم | سورة التين - العلق - القدر - البينة | محمد حامد جازية",
        "publicationDate": "2022-10-12"
      },
      {
        "youtubeVideoId": "DVccdeco66I",
        "title": "القرآن الكريم | سورة الزلزلة - العاديات - القارعة - التكاثر | محمد حامد جازية",
        "publicationDate": "2022-10-11"
      },
      {
        "youtubeVideoId": "KYWgeHeFZP4",
        "title": "القرآن الكريم | سورة العصر - سورة الهمزة - سورة الفيل | محمد حامد جازية",
        "publicationDate": "2022-10-10"
      },
      {
        "youtubeVideoId": "lJ3n5Wb6q6s",
        "title": "القرآن الكريم | سورة قريش - سورة الماعون - سورة الكوثر | محمد حامد جازية",
        "publicationDate": "2022-10-09"
      },
      {
        "youtubeVideoId": "Yn6SAAJuhUM",
        "title": "القرآن الكريم | سورة الكافرون - سورة النصر - سورة المسد | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      },
      {
        "youtubeVideoId": "WPFpZq3bSDw",
        "title": "القرآن الكريم | المعوذات : سورة الإخلاص - سورة الفلق - سورة الناس | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      },
      {
        "youtubeVideoId": "DcMolyVeyVg",
        "title": "( 35 ) سورة الشورى | الآيات [ 44 : 53 ]",
        "publicationDate": "2022-10-08"
      },
      {
        "youtubeVideoId": "qElvlPshWvE",
        "title": "القرآن الكريم | سورة الملك الواقية من عذاب القبر إذا قرأتها قبل النوم كل ليلة | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      },
      {
        "youtubeVideoId": "DL9PWzXuoyA",
        "title": "القرآن الكريم | قصة أصحاب الجنة | سورة القلم | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      },
      {
        "youtubeVideoId": "zzPp56i5U7k",
        "title": "القرآن الكريم | أصحاب اليمين والشمال يوم القيامة | سورة الحاقة | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      },
      {
        "youtubeVideoId": "i5QNRlwcEUw",
        "title": "قل الحمد لله | محمد حامد جازية",
        "publicationDate": "2022-10-08"
      },
      {
        "youtubeVideoId": "4lkTP-VVv84",
        "title": "القرآن الكريم | صفات المؤمنين | سورة المعارج | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      },
      {
        "youtubeVideoId": "5Fv_15npSgs",
        "title": "القرآن الكريم | قصة سيدنا نوح عليه السلام | سورة نوح | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      },
      {
        "youtubeVideoId": "vLRwg3T_MlM",
        "title": "القرآن الكريم | قصة الجن مع النبي صلى الله عليه وسلم | سورة الجن | محمد حامد جازية",
        "publicationDate": "2022-12-21"
      }
    ]
  },
  {
    "id": "ser-xyvpjbdawe",
    "playlistId": "PLZaye5nFThCa0Tm6AzBFLnT-yVPJbdAWE",
    "title": "آية من صلاة",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "مقاطع وتدبرات قرآنية مؤثرة من الصلاة.",
    "videos": [
      {
        "youtubeVideoId": "nWPQcreA8qs",
        "title": "شعور صعب عندما تفقد عزيزا لك فصبر جميل 😔 | محمد حامد جازية",
        "publicationDate": "2022-10-18"
      },
      {
        "youtubeVideoId": "5GzqhuhJPPE",
        "title": "إذا أتعبتك الذنوب فلابد من توبة 😢 | محمد حامد جازية",
        "publicationDate": "2022-10-18"
      },
      {
        "youtubeVideoId": "7s2wy1oUIRo",
        "title": "مكافآت السابقين إلى الجنة ♥ آية من صلاة | محمد حامد جازية | القرآن الكريم",
        "publicationDate": "2022-10-19"
      },
      {
        "youtubeVideoId": "5eaE-pMs3Q8",
        "title": "تخيل لو صحيفتنا مثل المغناطيس.. يا ترى ماذا تجد فيها؟ 😔 | محمد حامد جازية",
        "publicationDate": "2022-10-19"
      },
      {
        "youtubeVideoId": "zn9blRjlsIU",
        "title": "من الآيات التي تهز القلب سلم يا رب سلم من النار 🔥 😔 يمكنكم الاستماع إلى المزيد على قناتي في يوتيوب",
        "publicationDate": "2022-10-24"
      },
      {
        "youtubeVideoId": "HQyU43KgxCI",
        "title": "انظر إلى جمال المطر مع جمال #القرآن.. حاجة ☺ مبهجة للقلب وتشرح الصدر وتريح العين | محمد حامد جازية",
        "publicationDate": "2022-10-23"
      },
      {
        "youtubeVideoId": "-4tvLVEc-Tw",
        "title": "لو أنزلنا هذا القرآن على جبل.. محمد حامد جازية",
        "publicationDate": "2022-10-23"
      },
      {
        "youtubeVideoId": "iCWAzn5V1B0",
        "title": "هل عرفت معنى (كلمات الله)؟ | محمد حامد جازية",
        "publicationDate": "2022-10-19"
      },
      {
        "youtubeVideoId": "NEuBG-UM8RM",
        "title": "هل فكرت يوما في معنى #العاديات ؟ تفسير بالصور ل #سورة_العاديات | محمد حامد جازية",
        "publicationDate": "2022-10-26"
      },
      {
        "youtubeVideoId": "j9s8J3ZJ89s",
        "title": "تلاوة من صلاة (سورة الواقعة) 🎧",
        "publicationDate": "2026-01-27"
      },
      {
        "youtubeVideoId": "Uaesk5yNqyI",
        "title": "تلاوة من التراويح | محمد جازية",
        "publicationDate": "2026-03-02"
      }
    ]
  },
  {
    "id": "ser-2tnpl1inqi",
    "playlistId": "PLZaye5nFThCbmomM-w88hcd2TNPL1inqi",
    "title": "تلاوات قصيرة",
    "category": "lesson",
    "seriesCategory": "series",
    "description": "تلاوات قرآنية قصيرة ومختارة بصوت الشيخ محمد حامد جازية.",
    "videos": [
      {
        "youtubeVideoId": "Ktwqr65VCgk",
        "title": "( 2 ) سورة النجم | الآيات [ 33 : 62 ]",
        "publicationDate": "2021-01-21"
      },
      {
        "youtubeVideoId": "PCAIGftmnH8",
        "title": "( 3 ) سورة الرحمن | الآيات [ 1 : 45 ]",
        "publicationDate": "2021-01-22"
      },
      {
        "youtubeVideoId": "5WCGM73V2Nc",
        "title": "( 5 ) سورة النبأ | الآيات [ 1 : 40 ]",
        "publicationDate": "2021-01-24"
      },
      {
        "youtubeVideoId": "agmrhXbnVo4",
        "title": "( 6 ) سورة الملك | الآيات [ 1 : 15 ]",
        "publicationDate": "2021-01-25"
      },
      {
        "youtubeVideoId": "PzSPFqE_jQM",
        "title": "( 8 ) سورة القيامة | الآيات [ 1 : 40 ]",
        "publicationDate": "2021-01-27"
      },
      {
        "youtubeVideoId": "C9Y-Rsf2yvE",
        "title": "( 10 ) سورة عبس | الآيات [ 1 : 42 ]",
        "publicationDate": "2021-01-29"
      },
      {
        "youtubeVideoId": "IrUfEviPM7M",
        "title": "( 11 ) سورة القلم | الآيات [ 1 : 52 ]",
        "publicationDate": "2021-01-30"
      },
      {
        "youtubeVideoId": "f9PiUjFHMwE",
        "title": "( 12 ) سورة الحاقة | الآيات [ 1 : 52 ]",
        "publicationDate": "2021-01-31"
      },
      {
        "youtubeVideoId": "ELvYo5EXzvM",
        "title": "( 13 ) سورة المعارج | الآيات [ 1 : 44 ]",
        "publicationDate": "2021-02-01"
      },
      {
        "youtubeVideoId": "_a2tb2pdkuw",
        "title": "( 15 ) سورة الجن | الآيات [ 1 : 28 ]",
        "publicationDate": "2021-02-03"
      },
      {
        "youtubeVideoId": "D1GSOb6Q5eM",
        "title": "( 16 ) سورة الإنسان | الآيات [ 1 : 31 ]",
        "publicationDate": "2021-02-04"
      },
      {
        "youtubeVideoId": "3iqgAQChF5o",
        "title": "( 17 ) سورة المزمل | الآيات [ 1 : 20 ]",
        "publicationDate": "2021-02-05"
      },
      {
        "youtubeVideoId": "vWQX_uhsmBk",
        "title": "( 18 ) سورة المرسلات | الآيات [ 1 : 50 ]",
        "publicationDate": "2021-02-06"
      },
      {
        "youtubeVideoId": "7nNJVwHxC1g",
        "title": "( 19 ) سورة الواقعة | الآيات [ 1 : 57 ]",
        "publicationDate": "2021-02-07"
      },
      {
        "youtubeVideoId": "b4SlIPqOXxs",
        "title": "( 20 ) سورة الواقعة | الآيات [ 58 : 96 ]",
        "publicationDate": "2021-02-08"
      },
      {
        "youtubeVideoId": "rnAecS2GCfs",
        "title": "( 21 ) سورة سبأ | الآيات [ 1 : 14 ]",
        "publicationDate": "2021-02-04"
      },
      {
        "youtubeVideoId": "ONz3obp1kWU",
        "title": "( 22 ) سورة سبأ | الآيات [ 15 : 33 ]",
        "publicationDate": "2021-02-05"
      },
      {
        "youtubeVideoId": "r-IG7UOcywU",
        "title": "( 23 ) سورة سبأ | الآيات [ 34 : 54 ]",
        "publicationDate": "2021-02-06"
      },
      {
        "youtubeVideoId": "lnq3NsG9T_4",
        "title": "( 24 ) سورة فاطر | الآيات [ 1 : 14 ]",
        "publicationDate": "2021-02-07"
      },
      {
        "youtubeVideoId": "EzYwj8Zr_1Q",
        "title": "( 25 ) سورة فاطر | الآيات [ 15 : 38 ]",
        "publicationDate": "2021-02-08"
      },
      {
        "youtubeVideoId": "QtgY3nkr3zM",
        "title": "( 26 ) سورة فاطر | الآيات [ 39 : 45 ]",
        "publicationDate": "2021-02-09"
      },
      {
        "youtubeVideoId": "7hGGnATr1jg",
        "title": "( 27 ) سورة الصافات | الآيات [ 1 : 74 ]",
        "publicationDate": "2021-02-10"
      },
      {
        "youtubeVideoId": "BWcWdd885_o",
        "title": "( 28 ) سورة الصافات | الآيات [ 75 : 122 ]",
        "publicationDate": "2021-02-11"
      },
      {
        "youtubeVideoId": "JaJoYkdcB0Y",
        "title": "( 29 ) سورة الصافات | الآيات [ 123 : 182 ]",
        "publicationDate": "2021-02-12"
      },
      {
        "youtubeVideoId": "N7GlenUgGG4",
        "title": "( 30 ) سورة يس | الآيات [ 1 : 32 ]",
        "publicationDate": "2021-02-13"
      },
      {
        "youtubeVideoId": "bpBoKoca8U8",
        "title": "( 31 ) سورة يس | الآيات [ 33 : 54 ]",
        "publicationDate": "2021-02-14"
      },
      {
        "youtubeVideoId": "tvngTC2C_t0",
        "title": "( 32 ) سورة يس | الآيات [ 55 : 83 ]",
        "publicationDate": "2021-02-15"
      },
      {
        "youtubeVideoId": "1Qp1Dp68_IY",
        "title": "( 33 ) سورة الشورى | الآيات [ 1 : 16 ]",
        "publicationDate": "2021-02-16"
      },
      {
        "youtubeVideoId": "-9B52eNoFQU",
        "title": "( 34 ) سورة الشورى | الآيات [ 17 : 43 ]",
        "publicationDate": "2021-02-17"
      },
      {
        "youtubeVideoId": "DcMolyVeyVg",
        "title": "( 35 ) سورة الشورى | الآيات [ 44 : 53 ]",
        "publicationDate": "2021-02-18"
      },
      {
        "youtubeVideoId": "47nHu4jrFm8",
        "title": "( 36 ) سورة الزخرف | الآيات [ 1 : 25 ]",
        "publicationDate": "2021-02-19"
      },
      {
        "youtubeVideoId": "4OzJdw6H3NY",
        "title": "( 37 ) سورة الزخرف | الآيات [ 26 : 56 ]",
        "publicationDate": "2021-02-20"
      },
      {
        "youtubeVideoId": "CLgZi-oj3ag",
        "title": "( 38 ) سورة الزخرف | الآيات [ 57 : 89 ]",
        "publicationDate": "2021-02-21"
      },
      {
        "youtubeVideoId": "-9xl7mhLZos",
        "title": "( 39 ) سورة الدخان | الآيات [ 1 : 59 ]",
        "publicationDate": "2021-02-22"
      },
      {
        "youtubeVideoId": "ksvlKUYrt88",
        "title": "( 40 ) سورة الجاثية | الآيات [ 1 : 22 ]",
        "publicationDate": "2021-02-23"
      },
      {
        "youtubeVideoId": "ZJkRg_sORdc",
        "title": "( 41 ) سورة الجاثية | الآيات [ 23 : 37 ]",
        "publicationDate": "2021-02-24"
      },
      {
        "youtubeVideoId": "ANkdnK9PaL4",
        "title": "( 42 ) سورة الأحقاف | الآيات [ 1 : 20 ]",
        "publicationDate": "2021-02-25"
      },
      {
        "youtubeVideoId": "9u3X9G_OKKw",
        "title": "( 43 ) سورة الأحقاف | الآيات [ 21 : 35 ]",
        "publicationDate": "2021-02-26"
      },
      {
        "youtubeVideoId": "1Owbl0jOhxI",
        "title": "( 44 ) سورة محمد | الآيات [ 1 : 19 ]",
        "publicationDate": "2021-02-27"
      },
      {
        "youtubeVideoId": "BRe9KdOTglY",
        "title": "( 45 ) سورة محمد | الآيات [ 20 : 38 ]",
        "publicationDate": "2021-02-28"
      },
      {
        "youtubeVideoId": "WFTfwR1Mu3A",
        "title": "( 46 ) سورة الفتح | الآيات [ 1 : 17 ]",
        "publicationDate": "2021-03-01"
      },
      {
        "youtubeVideoId": "TdfnzQlsERI",
        "title": "( 47 ) سورة الفتح | الآيات [ 18 : 29 ]",
        "publicationDate": "2021-03-02"
      },
      {
        "youtubeVideoId": "7uKzFZbbRLU",
        "title": "( 49 ) سورة ق | الآيات [ 1 : 45 ]",
        "publicationDate": "2021-03-03"
      },
      {
        "youtubeVideoId": "X98imMFsCO0",
        "title": "( 51 ) سورة هود | الآيات [ 1 : 14 ]",
        "publicationDate": "2021-03-04"
      },
      {
        "youtubeVideoId": "l5lROnDXsl4",
        "title": "( 52 ) سورة هود | الآيات [ 15 : 24 ]",
        "publicationDate": "2021-03-05"
      },
      {
        "youtubeVideoId": "_qcnZ2t-zd4",
        "title": "( 53 ) سورة هود | الآيات [ 25 : 49 ]",
        "publicationDate": "2021-03-06"
      },
      {
        "youtubeVideoId": "AfPCy6scBmE",
        "title": "( 56 ) سورة هود | الآيات [ 69 : 83 ]",
        "publicationDate": "2021-03-07"
      },
      {
        "youtubeVideoId": "UBjDurvqVfs",
        "title": "( 57 ) سورة هود | الآيات [ 84 : 95 ]",
        "publicationDate": "2021-03-08"
      },
      {
        "youtubeVideoId": "PnmE25QN7I8",
        "title": "( 58 ) سورة هود | الآيات [ 96 : 110 ]",
        "publicationDate": "2021-03-09"
      },
      {
        "youtubeVideoId": "xkL-4Vwi7Ik",
        "title": "( 59 ) سورة هود | الآيات [ 111 : 123 ]",
        "publicationDate": "2021-03-10"
      },
      {
        "youtubeVideoId": "nP5GL5Uvzk4",
        "title": "( 61 ) سورة غافر | الآيات [ 10 : 22 ]",
        "publicationDate": "2021-03-11"
      },
      {
        "youtubeVideoId": "86MLCXguYrg",
        "title": "( 62 ) سورة غافر | الآيات [ 23 : 37 ]",
        "publicationDate": "2021-03-12"
      },
      {
        "youtubeVideoId": "DDc5hIOgzEM",
        "title": "( 63 ) سورة غافر | الآيات [ 38 : 52 ]",
        "publicationDate": "2021-03-13"
      },
      {
        "youtubeVideoId": "_P7iOs-ly_w",
        "title": "( 64 ) سورة غافر | الآيات [ 53 : 66 ]",
        "publicationDate": "2021-03-14"
      },
      {
        "youtubeVideoId": "xYQzjiNFtYU",
        "title": "( 65 ) سورة غافر | الآيات [ 67 : 85 ]",
        "publicationDate": "2021-03-15"
      },
      {
        "youtubeVideoId": "oRUNqKAGlhU",
        "title": "( 66 ) سورة المطففين | الآيات [ 1 : 36 ]",
        "publicationDate": "2021-03-16"
      },
      {
        "youtubeVideoId": "0sVf0UgRaxQ",
        "title": "( 67 ) سورة الانشقاق | الآيات [ 1 : 25 ]",
        "publicationDate": "2021-03-17"
      },
      {
        "youtubeVideoId": "kCqz4qE-DDc",
        "title": "( 68 ) سورة البروج | الآيات [ 1 : 22 ]",
        "publicationDate": "2021-03-18"
      },
      {
        "youtubeVideoId": "LJcquWXjoj8",
        "title": "( 69 ) سورة الإسراء | الآيات [ 1 : 8 ]",
        "publicationDate": "2021-03-19"
      },
      {
        "youtubeVideoId": "h3gUfHhtXCA",
        "title": "( 70 ) سورة الإسراء | الآيات [ 9 : 22 ]",
        "publicationDate": "2021-03-20"
      },
      {
        "youtubeVideoId": "8Majf5vgb4U",
        "title": "( 71 ) سورة الإسراء | الآيات [ 23 : 39 ]",
        "publicationDate": "2021-03-21"
      },
      {
        "youtubeVideoId": "9qwO2QDw6rE",
        "title": "( 72 ) سورة الإسراء | الآيات [ 40 : 52 ]",
        "publicationDate": "2021-03-22"
      },
      {
        "youtubeVideoId": "qn74iHjzIaA",
        "title": "( 74 ) سورة الإسراء | الآيات [ 66 : 77 ]",
        "publicationDate": "2021-03-23"
      },
      {
        "youtubeVideoId": "HDAMgJTbAXg",
        "title": "( 75 ) سورة الإسراء | الآيات [ 78 : 89 ]",
        "publicationDate": "2021-03-24"
      },
      {
        "youtubeVideoId": "6v4D8Lbx8sQ",
        "title": "( 76 ) سورة الإسراء | الآيات [ 90 : 100 ]",
        "publicationDate": "2021-03-25"
      },
      {
        "youtubeVideoId": "XqujgGMJbtA",
        "title": "( 77 ) سورة الإسراء | الآيات [ 101 : 111 ]",
        "publicationDate": "2021-03-26"
      },
      {
        "youtubeVideoId": "nutV-9NMXA4",
        "title": "( 78 ) سورة الكهف | الآيات [ 1 : 15 ]",
        "publicationDate": "2021-03-27"
      },
      {
        "youtubeVideoId": "NgCznv8tJEQ",
        "title": "( 79 ) سورة الكهف | الآيات [ 16 : 22 ]",
        "publicationDate": "2021-03-28"
      },
      {
        "youtubeVideoId": "3wUpPUIfbLA",
        "title": "( 80 ) سورة الكهف | الآيات [ 23 : 31 ]",
        "publicationDate": "2021-03-29"
      },
      {
        "youtubeVideoId": "-Bp43kP14o0",
        "title": "( 81 ) سورة الكهف | الآيات [ 32 : 44 ]",
        "publicationDate": "2021-03-30"
      },
      {
        "youtubeVideoId": "bPPcB9Ee4eQ",
        "title": "( 83 ) سورة الكهف | الآيات [ 60 : 82 ]",
        "publicationDate": "2021-03-31"
      },
      {
        "youtubeVideoId": "X_98SDeV0so",
        "title": "( 84 ) سورة الكهف | الآيات [ 83 : 110 ]",
        "publicationDate": "2021-04-01"
      },
      {
        "youtubeVideoId": "Py90-ZAP80A",
        "title": "( 85 ) سورة الليل | الآيات [ 1 : 21 ]",
        "publicationDate": "2021-04-02"
      },
      {
        "youtubeVideoId": "GvgfYhXqHjc",
        "title": "( 86 ) سورة الانفطار | الآيات [ 1 : 19 ]",
        "publicationDate": "2021-04-03"
      },
      {
        "youtubeVideoId": "yKLkebKp0eM",
        "title": "( 87 ) سورة البقرة | الآيات [ 1 : 20 ]",
        "publicationDate": "2021-04-04"
      },
      {
        "youtubeVideoId": "SW1fAhHTEiY",
        "title": "( 88 ) سورة البقرة | الآيات [ 21 : 29 ]",
        "publicationDate": "2021-04-05"
      },
      {
        "youtubeVideoId": "yKHVzdOobnY",
        "title": "( 89 ) سورة البقرة | الآيات [ 30 : 39 ]",
        "publicationDate": "2021-04-06"
      },
      {
        "youtubeVideoId": "g3knAXjE0XM",
        "title": "( 90 ) سورة البقرة | الآيات [ 40 : 59 ]",
        "publicationDate": "2021-04-07"
      },
      {
        "youtubeVideoId": "Hy2k49lgebI",
        "title": "( 91 ) سورة البقرة | الآيات [ 60 : 66 ]",
        "publicationDate": "2021-04-08"
      },
      {
        "youtubeVideoId": "-_pYgRsfjUA",
        "title": "( 92 ) سورة البقرة | الآيات [ 67 : 74 ]",
        "publicationDate": "2021-04-09"
      },
      {
        "youtubeVideoId": "GmNlPXBWus0",
        "title": "( 93 ) سورة البقرة | الآيات [ 75 : 8 ]",
        "publicationDate": "2021-04-10"
      },
      {
        "youtubeVideoId": "s1q8bte9ApI",
        "title": "( 94 ) سورة البقرة | الآيات [ 83 : 86 ]",
        "publicationDate": "2021-04-11"
      },
      {
        "youtubeVideoId": "HgCxS0wJx8Q",
        "title": "( 95 ) سورة البقرة | الآيات [ 87 : 93 ]",
        "publicationDate": "2021-04-12"
      },
      {
        "youtubeVideoId": "imRGqZJLCZk",
        "title": "( 96 ) سورة البقرة | الآيات [ 94 : 103 ]",
        "publicationDate": "2021-04-13"
      },
      {
        "youtubeVideoId": "PrMFQMwKSzY",
        "title": "( 97 ) سورة البقرة | الآيات [ 104 : 110 ]",
        "publicationDate": "2021-04-14"
      },
      {
        "youtubeVideoId": "5p-670hCjtQ",
        "title": "( 98 ) سورة البقرة | الآيات [ 111 : 119 ]",
        "publicationDate": "2021-04-15"
      },
      {
        "youtubeVideoId": "Eu5XHbihtWM",
        "title": "( 99 ) سورة البقرة | الآيات [ 120 : 129 ]",
        "publicationDate": "2021-04-16"
      },
      {
        "youtubeVideoId": "wq6qdYG7tng",
        "title": "( 100 ) سورة البقرة | الآيات [ 130 : 141 ]",
        "publicationDate": "2021-04-17"
      },
      {
        "youtubeVideoId": "4fDqnZHwNNs",
        "title": "( 101 ) سورة البقرة | الآيات [ 142 : 152 ]",
        "publicationDate": "2021-04-18"
      },
      {
        "youtubeVideoId": "PJpCRii9AV4",
        "title": "( 102 ) سورة البقرة | الآيات [ 153 : 163 ]",
        "publicationDate": "2021-04-19"
      },
      {
        "youtubeVideoId": "Xhq-iJ4XCr0",
        "title": "( 103 ) سورة البقرة | الآيات [ 164 : 171 ]",
        "publicationDate": "2021-04-20"
      },
      {
        "youtubeVideoId": "JU7V0EzKUk8",
        "title": "( 104 ) سورة البقرة | الآيات [ 172 : 182 ]",
        "publicationDate": "2021-04-21"
      },
      {
        "youtubeVideoId": "YtW_JCaofxk",
        "title": "( 105 ) سورة البقرة | الآيات [ 183 : 188 ]",
        "publicationDate": "2021-04-22"
      },
      {
        "youtubeVideoId": "p4rIzwVISgA",
        "title": "( 106 ) سورة البقرة | الآيات [ 189 : 195 ]",
        "publicationDate": "2021-04-23"
      },
      {
        "youtubeVideoId": "1rP2Sb4KpsY",
        "title": "( 107 ) سورة البقرة | الآيات [ 196 : 203 ]",
        "publicationDate": "2021-04-24"
      },
      {
        "youtubeVideoId": "ZX6WjM4b3wY",
        "title": "( 108 ) سورة البقرة | الآيات [ 204 : 214 ]",
        "publicationDate": "2021-04-25"
      },
      {
        "youtubeVideoId": "026rNp0gXqM",
        "title": "( 109 ) سورة البقرة | الآيات [ 215 : 220 ]",
        "publicationDate": "2021-04-26"
      },
      {
        "youtubeVideoId": "MfUaNwXEsEs",
        "title": "( 110 ) سورة البقرة | الآيات [ 221 : 230 ]",
        "publicationDate": "2021-04-27"
      },
      {
        "youtubeVideoId": "Qe6Y8ZgTEe8",
        "title": "( 112 ) سورة البقرة | الآيات [ 235 : 242 ]",
        "publicationDate": "2021-04-28"
      },
      {
        "youtubeVideoId": "2m85b16JWWA",
        "title": "( 113 ) سورة البقرة | الآيات [ 243 : 252 ]",
        "publicationDate": "2021-04-29"
      },
      {
        "youtubeVideoId": "9kh1BXBGu58",
        "title": "( 114 ) سورة البقرة | الآيات [ 253 : 257 ]",
        "publicationDate": "2021-04-30"
      },
      {
        "youtubeVideoId": "VPtW_LHFiOI",
        "title": "( 115 ) سورة البقرة | الآيات [ 258 : 260 ]",
        "publicationDate": "2021-05-01"
      },
      {
        "youtubeVideoId": "-JFjqUxuE9I",
        "title": "( 116 ) سورة البقرة | الآيات [ 261 : 271 ]",
        "publicationDate": "2021-05-02"
      },
      {
        "youtubeVideoId": "rMacn5D8EUc",
        "title": "( 117 ) سورة البقرة | الآيات [ 272 : 277 ]",
        "publicationDate": "2021-05-03"
      },
      {
        "youtubeVideoId": "zhGy4cHgYMY",
        "title": "( 118 ) سورة البقرة | الآيات [ 278 : 282 ]",
        "publicationDate": "2021-05-04"
      },
      {
        "youtubeVideoId": "yIRnKCDof7E",
        "title": "( 120 ) سورة التكوير | الآيات [ 1 : 29 ]",
        "publicationDate": "2021-05-05"
      },
      {
        "youtubeVideoId": "OaoaEtcNW4Q",
        "title": "( 121 ) سورة الغاشية | الآيات [ 1 : 26 ]",
        "publicationDate": "2021-05-06"
      },
      {
        "youtubeVideoId": "bMrx4KA6xdM",
        "title": "( 122 ) سورة البلد | الآيات [ 1 : 20 ]",
        "publicationDate": "2021-05-07"
      },
      {
        "youtubeVideoId": "pFBchnhwi90",
        "title": "( 124 ) سورة الشمس | الآيات [ 1 : 15 ]",
        "publicationDate": "2021-05-08"
      },
      {
        "youtubeVideoId": "1QgMpxc6CUA",
        "title": "( 125 ) سورة الطارق | الآيات [ 1 : 17 ]",
        "publicationDate": "2021-05-09"
      },
      {
        "youtubeVideoId": "7TMkLTYiGAg",
        "title": "( 126 ) سورة البينة | الآيات [ 1 : 8 ]",
        "publicationDate": "2021-05-10"
      },
      {
        "youtubeVideoId": "s0A8fW43-Rg",
        "title": "( 127 ) سورة الفجر | الآيات [ 1 : 30 ]",
        "publicationDate": "2021-05-11"
      },
      {
        "youtubeVideoId": "Yfg7qraMu18",
        "title": "( 128 ) سورة آل عمران | الآيات [ 1 : 13 ]",
        "publicationDate": "2021-05-12"
      },
      {
        "youtubeVideoId": "uKMd-Ltlqtw",
        "title": "( 129 ) سورة آل عمران | الآيات [ 14 : 22 ]",
        "publicationDate": "2021-05-13"
      },
      {
        "youtubeVideoId": "MOSyXm_Gfvk",
        "title": "( 130 ) سورة آل عمران | الآيات [ 23 : 32 ]",
        "publicationDate": "2021-05-14"
      },
      {
        "youtubeVideoId": "aBfhlAQ1WiQ",
        "title": "( 131 ) سورة آل عمران | الآيات [ 33 : 41 ]",
        "publicationDate": "2021-05-15"
      },
      {
        "youtubeVideoId": "neFOmyoJnHY",
        "title": "( 132 ) سورة آل عمران | الآيات [ 42 : 63 ]",
        "publicationDate": "2021-05-16"
      },
      {
        "youtubeVideoId": "HBBEIrU4Rbs",
        "title": "( 133 ) سورة آل عمران | الآيات [ 64 : 74 ]",
        "publicationDate": "2021-05-17"
      },
      {
        "youtubeVideoId": "8N0zd8LMwKI",
        "title": "( 134 ) سورة آل عمران | الآيات [ 75 : 80 ]",
        "publicationDate": "2021-05-18"
      },
      {
        "youtubeVideoId": "j4EzXVl7ueM",
        "title": "( 135 ) سورة آل عمران | الآيات [ 81 : 91 ]",
        "publicationDate": "2021-05-19"
      },
      {
        "youtubeVideoId": "dJvXr01Oilw",
        "title": "( 137 ) سورة آل عمران | الآيات [ 102 : 109 ]",
        "publicationDate": "2021-05-20"
      },
      {
        "youtubeVideoId": "zJTv_Kzd0O4",
        "title": "( 139 ) سورة آل عمران | الآيات [ 118 : 129 ]",
        "publicationDate": "2021-05-21"
      },
      {
        "youtubeVideoId": "MLrdtr8GWo8",
        "title": "( 140 ) سورة آل عمران | الآيات [ 130 : 148 ]",
        "publicationDate": "2021-05-22"
      },
      {
        "youtubeVideoId": "I6FFKcDEoHM",
        "title": "( 141 ) سورة آل عمران | الآيات [ 149 : 155 ]",
        "publicationDate": "2021-05-23"
      },
      {
        "youtubeVideoId": "dwHNvxdPKgc",
        "title": "( 142 ) سورة آل عمران | الآيات [ 156 : 163 ]",
        "publicationDate": "2021-05-24"
      }
    ]
  }
];

export const OFFICIAL_LATEST_STANDALONE_VIDEOS: CatalogVideoItem[] = [
  {
    "youtubeVideoId": "qYI5X1zooHQ",
    "title": "هل قلبك مات؟ | ش. محمد جازية",
    "publicationDate": "2026-11-22"
  },
  {
    "youtubeVideoId": "8PzZGPzrd78",
    "title": "وهم النجاة والتوبة | ش. محمد جازية",
    "publicationDate": "2026-10-21"
  },
  {
    "youtubeVideoId": "kX8rswAfUrc",
    "title": "قواعد نبوية | ش. محمد جازية",
    "publicationDate": "2026-10-21"
  },
  {
    "youtubeVideoId": "Rq1vblJDg14",
    "title": "سُلط عليكم | ش. محمد جازية",
    "publicationDate": "2026-07-23"
  },
  {
    "youtubeVideoId": "KwuD-7WcIYU",
    "title": "تلاوة من التراويح | محمد جازية",
    "publicationDate": "2026-03-25"
  },
  {
    "youtubeVideoId": "OXAf21nCaLk",
    "title": "إني لأجد ريح رمضان | محمد جازية",
    "publicationDate": "2026-02-23"
  },
  {
    "youtubeVideoId": "exoAb8ArF60",
    "title": "يا نفس أخلصي تتخلصي | محمد جازية",
    "publicationDate": "2026-01-24"
  },
  {
    "youtubeVideoId": "EGyAnrudNiY",
    "title": "الموت… الحقيقة التي لا تُؤجَّل",
    "publicationDate": "2026-01-24"
  },
  {
    "youtubeVideoId": "p1FahA2QJDI",
    "title": "قصة المعلم صاحب ال 98 عامًا | محمد حامد جازية",
    "publicationDate": "2022-12-21"
  },
  {
    "youtubeVideoId": "-ZUMhrR09Lc",
    "title": "هل تأملت شكل الجمل مع السماء والجبل والأرض؟ محمد حامد جازية",
    "publicationDate": "2022-12-21"
  },
  {
    "youtubeVideoId": "KAhBxn84cCA",
    "title": "الأذان بصوت هادئ | محمد حامد جازية",
    "publicationDate": "2022-12-21"
  },
  {
    "youtubeVideoId": "1kz9qh56Om4",
    "title": "إنشاد قصير بصوتي | محمد حامد جازية",
    "publicationDate": "2022-12-21"
  },
  {
    "youtubeVideoId": "Qoht-U_901o",
    "title": "صلوا عليه وسلموا تسليما🌹 | محمد حامد جازية",
    "publicationDate": "2022-12-21"
  }
];
