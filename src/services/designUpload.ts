import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type DesignUploadFolder = 'custom' | 'puzzle';

export const MAX_CUSTOM_DESIGN_BYTES = 5 * 1024 * 1024; // 5 MB

const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/avif',
  'image/gif',
  'image/bmp',
  'image/x-ms-bmp',
]);

const ACCEPTED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'heic',
  'heif',
  'avif',
  'gif',
  'bmp',
]);

// Session-local preview cache mapping storage path ("custom/<uuid>.webp") -> local blob: URL.
// The custom-designs bucket is PRIVATE so shoppers must never call getPublicUrl().
const sessionPreviewMap = new Map<string, string>();

export function registerDesignPreviewUrl(path: string, previewUrl: string): void {
  if (!path || !previewUrl) return;
  sessionPreviewMap.set(path, previewUrl);
}

export function getDesignPreviewUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('blob:') || path.startsWith('data:')) return path;
  return sessionPreviewMap.get(path) || '';
}

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function isHeicFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const ext = getFileExtension(file.name || '');
  return (
    mime === 'image/heic' ||
    mime === 'image/heif' ||
    ext === 'heic' ||
    ext === 'heif'
  );
}

export function validateDesignImageFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const ext = getFileExtension(file.name || '');
  const mimeValid = mime !== '' && ACCEPTED_MIME_TYPES.has(mime);
  const extValid = ext !== '' && ACCEPTED_EXTENSIONS.has(ext);

  // Reject explicit non-image mime types (e.g. application/pdf, text/plain, video/*)
  if (mime && !mime.startsWith('image/') && !isHeicFile(file)) {
    return 'يرجى اختيار ملف صورة صالح فقط (JPG, PNG, WebP, HEIC, AVIF, GIF, BMP)';
  }
  if (!mimeValid && !extValid) {
    return 'يرجى اختيار ملف صورة صالح فقط (JPG, PNG, WebP, HEIC, AVIF, GIF, BMP)';
  }
  if (file.size === 0) {
    return 'ملف الصورة فارغ أو تالف';
  }
  if (file.size > 40 * 1024 * 1024) {
    return 'حجم الملف الأصلي كبير جداً (الحد الأقصى 40 ميغابايت قبل الضغط)';
  }
  return null;
}

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function decodeHeicBlobIfNeeded(file: File): Promise<Blob> {
  if (!isHeicFile(file)) return file;
  try {
    const mod = await import('heic2any');
    const heic2any = mod.default || (mod as unknown as typeof import('heic2any').default);
    const converted = await heic2any({
      blob: file,
      toType: 'image/png',
    });
    return Array.isArray(converted) ? converted[0] : converted;
  } catch {
    // Fallback: some browsers (Safari) decode HEIC natively via <img>
    return file;
  }
}

export async function loadDecodedImage(
  file: File
): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  const sourceBlob = await decodeHeicBlobIfNeeded(file);
  const objectUrl = URL.createObjectURL(sourceBlob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر قراءة ملف الصورة، يرجى تجربة صورة أخرى'));
    };
    img.src = objectUrl;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('تعذر تحويل الصورة إلى صيغة WebP'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

export async function compressCanvasToWebpUnderLimit(
  sourceCanvas: HTMLCanvasElement,
  initialQuality = 0.85
): Promise<Blob> {
  const maxSafeBytes = MAX_CUSTOM_DESIGN_BYTES - 16 * 1024; // strictly under 5 MB
  const qualitySteps = [initialQuality, 0.72, 0.58, 0.45, 0.35];

  for (const q of qualitySteps) {
    const blob = await canvasToWebpBlob(sourceCanvas, q);
    if (blob.size <= maxSafeBytes && blob.type === 'image/webp') {
      return blob;
    }
  }

  // Downscale dimensions progressively if still >= 5 MB
  let scaleFactor = 0.75;
  while (scaleFactor >= 0.35) {
    const targetW = Math.max(320, Math.round(sourceCanvas.width * scaleFactor));
    const targetH = Math.max(320, Math.round(sourceCanvas.height * scaleFactor));
    const resized = document.createElement('canvas');
    resized.width = targetW;
    resized.height = targetH;
    const ctx = resized.getContext('2d');
    if (ctx) {
      ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);
      for (const q of [0.75, 0.55, 0.4]) {
        const blob = await canvasToWebpBlob(resized, q);
        if (blob.size <= maxSafeBytes && blob.type === 'image/webp') {
          return blob;
        }
      }
    }
    scaleFactor -= 0.2;
  }

  throw new Error('حجم الصورة بعد الضغط ما زال يتجاوز 5 ميغابايت، يرجى اختيار صورة أصغر.');
}

export async function convertDesignImageToWebP(
  file: File,
  maxLongSide = 1600,
  initialQuality = 0.85
): Promise<{ blob: Blob; previewUrl: string }> {
  const validationErr = validateDesignImageFile(file);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const { img, objectUrl } = await loadDecodedImage(file);
  try {
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('أبعاد الصورة غير صالحة');
    }

    if (width > maxLongSide || height > maxLongSide) {
      if (width >= height) {
        height = Math.max(1, Math.round((height * maxLongSide) / width));
        width = maxLongSide;
      } else {
        width = Math.max(1, Math.round((width * maxLongSide) / height));
        height = maxLongSide;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر معالجة الصورة في المتصفح');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await compressCanvasToWebpUnderLimit(canvas, initialQuality);
    const previewUrl = URL.createObjectURL(blob);
    return { blob, previewUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface UploadDesignParams {
  file?: File;
  preConvertedBlob?: Blob;
  folder: DesignUploadFolder;
  onProgress?: (percent: number) => void;
}

export interface UploadDesignResult {
  path: string;
  previewUrl: string;
}

export async function uploadCustomDesign({
  file,
  preConvertedBlob,
  folder,
  onProgress,
}: UploadDesignParams): Promise<UploadDesignResult> {
  onProgress?.(10);

  let blob: Blob;
  let previewUrl: string;

  if (preConvertedBlob) {
    if (preConvertedBlob.size > MAX_CUSTOM_DESIGN_BYTES) {
      throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميغابايت).');
    }
    blob = preConvertedBlob;
    previewUrl = URL.createObjectURL(blob);
  } else if (file) {
    onProgress?.(22);
    const converted = await convertDesignImageToWebP(file, 1600, 0.85);
    blob = converted.blob;
    previewUrl = converted.previewUrl;
  } else {
    throw new Error('لم يتم تحديد ملف الصورة');
  }

  onProgress?.(45);

  const path = `${folder}/${generateUuidV4()}.webp`;
  registerDesignPreviewUrl(path, previewUrl);

  if (!isSupabaseConfigured || !supabase) {
    onProgress?.(100);
    return { path, previewUrl };
  }

  let currentPct = 45;
  const tick = window.setInterval(() => {
    currentPct = Math.min(92, currentPct + 7);
    onProgress?.(currentPct);
  }, 160);

  try {
    const { error } = await supabase.storage
      .from('custom-designs')
      .upload(path, blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      console.error('[custom-designs upload error]', error.message, error);
      throw new Error('فشل رفع الصورة، أعد المحاولة');
    }

    onProgress?.(100);
    return { path, previewUrl };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg !== 'فشل رفع الصورة، أعد المحاولة') {
      console.error('[custom-designs upload exception]', msg, err);
    }
    throw new Error('فشل رفع الصورة، أعد المحاولة');
  } finally {
    window.clearInterval(tick);
  }
}
