#!/usr/bin/env node
/**
 * Build script for pdf.thayquansi.id.vn (BentoPDF v2.8.12 slim air-gapped teacher edition)
 * - Compiles ONLY the 12 curated teacher tools + simple-index.html + 404.html
 * - Keeps dist/pdfjs-viewer/wasm/ (openjpeg.wasm, qcms_bg.wasm) and extracts slim PyMuPDF4LLM
 *   runtime (~28.1 MiB, 7 files + LICENSE.txt, max file 16.44 MiB) to dist/wasm/pymupdf/
 * - Replaces upstream SEO/Related/FAQ sections with bespoke Vietnamese teacher guides & cross-links
 * - Pre-renders 12 static tool cards on / with clean extensionless URLs (/<slug>)
 * - Supports ALLOW_INDEXING=true|false (default false: fail-closed 3-layer noindex for Gate 3 pilot)
 * - Auto-detects public/images/og-pdf-tools.png (clean summary fallback when absent; zero orphan width/height)
 * - Copies full AGPL-3.0 LICENSE to dist/LICENSE.txt and CHANGES_THAYQUANSI.md to dist/CHANGES_THAYQUANSI.md, and enforces STRICT_DEPLOY source repo URL
 * - Fail-closed SEO & security audit: <= 25 MiB per file, 0 CDN leaks, 0 dead/.html internal links,
 *   unique titles/descriptions, valid canonical & WebApplication JSON-LD (0 HowTo), mode-matched indexing gates
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { processPage } from './content-segments.mjs';
import { applyServerTranslations } from './server-translations.mjs';
import {
  preparePyMuPdfSlim,
  PYMUPDF_REQUIRED_DIST_FILES,
} from './prepare-pymupdf-slim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const distDir = path.join(repoRoot, 'dist');

const MAX_CLOUDFLARE_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB
const STRICT_DEPLOY = process.env.STRICT_DEPLOY === 'true';
const ALLOW_INDEXING = process.env.ALLOW_INDEXING === 'true';
const rawSourceRepoUrl = (process.env.VITE_SOURCE_REPO_URL || '').trim();

if (rawSourceRepoUrl && !/^https:\/\/[^\s]+$/i.test(rawSourceRepoUrl)) {
  console.error(
    `[build-thayquansi] FAIL: VITE_SOURCE_REPO_URL must be a valid https:// URL, got "${rawSourceRepoUrl}".`
  );
  process.exit(1);
}

if (STRICT_DEPLOY && !rawSourceRepoUrl) {
  console.error(
    '[build-thayquansi] FAIL: STRICT_DEPLOY=true requires VITE_SOURCE_REPO_URL to be set to the public AGPL-3.0 fork repository URL (https://...).'
  );
  process.exit(1);
}

const guidesPath = path.join(
  repoRoot,
  'src',
  'data',
  'teacher-tool-guides.vi.json'
);
const guidesData = JSON.parse(fs.readFileSync(guidesPath, 'utf8'));
const SITE_URL = guidesData.site.url.replace(/\/+$/, '');
const toolsBySlug = new Map(guidesData.tools.map((tool) => [tool.slug, tool]));

const env = {
  ...process.env,
  SIMPLE_MODE: 'true',
  THAYQUANSI_SLIM: 'true',
  DISABLE_GITHUB_STARS: 'true',
  VITE_DEFAULT_LANGUAGE: 'vi',
  VITE_BRAND_NAME: guidesData.site.brandName,
  VITE_FOOTER_TEXT:
    'Phục vụ cộng đồng giáo viên Việt Nam hoàn toàn miễn phí 0đ. Không lưu trữ hay thu thập tệp tài liệu.',
  VITE_SOURCE_REPO_URL: rawSourceRepoUrl,
  SITE_URL,
  VITE_WASM_CPDF_URL: '/',
  VITE_WASM_PYMUPDF_URL: '/wasm/pymupdf/',
  VITE_WASM_GS_URL: '',
};

console.log(
  `[build-thayquansi] 1/5 Running Vite slim production build (ALLOW_INDEXING=${ALLOW_INDEXING})...`
);
execSync('node ./node_modules/vite/bin/vite.js build', {
  cwd: repoRoot,
  env,
  stdio: 'inherit',
});

console.log('[build-thayquansi] 2/5 Pruning unused public/ & legacy font assets from dist/...');
const removePaths = [
  'libreoffice-wasm',
  'pdfjs-annotation-viewer',
  'funding.json',
  'CHANGELOG.md',
  '.well-known',
];
for (const rel of removePaths) {
  const full = path.join(distDir, rel);
  if (fs.existsSync(full)) {
    fs.rmSync(full, { recursive: true, force: true });
    console.log(`  removed dist/${rel}`);
  }
}

// Keep dist/pdfjs-viewer/wasm/ (openjpeg.wasm, qcms_bg.wasm) for JPEG2000 & ICC PDFs; prune the rest
const pdfjsViewerDir = path.join(distDir, 'pdfjs-viewer');
if (fs.existsSync(pdfjsViewerDir)) {
  for (const entry of fs.readdirSync(pdfjsViewerDir)) {
    if (entry !== 'wasm') {
      fs.rmSync(path.join(pdfjsViewerDir, entry), {
        recursive: true,
        force: true,
      });
    }
  }
  console.log('  pruned dist/pdfjs-viewer/ keeping [wasm/] only');
}

// Keep only Vietnamese locale (language switcher removed in Vietnamese-only teacher edition)
const localesDir = path.join(distDir, 'locales');
if (fs.existsSync(localesDir)) {
  for (const entry of fs.readdirSync(localesDir)) {
    if (entry !== 'vi') {
      fs.rmSync(path.join(localesDir, entry), { recursive: true, force: true });
    }
  }
  console.log('  pruned dist/locales/ to [vi] only');
}

// Keep only merge.worker.js and pymupdf-markdown.worker.js in dist/workers/
const KEEP_WORKERS = new Set([
  'merge.worker.js',
  'pymupdf-markdown.worker.js',
]);
const workersDir = path.join(distDir, 'workers');
if (fs.existsSync(workersDir)) {
  for (const entry of fs.readdirSync(workersDir)) {
    if (!KEEP_WORKERS.has(entry)) {
      fs.rmSync(path.join(workersDir, entry), { force: true });
    }
  }
  console.log(
    '  pruned dist/workers/ to [merge.worker.js, pymupdf-markdown.worker.js] only'
  );
}

// Extract minimal Pyodide + PyMuPDF + pymupdf4llm assets (~28.1 MiB, 0 CDN leaks)
const pymupdfSummary = preparePyMuPdfSlim({
  repoRoot,
  targetDir: path.join(distDir, 'wasm', 'pymupdf'),
});
console.log(
  `  prepared dist/wasm/pymupdf/ (${pymupdfSummary.fileCount} files, ${(
    pymupdfSummary.totalBytes / 1048576
  ).toFixed(2)} MiB; largest=${pymupdfSummary.maxFileName} ${(
    pymupdfSummary.maxFileBytes / 1048576
  ).toFixed(2)} MiB)`
);

// Keep required favicons + optional Drafting Paper OG image in dist/images/
const KEEP_IMAGES = new Set([
  'apple-touch-icon.png',
  'favicon-192x192.png',
  'favicon-512x512.png',
  'favicon-no-bg.svg',
  'favicon.png',
  'favicon.svg',
  guidesData.site.ogImageFile,
]);
const imagesDir = path.join(distDir, 'images');
if (fs.existsSync(imagesDir)) {
  let removedImages = 0;
  for (const entry of fs.readdirSync(imagesDir)) {
    if (!KEEP_IMAGES.has(entry)) {
      fs.rmSync(path.join(imagesDir, entry), { recursive: true, force: true });
      removedImages++;
    }
  }
  console.log(
    `  pruned dist/images/ (${removedImages} unused BentoPDF image(s) removed)`
  );
}

// Remove legacy IE SVG/WOFF/TTF fonts from Phosphor Icons and legacy WOFF/TTF from KaTeX;
// modern browsers use Phosphor-*.woff2 and KaTeX_*.woff2
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  for (const entry of fs.readdirSync(assetsDir)) {
    if (
      /^Phosphor-.*\.(svg|woff|ttf)$/i.test(entry) ||
      /^KaTeX_.*\.(woff|ttf)$/i.test(entry)
    ) {
      fs.rmSync(path.join(assetsDir, entry), { force: true });
      console.log(`  removed legacy font dist/assets/${entry}`);
    }
  }
  for (const entry of fs.readdirSync(assetsDir)) {
    if (!entry.endsWith('.css')) continue;
    const cssPath = path.join(assetsDir, entry);
    const originalCss = fs.readFileSync(cssPath, 'utf8');
    const cleanedCss = originalCss
      .replace(
        /,?\s*url\([^)]*Phosphor-[^)]*\.(svg#Phosphor|woff|ttf)\)\s*format\(["'][^"']+["']\)/gi,
        ''
      )
      .replace(
        /,?\s*url\([^)]*KaTeX_[^)]*\.(woff|ttf)\)\s*format\(["'][^"']+["']\)/gi,
        ''
      )
      .replace(/src:\s*,/gi, 'src:');
    if (cleanedCss !== originalCss) {
      fs.writeFileSync(cssPath, cleanedCss, 'utf8');
      console.log(
        `  stripped legacy Phosphor/KaTeX font references from dist/assets/${entry}`
      );
    }
  }
}

const hasOgImage = fs.existsSync(
  path.join(distDir, 'images', guidesData.site.ogImageFile)
);
const ogImageUrl = `${SITE_URL}/images/${guidesData.site.ogImageFile}`;

console.log(
  `[build-thayquansi] 3/5 Writing LICENSE.txt, CHANGES_THAYQUANSI.md, _headers, robots.txt, sitemap, manifest & enriching HTML (OG image=${hasOgImage})...`
);
fs.copyFileSync(
  path.join(repoRoot, 'LICENSE'),
  path.join(distDir, 'LICENSE.txt')
);
fs.copyFileSync(
  path.join(repoRoot, 'CHANGES_THAYQUANSI.md'),
  path.join(distDir, 'CHANGES_THAYQUANSI.md')
);

const BASE_CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self'; frame-src 'self' blob:; frame-ancestors 'none'; form-action 'none'";
const PYODIDE_SCOPED_CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self'; frame-src 'self' blob:; frame-ancestors 'none'; form-action 'none'";

const headerLines = [
  '/*',
  `  Content-Security-Policy: ${BASE_CSP}`,
  '  X-Frame-Options: DENY',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: geolocation=(), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()',
  '  Cross-Origin-Resource-Policy: same-origin',
];
if (!ALLOW_INDEXING) {
  headerLines.push('  X-Robots-Tag: noindex, nofollow');
}
headerLines.push(
  '',
  '/pdf-to-markdown',
  '  ! Content-Security-Policy',
  `  Content-Security-Policy: ${PYODIDE_SCOPED_CSP}`,
  '',
  '/pdf-to-markdown.html',
  '  ! Content-Security-Policy',
  `  Content-Security-Policy: ${PYODIDE_SCOPED_CSP}`,
  '',
  '/workers/pymupdf-markdown.worker.js',
  '  ! Content-Security-Policy',
  `  Content-Security-Policy: ${PYODIDE_SCOPED_CSP}`,
  '',
  '/assets/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '',
  '/pdfjs-viewer/wasm/*',
  '  Cache-Control: public, max-age=86400',
  '',
  '/wasm/pymupdf/*',
  '  Cache-Control: public, max-age=604800',
  '',
  '/*.wasm',
  '  Cache-Control: public, max-age=86400',
  '',
  '/coherentpdf.browser.min.js',
  '  Cache-Control: public, max-age=86400'
);
if (ALLOW_INDEXING) {
  headerLines.push(
    '',
    '/404',
    '  X-Robots-Tag: noindex, nofollow',
    '',
    '/404.html',
    '  X-Robots-Tag: noindex, nofollow',
    '',
    '/LICENSE.txt',
    '  X-Robots-Tag: noindex, nofollow',
    '',
    '/wasm/pymupdf/LICENSE.txt',
    '  X-Robots-Tag: noindex, nofollow',
    '',
    '/CHANGES_THAYQUANSI.md',
    '  X-Robots-Tag: noindex, nofollow'
  );
}
fs.writeFileSync(
  path.join(distDir, '_headers'),
  headerLines.join('\n') + '\n',
  'utf8'
);

const sitemapPath = path.join(distDir, 'sitemap.xml');
if (ALLOW_INDEXING) {
  fs.writeFileSync(
    path.join(distDir, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
    'utf8'
  );

  const lastmod = new Date().toISOString().slice(0, 10);
  const sitemapUrls = [
    `${SITE_URL}/`,
    ...guidesData.tools.map((tool) => `${SITE_URL}/${tool.slug}`),
  ];
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapUrls.map(
      (loc) =>
        `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`
    ),
    '</urlset>',
    '',
  ].join('\n');
  fs.writeFileSync(sitemapPath, sitemapXml, 'utf8');
} else {
  fs.writeFileSync(
    path.join(distDir, 'robots.txt'),
    '# Tiện ích PDF 0đ — giai đoạn thí điểm nội bộ (không lập chỉ mục)\nUser-agent: *\nDisallow: /\n',
    'utf8'
  );
  if (fs.existsSync(sitemapPath)) {
    fs.rmSync(sitemapPath, { force: true });
  }
}

fs.writeFileSync(
  path.join(distDir, 'site.webmanifest'),
  JSON.stringify(
    {
      name: 'Tiện ích PDF 0đ cho Giáo viên',
      short_name: 'PDF 0đ',
      description:
        'Bộ 12 tiện ích xử lý PDF miễn phí 0đ dành cho giáo viên Việt Nam. Xử lý 100% trên trình duyệt, không gửi tệp lên mạng.',
      lang: 'vi',
      start_url: '/',
      display: 'standalone',
      background_color: '#FAF8F4',
      theme_color: '#124E96',
      orientation: 'portrait-primary',
      icons: [
        {
          src: '/images/favicon-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'maskable any',
        },
        {
          src: '/images/favicon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable any',
        },
        {
          src: '/images/apple-touch-icon.png',
          sizes: '180x180',
          type: 'image/png',
          purpose: 'any',
        },
      ],
      categories: ['education', 'productivity', 'utilities'],
      screenshots: [],
    },
    null,
    2
  ) + '\n',
  'utf8'
);

const viContentPath = path.join(repoRoot, 'translations', 'vi', 'content.json');
const viContent = fs.existsSync(viContentPath)
  ? JSON.parse(fs.readFileSync(viContentPath, 'utf8'))
  : {};
const viResources = {
  common: JSON.parse(
    fs.readFileSync(
      path.join(repoRoot, 'public', 'locales', 'vi', 'common.json'),
      'utf8'
    )
  ),
  tools: JSON.parse(
    fs.readFileSync(
      path.join(repoRoot, 'public', 'locales', 'vi', 'tools.json'),
      'utf8'
    )
  ),
};

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function escapeHtmlText(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function serializeJsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

function setOrCreateMeta(document, attrName, attrVal, content) {
  let el = document.querySelector(`meta[${attrName}="${attrVal}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setOrCreateLink(document, rel, href) {
  let el = document.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function buildAuthorNode() {
  const a = guidesData.site.author;
  return {
    '@type': 'Person',
    '@id': a.id,
    name: a.name,
    jobTitle: a.jobTitle,
    url: a.url,
    worksFor: {
      '@type': 'EducationalOrganization',
      name: a.worksForName,
    },
    sameAs: a.sameAs,
  };
}

function buildHomeJsonLd() {
  const home = guidesData.home;
  const authorNode = buildAuthorNode();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      authorNode,
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: guidesData.site.brandName,
        url: `${SITE_URL}/`,
        inLanguage: 'vi',
        publisher: { '@id': authorNode['@id'] },
      },
      {
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/#webpage`,
        url: `${SITE_URL}/`,
        name: home.title,
        description: home.description,
        inLanguage: 'vi',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        author: { '@id': authorNode['@id'] },
      },
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/#app`,
        name: home.appName,
        url: `${SITE_URL}/`,
        description: home.appDescription,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'All',
        browserRequirements:
          'Trình duyệt hiện đại hỗ trợ JavaScript và WebAssembly',
        inLanguage: 'vi',
        isAccessibleForFree: true,
        license: `${SITE_URL}/LICENSE.txt`,
        author: { '@id': authorNode['@id'] },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'VND',
        },
      },
    ],
  };
}

function buildToolJsonLd(tool) {
  const authorNode = buildAuthorNode();
  const toolUrl = `${SITE_URL}/${tool.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      authorNode,
      {
        '@type': 'WebApplication',
        '@id': `${toolUrl}#app`,
        name: tool.appName,
        url: toolUrl,
        description: tool.description,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'All',
        browserRequirements:
          'Trình duyệt hiện đại hỗ trợ JavaScript và WebAssembly',
        inLanguage: 'vi',
        isAccessibleForFree: true,
        license: `${SITE_URL}/LICENSE.txt`,
        author: { '@id': authorNode['@id'] },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'VND',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: guidesData.site.brandName,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: tool.breadcrumbName,
            item: toolUrl,
          },
        ],
      },
    ],
  };
}

function buildPrerenderedToolGridHtml() {
  const cards = guidesData.tools
    .map(
      (tool) => `
          <div class="tool-tile">
            <a href="/${tool.slug}" class="tool-card block bg-[var(--ds-color-surface)] rounded-[var(--ds-rounded-md)] p-5 cursor-pointer flex flex-col items-start justify-start text-left no-underline transition duration-200">
              <i class="ph ${tool.icon} text-2xl mb-3 text-[var(--ds-color-primary)]" aria-hidden="true"></i>
              <h3 class="font-serif font-semibold text-[var(--ds-color-heading)]">${escapeHtmlText(tool.cardName)}</h3>
              <p class="text-xs text-[var(--ds-color-secondary)] mt-1.5 leading-relaxed">${escapeHtmlText(tool.cardSubtitle)}</p>
            </a>
          </div>`
    )
    .join('');

  return `
      <div class="category-group col-span-full is-cat-popular-tools" data-prerendered="true">
        <h2 class="category-heading m-0">
          <button class="category-header" type="button">
            <span>${escapeHtmlText(guidesData.home.categoryHeading)}</span>
            <i data-lucide="chevron-down" class="category-chevron w-5 h-5 text-[var(--ds-color-secondary)] transition-transform duration-300" aria-hidden="true"></i>
          </button>
        </h2>
        <div class="category-tools grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
          ${cards}
        </div>
      </div>`;
}

function buildTeacherGuideSectionHtml(tool) {
  const scenariosHtml = tool.scenarios
    .map((item) => `<li>${escapeHtmlText(item)}</li>`)
    .join('');
  const stepsHtml = tool.steps
    .map((item) => `<li>${escapeHtmlText(item)}</li>`)
    .join('');
  const faqsHtml = tool.faqs
    .map(
      (faq) => `
        <details class="rounded-[var(--ds-rounded-sm)] border border-[var(--ds-color-border)] bg-[var(--ds-color-ground)] p-4">
          <summary class="cursor-pointer font-semibold text-[var(--ds-color-heading)] text-sm leading-relaxed">
            ${escapeHtmlText(faq.q)}
          </summary>
          <p class="mt-2.5 text-sm text-[var(--ds-color-on-surface)] leading-relaxed">
            ${escapeHtmlText(faq.a)}
          </p>
        </details>`
    )
    .join('');
  const relatedHtml = tool.related
    .map((slug) => toolsBySlug.get(slug))
    .filter(Boolean)
    .map(
      (rel) => `
        <a
          href="/${rel.slug}"
          class="block rounded-[var(--ds-rounded-md)] border border-[var(--ds-color-border)] bg-[var(--ds-color-ground)] p-4 hover:border-[var(--ds-color-primary)] hover:bg-[var(--ds-color-surface-tint)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-color-focus-ring)]"
        >
          <span class="block font-serif font-semibold text-[var(--ds-color-heading)] text-sm mb-1">${escapeHtmlText(rel.cardName)}</span>
          <span class="block text-xs text-[var(--ds-color-secondary)] leading-relaxed">${escapeHtmlText(rel.cardSubtitle)}</span>
        </a>`
    )
    .join('');

  return `
      <section
        id="huong-dan-cong-cu"
        data-teacher-guide="true"
        aria-labelledby="tool-guide-heading"
        class="dp-guide-card mx-auto mt-8 p-6 md:p-8 space-y-6"
      >
        <div class="max-w-[68ch]">
          <p class="text-xs font-semibold uppercase tracking-wider text-[var(--ds-color-craft)] mb-1">
            Hướng dẫn giáo viên
          </p>
          <h2 id="tool-guide-heading" class="font-serif text-lg sm:text-xl font-semibold text-[var(--ds-color-heading)] mb-3">
            Khi nào thầy/cô hay dùng ${escapeHtmlText(tool.cardName)}?
          </h2>
          <ul class="list-disc pl-5 space-y-1.5 text-sm text-[var(--ds-color-on-surface)] leading-relaxed">
            ${scenariosHtml}
          </ul>
        </div>

        <div class="max-w-[68ch]">
          <h2 class="font-serif text-lg sm:text-xl font-semibold text-[var(--ds-color-heading)] mb-3">
            3 bước thực hiện &amp; lưu ý kỹ thuật
          </h2>
          <ol class="list-decimal pl-5 space-y-1.5 text-sm text-[var(--ds-color-on-surface)] leading-relaxed">
            ${stepsHtml}
          </ol>
          <p class="mt-4 rounded-[var(--ds-rounded-sm)] border border-[var(--ds-color-border)] border-l-4 border-l-[var(--ds-color-primary)] bg-[var(--ds-color-surface-tint)] px-4 py-3 text-xs sm:text-sm text-[var(--ds-color-primary-hover)] leading-relaxed">
            <strong class="font-semibold">Kỹ thuật cục bộ:</strong> ${escapeHtmlText(tool.techNote)}
          </p>
        </div>

        <div class="max-w-[68ch]">
          <h2 class="font-serif text-lg sm:text-xl font-semibold text-[var(--ds-color-heading)] mb-3">
            Câu hỏi thường gặp
          </h2>
          <div class="space-y-2.5">
            ${faqsHtml}
          </div>
        </div>

        <nav aria-label="Công cụ PDF liên quan" class="pt-5 border-t border-[var(--ds-color-border)]">
          <h2 class="font-serif text-base sm:text-lg font-semibold text-[var(--ds-color-heading)] mb-3">
            Công cụ PDF liên quan
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            ${relatedHtml}
          </div>
        </nav>
      </section>`;
}

const allFiles = walkFiles(distDir);
for (const file of allFiles) {
  if (!file.endsWith('.html')) continue;
  const rawHtml = fs.readFileSync(file, 'utf8');
  const pageName = path.basename(file, '.html');
  const dom = new JSDOM(rawHtml);
  const { document } = dom.window;

  document.documentElement.lang = 'vi';

  // Ensure manifest is linked on every page
  setOrCreateLink(document, 'manifest', '/site.webmanifest');

  // Remove ALL upstream canonical, keywords, OG, Twitter, and JSON-LD tags cleanly
  document.querySelectorAll('link[rel="canonical"]').forEach((el) => el.remove());
  document.querySelectorAll('meta[name="keywords"]').forEach((el) => el.remove());
  document
    .querySelectorAll('script[type="application/ld+json"]')
    .forEach((el) => el.remove());
  document
    .querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')
    .forEach((el) => el.remove());

  if (pageName === '404') {
    setOrCreateMeta(document, 'name', 'robots', 'noindex, nofollow');
    setOrCreateMeta(document, 'name', 'author', guidesData.site.authorMeta);
    fs.writeFileSync(file, dom.serialize(), 'utf8');
    continue;
  }

  const isHome = pageName === 'index';
  const toolMeta = isHome ? null : toolsBySlug.get(pageName);
  if (!isHome && !toolMeta) {
    console.error(
      `[build-thayquansi] FAIL: Missing SEO metadata entry for "${pageName}" in teacher-tool-guides.vi.json.`
    );
    process.exit(1);
  }

  if (isHome) {
    const toolGrid = document.getElementById('tool-grid');
    if (toolGrid) {
      toolGrid.innerHTML = buildPrerenderedToolGridHtml();
    }
  } else {
    applyServerTranslations(document, viResources);
    processPage(document, pageName, {
      translate: (id) =>
        typeof viContent[id] === 'string' ? viContent[id] : null,
    });

    // Remove ALL upstream marketing/Related/FAQ/Specific-Size sections statically
    document.querySelectorAll('section').forEach((section) => {
      section.remove();
    });

    // Convert #back-to-tools <button> into semantic <a href="/"> while keeping id & classes
    const backBtn = document.getElementById('back-to-tools');
    if (backBtn && backBtn.tagName === 'BUTTON') {
      const backLink = document.createElement('a');
      backLink.id = 'back-to-tools';
      backLink.setAttribute('href', '/');
      if (backBtn.className) {
        backLink.className = `${backBtn.className} inline-flex no-underline`;
      }
      backLink.innerHTML = backBtn.innerHTML;
      backBtn.replaceWith(backLink);
    }

    // Append bespoke Vietnamese teacher guide + cross-links inside <main>
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.insertAdjacentHTML('beforeend', buildTeacherGuideSectionHtml(toolMeta));
    }
  }

  const pageTitle = isHome ? guidesData.home.title : toolMeta.title;
  const pageDesc = isHome ? guidesData.home.description : toolMeta.description;
  const appleTitle = isHome ? guidesData.home.appleTitle : toolMeta.appleTitle;
  const canonicalUrl = isHome ? `${SITE_URL}/` : `${SITE_URL}/${toolMeta.slug}`;

  document.title = pageTitle;
  setOrCreateMeta(document, 'name', 'title', pageTitle);
  setOrCreateMeta(document, 'name', 'description', pageDesc);
  setOrCreateMeta(document, 'name', 'author', guidesData.site.authorMeta);
  setOrCreateMeta(document, 'name', 'apple-mobile-web-app-title', appleTitle);
  setOrCreateMeta(
    document,
    'name',
    'robots',
    ALLOW_INDEXING ? 'index, follow' : 'noindex, nofollow'
  );
  setOrCreateLink(document, 'canonical', canonicalUrl);

  // Open Graph & Twitter metadata (auto-enables image card only when og-pdf-tools.png exists)
  setOrCreateMeta(document, 'property', 'og:type', 'website');
  setOrCreateMeta(document, 'property', 'og:locale', 'vi_VN');
  setOrCreateMeta(
    document,
    'property',
    'og:site_name',
    guidesData.site.brandName
  );
  setOrCreateMeta(document, 'property', 'og:url', canonicalUrl);
  setOrCreateMeta(document, 'property', 'og:title', pageTitle);
  setOrCreateMeta(document, 'property', 'og:description', pageDesc);

  setOrCreateMeta(
    document,
    'name',
    'twitter:card',
    hasOgImage ? 'summary_large_image' : 'summary'
  );
  setOrCreateMeta(document, 'name', 'twitter:title', pageTitle);
  setOrCreateMeta(document, 'name', 'twitter:description', pageDesc);

  if (hasOgImage) {
    setOrCreateMeta(document, 'property', 'og:image', ogImageUrl);
    setOrCreateMeta(document, 'property', 'og:image:width', '1200');
    setOrCreateMeta(document, 'property', 'og:image:height', '630');
    setOrCreateMeta(
      document,
      'property',
      'og:image:alt',
      guidesData.site.ogImageAlt
    );
    setOrCreateMeta(document, 'name', 'twitter:image', ogImageUrl);
  }

  // Inject clean structured data (WebApplication + Person [+ BreadcrumbList])
  const jsonLdScript = document.createElement('script');
  jsonLdScript.setAttribute('type', 'application/ld+json');
  jsonLdScript.textContent = serializeJsonLd(
    isHome ? buildHomeJsonLd() : buildToolJsonLd(toolMeta)
  );
  document.head.appendChild(jsonLdScript);

  fs.writeFileSync(file, dom.serialize(), 'utf8');
}

console.log(
  '[build-thayquansi] 4/5 Auditing sizes, WASM, CDN leaks, clean URLs & SEO gates...'
);
let totalBytes = 0;
const oversized = [];
const largest = [];
const forbiddenMatches = [];
const deadInternalLinks = [];
const htmlExtInternalLinks = [];
const seoViolations = [];
const pageTitles = new Map();
const pageDescriptions = new Map();

const FORBIDDEN_PATTERNS = [
  /cdn\.jsdelivr\.net/i,
  /unpkg\.com/i,
  /cdnjs\.cloudflare\.com/i,
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /rawcdn\.githack\.com/i,
  /bentopdf-cors-proxy\.bentopdf\.workers\.dev/i,
  /api\.github\.com\/repos\/alam00000/i,
];

const finalFiles = walkFiles(distDir);
for (const file of finalFiles) {
  const stat = fs.statSync(file);
  totalBytes += stat.size;
  const rel = path.relative(distDir, file).replace(/\\/g, '/');
  largest.push({ rel, bytes: stat.size });
  if (stat.size > MAX_CLOUDFLARE_FILE_BYTES) {
    oversized.push({ rel, mb: (stat.size / 1048576).toFixed(2) });
  }
  if (/\.(html|js|mjs|css|json|svg|txt|webmanifest|xml)$/i.test(file)) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.test(content)) {
        forbiddenMatches.push({ rel, pattern: pat.source });
      }
    }
  }
  if (file.endsWith('.html')) {
    const html = fs.readFileSync(file, 'utf8');
    const dom = new JSDOM(html);
    const { document } = dom.window;
    const is404 = rel === '404.html';
    const title = (document.title || '').trim();
    if (!pageTitles.has(title)) pageTitles.set(title, []);
    pageTitles.get(title).push(rel);

    const desc = (
      document
        .querySelector('meta[name="description"]')
        ?.getAttribute('content') || ''
    ).trim();
    if (!desc) {
      seoViolations.push(`${rel}: missing meta description`);
    } else {
      if (!pageDescriptions.has(desc)) pageDescriptions.set(desc, []);
      pageDescriptions.get(desc).push(rel);
    }

    if (!document.querySelector('link[rel="manifest"]')) {
      seoViolations.push(`${rel}: missing <link rel="manifest">`);
    }
    if (document.querySelector('meta[name="keywords"]')) {
      seoViolations.push(`${rel}: leftover <meta name="keywords">`);
    }
    if (document.querySelector('script[data-language-redirect]')) {
      seoViolations.push(`${rel}: render-blocking language-redirect script present`);
    }

    const ogImg = document.querySelector('meta[property="og:image"]');
    const ogImgW = document.querySelector('meta[property="og:image:width"]');
    if (!ogImg && ogImgW) {
      seoViolations.push(`${rel}: orphaned og:image:width without og:image`);
    }

    const robotsContent = (
      document.querySelector('meta[name="robots"]')?.getAttribute('content') ||
      ''
    ).trim();
    const expectedRobots =
      is404 || !ALLOW_INDEXING ? 'noindex, nofollow' : 'index, follow';
    if (robotsContent !== expectedRobots) {
      seoViolations.push(
        `${rel}: meta robots="${robotsContent}" expected "${expectedRobots}"`
      );
    }

    const canon = document
      .querySelector('link[rel="canonical"]')
      ?.getAttribute('href');
    const ldScripts = [
      ...document.querySelectorAll('script[type="application/ld+json"]'),
    ];
    if (is404) {
      if (canon) seoViolations.push(`${rel}: 404 must not have canonical`);
      if (ldScripts.length > 0)
        seoViolations.push(`${rel}: 404 must not have JSON-LD`);
    } else {
      if (!canon || !canon.startsWith(SITE_URL) || /\.html$/i.test(canon)) {
        seoViolations.push(`${rel}: invalid canonical "${canon || ''}"`);
      }
      if (ldScripts.length !== 1) {
        seoViolations.push(
          `${rel}: expected 1 JSON-LD script, found ${ldScripts.length}`
        );
      } else {
        const rawLd = ldScripts[0].textContent || '';
        if (/"HowTo"|bentopdf\.com/i.test(rawLd)) {
          seoViolations.push(`${rel}: forbidden HowTo or bentopdf.com in JSON-LD`);
        }
        try {
          JSON.parse(rawLd);
        } catch (err) {
          seoViolations.push(`${rel}: invalid JSON-LD (${err.message})`);
        }
      }
    }

    if (rel === 'index.html') {
      const gridLinks = new Set(
        [...document.querySelectorAll('#tool-grid a[href]')].map((a) =>
          a.getAttribute('href')
        )
      );
      for (const tool of guidesData.tools) {
        if (!gridLinks.has(`/${tool.slug}`)) {
          seoViolations.push(
            `index.html: missing static tool link "/${tool.slug}" in #tool-grid`
          );
        }
      }
    }

    document.querySelectorAll('a[href]').forEach((a) => {
      const href = (a.getAttribute('href') || '').trim();
      if (
        !href ||
        href.startsWith('#') ||
        /^(https?:|mailto:|tel:|javascript:)/i.test(href)
      ) {
        return;
      }
      const cleanPath = href.split('#')[0].split('?')[0];
      if (/\.html$/i.test(cleanPath)) {
        htmlExtInternalLinks.push({ from: rel, href });
      }
      if (!cleanPath || cleanPath === '/') {
        if (!fs.existsSync(path.join(distDir, 'index.html'))) {
          deadInternalLinks.push({ from: rel, href });
        }
        return;
      }
      const targetRel = cleanPath.replace(/^\/+/, '');
      const directFull = path.join(distDir, targetRel);
      const htmlFull = path.join(distDir, `${targetRel}.html`);
      if (!fs.existsSync(directFull) && !fs.existsSync(htmlFull)) {
        deadInternalLinks.push({ from: rel, href });
      }
    });
  }
}

// Verify indexing gate consistency across robots.txt, sitemap.xml & _headers
const builtRobots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
const builtHeaders = fs.readFileSync(path.join(distDir, '_headers'), 'utf8');
const hasSitemap = fs.existsSync(sitemapPath);
if (ALLOW_INDEXING) {
  if (!builtRobots.includes('Allow: /') || !builtRobots.includes('Sitemap:')) {
    seoViolations.push('ALLOW_INDEXING=true: robots.txt missing Allow/Sitemap');
  }
  if (!hasSitemap) {
    seoViolations.push('ALLOW_INDEXING=true: dist/sitemap.xml is missing');
  } else {
    const sm = fs.readFileSync(sitemapPath, 'utf8');
    const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const expectedSitemapCount = guidesData.tools.length + 1;
    if (locs.length !== expectedSitemapCount) {
      seoViolations.push(
        `ALLOW_INDEXING=true: sitemap.xml expected ${expectedSitemapCount} URLs, found ${locs.length}`
      );
    }
    if (locs.some((u) => /\.html$|\/404|LICENSE|CHANGES_THAYQUANSI/i.test(u))) {
      seoViolations.push('ALLOW_INDEXING=true: sitemap.xml contains invalid URL');
    }
  }
  const rootHeaderBlock = builtHeaders.split('\n\n')[0];
  if (/X-Robots-Tag:\s*noindex/i.test(rootHeaderBlock)) {
    seoViolations.push('ALLOW_INDEXING=true: root /* still sets X-Robots-Tag noindex');
  }
  if (!/\/CHANGES_THAYQUANSI\.md\n  X-Robots-Tag: noindex, nofollow/.test(builtHeaders)) {
    seoViolations.push(
      'ALLOW_INDEXING=true: _headers missing X-Robots-Tag noindex, nofollow for /CHANGES_THAYQUANSI.md'
    );
  }
} else {
  if (!builtRobots.includes('Disallow: /')) {
    seoViolations.push('ALLOW_INDEXING=false: robots.txt must Disallow: /');
  }
  if (hasSitemap) {
    seoViolations.push('ALLOW_INDEXING=false: dist/sitemap.xml must not exist');
  }
  const rootHeaderBlock = builtHeaders.split('\n\n')[0];
  if (!/X-Robots-Tag:\s*noindex,\s*nofollow/i.test(rootHeaderBlock)) {
    seoViolations.push('ALLOW_INDEXING=false: root /* missing X-Robots-Tag noindex, nofollow');
  }
}

// Verify Drafting Paper theme manifest & font subset hygiene
try {
  const builtManifest = JSON.parse(
    fs.readFileSync(path.join(distDir, 'site.webmanifest'), 'utf8')
  );
  if (
    builtManifest.theme_color !== '#124E96' ||
    builtManifest.background_color !== '#FAF8F4'
  ) {
    seoViolations.push(
      `site.webmanifest theme mismatch: theme_color=${builtManifest.theme_color}, background_color=${builtManifest.background_color}`
    );
  }
} catch (err) {
  seoViolations.push(`site.webmanifest invalid JSON: ${err.message}`);
}

const unexpectedFonts = finalFiles
  .map((f) => path.relative(distDir, f).replace(/\\/g, '/'))
  .filter(
    (rel) =>
      /^assets\/.*\.woff2?$/i.test(rel) &&
      !/^assets\/KaTeX_/i.test(rel) &&
      /cyrillic|greek|hebrew|math|symbols/i.test(rel)
  );
if (unexpectedFonts.length > 0) {
  seoViolations.push(`Unexpected non-Vietnamese/Latin font subsets in dist/: ${unexpectedFonts.join(', ')}`);
}

largest.sort((a, b) => b.bytes - a.bytes);
console.log('[build-thayquansi] 5/5 Audit summary:');
console.log(`  ALLOW_INDEXING: ${ALLOW_INDEXING}`);
console.log(`  OG image bundled: ${hasOgImage}`);
console.log(`  Total files in dist/: ${finalFiles.length}`);
console.log(`  Total dist/ size: ${(totalBytes / 1048576).toFixed(2)} MiB`);
console.log('  Top 8 largest files:');
for (const f of largest.slice(0, 8)) {
  console.log(`    - ${f.rel}: ${(f.bytes / 1048576).toFixed(2)} MiB`);
}

let failed = false;
if (oversized.length > 0) {
  console.error(
    'FAIL: Files exceeding Cloudflare Pages 25 MiB limit:',
    oversized
  );
  failed = true;
}

const rootHeaderBlockCheck = builtHeaders.split('\n\n')[0];
if (/'unsafe-eval'/i.test(rootHeaderBlockCheck)) {
  seoViolations.push(
    '_headers: root /* CSP must NOT allow unsafe-eval (keep scoped to /pdf-to-markdown only)'
  );
}
if (
  !/\/pdf-to-markdown\n {2}! Content-Security-Policy\n {2}Content-Security-Policy:[^\n]*'unsafe-eval'/.test(
    builtHeaders
  )
) {
  seoViolations.push(
    '_headers: missing scoped Pyodide CSP override for /pdf-to-markdown'
  );
}

const requiredDistFiles = [
  '_headers',
  'LICENSE.txt',
  'CHANGES_THAYQUANSI.md',
  'robots.txt',
  'site.webmanifest',
  'pdfjs-viewer/wasm/openjpeg.wasm',
  'pdfjs-viewer/wasm/qcms_bg.wasm',
  'workers/pymupdf-markdown.worker.js',
  ...PYMUPDF_REQUIRED_DIST_FILES,
];
for (const reqFile of requiredDistFiles) {
  if (!fs.existsSync(path.join(distDir, reqFile))) {
    console.error(`FAIL: Required file dist/${reqFile} is missing!`);
    failed = true;
  }
}

if (forbiddenMatches.length > 0) {
  console.error(
    'FAIL: Forbidden external/CDN URL strings found in dist/:',
    forbiddenMatches
  );
  failed = true;
}

if (deadInternalLinks.length > 0) {
  console.error(
    'FAIL: Dead internal links found in dist/*.html:',
    deadInternalLinks
  );
  failed = true;
}

if (htmlExtInternalLinks.length > 0) {
  console.error(
    'FAIL: Internal links using .html extension found (use extensionless clean URLs):',
    htmlExtInternalLinks
  );
  failed = true;
}

const duplicateTitles = [...pageTitles.entries()].filter(
  ([, files]) => files.length > 1
);
if (duplicateTitles.length > 0) {
  console.error('FAIL: Duplicate <title> across dist/*.html:', duplicateTitles);
  failed = true;
}

const duplicateDescs = [...pageDescriptions.entries()].filter(
  ([, files]) => files.length > 1
);
if (duplicateDescs.length > 0) {
  console.error(
    'FAIL: Duplicate <meta name="description"> across dist/*.html:',
    duplicateDescs
  );
  failed = true;
}

if (seoViolations.length > 0) {
  console.error('FAIL: SEO/Indexing gate violations:', seoViolations);
  failed = true;
}

if (failed) {
  process.exit(1);
}
console.log(
  `[build-thayquansi] SUCCESS: Slim air-gapped build passed all size, WASM, CDN, clean-URL & SEO checks (ALLOW_INDEXING=${ALLOW_INDEXING}).`
);
