export type SurahRevelation = "makki" | "madani";
export type RecitationVariantId = "qasr" | "madd";

export function isValidRecitationVariant(raw: string | null | undefined): raw is RecitationVariantId {
  return raw === "qasr" || raw === "madd";
}

export interface QuranRecitationVariant {
  id: RecitationVariantId;
  label: string;
  shortLabel: string;
  fileName: string;
  sizeBytes: number;
  durationSeconds: number;
  streamUrl: string;
  downloadUrl: string;
}

export interface QuranSurah {
  number: number;
  name: string;
  fileName: string;
  sizeBytes: number;
  durationSeconds: number;
  revelation: SurahRevelation;
  juzStart: number;
  juzEnd: number;
  streamUrl: string;
  downloadUrl: string;
  comingSoon?: boolean;
  needsBasmalaIntro?: boolean;
  variantId?: RecitationVariantId;
  variantLabel?: string;
  variants?: QuranRecitationVariant[];
}

export const BASMALA_AUDIO_URL = "/assets/quran/basmala.mp3";
export const QURAN_HF_REPO = "nourrrrrrrr/mohamed-gazia-quran2";
export const QURAN_DATASET_PAGE_URL = `https://huggingface.co/datasets/${QURAN_HF_REPO}/tree/main`;
const QURAN_RESOLVE_BASE = `https://huggingface.co/datasets/${QURAN_HF_REPO}/resolve/main`;

interface RawVariant {
  id: RecitationVariantId;
  label: string;
  shortLabel: string;
  fileName: string;
  sizeBytes: number;
  durationSeconds: number;
  localUrl?: string;
}

interface RawSurah {
  number: number;
  name: string;
  fileName: string;
  sizeBytes: number;
  durationSeconds: number;
  revelation: SurahRevelation;
  juzStart: number;
  juzEnd: number;
  localUrl?: string;
  comingSoon?: boolean;
  needsBasmalaIntro?: boolean;
  variants?: RawVariant[];
}

