import { GenerateContentResponse, GoogleGenAI, ThinkingLevel } from '@google/genai';

export type OcrMode = 'exact' | 'structured' | 'latex';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'کلید API سرویس هوش مصنوعی تنظیم نشده است. لطفاً کلید GEMINI_API_KEY را در بخش Settings > Secrets بررسی کنید.'
    ) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function buildInstructionForMode(mode: OcrMode): { systemInstruction: string; userPrompt: string } {
  const baseRules =
    'You are an accurate OCR and note-transcription assistant. ' +
    'Extract all readable text from the provided image faithfully in the original language(s) (Persian, English, Arabic, etc.) without translating, summarizing, or inventing content. ' +
    'Return ONLY the extracted text directly with no introductory or concluding remarks, and do not wrap the whole response in markdown code fences.';

  if (mode === 'structured') {
    return {
      systemInstruction:
        baseRules +
        ' Organize the transcribed text into clean, readable paragraphs, use "- " for bullet lists and "1. " for numbered lists where appropriate, and keep mathematical formulas in LaTeX ($...$ or $$...$$) if present.',
      userPrompt:
        'متن این تصویر را با دقت کامل استخراج کن و به صورت مرتب و خوانا (با پاراگراف‌بندی و لیست "- " یا "1. " در صورت وجود) بازنویسی کن. فقط خود متن استخراج‌شده را برگردان.',
    };
  }

  if (mode === 'latex') {
    return {
      systemInstruction:
        baseRules +
        ' Pay special attention to mathematical, physics, and chemistry expressions, equations, fractions, integrals, matrices, and Greek symbols, transcribing them accurately using inline LaTeX ($...$) or display LaTeX ($$...$$).',
      userPrompt:
        'تمام متن‌ها و فرمول‌های ریاضی/علمی موجود در این تصویر را با دقت استخراج کن و فرمول‌ها را در قالب استاندارد LaTeX ($...$ یا $$...$$) بنویس. فقط متن خروجی را برگردان.',
    };
  }

  return {
    systemInstruction:
      baseRules +
      ' Preserve the original line breaks, paragraph spacing, bullet/numbered list items, and mathematical expressions ($...$ / $$...$$ if clearly mathematical) as closely as possible.',
    userPrompt:
      'تمام متن موجود در این تصویر را عیناً و با بیشترین دقت استخراج کن. فقط خود متن استخراج‌شده را بدون هیچ توضیح اضافه‌ای برگردان.',
  };
}

function normalizeMimeType(rawMime: string): string {
  const clean = rawMime.split(';')[0].trim().toLowerCase();
  if (clean === 'image/jpg') return 'image/jpeg';
  return clean;
}

function parseImageInput(dataUrl: string): { mimeType: string; base64Data: string } {
  const match = dataUrl.match(
    /^data:([a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+(?:;[a-zA-Z0-9!#$&^_+=-]+)*)?;base64,([\s\S]+)$/
  );
  if (!match) {
    const err = new Error('فرمت تصویر ارسالی معتبر نیست.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const mimeType = normalizeMimeType(match[1] || '');
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    const err = new Error('فرمت تصویر پشتیبانی نمی‌شود. از PNG، JPEG، WEBP یا GIF استفاده کنید.') as Error & {
      status?: number;
    };
    err.status = 400;
    throw err;
  }

  const base64Data = match[2].replace(/\s+/g, '');
  if (!base64Data) {
    const err = new Error('داده‌های تصویر خالی است.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
  if (estimatedBytes > MAX_IMAGE_BYTES) {
    const err = new Error('حجم تصویر نباید بیشتر از ۲۰ مگابایت باشد.') as Error & { status?: number };
    err.status = 413;
    throw err;
  }

  return { mimeType, base64Data };
}

function classifyGeminiError(err: any): { status: number; message: string; retryable: boolean } {
  const rawMsg = String(err?.message || err || '');
  const statusCode = Number(err?.status || err?.code || 0);

  if (
    statusCode === 403 ||
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('API_KEY_INVALID') ||
    rawMsg.includes('API key not valid')
  ) {
    return {
      status: statusCode === 403 ? 403 : 400,
      message: 'کلید API سرویس هوش مصنوعی معتبر نیست یا مجوز ندارد. لطفاً کلید را در Settings > Secrets بررسی کنید.',
      retryable: false,
    };
  }

  if (statusCode === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'سقف درخواست سرویس هوش مصنوعی موقتاً تکمیل شده است. لطفاً چند لحظه صبر کنید یا کلید دارای پلن بالاتر را در Settings > Secrets انتخاب کنید.',
      retryable: true,
    };
  }

  if (statusCode === 404 || rawMsg.includes('NOT_FOUND')) {
    return {
      status: 502,
      message: 'مدل هوش مصنوعی در دسترس نیست. لطفاً مجدداً تلاش کنید.',
      retryable: false,
    };
  }

  if (statusCode === 400 || statusCode === 413) {
    return {
      status: statusCode,
      message: rawMsg || 'درخواست نامعتبر است.',
      retryable: false,
    };
  }

  return {
    status: 502,
    message: 'خطا در ارتباط با سرویس هوش مصنوعی. لطفاً دوباره تلاش کنید.',
    retryable: true,
  };
}

export async function extractTextFromImage(dataUrl: string, mode: OcrMode = 'exact'): Promise<string> {
  const { mimeType, base64Data } = parseImageInput(dataUrl);
  const ai = getGeminiClient();
  const { systemInstruction, userPrompt } = buildInstructionForMode(mode);

  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: userPrompt,
            },
          ],
        },
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const extracted = (response.text || '').trim();
      if (!extracted) {
        const emptyErr = new Error('متنی در این تصویر شناسایی نشد.') as Error & { status?: number };
        emptyErr.status = 422;
        throw emptyErr;
      }

      return extracted;
    } catch (err: any) {
      if (err?.status === 422) {
        throw err;
      }
      lastError = err;
      const classified = classifyGeminiError(err);
      if (!classified.retryable || attempt === maxAttempts) {
        const finalErr = new Error(classified.message) as Error & { status?: number };
        finalErr.status = classified.status;
        throw finalErr;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }

  const classified = classifyGeminiError(lastError);
  const finalErr = new Error(classified.message) as Error & { status?: number };
  finalErr.status = classified.status;
  throw finalErr;
}
