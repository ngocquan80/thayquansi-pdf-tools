import { trText } from '../i18n/i18n.js';

export const IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.bmp',
  '.gif',
] as const;

export const ALLOWED_IMAGE_MIMES = new Set<string>([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/bmp',
  'image/x-ms-bmp',
  'image/gif',
]);

export const IMAGE_ACCEPT = IMAGE_EXTENSIONS.join(',');

export const IMAGE_FORMATS_LABEL = 'JPG, PNG, WebP, BMP, GIF';

export type DetectedImageFormat =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'bmp'
  | 'gif'
  | 'unknown';

export function getFileExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot === -1 ? '' : filename.slice(dot).toLowerCase();
}

export function isValidImageFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  if (ext) {
    return (IMAGE_EXTENSIONS as readonly string[]).includes(ext);
  }
  return ALLOWED_IMAGE_MIMES.has((file.type || '').toLowerCase());
}

export function detectImageFormat(bytes: Uint8Array): DetectedImageFormat {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'gif';
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'bmp';
  }
  return 'unknown';
}

export function readJpegExifOrientation(bytes: Uint8Array): number {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return 1;
  }
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) break;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (offset + 2 > bytes.length) break;
    const segLen = (bytes[offset] << 8) | bytes[offset + 1];
    if (segLen < 2 || offset + segLen > bytes.length) break;

    if (
      marker === 0xe1 &&
      segLen >= 16 &&
      bytes[offset + 2] === 0x45 &&
      bytes[offset + 3] === 0x78 &&
      bytes[offset + 4] === 0x69 &&
      bytes[offset + 5] === 0x66 &&
      bytes[offset + 6] === 0x00 &&
      bytes[offset + 7] === 0x00
    ) {
      const tiffStart = offset + 8;
      const segEnd = offset + segLen;
      const isLittleEndian =
        bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49;
      const isBigEndian =
        bytes[tiffStart] === 0x4d && bytes[tiffStart + 1] === 0x4d;
      if (!isLittleEndian && !isBigEndian) return 1;

      const getU16 = (pos: number): number =>
        isLittleEndian
          ? bytes[pos] | (bytes[pos + 1] << 8)
          : (bytes[pos] << 8) | bytes[pos + 1];
      const getU32 = (pos: number): number =>
        isLittleEndian
          ? (bytes[pos] |
              (bytes[pos + 1] << 8) |
              (bytes[pos + 2] << 16) |
              (bytes[pos + 3] << 24)) >>>
            0
          : ((bytes[pos] << 24) |
              (bytes[pos + 1] << 16) |
              (bytes[pos + 2] << 8) |
              bytes[pos + 3]) >>>
            0;

      if (tiffStart + 8 > segEnd) return 1;
      const ifdOffset = getU32(tiffStart + 4);
      const ifdStart = tiffStart + ifdOffset;
      if (ifdStart + 2 > segEnd) return 1;
      const entries = getU16(ifdStart);
      for (let i = 0; i < entries; i++) {
        const entryPos = ifdStart + 2 + i * 12;
        if (entryPos + 12 > segEnd) break;
        if (getU16(entryPos) === 0x0112) {
          const val = getU16(entryPos + 8);
          return val >= 1 && val <= 8 ? val : 1;
        }
      }
      return 1;
    }

    offset += segLen;
  }
  return 1;
}

export async function preprocessImageFile(file: File): Promise<File> {
  const ext = getFileExtension(file.name);

  if (ext === '.webp' || (file.type || '').toLowerCase() === 'image/webp') {
    try {
      return await new Promise<File>((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            canvas.width = 0;
            canvas.height = 0;
            reject(new Error(trText('Canvas context failed')));
            return;
          }
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          canvas.toBlob((blob) => {
            try {
              if (blob) {
                resolve(
                  new File([blob], file.name.replace(/\.webp$/i, '.png'), {
                    type: 'image/png',
                  })
                );
              } else {
                reject(new Error(trText('Canvas toBlob failed')));
              }
            } finally {
              canvas.width = 0;
              canvas.height = 0;
            }
          }, 'image/png');
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error(trText('Failed to load WebP image')));
        };
        img.src = url;
      });
    } catch (cause) {
      console.error(`Failed to convert WebP: ${file.name}`, cause);
      throw new Error(
        trText('Failed to process WebP file: {{name}}', { name: file.name }),
        { cause }
      );
    }
  }

  return file;
}