const RAW_SURAHS: RawSurah[] = [
  { number: 1, name: "سورة الفاتحة", fileName: "001 - سورة الفاتحة.mp3", sizeBytes: 1057062, durationSeconds: 44, revelation: "makki", juzStart: 1, juzEnd: 1, localUrl: "/assets/quran/001-al-fatihah.mp3" },
  {
    number: 2,
    name: "سورة البقرة",
    fileName: "002- سورة البقرة.mp3",
    sizeBytes: 124636099,
    durationSeconds: 5193,
    revelation: "madani",
    juzStart: 1,
    juzEnd: 3,
    variants: [
      {
        id: "qasr",
        label: "قصر المنفصل",
        shortLabel: "قصر",
        fileName: "002- سورة البقرة.mp3",
        sizeBytes: 124636099,
        durationSeconds: 5193,
      },
      {
        id: "madd",
        label: "مد المنفصل",
        shortLabel: "مد",
        fileName: "سورة البقرة مد المنفصل.MP3",
        sizeBytes: 196089571,
        durationSeconds: 8170,
      },
    ],
  },
  { number: 3, name: "سورة آل عمران", fileName: "003 - سورة آل عمران.mp3", sizeBytes: 73605681, durationSeconds: 4600, revelation: "madani", juzStart: 3, juzEnd: 4 },
  { number: 4, name: "سورة النساء", fileName: "004 - سورة النساء.mp3", sizeBytes: 95966816, durationSeconds: 3999, revelation: "madani", juzStart: 4, juzEnd: 6 },
  { number: 5, name: "سورة المائدة", fileName: "005 - سورة المائدة.mp3", sizeBytes: 70817167, durationSeconds: 2951, revelation: "madani", juzStart: 6, juzEnd: 7 },
  { number: 6, name: "سورة الأنعام", fileName: "006-al-anam.mp3", sizeBytes: 20191587, durationSeconds: 3365, revelation: "makki", juzStart: 7, juzEnd: 8 },
  { number: 7, name: "سورة الأعراف", fileName: "007-al-araf (1).mp3", sizeBytes: 30456119, durationSeconds: 5076, revelation: "makki", juzStart: 8, juzEnd: 9 },
  { number: 8, name: "سورة الأنفال", fileName: "008 - سورة الأنفال.mp3", sizeBytes: 23999886, durationSeconds: 1500, revelation: "madani", juzStart: 9, juzEnd: 10 },
  { number: 9, name: "سورة التوبة", fileName: "009-at-tawbah.mp3", sizeBytes: 25014311, durationSeconds: 4169, revelation: "madani", juzStart: 10, juzEnd: 11 },
  { number: 10, name: "سورة يونس", fileName: "010 - سورة يونس.mp3", sizeBytes: 52461653, durationSeconds: 2186, revelation: "makki", juzStart: 11, juzEnd: 11 },
  { number: 11, name: "سورة هود", fileName: "011-hud (1).mp3", sizeBytes: 28405592, durationSeconds: 2367, revelation: "makki", juzStart: 11, juzEnd: 12 },
  { number: 12, name: "سورة يوسف", fileName: "012 - سورة يوسف.mp3", sizeBytes: 52365105, durationSeconds: 2182, revelation: "makki", juzStart: 12, juzEnd: 13 },
  { number: 13, name: "سورة الرعد", fileName: "013 - سورة الرعد.mp3", sizeBytes: 23602408, durationSeconds: 983, revelation: "madani", juzStart: 13, juzEnd: 13 },
  { number: 14, name: "سورة إبراهيم", fileName: "014 - سورة إبراهيم.mp3", sizeBytes: 21362982, durationSeconds: 890, revelation: "makki", juzStart: 13, juzEnd: 13 },
  { number: 15, name: "سورة الحجر", fileName: "015 - سورة الحجر.mp3", sizeBytes: 18062777, durationSeconds: 753, revelation: "makki", juzStart: 14, juzEnd: 14 },
  { number: 16, name: "سورة النحل", fileName: "016 - سورة النحل.mp3", sizeBytes: 34856794, durationSeconds: 2179, revelation: "makki", juzStart: 14, juzEnd: 14 },
  { number: 17, name: "سورة الإسراء", fileName: "017 - سورة الإسراء.mp3", sizeBytes: 30540838, durationSeconds: 1909, revelation: "makki", juzStart: 15, juzEnd: 15 },
  { number: 18, name: "سورة الكهف", fileName: "018-al-kahf.mp3", sizeBytes: 23236172, durationSeconds: 1936, revelation: "makki", juzStart: 15, juzEnd: 16 },
  { number: 19, name: "سورة مريم", fileName: "019 - سورة مريم.mp3", sizeBytes: 19036772, durationSeconds: 1357, revelation: "makki", juzStart: 16, juzEnd: 16 },
  { number: 20, name: "سورة طه", fileName: "سورة طه تعديل.MP3", sizeBytes: 42525307, durationSeconds: 1772, revelation: "makki", juzStart: 16, juzEnd: 16 },
  { number: 21, name: "سورة الأنبياء", fileName: "سورة الأنبياء بعد التعديل.MP3", sizeBytes: 36691641, durationSeconds: 1529, revelation: "makki", juzStart: 17, juzEnd: 17 },
  { number: 22, name: "سورة الحج", fileName: "022 - سورة الحج.mp3", sizeBytes: 35621451, durationSeconds: 1484, revelation: "madani", juzStart: 17, juzEnd: 17 },
  { number: 23, name: "سورة المؤمنون", fileName: "023 - سورة المؤمنون.mp3", sizeBytes: 19520939, durationSeconds: 1263, revelation: "makki", juzStart: 18, juzEnd: 18 },
  { number: 24, name: "سورة النور", fileName: "024 - سورة النور.mp3", sizeBytes: 24495585, durationSeconds: 1531, revelation: "madani", juzStart: 18, juzEnd: 18 },
  { number: 25, name: "سورة الفرقان", fileName: "025 - سورة الفرقان.mp3", sizeBytes: 16932196, durationSeconds: 1058, revelation: "makki", juzStart: 18, juzEnd: 19 },
  { number: 26, name: "سورة الشعراء", fileName: "026 - سورة الشعراء.mp3", sizeBytes: 34834016, durationSeconds: 1451, revelation: "makki", juzStart: 19, juzEnd: 19 },
  { number: 27, name: "سورة النمل", fileName: "027 - سورة النمل.mp3", sizeBytes: 28870574, durationSeconds: 1203, revelation: "makki", juzStart: 19, juzEnd: 20 },
  { number: 28, name: "سورة القصص", fileName: "028 - سورة القصص.mp3", sizeBytes: 37013255, durationSeconds: 1542, revelation: "makki", juzStart: 20, juzEnd: 20 },
  { number: 29, name: "سورة العنكبوت", fileName: "029 - سورة العنكبوت.mp3", sizeBytes: 25834937, durationSeconds: 1076, revelation: "makki", juzStart: 20, juzEnd: 21 },
  { number: 30, name: "سورة الروم", fileName: "030 - سورة الروم.mp3", sizeBytes: 22117817, durationSeconds: 922, revelation: "makki", juzStart: 21, juzEnd: 21 },
  { number: 31, name: "سورة لقمان", fileName: "031 - سورة لقمان.mp3", sizeBytes: 14038457, durationSeconds: 585, revelation: "makki", juzStart: 21, juzEnd: 21 },
  { number: 32, name: "سورة السجدة", fileName: "032 - سورة السجدة.mp3", sizeBytes: 10503776, durationSeconds: 438, revelation: "makki", juzStart: 21, juzEnd: 21 },
  { number: 33, name: "سورة الأحزاب", fileName: "033 - سورة الأحزاب.mp3", sizeBytes: 35393245, durationSeconds: 1475, revelation: "madani", juzStart: 21, juzEnd: 22 },
  { number: 34, name: "سورة سبأ", fileName: "034 - سورة سبأ.mp3", sizeBytes: 18108751, durationSeconds: 1132, revelation: "makki", juzStart: 22, juzEnd: 22 },
  { number: 35, name: "سورة فاطر", fileName: "035 - سورة فاطر.mp3", sizeBytes: 25781647, durationSeconds: 1074, revelation: "makki", juzStart: 22, juzEnd: 22 },
  { number: 36, name: "سورة يس", fileName: "036 - سورة يس.mp3", sizeBytes: 21425049, durationSeconds: 893, revelation: "makki", juzStart: 22, juzEnd: 23 },
  { number: 37, name: "سورة الصافات", fileName: "037 - سورة الصافات.mp3", sizeBytes: 28343946, durationSeconds: 1181, revelation: "makki", juzStart: 23, juzEnd: 23 },
  { number: 38, name: "سورة ص", fileName: "038 - سورة ص.mp3", sizeBytes: 20217565, durationSeconds: 842, revelation: "makki", juzStart: 23, juzEnd: 23 },
  { number: 39, name: "سورة الزمر", fileName: "039 - سورة الزمر.mp3", sizeBytes: 31017213, durationSeconds: 1292, revelation: "makki", juzStart: 23, juzEnd: 24 },
  { number: 40, name: "سورة غافر", fileName: "040 - سورة غافر.mp3", sizeBytes: 38706617, durationSeconds: 1613, revelation: "makki", juzStart: 24, juzEnd: 24 },
  { number: 41, name: "سورة فصلت", fileName: "041 - سورة فصلت.mp3", sizeBytes: 20699054, durationSeconds: 862, revelation: "makki", juzStart: 24, juzEnd: 25 },
  { number: 42, name: "سورة الشورى", fileName: "042 - سورة الشورى.mp3", sizeBytes: 26742744, durationSeconds: 1114, revelation: "makki", juzStart: 25, juzEnd: 25 },
  { number: 43, name: "سورة الزخرف", fileName: "043 - سورة الزخرف.mp3", sizeBytes: 27814182, durationSeconds: 1159, revelation: "makki", juzStart: 25, juzEnd: 25 },
  { number: 44, name: "سورة الدخان", fileName: "044 - سورة الدخان.mp3", sizeBytes: 11375221, durationSeconds: 474, revelation: "makki", juzStart: 25, juzEnd: 25 },
  { number: 45, name: "سورة الجاثية", fileName: "045 - سورة الجاثية.mp3", sizeBytes: 14890466, durationSeconds: 620, revelation: "makki", juzStart: 25, juzEnd: 25 },
  { number: 46, name: "سورة الأحقاف", fileName: "046 - سورة الأحقاف.mp3", sizeBytes: 14227374, durationSeconds: 889, revelation: "makki", juzStart: 26, juzEnd: 26 },
  { number: 47, name: "سورة محمد", fileName: "047 - سورة محمد.mp3", sizeBytes: 15805170, durationSeconds: 659, revelation: "madani", juzStart: 26, juzEnd: 26 },
  { number: 48, name: "سورة الفتح", fileName: "048 - سورة الفتح.mp3", sizeBytes: 15271645, durationSeconds: 636, revelation: "madani", juzStart: 26, juzEnd: 26 },
  { number: 49, name: "سورة الحجرات", fileName: "049 - سورة الحجرات.mp3", sizeBytes: 10033572, durationSeconds: 418, revelation: "madani", juzStart: 26, juzEnd: 26 },
  { number: 50, name: "سورة ق", fileName: "050 - سورة ق.mp3", sizeBytes: 11331335, durationSeconds: 472, revelation: "makki", juzStart: 26, juzEnd: 26 },
  { number: 51, name: "سورة الذاريات", fileName: "051 - سورة الذاريات.mp3", sizeBytes: 11273657, durationSeconds: 470, revelation: "makki", juzStart: 26, juzEnd: 27 },
  { number: 52, name: "سورة الطور", fileName: "052 - سورة الطور.mp3", sizeBytes: 9271214, durationSeconds: 386, revelation: "makki", juzStart: 27, juzEnd: 27 },
  { number: 53, name: "سورة النجم", fileName: "053-an-najm.mp3", sizeBytes: 6286673, durationSeconds: 524, revelation: "makki", juzStart: 27, juzEnd: 27 },
  { number: 54, name: "سورة القمر", fileName: "054 - سورة القمر.mp3", sizeBytes: 10419766, durationSeconds: 434, revelation: "makki", juzStart: 27, juzEnd: 27 },
  { number: 55, name: "سورة الرحمن", fileName: "055 - سورة الرحمن.mp3", sizeBytes: 5505024, durationSeconds: 688, revelation: "madani", juzStart: 27, juzEnd: 27 },
  { number: 56, name: "سورة الواقعة", fileName: "056 - سورة الواقعة.mp3", sizeBytes: 12236008, durationSeconds: 510, revelation: "makki", juzStart: 27, juzEnd: 27 },
  { number: 57, name: "سورة الحديد", fileName: "057 - سورة الحديد.mp3", sizeBytes: 18018264, durationSeconds: 751, revelation: "madani", juzStart: 27, juzEnd: 27 },
  { number: 58, name: "سورة المجادلة", fileName: "058 - سورة المجادلة.mp3", sizeBytes: 12471737, durationSeconds: 520, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 59, name: "سورة الحشر", fileName: "059 - سورة الحشر.mp3", sizeBytes: 12742574, durationSeconds: 531, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 60, name: "سورة الممتحنة", fileName: "060 - سورة الممتحنة.mp3", sizeBytes: 9854894, durationSeconds: 411, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 61, name: "سورة الصف", fileName: "061 - سورة الصف.mp3", sizeBytes: 6030568, durationSeconds: 251, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 62, name: "سورة الجمعة", fileName: "062 - سورة الجمعة.mp3", sizeBytes: 4901451, durationSeconds: 204, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 63, name: "سورة المنافقون", fileName: "063 - سورة المنافقون.mp3", sizeBytes: 5137807, durationSeconds: 214, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 64, name: "سورة التغابن", fileName: "064 - سورة التغابن.mp3", sizeBytes: 6535253, durationSeconds: 272, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 65, name: "سورة الطلاق", fileName: "065 - سورة الطلاق.mp3", sizeBytes: 8041787, durationSeconds: 335, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 66, name: "سورة التحريم", fileName: "066 - سورة التحريم.mp3", sizeBytes: 7349020, durationSeconds: 306, revelation: "madani", juzStart: 28, juzEnd: 28 },
  { number: 67, name: "سورة الملك", fileName: "067 - سورة الملك.mp3", sizeBytes: 2743843, durationSeconds: 456, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 68, name: "سورة القلم", fileName: "068 - سورة القلم.mp3", sizeBytes: 10847965, durationSeconds: 452, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 69, name: "سورة الحاقة", fileName: "069 - سورة الحاقة.mp3", sizeBytes: 9303815, durationSeconds: 388, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 70, name: "سورة المعارج", fileName: "070 - سورة المعارج.mp3", sizeBytes: 8007306, durationSeconds: 334, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 71, name: "سورة نوح", fileName: "071 - سورة نوح.mp3", sizeBytes: 8535815, durationSeconds: 356, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 72, name: "سورة الجن", fileName: "072 - سورة الجن.mp3", sizeBytes: 9743299, durationSeconds: 406, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 73, name: "سورة المزمل", fileName: "073 - سورة المزمل.mp3", sizeBytes: 6801702, durationSeconds: 283, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 74, name: "سورة المدثر", fileName: "074 - سورة المدثر.mp3", sizeBytes: 8654306, durationSeconds: 361, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 75, name: "سورة القيامة", fileName: "075 - سورة القيامة.mp3", sizeBytes: 5567260, durationSeconds: 232, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 76, name: "سورة الإنسان", fileName: "076 - سورة الإنسان.mp3", sizeBytes: 8852419, durationSeconds: 369, revelation: "madani", juzStart: 29, juzEnd: 29 },
  { number: 77, name: "سورة المرسلات", fileName: "077 - سورة المرسلات.mp3", sizeBytes: 7331466, durationSeconds: 305, revelation: "makki", juzStart: 29, juzEnd: 29 },
  { number: 78, name: "سورة النبأ", fileName: "078 - سورة النبأ.mp3", sizeBytes: 7058160, durationSeconds: 293, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 79, name: "سورة النازعات", fileName: "079 - سورة النازعات.mp3", sizeBytes: 6932346, durationSeconds: 287, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 80, name: "سورة عبس", fileName: "080 - سورة عبس.MP3", sizeBytes: 5608017, durationSeconds: 234, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 81, name: "سورة التكوير", fileName: "081 - سورة التكوير.mp3", sizeBytes: 4033962, durationSeconds: 167, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 82, name: "سورة الانفطار", fileName: "082 - سورة الانفطار.MP3", sizeBytes: 3110293, durationSeconds: 130, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 83, name: "سورة المطففين", fileName: "083 - سورة المطففين.mp3", sizeBytes: 6974816, durationSeconds: 289, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 84, name: "سورة الانشقاق", fileName: "084 - سورة الانشقاق.mp3", sizeBytes: 4183482, durationSeconds: 173, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 85, name: "سورة البروج", fileName: "085 - سورة البروج.mp3", sizeBytes: 4105227, durationSeconds: 170, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 86, name: "سورة الطارق", fileName: "086 - سورة الطارق.mp3", sizeBytes: 2381223, durationSeconds: 98, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 87, name: "سورة الأعلى", fileName: "087 - سورة الأعلى.mp3", sizeBytes: 2436311, durationSeconds: 100, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 88, name: "سورة الغاشية", fileName: "088 - سورة الغاشية.mp3", sizeBytes: 3261383, durationSeconds: 134, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 89, name: "سورة الفجر", fileName: "089 - سورة الفجر.mp3", sizeBytes: 5362854, durationSeconds: 222, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 90, name: "سورة البلد", fileName: "سورة البلد.MP3", sizeBytes: 2736637, durationSeconds: 114, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 91, name: "سورة الشمس", fileName: "سورة الشمس.MP3", sizeBytes: 2145434, durationSeconds: 89, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 92, name: "سورة الليل", fileName: "092 - سورة الليل.mp3", sizeBytes: 3103620, durationSeconds: 128, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 93, name: "سورة الضحى", fileName: "093 - سورة الضحى.MP3", sizeBytes: 1537303, durationSeconds: 64, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 94, name: "سورة الشرح", fileName: "094 - سورة الشرح.MP3", sizeBytes: 912872, durationSeconds: 38, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 95, name: "سورة التين", fileName: "095 - سورة التين.MP3", sizeBytes: 1315367, durationSeconds: 55, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 96, name: "سورة العلق", fileName: "096 - سورة العلق.mp3", sizeBytes: 2535212, durationSeconds: 104, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 97, name: "سورة القدر", fileName: "097 - سورة القدر.mp3", sizeBytes: 1164898, durationSeconds: 47, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 98, name: "سورة البينة", fileName: "098 - سورة البينة.mp3", sizeBytes: 3080821, durationSeconds: 128, revelation: "madani", juzStart: 30, juzEnd: 30 },
  { number: 99, name: "سورة الزلزلة", fileName: "099 - سورة الزلزلة.mp3", sizeBytes: 1293862, durationSeconds: 52, revelation: "madani", juzStart: 30, juzEnd: 30 },
  { number: 100, name: "سورة العاديات", fileName: "100 - سورة العاديات.mp3", sizeBytes: 1501698, durationSeconds: 61, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 101, name: "سورة القارعة", fileName: "101 - سورة القارعة.mp3", sizeBytes: 1461630, durationSeconds: 59, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 102, name: "سورة التكاثر", fileName: "102 - سورة التكاثر.mp3", sizeBytes: 1281342, durationSeconds: 52, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 103, name: "سورة العصر", fileName: "103 - سورة العصر.mp3", sizeBytes: 607758, durationSeconds: 24, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 104, name: "سورة الهمزة", fileName: "104 - سورة الهمزة.mp3", sizeBytes: 1273826, durationSeconds: 52, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 105, name: "سورة الفيل", fileName: "105 - سورة الفيل.mp3", sizeBytes: 506518, durationSeconds: 39, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 106, name: "سورة قريش", fileName: "106 - سورة قريش.mp3", sizeBytes: 456834, durationSeconds: 35, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 107, name: "سورة الماعون", fileName: "107 - سورة الماعون.mp3", sizeBytes: 567870, durationSeconds: 44, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 108, name: "سورة الكوثر", fileName: "108 - سورة الكوثر.mp3", sizeBytes: 261578, durationSeconds: 19, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 109, name: "سورة الكافرون", fileName: "109 - سورة الكافرون.mp3", sizeBytes: 559666, durationSeconds: 44, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 110, name: "سورة النصر", fileName: "110 - سورة النصر.mp3", sizeBytes: 397654, durationSeconds: 30, revelation: "madani", juzStart: 30, juzEnd: 30 },
  { number: 111, name: "سورة المسد", fileName: "111 - سورة المسد.mp3", sizeBytes: 449926, durationSeconds: 35, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 112, name: "سورة الإخلاص", fileName: "112 - سورة الإخلاص.mp3", sizeBytes: 268053, durationSeconds: 19, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 113, name: "سورة الفلق", fileName: "113 - سورة الفلق.mp3", sizeBytes: 411182, durationSeconds: 31, revelation: "makki", juzStart: 30, juzEnd: 30 },
  { number: 114, name: "سورة الناس", fileName: "114 - سورة الناس.mp3", sizeBytes: 525230, durationSeconds: 41, revelation: "makki", juzStart: 30, juzEnd: 30 },
];

