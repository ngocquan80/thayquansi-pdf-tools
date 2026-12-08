import { PDFDocument, degrees, rgb, StandardFonts, PageSizes } from 'pdf-lib';
import { loadPdfDocument } from './load-pdf-document.js';

import { trText } from '../i18n/i18n.js';

export async function mergePdfs(
  pdfBytesList: Uint8Array[]
): Promise<Uint8Array> {
  const mergedDoc = await PDFDocument.create();
  for (const bytes of pdfBytesList) {
    const srcDoc = await loadPdfDocument(bytes);
    const copiedPages = await mergedDoc.copyPages(
      srcDoc,
      srcDoc.getPageIndices()
    );
    copiedPages.forEach((page) => mergedDoc.addPage(page));
  }
  return new Uint8Array(await mergedDoc.save({ addDefaultPage: false }));
}

export async function splitPdf(
  pdfBytes: Uint8Array,
  pageIndices: number[]
): Promise<Uint8Array> {
  const srcDoc = await loadPdfDocument(pdfBytes);
  const newPdf = await PDFDocument.create();
  const copiedPages = await newPdf.copyPages(srcDoc, pageIndices);
  copiedPages.forEach((page) => newPdf.addPage(page));
  return new Uint8Array(await newPdf.save());
}

export async function rotatePdfUniform(
  pdfBytes: Uint8Array,
  angle: number
): Promise<Uint8Array> {
  const srcDoc = await loadPdfDocument(pdfBytes);
  const newPdfDoc = await PDFDocument.create();
  const pageCount = srcDoc.getPageCount();

  for (let i = 0; i < pageCount; i++) {
    const originalPage = srcDoc.getPage(i);
    const currentRotation = originalPage.getRotation().angle;
    const totalRotation = currentRotation + angle;
    const normalizedRotation = ((totalRotation % 360) + 360) % 360;

    if (normalizedRotation % 90 === 0) {
      const [copiedPage] = await newPdfDoc.copyPages(srcDoc, [i]);
      copiedPage.setRotation(degrees(normalizedRotation));
      newPdfDoc.addPage(copiedPage);
    } else {
      const embeddedPage = await newPdfDoc.embedPage(originalPage);
      const { width, height } = embeddedPage.scale(1);
      const angleRad = (totalRotation * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(angleRad));
      const absSin = Math.abs(Math.sin(angleRad));
      const newWidth = width * absCos + height * absSin;
      const newHeight = width * absSin + height * absCos;
      const newPage = newPdfDoc.addPage([newWidth, newHeight]);
      const x =
        newWidth / 2 -
        ((width / 2) * Math.cos(angleRad) - (height / 2) * Math.sin(angleRad));
      const y =
        newHeight / 2 -
        ((width / 2) * Math.sin(angleRad) + (height / 2) * Math.cos(angleRad));
      newPage.drawPage(embeddedPage, {
        x,
        y,
        width,
        height,
        rotate: degrees(totalRotation),
      });
    }
  }

  return new Uint8Array(await newPdfDoc.save());
}

export async function rotatePdfPages(
  pdfBytes: Uint8Array,
  rotations: number[]
): Promise<Uint8Array> {
  const srcDoc = await loadPdfDocument(pdfBytes);
  const newPdfDoc = await PDFDocument.create();
  const pageCount = srcDoc.getPageCount();

  for (let i = 0; i < pageCount; i++) {
    const rotation = rotations[i] || 0;
    const originalPage = srcDoc.getPage(i);
    const currentRotation = originalPage.getRotation().angle;
    const totalRotation = currentRotation + rotation;
    const normalizedRotation = ((totalRotation % 360) + 360) % 360;

    if (normalizedRotation % 90 === 0) {
      const [copiedPage] = await newPdfDoc.copyPages(srcDoc, [i]);
      copiedPage.setRotation(degrees(normalizedRotation));
      newPdfDoc.addPage(copiedPage);
    } else {
      const embeddedPage = await newPdfDoc.embedPage(originalPage);
      const { width, height } = embeddedPage.scale(1);
      const angleRad = (totalRotation * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(angleRad));
      const absSin = Math.abs(Math.sin(angleRad));
      const newWidth = width * absCos + height * absSin;
      const newHeight = width * absSin + height * absCos;
      const newPage = newPdfDoc.addPage([newWidth, newHeight]);
      const x =
        newWidth / 2 -
        ((width / 2) * Math.cos(angleRad) - (height / 2) * Math.sin(angleRad));
      const y =
        newHeight / 2 -
        ((width / 2) * Math.sin(angleRad) + (height / 2) * Math.cos(angleRad));
      newPage.drawPage(embeddedPage, {
        x,
        y,
        width,
        height,
        rotate: degrees(totalRotation),
      });
    }
  }

  return new Uint8Array(await newPdfDoc.save());
}

