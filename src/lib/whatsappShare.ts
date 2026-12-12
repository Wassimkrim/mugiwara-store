import { buildWhatsappOrderUrl } from './orderMessage';

export type WhatsappShareMethod =
  | 'native_share'
  | 'clipboard_and_wa'
  | 'download_and_wa'
  | 'wa_only'
  | 'cancelled';

export interface WhatsappShareResult {
  method: WhatsappShareMethod;
  popupBlocked: boolean;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image for WhatsApp sharing'));
    img.src = src;
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function imageUrlToPngFile(
  sourceUrl: string,
  filename: string
): Promise<File | null> {
  if (!sourceUrl || typeof document === 'undefined') return null;
  try {
    const img = await loadImageElement(sourceUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return null;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await canvasToPngBlob(canvas);
    if (!pngBlob) return null;
    return new File([pngBlob], filename, { type: 'image/png' });
  } catch {
    return null;
  }
}

export async function preparePngFilesFromUrls(
  urls: string[],
  filePrefix = 'hex-frame'
): Promise<File[]> {
  const uniqueUrls = Array.from(new Set(urls.map((u) => (u || '').trim()).filter(Boolean)));
  if (uniqueUrls.length === 0) return [];

  const converted = await Promise.all(
    uniqueUrls.map((url, idx) => imageUrlToPngFile(url, `${filePrefix}-${idx + 1}.png`))
  );
  return converted.filter((f): f is File => f !== null);
}

export function canNativeShareFiles(files: File[]): boolean {
  if (files.length === 0 || typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

async function tryCopySinglePngToClipboard(file: File): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    typeof ClipboardItem === 'undefined' ||
    !navigator.clipboard?.write
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': file,
      }),
    ]);
    return true;
  } catch {
    return false;
  }
}

function triggerFileDownload(file: File): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const objUrl = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = objUrl;
    anchor.download = file.name || 'hex-frame.png';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    return true;
  } catch {
    return false;
  }
}

function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isMobileBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const uaMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  return uaMobile || coarsePointer;
}

export function openWhatsappUrl(waUrl: string): { opened: boolean; popupBlocked: boolean } {
  if (!waUrl || typeof window === 'undefined') {
    return { opened: false, popupBlocked: false };
  }
  const inIframe = isInsideIframe();
  try {
    // On mobile outside an iframe, direct navigation jumps straight into the WhatsApp seller chat app
    if (isMobileBrowser() && !inIframe) {
      window.location.href = waUrl;
      return { opened: true, popupBlocked: false };
    }

    const popup = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      if (!inIframe) {
        window.location.href = waUrl;
        return { opened: true, popupBlocked: false };
      }
      return { opened: false, popupBlocked: true };
    }
    return { opened: true, popupBlocked: false };
  } catch {
    return { opened: false, popupBlocked: true };
  }
}

export async function shareImagesAndTextToWhatsapp(params: {
  waNumberDigits: string;
  text: string;
  files: File[];
}): Promise<WhatsappShareResult> {
  const { waNumberDigits, text, files } = params;
  const waUrl = buildWhatsappOrderUrl(waNumberDigits, text);
  if (!waUrl) {
    return { method: 'wa_only', popupBlocked: false };
  }

  // On mobile devices or when no image files are present, jump straight to the seller's WhatsApp chat
  // without opening the generic OS share sheet or contact picker.
  if (isMobileBrowser() || files.length === 0) {
    const openRes = openWhatsappUrl(waUrl);
    return {
      method: 'wa_only',
      popupBlocked: openRes.popupBlocked,
    };
  }

  // On desktop browsers: copy single image to clipboard (for Ctrl+V) or download files, then open seller's wa.me chat
  let copied = false;
  let downloaded = false;

  if (files.length === 1) {
    copied = await tryCopySinglePngToClipboard(files[0]);
    if (!copied) {
      downloaded = triggerFileDownload(files[0]);
    }
  } else if (files.length > 1) {
    for (const file of files) {
      if (triggerFileDownload(file)) {
        downloaded = true;
      }
    }
  }

  const openRes = openWhatsappUrl(waUrl);

  const method: WhatsappShareMethod = copied
    ? 'clipboard_and_wa'
    : downloaded
      ? 'download_and_wa'
      : 'wa_only';

  return {
    method,
    popupBlocked: openRes.popupBlocked,
  };
}
