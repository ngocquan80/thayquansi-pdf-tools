import MarkdownIt from 'markdown-it';
import { sub } from '@mdit/plugin-sub';
import { sup } from '@mdit/plugin-sup';
import { footnote } from '@mdit/plugin-footnote';
import { mark } from '@mdit/plugin-mark';
import { tasklist } from '@mdit/plugin-tasklist';
import { katex as katexPlugin } from '@mdit/plugin-katex-slim';

export const PAPER_DIMENSIONS_MM = Object.freeze({
  A4: { widthMm: 210, heightMm: 297 },
  A5: { widthMm: 148, heightMm: 210 },
  Letter: { widthMm: 215.9, heightMm: 279.4 },
});

export const MARGIN_PRESETS_MM = Object.freeze({
  narrow: 10,
  normal: 18,
  wide: 25,
});

const ALLOWED_FONT_SIZES = new Set([11, 12, 13]);

export function escapeHtmlText(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeDocumentTitle(rawTitle, fallback = 'tai-lieu-a4') {
  const cleaned = String(rawTitle ?? '')
    .replace(/[<>:"/\\|?*\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

export function countReadableWords(htmlText) {
  const plain = String(htmlText ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return 0;
  return plain.split(' ').length;
}

export function resolvePaperMetrics(paperSize, orientation, marginPreset) {
  const base =
    PAPER_DIMENSIONS_MM[paperSize] || PAPER_DIMENSIONS_MM.A4;
  const isLandscape = orientation === 'landscape';
  const marginMm =
    MARGIN_PRESETS_MM[marginPreset] ?? MARGIN_PRESETS_MM.normal;
  return {
    paperSize: PAPER_DIMENSIONS_MM[paperSize] ? paperSize : 'A4',
    orientation: isLandscape ? 'landscape' : 'portrait',
    widthMm: isLandscape ? base.heightMm : base.widthMm,
    heightMm: isLandscape ? base.widthMm : base.heightMm,
    marginMm,
  };
}

export function normalizeFontSizePt(fontSizePt) {
  const numeric = Number(fontSizePt);
  return ALLOWED_FONT_SIZES.has(numeric) ? numeric : 12;
}

export function extractHtmlTitleAndBody(rawHtml) {
  const text = String(rawHtml ?? '').replace(/^\uFEFF/, '');
  let extractedTitle = '';
  const titleStart = text.search(/<title\b[^>]*>/i);
  if (titleStart !== -1) {
    const openEnd = text.indexOf('>', titleStart);
    const closeIdx = text.search(/<\/title>/i);
    if (openEnd !== -1 && closeIdx > openEnd) {
      extractedTitle = text.slice(openEnd + 1, closeIdx).trim();
    }
  }

  const bodyOpenIdx = text.search(/<body\b[^>]*>/i);
  if (bodyOpenIdx !== -1) {
    const bodyTagEnd = text.indexOf('>', bodyOpenIdx);
    const bodyCloseIdx = text.search(/<\/body>/i);
    if (bodyTagEnd !== -1) {
      const bodyFragment =
        bodyCloseIdx > bodyTagEnd
          ? text.slice(bodyTagEnd + 1, bodyCloseIdx)
          : text.slice(bodyTagEnd + 1);
      return { title: extractedTitle, body: bodyFragment };
    }
  }

  return { title: extractedTitle, body: text };
}

export function preprocessMarkdownPageBreaks(markdownSource) {
  return String(markdownSource ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(
      /^[ \t]*(?:<!--\s*pagebreak\s*-->|\\pagebreak|---pagebreak---)[ \t]*$/gim,
      '\n<div class="a4-page-break" aria-hidden="true"></div>\n'
    );
}

let cachedMarkdownParser = null;

export function getA4MarkdownParser() {
  if (cachedMarkdownParser) return cachedMarkdownParser;
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: false,
    breaks: false,
  });
  md.linkify.set({ fuzzyLink: false });
  md.use(sub)
    .use(sup)
    .use(footnote)
    .use(mark)
    .use(tasklist, {
      disabled: true,
      label: false,
      containerClass: 'contains-task-list',
    })
    .use(katexPlugin, {
      delimiters: 'all',
      mathFence: true,
      throwOnError: false,
      strict: 'ignore',
    });
  cachedMarkdownParser = md;
  return md;
}

export function buildA4PrintCss(options) {
  const metrics = resolvePaperMetrics(
    options.paperSize,
    options.orientation,
    options.marginPreset
  );
  const fontSizePt = normalizeFontSizePt(options.fontSizePt);
  const isExam = options.theme === 'exam';
  const showHeaderFooter = Boolean(options.showPrintHeaderFooter);
  const safeTitleCss = JSON.stringify(
    sanitizeDocumentTitle(options.title, 'Tài liệu A4')
  );

  const pageMarginBoxes = showHeaderFooter
    ? `
  @top-right {
    content: ${safeTitleCss};
    font-size: 8.5pt;
    color: ${isExam ? '#222222' : '#555F6E'};
    font-family: ${isExam ? "'Times New Roman', 'Lora', Georgia, serif" : "'Be Vietnam Pro', system-ui, sans-serif"};
  }
  @bottom-center {
    content: "Trang " counter(page) " / " counter(pages);
    font-size: 9pt;
    color: ${isExam ? '#000000' : '#555F6E'};
    font-family: ${isExam ? "'Times New Roman', 'Lora', Georgia, serif" : "'Be Vietnam Pro', system-ui, sans-serif"};
  }`
    : '';

  const themeVars = isExam
    ? `
  --a4-font-body: 'Times New Roman', 'Lora', Georgia, serif;
  --a4-font-heading: 'Times New Roman', 'Lora', Georgia, serif;
  --a4-ink: #000000;
  --a4-heading: #000000;
  --a4-muted: #222222;
  --a4-accent: #000000;
  --a4-border: #000000;
  --a4-soft-bg: #ffffff;
  --a4-code-bg: #f5f5f5;
  --a4-mark-bg: #e5e5e5;`
    : `
  --a4-font-body: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --a4-font-heading: 'Lora', Georgia, 'Times New Roman', serif;
  --a4-ink: #1e293b;
  --a4-heading: #18202b;
  --a4-muted: #475569;
  --a4-accent: #124e96;
  --a4-border: #cbd5e1;
  --a4-soft-bg: #edf3fa;
  --a4-code-bg: #f8fafc;
  --a4-mark-bg: #fef3c7;`;

  return `
@page {
  size: ${metrics.paperSize} ${metrics.orientation};
  margin: ${metrics.marginMm}mm;${pageMarginBoxes}
}

:root {${themeVars}
  --a4-font-size: ${fontSizePt}pt;
  --a4-page-width: ${metrics.widthMm}mm;
  --a4-page-height: ${metrics.heightMm}mm;
  --a4-page-margin: ${metrics.marginMm}mm;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  color: var(--a4-ink);
  font-family: var(--a4-font-body);
  font-size: var(--a4-font-size);
  line-height: 1.55;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

@media screen {
  html {
    background: #f3efe7;
  }
  body {
    padding: 16px;
    display: flex;
    justify-content: center;
  }
  .a4-sheet {
    width: var(--a4-page-width);
    max-width: 100%;
    min-height: var(--a4-page-height);
    background: #ffffff;
    padding: var(--a4-page-margin);
    border: 1px solid #dfdcd4;
    border-radius: 4px;
    box-shadow: 0 8px 24px rgba(24, 32, 43, 0.08);
    overflow-wrap: break-word;
  }
  .a4-page-break {
    margin: 20px 0;
    border-top: 2px dashed #9e4726;
    position: relative;
    height: 1px;
  }
  .a4-page-break::after {
    content: "Ngắt trang khi in PDF";
    position: absolute;
    top: -10px;
    left: 50%;
    transform: translateX(-50%);
    background: #ffffff;
    color: #9e4726;
    padding: 0 8px;
    font-size: 9pt;
    font-weight: 600;
    font-family: 'Be Vietnam Pro', system-ui, sans-serif;
  }
}

@media print {
  html, body {
    background: #ffffff;
  }
  .a4-sheet {
    width: auto;
    min-height: 0;
    padding: 0;
    border: 0;
    box-shadow: none;
  }
  .a4-page-break {
    display: block;
    height: 0;
    margin: 0;
    border: 0;
    page-break-before: always;
    break-before: page;
  }
}

.a4-sheet > *:first-child {
  margin-top: 0;
}

.a4-sheet h1,
.a4-sheet h2,
.a4-sheet h3,
.a4-sheet h4 {
  font-family: var(--a4-font-heading);
  color: var(--a4-heading);
  line-height: 1.3;
  break-after: avoid;
  page-break-after: avoid;
}

.a4-sheet h1 {
  font-size: 1.55em;
  font-weight: 700;
  margin: 0 0 0.65em 0;
  padding-bottom: 0.3em;
  border-bottom: ${isExam ? '1.5px solid #000000' : '2px solid var(--a4-accent)'};
}

.a4-sheet h2 {
  font-size: 1.28em;
  font-weight: 700;
  margin: 1.15em 0 0.45em 0;
  color: ${isExam ? '#000000' : 'var(--a4-accent)'};
}

.a4-sheet h3 {
  font-size: 1.1em;
  font-weight: 700;
  margin: 0.95em 0 0.35em 0;
}

.a4-sheet p {
  margin: 0 0 0.65em 0;
  text-align: justify;
  orphans: 3;
  widows: 3;
}

.a4-sheet ul,
.a4-sheet ol {
  margin: 0 0 0.75em 0;
  padding-left: 1.45em;
}

.a4-sheet ul {
  list-style: disc;
}

.a4-sheet ol {
  list-style: decimal;
}

.a4-sheet li {
  margin-bottom: 0.25em;
}

.a4-sheet ul.contains-task-list {
  list-style: none;
  padding-left: 0.2em;
}

.a4-sheet li.task-list-item input[type="checkbox"] {
  margin-right: 0.45em;
  vertical-align: middle;
}

.a4-sheet blockquote {
  margin: 0.8em 0;
  padding: 0.6em 0.95em;
  border-left: 3.5px solid var(--a4-accent);
  background: var(--a4-soft-bg);
  color: var(--a4-ink);
  break-inside: avoid;
  page-break-inside: avoid;
}

.a4-sheet blockquote p:last-child {
  margin-bottom: 0;
}

.a4-sheet table {
  width: 100%;
  border-collapse: collapse;
  margin: 0.85em 0;
  font-size: 0.94em;
  break-inside: auto;
}

.a4-sheet thead {
  display: table-header-group;
}

.a4-sheet tr {
  break-inside: avoid;
  page-break-inside: avoid;
}

.a4-sheet th,
.a4-sheet td {
  border: 1px solid var(--a4-border);
  padding: 0.42em 0.6em;
  text-align: left;
  vertical-align: top;
}

.a4-sheet th {
  background: var(--a4-soft-bg);
  color: var(--a4-heading);
  font-weight: 700;
}

.a4-sheet pre {
  margin: 0.8em 0;
  padding: 0.7em 0.9em;
  background: var(--a4-code-bg);
  border: 1px solid var(--a4-border);
  border-radius: 4px;
  font-family: 'Cascadia Code', Consolas, 'Courier New', monospace;
  font-size: 0.86em;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
  break-inside: avoid;
  page-break-inside: avoid;
}

.a4-sheet code {
  font-family: 'Cascadia Code', Consolas, 'Courier New', monospace;
  font-size: 0.9em;
  background: var(--a4-code-bg);
  padding: 0.08em 0.3em;
  border-radius: 3px;
}

.a4-sheet pre code {
  background: transparent;
  padding: 0;
}

.a4-sheet hr {
  border: 0;
  border-top: 1px solid var(--a4-border);
  margin: 1em 0;
}

.a4-sheet a {
  color: var(--a4-accent);
  text-decoration: underline;
}

.a4-sheet img,
.a4-sheet svg {
  max-width: 100%;
  height: auto;
}

.a4-sheet figure {
  margin: 0.8em 0;
  text-align: center;
  break-inside: avoid;
  page-break-inside: avoid;
}

.a4-sheet mark {
  background: var(--a4-mark-bg);
  padding: 0.05em 0.2em;
}

.a4-sheet .katex-display {
  margin: 0.75em 0;
  overflow-x: auto;
  overflow-y: hidden;
  break-inside: avoid;
  page-break-inside: avoid;
}

.a4-sheet .footnotes {
  margin-top: 1.4em;
  padding-top: 0.6em;
  border-top: 1px solid var(--a4-border);
  font-size: 0.88em;
  color: var(--a4-muted);
}
`.trim();
}

const SAFE_DATA_IMAGE_MIME_PREFIXES = [
  'data:image/png;',
  'data:image/png,',
  'data:image/jpeg;',
  'data:image/jpeg,',
  'data:image/jpg;',
  'data:image/jpg,',
  'data:image/webp;',
  'data:image/webp,',
  'data:image/gif;',
  'data:image/gif,',
  'data:image/svg+xml;',
  'data:image/svg+xml,',
];

function isSafeDataImageUrl(value) {
  const lower = value.toLowerCase();
  return SAFE_DATA_IMAGE_MIME_PREFIXES.some((prefix) =>
    lower.startsWith(prefix)
  );
}

const EXTERNAL_URL_RE = /^(https?:|\/\/|ftp:)/i;

const CSS_DANGER_RE = /url\s*\(|@import|expression\s*\(|javascript:/i;

function isSafeLocalAssetUrl(value, allowRemoteImages) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('#')) return true;
  if (trimmed.startsWith('blob:')) return true;
  if (isSafeDataImageUrl(trimmed)) return true;
  if (allowRemoteImages && /^https:\/\//i.test(trimmed)) return true;
  return (
    !EXTERNAL_URL_RE.test(trimmed) &&
    !/^data:/i.test(trimmed) &&
    !/^javascript:/i.test(trimmed)
  );
}

const FORBIDDEN_A4_TAGS = [
  'script',
  'iframe',
  'object',
  'embed',
  'applet',
  'form',
  'button',
  'textarea',
  'select',
  'option',
  'style',
  'link',
  'meta',
  'base',
  'dialog',
  'audio',
  'video',
  'source',
  'track',
  'noscript',
  'template',
];

const FORBIDDEN_A4_ATTRS = ['popover', 'formaction', 'xlink:href', 'ping'];

export function buildA4PrintDocumentHtml(bodyHtml, options) {
  const safeTitle = sanitizeDocumentTitle(options.title, 'tai-lieu-a4');
  const escapedTitle = escapeHtmlText(safeTitle);
  const printCss = buildA4PrintCss(options);
  const stylesheetLinks = (options.stylesheetHrefs || [])
    .filter((href) => typeof href === 'string' && href.trim().length > 0)
    .map(
      (href) =>
        `    <link rel="stylesheet" href="${escapeHtmlText(href.trim())}" />`
    )
    .join('\n');
  const extraStyleBlocks = (options.inlineStyles || [])
    .filter((css) => typeof css === 'string' && css.trim().length > 0)
    .map((css) => `    <style>${css}</style>`)
    .join('\n');

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapedTitle}</title>
${stylesheetLinks}
${extraStyleBlocks}
    <style>
${printCss}
    </style>
  </head>
  <body>
    <article class="a4-sheet">
${bodyHtml}
    </article>
  </body>
</html>`;
}

export function renderA4DocumentWithPurifier(rawSource, options, purifier) {
  const mode = options.mode === 'html' ? 'html' : 'markdown';
  const allowRemoteImages = Boolean(options.allowRemoteImages);
  let resolvedTitle = options.title || '';
  let dirtyHtml;

  if (mode === 'html') {
    const extracted = extractHtmlTitleAndBody(rawSource);
    if (!resolvedTitle && extracted.title) {
      resolvedTitle = extracted.title;
    }
    dirtyHtml = extracted.body;
  } else {
    const preparedMd = preprocessMarkdownPageBreaks(rawSource);
    dirtyHtml = getA4MarkdownParser().render(preparedMd);
  }

  let strippedExternalCount = 0;

  const onElement = (node) => {
    if (!node || !node.tagName) return;
    const tag = String(node.tagName).toLowerCase();
    if (tag === 'input') {
      const inputType = String(node.getAttribute?.('type') || '').toLowerCase();
      if (inputType !== 'checkbox') {
        node.parentNode?.removeChild(node);
      } else {
        node.setAttribute?.('disabled', 'disabled');
      }
    }
  };

  const onAttribute = (_node, data) => {
    const attrName = String(data.attrName || '').toLowerCase();
    const attrValue = String(data.attrValue || '');

    if (
      attrName === 'src' ||
      attrName === 'srcset' ||
      attrName === 'poster' ||
      attrName === 'background'
    ) {
      if (!isSafeLocalAssetUrl(attrValue, allowRemoteImages)) {
        data.keepAttr = false;
        strippedExternalCount += 1;
      }
      return;
    }

    if (attrName === 'style' && CSS_DANGER_RE.test(attrValue)) {
      data.keepAttr = false;
      strippedExternalCount += 1;
    }
  };

  purifier.addHook('uponSanitizeElement', onElement);
  purifier.addHook('uponSanitizeAttribute', onAttribute);

  let cleanBodyHtml;
  try {
    cleanBodyHtml = purifier.sanitize(dirtyHtml, {
      USE_PROFILES: { html: true, svg: true, mathMl: true },
      ADD_TAGS: ['input'],
      ADD_ATTR: ['type', 'checked', 'disabled', 'aria-hidden', 'target'],
      FORBID_TAGS: FORBIDDEN_A4_TAGS,
      FORBID_ATTR: FORBIDDEN_A4_ATTRS,
      ALLOW_DATA_ATTR: false,
    });
  } finally {
    purifier.removeHook('uponSanitizeElement');
    purifier.removeHook('uponSanitizeAttribute');
  }

  const safeTitle = sanitizeDocumentTitle(resolvedTitle, 'tai-lieu-a4');
  const documentHtml = buildA4PrintDocumentHtml(cleanBodyHtml, {
    ...options,
    title: safeTitle,
  });

  return {
    bodyHtml: cleanBodyHtml,
    documentHtml,
    safeTitle,
    wordCount: countReadableWords(cleanBodyHtml),
    hasMath: cleanBodyHtml.includes('class="katex"'),
    strippedExternalCount,
  };
}