export async function deletePdfPages(
  pdfBytes: Uint8Array,
  pagesToDelete: Set<number>
): Promise<Uint8Array> {
  const srcDoc = await loadPdfDocument(pdfBytes);
  const totalPages = srcDoc.getPageCount();

  const pagesToKeep: number[] = [];
  for (let i = 0; i < totalPages; i++) {
    if (!pagesToDelete.has(i + 1)) {
      pagesToKeep.push(i);
    }
  }

  if (pagesToKeep.length === 0)
    throw new Error(trText('Cannot delete all pages'));

  const newPdf = await PDFDocument.create();
  const copiedPages = await newPdf.copyPages(srcDoc, pagesToKeep);
  copiedPages.forEach((page) => newPdf.addPage(page));
  return new Uint8Array(await newPdf.save());
}

export function parsePageRange(rangeStr: string, totalPages: number): number[] {
  const indices: Set<number> = new Set();
  const parts = rangeStr.split(',').map((s) => s.trim());

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Math.max(1, parseInt(startStr, 10) || 1);
      const end = Math.min(totalPages, parseInt(endStr, 10) || totalPages);
      for (let i = start; i <= end; i++) {
        indices.add(i - 1);
      }
    } else {
      const page = parseInt(part, 10);
      if (page >= 1 && page <= totalPages) {
        indices.add(page - 1);
      }
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

export function parseDeletePages(str: string, totalPages: number): Set<number> {
  const pages = new Set<number>();
  const parts = str.split(',').map((s) => s.trim());

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Math.max(1, parseInt(startStr, 10) || 1);
      const end = Math.min(totalPages, parseInt(endStr, 10) || totalPages);
      for (let i = start; i <= end; i++) pages.add(i);
    } else {
      const page = parseInt(part, 10);
      if (page >= 1 && page <= totalPages) pages.add(page);
    }
  }

  return pages;
}

export interface TileLayoutOptions {
  pageWidth: number;
  pageHeight: number;
  itemWidth: number;
  itemHeight: number;
  angle: number;
  gapX: number;
  gapY: number;
}

export const DEFAULT_TILE_GAP_X = 0.25;
export const DEFAULT_TILE_GAP_Y = 0.75;
const MAX_TILES = 1500;

