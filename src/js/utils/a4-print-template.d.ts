import type {
  A4MarginPreset,
  A4Orientation,
  A4PaperSize,
  A4PurifierLike,
  A4RenderOptions,
  A4RenderResult,
} from '@/types';

export interface PaperMetrics {
  paperSize: A4PaperSize;
  orientation: A4Orientation;
  widthMm: number;
  heightMm: number;
  marginMm: number;
}

export declare const PAPER_DIMENSIONS_MM: Readonly<
  Record<A4PaperSize, { widthMm: number; heightMm: number }>
>;

export declare const MARGIN_PRESETS_MM: Readonly<Record<A4MarginPreset, number>>;

export declare function escapeHtmlText(value: unknown): string;

export declare function sanitizeDocumentTitle(
  rawTitle: unknown,
  fallback?: string
): string;

export declare function countReadableWords(htmlText: unknown): number;

export declare function resolvePaperMetrics(
  paperSize: A4PaperSize,
  orientation: A4Orientation,
  marginPreset: A4MarginPreset
): PaperMetrics;

export declare function normalizeFontSizePt(fontSizePt: unknown): 11 | 12 | 13;

export declare function extractHtmlTitleAndBody(rawHtml: unknown): {
  title: string;
  body: string;
};

export declare function preprocessMarkdownPageBreaks(
  markdownSource: unknown
): string;

export declare function buildA4PrintCss(options: A4RenderOptions): string;

export declare function buildA4PrintDocumentHtml(
  bodyHtml: string,
  options: A4RenderOptions
): string;

export declare function renderA4DocumentWithPurifier(
  rawSource: string,
  options: A4RenderOptions,
  purifier: A4PurifierLike
): A4RenderResult;
