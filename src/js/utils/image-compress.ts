import { trText } from '../i18n/i18n.js';
import {
  detectImageFormat,
  readJpegExifOrientation,
} from './image-input-utils.js';

export type ImageQuality = 'high' | 'medium' | 'low';

interface QualityConfig {
  jpegQuality: number;
  maxDimension: number;
}

const QUALITY_CONFIGS: Record<ImageQuality, QualityConfig> = {
  high: { jpegQuality: 0.95, maxDimension: 0 },
  medium: { jpegQuality: 0.75, maxDimension: 2500 },
  low: { jpegQuality: 0.5, maxDimension: 1500 },
};

export function getSelectedQuality(): ImageQuality {
  const select = document.getElementById(
    'jpg-pdf-quality'
  ) as HTMLSelectElement | null;
  const value = select?.value;
  if (value === 'high' || value === 'medium' || value === 'low') return value;
  return 'medium';
}

async function decodeImageOriented(
  source: Blob
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(source, {
        imageOrientation: 'from-image',
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(source);
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(trText('Failed to load image')));
    };
    img.src = url;
  });
}

async function renderBlobToJpeg(
  source: Blob,
  config: QualityConfig
): Promise<Blob> {
  const decoded = await decodeImageOriented(source);
  const canvas = document.createElement('canvas');
  try {
    let width = decoded.width;
    let height = decoded.height;

    if (
      config.maxDimension > 0 &&
      (width > config.maxDimension || height > config.maxDimension)
    ) {
      const ratio = Math.min(
        config.maxDimension / width,
        config.maxDimension / height
      );
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(trText('Canvas context failed'));
    }

    // Fill opaque white background so transparent PNG/WebP/GIF pixels do not turn black in JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(decoded.source, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (!result) {
            reject(new Error(trText('Canvas toBlob failed')));
            return;
          }
          resolve(result);
        },
        'image/jpeg',
        config.jpegQuality
      );
    });

    return blob;
  } finally {
    decoded.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function compressImageFile(
  file: File,
  quality: ImageQuality
): Promise<File> {
  if (quality === 'high') {
    // Normalize rotated EXIF JPEGs at high quality so they display upright in PDF
    try {
      const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
      if (
        detectImageFormat(head) === 'jpeg' &&
        readJpegExifOrientation(head) !== 1
      ) {
        const blob = await renderBlobToJpeg(file, QUALITY_CONFIGS.high);
        const newName = file.name.replace(/\.[^.]+$/, '.jpg');
        return new File([blob], newName, { type: 'image/jpeg' });
      }
    } catch {
      // Fall through to original file (imagesToPdfLocal also applies EXIF fallback)
    }
    return file;
  }

  const config = QUALITY_CONFIGS[quality];
  try {
    const blob = await renderBlobToJpeg(file, config);
    const newName = file.name.replace(/\.[^.]+$/, '.jpg');
    return new File([blob], newName, { type: 'image/jpeg' });
  } catch (err) {
    // Only fall back to original file if canvas decode is unavailable
    if (err instanceof Error && err.message === trText('Canvas context failed')) {
      throw err;
    }
    if (err instanceof Error && err.message === trText('Canvas toBlob failed')) {
      throw err;
    }
    return file;
  }
}

export async function compressImageBytes(
  bytes: Uint8Array | ArrayBuffer,
  quality: ImageQuality
): Promise<{ bytes: Uint8Array; type: 'jpeg' | 'png' }> {
  const rawBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (quality === 'high') {
    return {
      bytes: rawBytes,
      type: 'png',
    };
  }

  const config = QUALITY_CONFIGS[quality];
  const blob = new Blob([new Uint8Array(rawBytes)]);
  try {
    const jpegBlob = await renderBlobToJpeg(blob, config);
    const arrayBuffer = await jpegBlob.arrayBuffer();
    return { bytes: new Uint8Array(arrayBuffer), type: 'jpeg' };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === trText('Canvas context failed') ||
        err.message === trText('Canvas toBlob failed'))
    ) {
      throw err;
    }
    return {
      bytes: rawBytes,
      type: 'png',
    };
  }
}