export function computeTileCenters(
  options: TileLayoutOptions
): { x: number; y: number }[] {
  const { pageWidth, pageHeight, itemWidth, itemHeight } = options;
  if (
    !(pageWidth > 0) ||
    !(pageHeight > 0) ||
    !(itemWidth > 0) ||
    !(itemHeight > 0) ||
    !Number.isFinite(options.angle)
  ) {
    return [];
  }

  const rad = (options.angle * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const vx = -Math.sin(rad);
  const vy = Math.cos(rad);

  let stepX = Math.max(itemWidth * (1 + Math.max(0, options.gapX)), 1);
  let stepY = Math.max(itemHeight * (1 + Math.max(0, options.gapY)), 1);

  const density = (pageWidth * pageHeight) / (stepX * stepY);
  if (density > MAX_TILES) {
    const factor = Math.sqrt(density / MAX_TILES);
    stepX *= factor;
    stepY *= factor;
  }

  const centerX = pageWidth / 2;
  const centerY = pageHeight / 2;
  const reach = Math.hypot(pageWidth, pageHeight) / 2;
  const radius = Math.hypot(itemWidth, itemHeight) / 2;
  const halfExtentX =
    (Math.abs(ux) * itemWidth + Math.abs(vx) * itemHeight) / 2;
  const halfExtentY =
    (Math.abs(uy) * itemWidth + Math.abs(vy) * itemHeight) / 2;
  const iMax = Math.ceil((reach + radius) / stepX);
  const jMax = Math.ceil((reach + radius) / stepY);

  const centers: { x: number; y: number }[] = [];
  for (let j = -jMax; j <= jMax; j++) {
    for (let i = -iMax; i <= iMax; i++) {
      const x = centerX + i * stepX * ux + j * stepY * vx;
      const y = centerY + i * stepX * uy + j * stepY * vy;
      if (
        x + halfExtentX < 0 ||
        x - halfExtentX > pageWidth ||
        y + halfExtentY < 0 ||
        y - halfExtentY > pageHeight
      ) {
        continue;
      }
      centers.push({ x, y });
      if (centers.length >= MAX_TILES * 2) return centers;
    }
  }

  return centers;
}

export interface TextWatermarkOptions {
  text: string;
  fontSize: number;
  color: { r: number; g: number; b: number };
  opacity: number;
  angle: number;
  x?: number;
  y?: number;
  pageIndices?: number[];
  tile?: boolean;
  tileGapX?: number;
  tileGapY?: number;
}

interface PageVisualGeometry {
  ox: number;
  oy: number;
  bw: number;
  bh: number;
  rot: number;
  visW: number;
  visH: number;
}

function getPageVisualGeometry(
  page: ReturnType<PDFDocument['getPages']>[number]
): PageVisualGeometry {
  const mediaBox = page.getMediaBox();
  const cropBox = page.getCropBox() || mediaBox;
  const left = Math.max(mediaBox.x, cropBox.x);
  const bottom = Math.max(mediaBox.y, cropBox.y);
  const right = Math.min(
    mediaBox.x + mediaBox.width,
    cropBox.x + cropBox.width
  );
  const top = Math.min(
    mediaBox.y + mediaBox.height,
    cropBox.y + cropBox.height
  );
  const valid = right > left && top > bottom;
  const ox = valid ? left : mediaBox.x;
  const oy = valid ? bottom : mediaBox.y;
  const bw = valid ? right - left : mediaBox.width;
  const bh = valid ? top - bottom : mediaBox.height;
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  const visW = rot === 90 || rot === 270 ? bh : bw;
  const visH = rot === 90 || rot === 270 ? bw : bh;
  return { ox, oy, bw, bh, rot, visW, visH };
}

function visualToPdfPoint(
  vx: number,
  vy: number,
  geom: PageVisualGeometry
): { x: number; y: number } {
  const { ox, oy, bw, bh, rot } = geom;
  if (rot === 90) {
    return { x: ox + bw - vy, y: oy + vx };
  }
  if (rot === 180) {
    return { x: ox + bw - vx, y: oy + bh - vy };
  }
  if (rot === 270) {
    return { x: ox + vy, y: oy + bh - vx };
  }
  return { x: ox + vx, y: oy + vy };
}

export async function addTextWatermark(
  pdfBytes: Uint8Array,
  options: TextWatermarkOptions
): Promise<Uint8Array> {
  const pdfDoc = await loadPdfDocument(pdfBytes);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(trText('Failed to create canvas context'));

  let imageBytes: Uint8Array;
  const dpr = 2;
  try {
    const colorR = Math.round(options.color.r * 255);
    const colorG = Math.round(options.color.g * 255);
    const colorB = Math.round(options.color.b * 255);
    const fontStr = `bold ${options.fontSize * dpr}px "DM Sans", "Segoe UI", "Noto Sans", Arial, sans-serif`;

    const lines = options.text.split(/\r?\n/);
    const lineHeight = Math.ceil(options.fontSize * dpr * 1.35);

    ctx.font = fontStr;
    let maxLineWidth = 0;
    for (const line of lines) {
      const m = ctx.measureText(line);
      if (m.width > maxLineWidth) maxLineWidth = m.width;
    }

    canvas.width = Math.max(4, Math.ceil(maxLineWidth) + 8);
    canvas.height = Math.max(4, Math.ceil(lineHeight * lines.length + options.fontSize * dpr * 0.25));

    ctx.font = fontStr;
    ctx.fillStyle = `rgb(${colorR}, ${colorG}, ${colorB})`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const startY =
      (canvas.height - lineHeight * (lines.length - 1)) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, canvas.width / 2, startY + idx * lineHeight);
    });

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) =>
          b ? resolve(b) : reject(new Error(trText('Canvas toBlob failed'))),
        'image/png'
      );
    });
    imageBytes = new Uint8Array(await blob.arrayBuffer());
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }

  const image = await pdfDoc.embedPng(imageBytes);
  const pages = pdfDoc.getPages();
  const posX = options.x ?? 0.5;
  const posY = options.y ?? 0.5;
  const imgWidth = image.width / dpr;
  const imgHeight = image.height / dpr;

  const rad = (options.angle * Math.PI) / 180;
  const halfW = imgWidth / 2;
  const halfH = imgHeight / 2;

  const targetIndices = options.pageIndices ?? pages.map((_, i) => i);
  for (const idx of targetIndices) {
    const page = pages[idx];
    if (!page) continue;
    const geom = getPageVisualGeometry(page);
    const centers = options.tile
      ? computeTileCenters({
          pageWidth: geom.visW,
          pageHeight: geom.visH,
          itemWidth: imgWidth,
          itemHeight: imgHeight,
          angle: options.angle,
          gapX: options.tileGapX ?? DEFAULT_TILE_GAP_X,
          gapY: options.tileGapY ?? DEFAULT_TILE_GAP_Y,
        })
      : [{ x: posX * geom.visW, y: posY * geom.visH }];

    for (const { x: cx, y: cy } of centers) {
      const vblX = cx - Math.cos(rad) * halfW + Math.sin(rad) * halfH;
      const vblY = cy - Math.sin(rad) * halfW - Math.cos(rad) * halfH;
      const pdfPos = visualToPdfPoint(vblX, vblY, geom);
      page.drawImage(image, {
        x: pdfPos.x,
        y: pdfPos.y,
        width: imgWidth,
        height: imgHeight,
        opacity: options.opacity,
        rotate: degrees(options.angle + geom.rot),
      });
    }
  }

  return new Uint8Array(await pdfDoc.save());
}

