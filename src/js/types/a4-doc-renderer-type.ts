export type A4SourceMode = 'markdown' | 'html';

export type A4PaperSize = 'A4' | 'A5' | 'Letter';

export type A4Orientation = 'portrait' | 'landscape';

export type A4MarginPreset = 'narrow' | 'normal' | 'wide';

export type A4ThemePreset = 'drafting' | 'exam';

export type A4FontSizePt = 11 | 12 | 13;

export interface A4RenderOptions {
  mode: A4SourceMode;
  title?: string;
  paperSize: A4PaperSize;
  orientation: A4Orientation;
  marginPreset: A4MarginPreset;
  fontSizePt: A4FontSizePt;
  theme: A4ThemePreset;
  showPrintHeaderFooter: boolean;
  stylesheetHrefs?: string[];
  inlineStyles?: string[];
  allowRemoteImages?: boolean;
}

export interface A4PurifierLike {
  addHook: (
    entryPoint: 'uponSanitizeElement' | 'uponSanitizeAttribute',
    hook: (...args: unknown[]) => void
  ) => void;
  removeHook: (
    entryPoint: 'uponSanitizeElement' | 'uponSanitizeAttribute'
  ) => void;
  sanitize: (dirty: string, config?: Record<string, unknown>) => string;
}

export interface A4RenderResult {
  bodyHtml: string;
  documentHtml: string;
  safeTitle: string;
  wordCount: number;
  hasMath: boolean;
  strippedExternalCount: number;
}
