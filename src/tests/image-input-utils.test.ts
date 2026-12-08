import { describe, it, expect } from 'vitest';
import {
  IMAGE_EXTENSIONS,
  IMAGE_ACCEPT,
  IMAGE_FORMATS_LABEL,
  getFileExtension,
  isValidImageFile,
  detectImageFormat,
  readJpegExifOrientation,
  preprocessImageFile,
} from '@/js/utils/image-input-utils';

describe('image-input-utils (slim 6-format teacher edition)', () => {
  describe('IMAGE_EXTENSIONS', () => {
    it('supports strictly the 6 safe raster formats', () => {
      expect(Array.from(IMAGE_EXTENSIONS)).toEqual([
        '.jpg',
        '.jpeg',
        '.png',
        '.webp',
        '.bmp',
        '.gif',
      ]);
    });
  });

  describe('IMAGE_ACCEPT', () => {
    it('is a comma-joined extension list usable as input.accept', () => {
      expect(IMAGE_ACCEPT).toContain('.jpg');
      expect(IMAGE_ACCEPT).toContain('.png');
      expect(IMAGE_ACCEPT).toContain('.webp');
      expect(IMAGE_ACCEPT.split(',')).toEqual(Array.from(IMAGE_EXTENSIONS));
    });
  });

  describe('IMAGE_FORMATS_LABEL', () => {
    it('lists strictly the 6 supported formats', () => {
      expect(IMAGE_FORMATS_LABEL).toBe('JPG, PNG, WebP, BMP, GIF');
    });
  });

  describe('getFileExtension', () => {
    it('returns lowercased extension with leading dot', () => {
      expect(getFileExtension('photo.WEBP')).toBe('.webp');
      expect(getFileExtension('a.JPG')).toBe('.jpg');
    });

    it('returns empty string when no dot present', () => {
      expect(getFileExtension('Makefile')).toBe('');
    });

    it('handles multiple dots', () => {
      expect(getFileExtension('my.photo.png')).toBe('.png');
    });
  });

  describe('isValidImageFile', () => {
    it('accepts supported formats even with empty MIME type', () => {
      for (const name of ['pic.jpg', 'pic.JPEG', 'pic.png', 'pic.webp', 'pic.bmp', 'pic.gif']) {
        const file = new File([new Uint8Array(8)], name, { type: '' });
        expect(isValidImageFile(file), name).toBe(true);
      }
    });

    it('accepts .png file with proper MIME', () => {
      const file = new File([new Uint8Array(8)], 'pic.png', {
        type: 'image/png',
      });
      expect(isValidImageFile(file)).toBe(true);
    });

    it('rejects unsupported image formats even with image/* MIME (HEIC, TIFF, SVG, AVIF)', () => {
      const unsupported = [
        new File([new Uint8Array(8)], 'IMG_0001.HEIC', { type: 'image/heic' }),
        new File([new Uint8Array(8)], 'scan.tiff', { type: 'image/tiff' }),
        new File([new Uint8Array(8)], 'vector.svg', { type: 'image/svg+xml' }),
        new File([new Uint8Array(8)], 'photo.avif', { type: 'image/avif' }),
      ];
      for (const f of unsupported) {
        expect(isValidImageFile(f), f.name).toBe(false);
      }
    });

    it('rejects non-image files', () => {
      const file = new File([new Uint8Array(8)], 'doc.pdf', {
        type: 'application/pdf',
      });
      expect(isValidImageFile(file)).toBe(false);
    });

    it('rejects unknown extension with empty MIME', () => {
      const file = new File([new Uint8Array(8)], 'data.bin', { type: '' });
      expect(isValidImageFile(file)).toBe(false);
    });
  });

  describe('detectImageFormat (magic bytes)', () => {
    it('detects PNG, JPEG, GIF, BMP, and WebP signatures', () => {
      expect(
        detectImageFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      ).toBe('png');
      expect(detectImageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
      expect(detectImageFormat(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe('gif');
      expect(detectImageFormat(new Uint8Array([0x42, 0x4d, 0x00, 0x00]))).toBe('bmp');
      expect(
        detectImageFormat(
          new Uint8Array([
            0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
          ])
        )
      ).toBe('webp');
      expect(detectImageFormat(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe('unknown');
    });
  });

  describe('readJpegExifOrientation', () => {
    it('returns 1 for non-JPEG or JPEG without EXIF orientation', () => {
      expect(readJpegExifOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(1);
      expect(readJpegExifOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBe(1);
    });

    it('reads orientation 6 (90 deg CW) from little-endian EXIF APP1 block', () => {
      const jpegWithExif6 = new Uint8Array([
        0xff, 0xd8,
        0xff, 0xe1, 0x00, 0x22,
        0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
        0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
        0x01, 0x00,
        0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00,
        0xff, 0xd9,
      ]);
      expect(readJpegExifOrientation(jpegWithExif6)).toBe(6);
    });
  });

  describe('preprocessImageFile', () => {
    it('returns original file unchanged for .png and .jpg', async () => {
      const png = new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' });
      const jpg = new File([new Uint8Array([1, 2, 3])], 'a.jpg', { type: 'image/jpeg' });
      expect(await preprocessImageFile(png)).toBe(png);
      expect(await preprocessImageFile(jpg)).toBe(jpg);
    });
  });
});