export interface ImageWatermarkOptions {
  imageBytes: Uint8Array;
  imageType: 'png' | 'jpg';
  opacity: number;
  angle: number;
  scale: number;
  x?: number;
  y?: number;
  pageIndices?: number[];
  tile?: boolean;
  tileGapX?: number;
  tileGapY?: number;
}

export async function addImageWatermark(
  pdfBytes: Uint8Array,
  options: ImageWatermarkOptions
): Promise<Uint8Array> {
  const pdfDoc = await loadPdfDocument(pdfBytes);
  const image =
    options.imageType === 'png'
      ? await pdfDoc.embedPng(options.imageBytes)
      : await pdfDoc.embedJpg(options.imageBytes);
  const pages = pdfDoc.getPages();
  const posX = options.x ?? 0.5;
  const posY = options.y ?? 0.5;

  const imgWidth = image.width * options.scale;
  const imgHeight = image.height * options.scale;
  const rad = (options.angle * Math.PI) / 180;
  const halfW = imgWidth / 2;
  const halfH = imgHeight / 2;

  const targetIndices = options.pageIndices ?? pages.map((_, i) => i);
  for (const idx of targetIndices) {
    const page = pages[idx];
    if (!page) continue;
    const geom = getPageVisualGeometry(page);
    const centers = options.tile
      ? computeTileCenters({
          pageWidth: geom.visW,
          pageHeight: geom.visH,
          itemWidth: imgWidth,
          itemHeight: imgHeight,
          angle: options.angle,
          gapX: options.tileGapX ?? DEFAULT_TILE_GAP_X,
          gapY: options.tileGapY ?? DEFAULT_TILE_GAP_Y,
        })
      : [{ x: posX * geom.visW, y: posY * geom.visH }];

    for (const { x: cx, y: cy } of centers) {
      const vblX = cx - Math.cos(rad) * halfW + Math.sin(rad) * halfH;
      const vblY = cy - Math.sin(rad) * halfW - Math.cos(rad) * halfH;
      const pdfPos = visualToPdfPoint(vblX, vblY, geom);
      page.drawImage(image, {
        x: pdfPos.x,
        y: pdfPos.y,
        width: imgWidth,
        height: imgHeight,
        opacity: options.opacity,
        rotate: degrees(options.angle + geom.rot),
      });
    }
  }

  return new Uint8Array(await pdfDoc.save());
}

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-center'
  | 'top-left'
  | 'top-right';
