#!/usr/bin/env node
/**
 * Build script for pdf.thayquansi.id.vn (BentoPDF v2.8.12 slim air-gapped teacher edition)
 * - Compiles ONLY the 10 curated teacher tools + simple-index.html + 404.html
 * - Keeps dist/pdfjs-viewer/wasm/ (openjpeg.wasm, qcms_bg.wasm) while pruning heavy unused assets
 * - Strips upstream SEO/Related/FAQ sections statically so dist/ has 0 dead internal links
 * - Copies full AGPL-3.0 LICENSE to dist/LICENSE.txt and enforces STRICT_DEPLOY source repo URL
 * - Fail-closed verification: <= 25 MiB per file, 0 CDN leaks, 0 dead internal links, required WASM/headers
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { processPage } from './content-segments.mjs';
import { applyServerTranslations } from './server-translations.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const distDir = path.join(repoRoot, 'dist');

const MAX_CLOUDFLARE_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB
const STRICT_DEPLOY = process.env.STRICT_DEPLOY === 'true';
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

const env = {
  ...process.env,
  SIMPLE_MODE: 'true',
  THAYQUANSI_SLIM: 'true',
  DISABLE_GITHUB_STARS: 'true',
  VITE_DEFAULT_LANGUAGE: 'vi',
  VITE_BRAND_NAME: 'Tiện ích PDF 0đ',
  VITE_FOOTER_TEXT:
    'Phục vụ cộng đồng giáo viên Việt Nam hoàn toàn miễn phí 0đ. Không lưu trữ hay thu thập tệp tài liệu.',
  VITE_SOURCE_REPO_URL: rawSourceRepoUrl,
  SITE_URL: 'https://pdf.thayquansi.id.vn',
  VITE_WASM_CPDF_URL: '/',
  VITE_WASM_PYMUPDF_URL: '',
  VITE_WASM_GS_URL: '',
};

console.log('[build-thayquansi] 1/5 Running Vite slim production build...');
execSync('node ./node_modules/vite/bin/vite.js build', {
  cwd: repoRoot,
  env,
  stdio: 'inherit',
});

console.log('[build-thayquansi] 2/5 Pruning unused public/ assets from dist/...');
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

// Keep only merge.worker.js in dist/workers/
const workersDir = path.join(distDir, 'workers');
if (fs.existsSync(workersDir)) {
  for (const entry of fs.readdirSync(workersDir)) {
    if (entry !== 'merge.worker.js') {
      fs.rmSync(path.join(workersDir, entry), { force: true });
    }
  }
  console.log('  pruned dist/workers/ to [merge.worker.js] only');
}

// Keep only required favicons in dist/images/ (remove BentoPDF OG/partner/author assets)
const KEEP_IMAGES = new Set([
  'apple-touch-icon.png',
  'favicon-192x192.png',
  'favicon-512x512.png',
  'favicon-no-bg.svg',
  'favicon.png',
  'favicon.svg',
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
  console.log(`  pruned dist/images/ (${removedImages} unused BentoPDF image(s) removed)`);
}

// Remove legacy IE SVG font (~2.99 MiB) from Phosphor Icons; modern browsers use Phosphor-*.woff2
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  for (const entry of fs.readdirSync(assetsDir)) {
    if (/^Phosphor-.*\.svg$/i.test(entry)) {
      fs.rmSync(path.join(assetsDir, entry), { force: true });
      console.log(`  removed legacy SVG font dist/assets/${entry}`);
    }
  }
  for (const entry of fs.readdirSync(assetsDir)) {
    if (!entry.endsWith('.css')) continue;
    const cssPath = path.join(assetsDir, entry);
    const originalCss = fs.readFileSync(cssPath, 'utf8');
    const cleanedCss = originalCss.replace(
      /,?\s*url\([^)]*Phosphor-[^)]*\.svg#Phosphor\)\s*format\(["']svg["']\)/gi,
      ''
    );
    if (cleanedCss !== originalCss) {
      fs.writeFileSync(cssPath, cleanedCss, 'utf8');
      console.log(`  stripped legacy Phosphor SVG font reference from dist/assets/${entry}`);
    }
  }
}

console.log(
  '[build-thayquansi] 3/5 Writing LICENSE.txt, robots.txt, site.webmanifest & cleaning HTML...'
);
fs.copyFileSync(
  path.join(repoRoot, 'LICENSE'),
  path.join(distDir, 'LICENSE.txt')
);

fs.writeFileSync(
  path.join(distDir, 'robots.txt'),
  '# Tiện ích PDF 0đ — giai đoạn thí điểm nội bộ (không lập chỉ mục)\nUser-agent: *\nDisallow: /\n',
  'utf8'
);

fs.writeFileSync(
  path.join(distDir, 'site.webmanifest'),
  JSON.stringify(
    {
      name: 'Tiện ích PDF 0đ cho Giáo viên',
      short_name: 'PDF 0đ',
      description:
        'Bộ 10 tiện ích xử lý PDF miễn phí 0đ dành cho giáo viên Việt Nam. Xử lý 100% trên trình duyệt, không gửi tệp lên mạng.',
      lang: 'vi',
      start_url: '/',
      display: 'standalone',
      background_color: '#222222',
      theme_color: '#4f46e5',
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

function replaceBrandSuffix(text) {
  if (!text) return text;
  return text
    .replace(/\s*[|\-—–]\s*BentoPDF\b/gi, ' | Tiện ích PDF 0đ')
    .replace(/\bBentoPDF\b/gi, 'Tiện ích PDF 0đ')
    .trim();
}

const IMAGE_TO_PDF_DESCRIPTION =
  'Chuyển đổi ảnh JPG, PNG, WebP, BMP, GIF sang PDF trực tiếp trên trình duyệt, hoàn toàn miễn phí 0đ và bảo mật cho giáo viên.';

const allFiles = walkFiles(distDir);
for (const file of allFiles) {
  if (!file.endsWith('.html')) continue;
  const rawHtml = fs.readFileSync(file, 'utf8');
  const pageName = path.basename(file, '.html');
  const dom = new JSDOM(rawHtml);
  const { document } = dom.window;

  document.documentElement.lang = 'vi';

  if (pageName !== 'index' && pageName !== '404') {
    applyServerTranslations(document, viResources);
    processPage(document, pageName, {
      translate: (id) =>
        typeof viContent[id] === 'string' ? viContent[id] : null,
    });

    // Remove all upstream SEO/marketing/Related/FAQ/Specific-Size sections statically
    document.querySelectorAll('section').forEach((section) => {
      section.remove();
    });
  }

  // Enforce <meta name="robots" content="noindex, nofollow" />
  let robotsMeta = document.querySelector('meta[name="robots"]');
  if (!robotsMeta) {
    robotsMeta = document.createElement('meta');
    robotsMeta.setAttribute('name', 'robots');
    document.head.appendChild(robotsMeta);
  }
  robotsMeta.setAttribute('content', 'noindex, nofollow');

  // Strip upstream bentopdf.com canonical, OG, Twitter, and JSON-LD metadata
  document.querySelectorAll('link[rel="canonical"]').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (/bentopdf\.com/i.test(href)) {
      link.remove();
    }
  });

  document
    .querySelectorAll('script[type="application/ld+json"]')
    .forEach((script) => {
      const txt = script.textContent || '';
      if (/bentopdf/i.test(txt)) {
        script.remove();
      }
    });

  document.querySelectorAll('meta').forEach((meta) => {
    const prop = (meta.getAttribute('property') || '').toLowerCase();
    const name = (meta.getAttribute('name') || '').toLowerCase();
    const content = meta.getAttribute('content') || '';

    if (
      /bentopdf\.com/i.test(content) ||
      /@bentopdf/i.test(content) ||
      prop === 'og:image' ||
      name === 'twitter:image' ||
      name === 'twitter:site' ||
      name === 'twitter:creator'
    ) {
      meta.remove();
      return;
    }

    if (prop === 'og:site_name') {
      meta.setAttribute('content', 'Tiện ích PDF 0đ');
      return;
    }
    if (name === 'author') {
      meta.setAttribute('content', 'Tiện ích PDF 0đ — thayquansi.id.vn');
      return;
    }
    if (
      name === 'title' ||
      prop === 'og:title' ||
      name === 'twitter:title' ||
      name === 'description' ||
      prop === 'og:description' ||
      name === 'twitter:description'
    ) {
      if (
        pageName === 'image-to-pdf' &&
        (name === 'description' ||
          prop === 'og:description' ||
          name === 'twitter:description')
      ) {
        meta.setAttribute('content', IMAGE_TO_PDF_DESCRIPTION);
      } else {
        meta.setAttribute('content', replaceBrandSuffix(content));
      }
    }
  });

  if (document.title) {
    document.title = replaceBrandSuffix(document.title);
  }

  fs.writeFileSync(file, dom.serialize(), 'utf8');
}

console.log(
  '[build-thayquansi] 4/5 Auditing sizes, WASM, external CDN leaks & dead internal links...'
);
let totalBytes = 0;
const oversized = [];
const largest = [];
const forbiddenMatches = [];
const deadInternalLinks = [];
const pageTitles = new Map();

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
  if (/\.(html|js|mjs|css|json|svg|txt|webmanifest)$/i.test(file)) {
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
    const title = (document.title || '').trim();
    if (!pageTitles.has(title)) pageTitles.set(title, []);
    pageTitles.get(title).push(rel);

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
      if (!cleanPath || cleanPath === '/') {
        if (!fs.existsSync(path.join(distDir, 'index.html'))) {
          deadInternalLinks.push({ from: rel, href });
        }
        return;
      }
      const targetRel = cleanPath.replace(/^\/+/, '');
      const targetFull = path.join(distDir, targetRel);
      if (!fs.existsSync(targetFull)) {
        deadInternalLinks.push({ from: rel, href });
      }
    });
  }
}

largest.sort((a, b) => b.bytes - a.bytes);
console.log('[build-thayquansi] 5/5 Audit summary:');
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

const requiredDistFiles = [
  '_headers',
  'LICENSE.txt',
  'robots.txt',
  'site.webmanifest',
  'pdfjs-viewer/wasm/openjpeg.wasm',
  'pdfjs-viewer/wasm/qcms_bg.wasm',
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

const duplicateTitles = [...pageTitles.entries()].filter(
  ([, files]) => files.length > 1
);
if (duplicateTitles.length > 0) {
  console.error('FAIL: Duplicate <title> across dist/*.html:', duplicateTitles);
  failed = true;
}

if (failed) {
  process.exit(1);
}
console.log(
  '[build-thayquansi] SUCCESS: Slim air-gapped build passed all size, WASM, CDN, link & title checks.'
);
