const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
  'image/x-ms-bmp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  'bmp',
  'heic',
  'heif',
]);

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB pre-compression

export function validateImageFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const ext = (file.name || '').toLowerCase().split('.').pop() || '';
  const validMime = mime !== '' && ALLOWED_IMAGE_TYPES.has(mime);
  const validExt = ext !== '' && ALLOWED_EXTENSIONS.has(ext);
  if ((mime && !mime.startsWith('image/') && !validExt) || (!validMime && !validExt)) {
    return 'يرجى اختيار ملف صورة صالح فقط (JPG, PNG, WebP, HEIC, AVIF, GIF, BMP)';
  }
  if (file.size > MAX_BYTES) {
    return 'حجم الصورة يتجاوز الحد الأقصى المسموح به (15 ميغابايت)';
  }
  return null;
}

export async function convertImageToWebP(
  file: File,
  maxDimension = 1600,
  quality = 0.85
): Promise<File> {
  const err = validateImageFile(file);
  if (err) {
    throw new Error(err);
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^/.]+$/, '');
            resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
          },
          'image/webp',
          quality
        );
      } catch (e) {
        URL.revokeObjectURL(objectUrl);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر قراءة ملف الصورة'));
    };
    img.src = objectUrl;
  });
}