export type PageNumberFormat = 'simple' | 'page_x_of_y';

export interface PageNumberOptions {
  position: PageNumberPosition;
  fontSize: number;
  format: PageNumberFormat;
  color: { r: number; g: number; b: number };
}

export async function addPageNumbers(
  pdfBytes: Uint8Array,
  options: PageNumberOptions
): Promise<Uint8Array> {
  const pdfDoc = await loadPdfDocument(pdfBytes);
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  for (let i = 0; i < totalPages; i++) {
    const page = pages[i];
    const geom = getPageVisualGeometry(page);
    const width = geom.visW;
    const height = geom.visH;

    const pageNumText =
      options.format === 'page_x_of_y'
        ? `${i + 1} / ${totalPages}`
        : `${i + 1}`;

    const textWidth = helveticaFont.widthOfTextAtSize(
      pageNumText,
      options.fontSize
    );
    const textHeight = options.fontSize;

    const minMargin = 8;
    const maxMargin = 40;
    const marginPercentage = 0.04;

    const horizontalMargin = Math.max(
      minMargin,
      Math.min(maxMargin, width * marginPercentage)
    );
    const verticalMargin = Math.max(
      minMargin,
      Math.min(maxMargin, height * marginPercentage)
    );

    const safeHorizontalMargin = Math.max(horizontalMargin, textWidth / 2 + 3);
    const safeVerticalMargin = Math.max(verticalMargin, textHeight + 3);

    let vx = 0;
    let vy = 0;

    switch (options.position) {
      case 'bottom-center':
        vx = Math.max(
          safeHorizontalMargin,
          Math.min(
            width - safeHorizontalMargin - textWidth,
            (width - textWidth) / 2
          )
        );
        vy = safeVerticalMargin;
        break;
      case 'bottom-left':
        vx = safeHorizontalMargin;
        vy = safeVerticalMargin;
        break;
      case 'bottom-right':
        vx = Math.max(
          safeHorizontalMargin,
          width - safeHorizontalMargin - textWidth
        );
        vy = safeVerticalMargin;
        break;
      case 'top-center':
        vx = Math.max(
          safeHorizontalMargin,
          Math.min(
            width - safeHorizontalMargin - textWidth,
            (width - textWidth) / 2
          )
        );
        vy = height - safeVerticalMargin - textHeight;
        break;
      case 'top-left':
        vx = safeHorizontalMargin;
        vy = height - safeVerticalMargin - textHeight;
        break;
      case 'top-right':
        vx = Math.max(
          safeHorizontalMargin,
          width - safeHorizontalMargin - textWidth
        );
        vy = height - safeVerticalMargin - textHeight;
        break;
    }

    vx = Math.max(3, Math.min(width - textWidth - 3, vx));
    vy = Math.max(3, Math.min(height - textHeight - 3, vy));

    const pdfPos = visualToPdfPoint(vx, vy, geom);

    page.drawText(pageNumText, {
      x: pdfPos.x,
      y: pdfPos.y,
      font: helveticaFont,
      size: options.fontSize,
      color: rgb(options.color.r, options.color.g, options.color.b),
      ...(geom.rot !== 0 ? { rotate: degrees(geom.rot) } : {}),
    });
  }

  return new Uint8Array(await pdfDoc.save());
}

