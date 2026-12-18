export type KeyboardMode = 'fa' | 'en' | 'num' | 'emoji' | 'clipboard' | 'symbols';

export interface KeyDef {
  id: string;
  label: string;
  value: string;
  shiftLabel?: string;
  shiftValue?: string;
  variants?: string[];
  wide?: number;
}

export const FA_NUMBER_ROW: KeyDef[] = ['۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '۰'].map((n, i) => ({
  id: `fa-num-${i}`,
  label: n,
  value: n,
  shiftLabel: String((i + 1) % 10),
  shiftValue: String((i + 1) % 10),
  variants: [String((i + 1) % 10)],
}));

export const EN_NUMBER_ROW: KeyDef[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((n, i) => ({
  id: `en-num-${i}`,
  label: n,
  value: n,
  shiftLabel: ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'][i],
  shiftValue: ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'][i],
}));

export const FA_ROWS: KeyDef[][] = [
  [
    { id: 'fa-dad', label: 'ض', value: 'ض', shiftLabel: 'ْ', shiftValue: 'ْ' },
    { id: 'fa-sad', label: 'ص', value: 'ص', shiftLabel: 'ٌ', shiftValue: 'ٌ' },
    { id: 'fa-the', label: 'ث', value: 'ث', shiftLabel: 'ٍ', shiftValue: 'ٍ' },
    { id: 'fa-qaf', label: 'ق', value: 'ق', shiftLabel: 'ً', shiftValue: 'ً' },
    { id: 'fa-fe', label: 'ف', value: 'ف', shiftLabel: 'ُ', shiftValue: 'ُ' },
    { id: 'fa-ghain', label: 'غ', value: 'غ', shiftLabel: 'ِ', shiftValue: 'ِ' },
    { id: 'fa-ain', label: 'ع', value: 'ع', shiftLabel: 'َ', shiftValue: 'َ' },
    { id: 'fa-he', label: 'ه', value: 'ه', shiftLabel: 'ۀ', shiftValue: 'ۀ', variants: ['ۀ', 'ة', 'ـ'] },
    { id: 'fa-khe', label: 'خ', value: 'خ', shiftLabel: 'ّ', shiftValue: 'ّ' },
    { id: 'fa-ha', label: 'ح', value: 'ح', shiftLabel: 'ء', shiftValue: 'ء' },
    { id: 'fa-jim', label: 'ج', value: 'ج', shiftLabel: '«', shiftValue: '«', variants: ['چ'] },
    { id: 'fa-che', label: 'چ', value: 'چ', shiftLabel: '»', shiftValue: '»' },
  ],
  [
    { id: 'fa-shin', label: 'ش', value: 'ش', shiftLabel: 'أ', shiftValue: 'أ' },
    { id: 'fa-sin', label: 'س', value: 'س', shiftLabel: 'إ', shiftValue: 'إ' },
    { id: 'fa-ye', label: 'ی', value: 'ی', shiftLabel: 'ئ', shiftValue: 'ئ', variants: ['ئ', 'ي', 'ى'] },
    { id: 'fa-be', label: 'ب', value: 'ب', shiftLabel: 'ـ', shiftValue: 'ـ' },
    { id: 'fa-lam', label: 'ل', value: 'ل', shiftLabel: '،', shiftValue: '،' },
    { id: 'fa-alef', label: 'ا', value: 'ا', shiftLabel: 'آ', shiftValue: 'آ', variants: ['آ', 'أ', 'إ', 'ء'] },
    { id: 'fa-te', label: 'ت', value: 'ت', shiftLabel: 'ة', shiftValue: 'ة', variants: ['ة', 'ط'] },
    { id: 'fa-nun', label: 'ن', value: 'ن', shiftLabel: '؛', shiftValue: '؛' },
    { id: 'fa-mim', label: 'م', value: 'م', shiftLabel: '؟', shiftValue: '؟' },
    { id: 'fa-kaf', label: 'ک', value: 'ک', shiftLabel: 'ك', shiftValue: 'ك', variants: ['ك'] },
    { id: 'fa-gaf', label: 'گ', value: 'گ', shiftLabel: ':', shiftValue: ':' },
  ],
  [
    { id: 'fa-zaa', label: 'ظ', value: 'ظ', shiftLabel: '!', shiftValue: '!' },
    { id: 'fa-taa', label: 'ط', value: 'ط', shiftLabel: '(', shiftValue: '(' },
    { id: 'fa-ze', label: 'ز', value: 'ز', shiftLabel: ')', shiftValue: ')' },
    { id: 'fa-re', label: 'ر', value: 'ر', shiftLabel: '«', shiftValue: '«' },
    { id: 'fa-zal', label: 'ذ', value: 'ذ', shiftLabel: '»', shiftValue: '»' },
    { id: 'fa-dal', label: 'د', value: 'د', shiftLabel: 'ـ', shiftValue: 'ـ' },
    { id: 'fa-pe', label: 'پ', value: 'پ', shiftLabel: '÷', shiftValue: '÷' },
    { id: 'fa-vav', label: 'و', value: 'و', shiftLabel: 'ؤ', shiftValue: 'ؤ', variants: ['ؤ'] },
    { id: 'fa-zhe', label: 'ژ', value: 'ژ', shiftLabel: '×', shiftValue: '×' },
  ],
];

export const EN_ROWS: KeyDef[][] = [
  [
    { id: 'en-q', label: 'q', value: 'q', shiftLabel: 'Q', shiftValue: 'Q' },
    { id: 'en-w', label: 'w', value: 'w', shiftLabel: 'W', shiftValue: 'W' },
    { id: 'en-e', label: 'e', value: 'e', shiftLabel: 'E', shiftValue: 'E', variants: ['é', 'è', 'ê', 'ë'] },
    { id: 'en-r', label: 'r', value: 'r', shiftLabel: 'R', shiftValue: 'R' },
    { id: 'en-t', label: 't', value: 't', shiftLabel: 'T', shiftValue: 'T' },
    { id: 'en-y', label: 'y', value: 'y', shiftLabel: 'Y', shiftValue: 'Y' },
    { id: 'en-u', label: 'u', value: 'u', shiftLabel: 'U', shiftValue: 'U', variants: ['ü', 'ú', 'ù', 'û'] },
    { id: 'en-i', label: 'i', value: 'i', shiftLabel: 'I', shiftValue: 'I', variants: ['í', 'ì', 'î', 'ï'] },
    { id: 'en-o', label: 'o', value: 'o', shiftLabel: 'O', shiftValue: 'O', variants: ['ó', 'ò', 'ô', 'ö'] },
    { id: 'en-p', label: 'p', value: 'p', shiftLabel: 'P', shiftValue: 'P' },
  ],
  [
    { id: 'en-a', label: 'a', value: 'a', shiftLabel: 'A', shiftValue: 'A', variants: ['á', 'à', 'â', 'ä', 'æ'] },
    { id: 'en-s', label: 's', value: 's', shiftLabel: 'S', shiftValue: 'S', variants: ['ß', 'ś', 'š'] },
    { id: 'en-d', label: 'd', value: 'd', shiftLabel: 'D', shiftValue: 'D' },
    { id: 'en-f', label: 'f', value: 'f', shiftLabel: 'F', shiftValue: 'F' },
    { id: 'en-g', label: 'g', value: 'g', shiftLabel: 'G', shiftValue: 'G' },
    { id: 'en-h', label: 'h', value: 'h', shiftLabel: 'H', shiftValue: 'H' },
    { id: 'en-j', label: 'j', value: 'j', shiftLabel: 'J', shiftValue: 'J' },
    { id: 'en-k', label: 'k', value: 'k', shiftLabel: 'K', shiftValue: 'K' },
    { id: 'en-l', label: 'l', value: 'l', shiftLabel: 'L', shiftValue: 'L' },
  ],
  [
    { id: 'en-z', label: 'z', value: 'z', shiftLabel: 'Z', shiftValue: 'Z' },
    { id: 'en-x', label: 'x', value: 'x', shiftLabel: 'X', shiftValue: 'X' },
    { id: 'en-c', label: 'c', value: 'c', shiftLabel: 'C', shiftValue: 'C', variants: ['ç', 'ć', 'č'] },
    { id: 'en-v', label: 'v', value: 'v', shiftLabel: 'V', shiftValue: 'V' },
    { id: 'en-b', label: 'b', value: 'b', shiftLabel: 'B', shiftValue: 'B' },
    { id: 'en-n', label: 'n', value: 'n', shiftLabel: 'N', shiftValue: 'N', variants: ['ñ'] },
    { id: 'en-m', label: 'm', value: 'm', shiftLabel: 'M', shiftValue: 'M' },
  ],
];

export const NUM_ROWS_FA: KeyDef[][] = [
  FA_NUMBER_ROW,
  [
    { id: 'n-at', label: '@', value: '@' },
    { id: 'n-hash', label: '#', value: '#' },
    { id: 'n-pct', label: '٪', value: '٪', variants: ['%'] },
    { id: 'n-plus', label: '+', value: '+' },
    { id: 'n-minus', label: '-', value: '-' },
    { id: 'n-mul', label: '×', value: '×', variants: ['*'] },
    { id: 'n-div', label: '÷', value: '÷', variants: ['/'] },
    { id: 'n-eq', label: '=', value: '=', variants: ['≠', '≈'] },
    { id: 'n-lp', label: '(', value: '(' },
    { id: 'n-rp', label: ')', value: ')' },
  ],
  [
    { id: 'n-qmark', label: '؟', value: '؟', variants: ['?'] },
    { id: 'n-excl', label: '!', value: '!' },
    { id: 'n-comma', label: '،', value: '،', variants: [','] },
    { id: 'n-semi', label: '؛', value: '؛', variants: [';'] },
    { id: 'n-colon', label: ':', value: ':' },
    { id: 'n-lguil', label: '«', value: '«' },
    { id: 'n-rguil', label: '»', value: '»' },
    { id: 'n-slash', label: '/', value: '/', variants: ['\\'] },
    { id: 'n-under', label: '_', value: '_' },
    { id: 'n-deg', label: '°', value: '°' },
  ],
  [
    { id: 'n-lb', label: '[', value: '[' },
    { id: 'n-rb', label: ']', value: ']' },
    { id: 'n-lc', label: '{', value: '{' },
    { id: 'n-rc', label: '}', value: '}' },
    { id: 'n-lt', label: '<', value: '<', variants: ['≤'] },
    { id: 'n-gt', label: '>', value: '>', variants: ['≥'] },
    { id: 'n-amp', label: '&', value: '&' },
    { id: 'n-star', label: '*', value: '*' },
    { id: 'n-quot', label: '"', value: '"', variants: ["'"] },
  ],
];

export const NUM_ROWS_EN: KeyDef[][] = [
  EN_NUMBER_ROW,
  [
    { id: 'ne-at', label: '@', value: '@' },
    { id: 'ne-hash', label: '#', value: '#' },
    { id: 'ne-dlr', label: '$', value: '$' },
    { id: 'ne-pct', label: '%', value: '%' },
    { id: 'ne-amp', label: '&', value: '&' },
    { id: 'ne-minus', label: '-', value: '-' },
    { id: 'ne-plus', label: '+', value: '+' },
    { id: 'ne-eq', label: '=', value: '=' },
    { id: 'ne-lp', label: '(', value: '(' },
    { id: 'ne-rp', label: ')', value: ')' },
  ],
  [
    { id: 'ne-star', label: '*', value: '*' },
    { id: 'ne-quot', label: '"', value: '"' },
    { id: 'ne-apos', label: "'", value: "'" },
    { id: 'ne-colon', label: ':', value: ':' },
    { id: 'ne-semi', label: ';', value: ';' },
    { id: 'ne-excl', label: '!', value: '!' },
    { id: 'ne-qmark', label: '?', value: '?' },
    { id: 'ne-slash', label: '/', value: '/' },
    { id: 'ne-bslash', label: '\\', value: '\\' },
    { id: 'ne-under', label: '_', value: '_' },
  ],
  [
    { id: 'ne-lb', label: '[', value: '[' },
    { id: 'ne-rb', label: ']', value: ']' },
    { id: 'ne-lc', label: '{', value: '{' },
    { id: 'ne-rc', label: '}', value: '}' },
    { id: 'ne-lt', label: '<', value: '<' },
    { id: 'ne-gt', label: '>', value: '>' },
    { id: 'ne-caret', label: '^', value: '^' },
    { id: 'ne-tilde', label: '~', value: '~' },
    { id: 'ne-pipe', label: '|', value: '|' },
  ],
];

// Curated Persian + English words for instant suggestions & note-taking speed
const FA_WORDS_RAW =
  'سلام وقت بخیر لطفا ممنون متشکرم باشه حتما البته یعنی مثلا بنابراین همچنین علاوه براین درنتیجه همین دلیل اما ولی اگر چون زیرا که از به در با برای تا بر روی زیر کنار بین پیش پس بعد قبل هنگام زمان امروز فردا دیروز الان همیشه هرگز گاهی فقط خیلی بسیار کم زیاد خوب عالی بهتر بهترین مهم ضروری اصلی فرعی نکته نکات تعریف مثال تمرین فرمول قضیه اثبات نتیجه خلاصه فصل بخش صفحه جدول نمودار تصویر فایل جزوه یادداشت کتاب درس استاد دانشگاه امتحان آزمون سوال پاسخ جواب کلیدی توجه دقت هشدار خطا صحیح غلط درست نادرست تغییر ایجاد حذف اضافه ویرایش ذخیره ارسال دریافت بررسی تحلیل مقایسه ارتباط رابطه فرضی ثابت متغیر تابع معادله مشتق انتگرال حد ماتریس بردار احتمال آمار مجموعه عدد اعداد درصد میزان مقدار سرعت شتاب نیرو انرژی کار توان فشار دما حجم جرم چگالی جریان ولتاژ مقاومت مدار موج نور صدا اتم مولکول واکنش عنصر ترکیب سلول بافت ژن سیستم برنامه کد الگوریتم داده شبکه حافظه پردازنده ورودی خروجی شرط حلقه آرایه رشته شی کلاس پایگاه کاربر سرور درخواست خطا مدیریت پروژه زمانبندی اولویت هدف مرحله قدم اول دوم سوم پایان شروع ادامه تکمیل توسعه طراحی رابط کاربری تجربه مینیمال شیشه‌ای فارسی انگلیسی کلمه جمله پاراگراف عنوان متن توضیح شرح مختصر کامل دقیق سریع راحت ساده پیشرفته کاربردی استاندارد آماده آموزش یادگیری تمرین‌ها پرسش مروری جمع‌بندی کاربرد ویژه مهم‌ترین دلیل اصلی موارد زیر عبارت است از می‌شود می‌توان باید نباید هست نیست بود شد خواهد';

const EN_WORDS_RAW =
  'the and for that with this from have not are was were will can could would should about which there their they what when where who how why also more most some many much very just only even still back after before between under over into through during without within note notes summary example definition formula theorem proof result conclusion important warning tip reminder question answer solution chapter section page table chart diagram graph image file document project task goal step first second third next final start end create update delete edit save load export import search filter sort list item data type value key array object string number boolean function method class interface module component state effect prop event handler async await promise error try catch return const let var if else switch loop map filter reduce find sort length index count total average min max rate ratio percent time date today tomorrow week month year user client server request response api database query cache token auth login session config build test deploy design minimal glass clean modern layout grid flex text title label button input modal keyboard space enter shift delete because however therefore although since while order addition case fact point reason method process system structure model theory concept practice review study learn write read remember';

export const FA_DICTIONARY: string[] = Array.from(new Set(FA_WORDS_RAW.split(/\s+/).filter(Boolean)));
export const EN_DICTIONARY: string[] = Array.from(new Set(EN_WORDS_RAW.split(/\s+/).filter(Boolean)));

export const FA_DEFAULT_STARTERS = ['نکته:', 'تعریف:', 'مثال:', 'فرمول:', 'نتیجه:', 'مهم:'];
export const EN_DEFAULT_STARTERS = ['Note:', 'Example:', 'Formula:', 'Summary:', 'TODO:', 'Key:'];

const FA_NEXT_WORD_MAP: Record<string, string[]> = {
  به: ['عنوان', 'دلیل', 'همین', 'صورت'],
  در: ['نتیجه', 'مورد', 'واقع', 'این'],
  برای: ['مثال', 'اینکه', 'توضیح', 'نمونه'],
  این: ['نکته', 'بخش', 'فرمول', 'مورد'],
  از: ['جمله', 'طریق', 'نظر', 'روی'],
  با: ['توجه', 'استفاده', 'همدیگر', 'این'],
  عبارت: ['است', 'از'],
  توجه: ['کنید', 'داشته', 'به'],
  نتیجه: ['می‌گیریم', 'نهایی', 'کلی'],
  مثال: ['زیر', 'اول', 'مهم', 'ساده'],
  فرمول: ['کلی', 'اصلی', 'زیر', 'مهم'],
};

const EN_NEXT_WORD_MAP: Record<string, string[]> = {
  in: ['order', 'this', 'the', 'addition'],
  for: ['example', 'this', 'the', 'each'],
  this: ['is', 'section', 'formula', 'note'],
  the: ['following', 'result', 'main', 'first'],
  to: ['be', 'the', 'create', 'find'],
  with: ['the', 'this', 'a', 'respect'],
  as: ['a', 'the', 'follows', 'well'],
  is: ['a', 'the', 'not', 'used'],
};

function normalizePersian(str: string): string {
  return str
    .replace(/[آأإ]/g, 'ا')
    .replace(/[يئى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200C/g, '');
}

const LEARNED_WORDS_KEY = 'nivra-keyboard-learned-words-v1';

interface LearnedWordsMap {
  fa: Record<string, number>;
  en: Record<string, number>;
}

let learnedWordsCache: LearnedWordsMap | null = null;

function loadLearnedWords(): LearnedWordsMap {
  if (learnedWordsCache) return learnedWordsCache;
  try {
    const raw = localStorage.getItem(LEARNED_WORDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        learnedWordsCache = {
          fa: parsed.fa && typeof parsed.fa === 'object' ? parsed.fa : {},
          en: parsed.en && typeof parsed.en === 'object' ? parsed.en : {},
        };
        return learnedWordsCache;
      }
    }
  } catch {
    /* ignore */
  }
  learnedWordsCache = { fa: {}, en: {} };
  return learnedWordsCache;
}

export function learnWord(word: string): void {
  const clean = word.trim();
  if (clean.length < 2 || clean.length > 32) return;
  const isFa = /[\u0600-\u06FF]/.test(clean);
  const isEn = /^[a-zA-Z][a-zA-Z'-]*$/.test(clean);
  if (!isFa && !isEn) return;

  const store = loadLearnedWords();
  const bucket = isFa ? store.fa : store.en;
  const normalized = isFa ? clean : clean.toLowerCase();
  bucket[normalized] = (bucket[normalized] || 0) + 1;

  const entries = Object.entries(bucket);
  if (entries.length > 300) {
    entries.sort((a, b) => b[1] - a[1]);
    const trimmed: Record<string, number> = {};
    for (const [k, v] of entries.slice(0, 250)) trimmed[k] = v;
    if (isFa) store.fa = trimmed;
    else store.en = trimmed;
  }

  learnedWordsCache = store;
  try {
    localStorage.setItem(LEARNED_WORDS_KEY, JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

export function getWordSuggestions(
  prefix: string,
  lang: 'fa' | 'en',
  limit = 4,
  previousWord = ''
): string[] {
  const clean = prefix.trim();
  if (!clean) {
    const prev = previousWord.trim();
    if (prev) {
      const nextList =
        lang === 'fa'
          ? FA_NEXT_WORD_MAP[prev] || FA_NEXT_WORD_MAP[normalizePersian(prev)]
          : EN_NEXT_WORD_MAP[prev.toLowerCase()];
      if (nextList && nextList.length > 0) {
        return nextList.slice(0, limit);
      }
    }
    return lang === 'fa' ? FA_DEFAULT_STARTERS.slice(0, limit) : EN_DEFAULT_STARTERS.slice(0, limit);
  }

  const learned = loadLearnedWords();
  const learnedBucket = lang === 'fa' ? learned.fa : learned.en;
  const baseDict = lang === 'fa' ? FA_DICTIONARY : EN_DICTIONARY;
  const q = lang === 'fa' ? normalizePersian(clean) : clean.toLowerCase();
  const keepCapitalized = lang === 'en' && /^[A-Z]/.test(clean);

  const scored = new Map<string, number>();

  for (const [word, freq] of Object.entries(learnedBucket)) {
    const target = lang === 'fa' ? normalizePersian(word) : word.toLowerCase();
    if (target.startsWith(q)) {
      scored.set(word, (target === q ? 120 : 100) + freq * 5);
    }
  }

  for (const word of baseDict) {
    const target = lang === 'fa' ? normalizePersian(word) : word.toLowerCase();
    if (target.startsWith(q) && !scored.has(word)) {
      scored.set(word, target === q ? 70 : 50 - Math.min(30, word.length));
    }
  }

  if (scored.size < limit && q.length >= 2) {
    for (const word of baseDict) {
      const target = lang === 'fa' ? normalizePersian(word) : word.toLowerCase();
      if (!target.startsWith(q) && target.includes(q) && !scored.has(word)) {
        scored.set(word, 10);
      }
    }
  }

  return Array.from(scored.entries())
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
    .slice(0, limit)
    .map(([w]) => (keepCapitalized ? w.charAt(0).toUpperCase() + w.slice(1) : w));
}

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  items: string[];
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'study',
    label: 'جزوه و درس',
    icon: '📝',
    items: ['📝', '📌', '📍', '💡', '⚡', '🔥', '✅', '❌', '⚠️', '❗', '❓', '📖', '📚', '🎓', '🧠', '🔬', '🧪', '📐', '📏', '📊', '📈', '📉', '🗂️', '📎'],
  },
  {
    id: 'faces',
    label: 'احساسات',
    icon: '😊',
    items: ['😊', '😄', '😁', '😅', '😂', '🙂', '😉', '😍', '🤔', '🤨', '🧐', '😮', '😢', '😭', '😤', '🥳', '😎', '😴', '🙏', '👍', '👎', '👏', '🤝', '💪'],
  },
  {
    id: 'markers',
    label: 'نشانگرها',
    icon: '⭐',
    items: ['⭐', '🌟', '✨', '🎯', '🏆', '🥇', '🔑', '🔒', '🔓', '🔔', '📢', '⏳', '⏰', '📅', '➡️', '⬅️', '⬆️', '⬇️', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣'],
  },
  {
    id: 'tech',
    label: 'فنی و ابزار',
    icon: '💻',
    items: ['💻', '🖥️', '📱', '⌨️', '🖱️', '⚙️', '🛠️', '🧩', '🔗', '🌐', '📡', '💾', '📁', '📂', '🔍', '✏️', '🖊️', '🖍️', '✂️', '📋', '🚀', '💎', '🌱', '☀️'],
  },
];

const CLIPBOARD_STORAGE_KEY = 'nivra-keyboard-clipboard-v1';
const MAX_CLIPBOARD_ITEMS = 20;

export interface ClipboardItem {
  id: string;
  text: string;
  pinned?: boolean;
  ts: number;
}

export function loadClipboardHistory(): ClipboardItem[] {
  try {
    const raw = localStorage.getItem(CLIPBOARD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((x) => x && typeof x.text === 'string' && x.text.trim().length > 0);
      }
    }
  } catch {
    /* ignore */
  }
  return [];
}

export function saveClipboardHistory(items: ClipboardItem[]): void {
  try {
    localStorage.setItem(CLIPBOARD_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_CLIPBOARD_ITEMS)));
  } catch {
    /* ignore */
  }
}

export function pushClipboardText(text: string): ClipboardItem[] {
  const clean = text.trim();
  if (!clean) return loadClipboardHistory();
  const prev = loadClipboardHistory();
  const existing = prev.find((i) => i.text === clean);
  const pinned = existing?.pinned ?? false;
  const filtered = prev.filter((i) => i.text !== clean);
  const nextItem: ClipboardItem = {
    id: existing?.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: clean,
    pinned,
    ts: Date.now(),
  };
  const next = [nextItem, ...filtered].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))).slice(0, MAX_CLIPBOARD_ITEMS);
  saveClipboardHistory(next);
  return next;
}