export const QURAN_TOTAL_BYTES = RAW_SURAHS.reduce((total, s) => total + (s.comingSoon ? 0 : s.sizeBytes), 0);
export const QURAN_TOTAL_DURATION_SECONDS = RAW_SURAHS.reduce((total, s) => total + (s.comingSoon ? 0 : s.durationSeconds), 0);

export const QURAN_SURAHS: QuranSurah[] = RAW_SURAHS.map((s) => {
  const { localUrl, variants, comingSoon, ...rest } = s;
  if (comingSoon) {
    return {
      ...rest,
      comingSoon: true,
      streamUrl: "",
      downloadUrl: "",
    };
  }
  const encoded = encodeURIComponent(s.fileName);
  const resolvedVariants: QuranRecitationVariant[] | undefined = variants?.map((v) => {
    const vEncoded = encodeURIComponent(v.fileName);
    return {
      id: v.id,
      label: v.label,
      shortLabel: v.shortLabel,
      fileName: v.fileName,
      sizeBytes: v.sizeBytes,
      durationSeconds: v.durationSeconds,
      streamUrl: v.localUrl ?? `${QURAN_RESOLVE_BASE}/${vEncoded}`,
      downloadUrl: v.localUrl ?? `${QURAN_RESOLVE_BASE}/${vEncoded}?download=true`,
    };
  });
  return {
    ...rest,
    streamUrl: localUrl ?? `${QURAN_RESOLVE_BASE}/${encoded}`,
    downloadUrl: localUrl ?? `${QURAN_RESOLVE_BASE}/${encoded}?download=true`,
    ...(resolvedVariants && resolvedVariants.length > 0 ? { variants: resolvedVariants } : {}),
  };
});