export interface FixPageSizeOptions {
  targetSize: string;
  orientation: string;
  scalingMode: string;
  backgroundColor: { r: number; g: number; b: number };
  customWidth?: number;
  customHeight?: number;
  customUnits?: string;
}

export async function fixPageSize(
  pdfBytes: Uint8Array,
  options: FixPageSizeOptions
): Promise<Uint8Array> {
  let targetWidth: number;
  let targetHeight: number;

  if (options.targetSize.toLowerCase() === 'custom') {
    const w = options.customWidth ?? 210;
    const h = options.customHeight ?? 297;
    const units = (options.customUnits ?? 'mm').toLowerCase();
    if (units === 'in') {
      targetWidth = w * 72;
      targetHeight = h * 72;
    } else {
      targetWidth = w * (72 / 25.4);
      targetHeight = h * (72 / 25.4);
    }
  } else {
    const selected =
      PageSizes[options.targetSize as keyof typeof PageSizes] || PageSizes.A4;
    targetWidth = selected[0];
    targetHeight = selected[1];
  }

  const orientation = options.orientation.toLowerCase();
  if (orientation === 'landscape' && targetWidth < targetHeight) {
    [targetWidth, targetHeight] = [targetHeight, targetWidth];
  } else if (orientation === 'portrait' && targetWidth > targetHeight) {
    [targetWidth, targetHeight] = [targetHeight, targetWidth];
  }

  const sourceDoc = await loadPdfDocument(pdfBytes);
  const outputDoc = await PDFDocument.create();

  for (const sourcePage of sourceDoc.getPages()) {
    const { width: sourceWidth, height: sourceHeight } = sourcePage.getSize();
    const embeddedPage = await outputDoc.embedPage(sourcePage);

    let pageTargetWidth = targetWidth;
    let pageTargetHeight = targetHeight;

    if (orientation === 'auto') {
      const isSourceLandscape = sourceWidth > sourceHeight;
      const isTargetLandscape = pageTargetWidth > pageTargetHeight;
      if (isSourceLandscape !== isTargetLandscape) {
        [pageTargetWidth, pageTargetHeight] = [
          pageTargetHeight,
          pageTargetWidth,
        ];
      }
    }

    const outputPage = outputDoc.addPage([pageTargetWidth, pageTargetHeight]);
    outputPage.drawRectangle({
      x: 0,
      y: 0,
      width: pageTargetWidth,
      height: pageTargetHeight,
      color: rgb(
        options.backgroundColor.r,
        options.backgroundColor.g,
        options.backgroundColor.b
      ),
    });

    const scaleX = pageTargetWidth / sourceWidth;
    const scaleY = pageTargetHeight / sourceHeight;
    const useFill = options.scalingMode.toLowerCase() === 'fill';
    const scale = useFill ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);

    const scaledWidth = sourceWidth * scale;
    const scaledHeight = sourceHeight * scale;

    const x = (pageTargetWidth - scaledWidth) / 2;
    const y = (pageTargetHeight - scaledHeight) / 2;

    outputPage.drawPage(embeddedPage, {
      x,
      y,
      width: scaledWidth,
      height: scaledHeight,
    });
  }

  return new Uint8Array(await outputDoc.save());
}