export function resolveSurahVariant(
  surah: QuranSurah,
  variantId?: RecitationVariantId | null,
): QuranSurah {
  if (!surah.variants || surah.variants.length === 0) return surah;
  const chosen =
    (variantId ? surah.variants.find((v) => v.id === variantId) : undefined) ??
    surah.variants[0];
  return {
    ...surah,
    fileName: chosen.fileName,
    sizeBytes: chosen.sizeBytes,
    durationSeconds: chosen.durationSeconds,
    streamUrl: chosen.streamUrl,
    downloadUrl: chosen.downloadUrl,
    variantId: chosen.id,
    variantLabel: chosen.label,
  };
}

export function getSurahPositionKey(
  surahOrNumber: number | Pick<QuranSurah, "number" | "variantId">,
  variantId?: RecitationVariantId | null,
): string {
  const num = typeof surahOrNumber === "number" ? surahOrNumber : surahOrNumber.number;
  const vId =
    typeof surahOrNumber === "number" ? variantId ?? undefined : surahOrNumber.variantId;
  return vId ? `${num}:${vId}` : String(num);
}

export function hasMultipleVariants(surah: QuranSurah): boolean {
  return Boolean(surah.variants && surah.variants.length > 1);
}

/**
 * Returns true if the surah recording needs Sheikh Mohamed Hamed Gazia's
 * standalone Basmala clip played before the recording starts from 0:00.
 * Never applies to Al-Fatihah (1, where Basmala is Ayah 1) or At-Tawbah (9).
 */
export function surahNeedsBasmalaIntro(
  surah: Pick<QuranSurah, "number" | "needsBasmalaIntro"> | null | undefined,
): boolean {
  if (!surah) return false;
  if (surah.number === 1 || surah.number === 9) return false;
  return Boolean(surah.needsBasmalaIntro);
}

export const QURAN_AVAILABLE_COUNT = QURAN_SURAHS.filter((s) => !s.comingSoon).length;
export const QURAN_MAKKI_COUNT = QURAN_SURAHS.filter((s) => s.revelation === "makki").length;
export const QURAN_MADANI_COUNT = QURAN_SURAHS.filter((s) => s.revelation === "madani").length;

export function formatAudioSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} جيجابايت`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} ميجابايت`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} كيلوبايت`;
}

export function formatSurahDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatTotalHoursLabel(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (m === 0) return `${h} ساعة`;
  return `${h} ساعة و${m} دقيقة`;
}

export function normalizeArabicSearch(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/^سوره\s+/, "")
    .replace(/\s+/g, " ");
}
