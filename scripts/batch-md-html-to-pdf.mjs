#!/usr/bin/env node
/**
 * Batch Markdown / HTML -> A4 PDF converter for local Windows/Linux/macOS use (0 VND, 100% offline).
 * Shares the exact same A4 print template & KaTeX/DOMPurify pipeline as /markdown-html-to-pdf
 * and uses the locally installed Microsoft Edge or Google Chrome headless printer (--print-to-pdf).
 *
 * Usage:
 *   node scripts/batch-md-html-to-pdf.mjs --input ./worksheets --output ./pdfs
 *   node scripts/batch-md-html-to-pdf.mjs --input phieu.md --output ./pdfs --theme exam --paper A4
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import createDOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import {
  renderA4DocumentWithPurifier,
  sanitizeDocumentTitle,
} from '../src/js/utils/a4-print-template.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const SUPPORTED_EXTENSIONS = new Set(['.md', '.markdown', '.html', '.htm']);

function printUsage() {
  console.log(`
Batch Markdown / HTML -> PDF (A4, 100% cuc bo 0d — dung Edge/Chrome co san)

Cach dung:
  node scripts/batch-md-html-to-pdf.mjs --input <tep-hoac-thu-muc> --output <thu-muc-pdf> [tuy-chon]

Tuy chon:
  --input, -i        Duong dan tep (.md/.html) hoac thu muc chua tep nguon (bat buoc)
  --output, -o       Thu muc xuat tep .pdf (mac dinh: ./pdf-output)
  --recursive, -r    Quet de quy thu muc con
  --paper            A4 | A5 | Letter (mac dinh: A4)
  --orientation      portrait | landscape (mac dinh: portrait)
  --margin           narrow | normal | wide (mac dinh: normal)
  --theme            drafting | exam (mac dinh: drafting)
  --font-size        11 | 12 | 13 (mac dinh: 12)
  --no-header-footer Tat so trang / tieu de @page
  --browser          Duong dan thu cong toi msedge.exe / chrome.exe
  --help, -h         Hien huong dan nay
`);
}

function parseArgs(argv) {
  const opts = {
    input: '',
    output: path.resolve(process.cwd(), 'pdf-output'),
    recursive: false,
    paperSize: 'A4',
    orientation: 'portrait',
    marginPreset: 'normal',
    theme: 'drafting',
    fontSizePt: 12,
    showPrintHeaderFooter: true,
    browserPath: '',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    switch (arg) {
      case '--help':
      case '-h':
        opts.help = true;
        break;
      case '--input':
      case '-i':
        opts.input = next || '';
        i += 1;
        break;
      case '--output':
      case '-o':
        opts.output = path.resolve(next || 'pdf-output');
        i += 1;
        break;
      case '--recursive':
      case '-r':
        opts.recursive = true;
        break;
      case '--paper':
        opts.paperSize = next || 'A4';
        i += 1;
        break;
      case '--orientation':
        opts.orientation = next || 'portrait';
        i += 1;
        break;
      case '--margin':
        opts.marginPreset = next || 'normal';
        i += 1;
        break;
      case '--theme':
        opts.theme = next || 'drafting';
        i += 1;
        break;
      case '--font-size':
        opts.fontSizePt = Number(next || '12');
        i += 1;
        break;
      case '--no-header-footer':
        opts.showPrintHeaderFooter = false;
        break;
      case '--browser':
        opts.browserPath = next || '';
        i += 1;
        break;
      default:
        throw new Error(`Tham so khong hop le: ${arg}`);
    }
  }
  return opts;
}

function detectLocalChromiumBrowser(explicitPath) {
  if (explicitPath) {
    if (!fs.existsSync(explicitPath)) {
      throw new Error(`Khong tim thay trinh duyet tai: ${explicitPath}`);
    }
    return explicitPath;
  }

  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          ]
        : [
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/usr/bin/google-chrome',
            '/usr/bin/microsoft-edge',
          ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    'Khong tim thay Microsoft Edge hoac Google Chrome. Hay truyen --browser "<duong-dan>".'
  );
}

function collectInputFiles(inputPath, recursive) {
  const resolved = path.resolve(inputPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Khong tim thay duong dan dau vao: ${resolved}`);
  }

  const stat = fs.statSync(resolved);
  if (stat.isFile()) {
    const ext = path.extname(resolved).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      throw new Error(
        `Chi ho tro tep .md, .markdown, .html, .htm (nhan duoc "${ext}")`
      );
    }
    return [{ fullPath: resolved, relativeDir: '' }];
  }

  const results = [];
  const walk = (dir, relBase) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (recursive) {
          walk(full, path.join(relBase, entry.name));
        }
      } else if (
        entry.isFile() &&
        SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
      ) {
        results.push({ fullPath: full, relativeDir: relBase });
      }
    }
  };
  walk(resolved, '');
  return results;
}

function collectLocalStylesheetUrls() {
  const candidates = [
    'node_modules/@fontsource/lora/vietnamese-500.css',
    'node_modules/@fontsource/lora/latin-500.css',
    'node_modules/@fontsource/lora/vietnamese-600.css',
    'node_modules/@fontsource/lora/latin-600.css',
    'node_modules/@fontsource/lora/vietnamese-700.css',
    'node_modules/@fontsource/lora/latin-700.css',
    'node_modules/@fontsource/be-vietnam-pro/vietnamese-400.css',
    'node_modules/@fontsource/be-vietnam-pro/latin-400.css',
    'node_modules/@fontsource/be-vietnam-pro/vietnamese-500.css',
    'node_modules/@fontsource/be-vietnam-pro/latin-500.css',
    'node_modules/@fontsource/be-vietnam-pro/vietnamese-600.css',
    'node_modules/@fontsource/be-vietnam-pro/latin-600.css',
    'node_modules/@fontsource/be-vietnam-pro/vietnamese-700.css',
    'node_modules/@fontsource/be-vietnam-pro/latin-700.css',
    'node_modules/katex/dist/katex.min.css',
  ];

  return candidates
    .map((rel) => path.join(REPO_ROOT, rel))
    .filter((abs) => fs.existsSync(abs))
    .map((abs) => pathToFileURL(abs).href);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.input) {
    printUsage();
    process.exit(opts.help ? 0 : 1);
  }

  const browserPath = detectLocalChromiumBrowser(opts.browserPath);
  const inputFiles = collectInputFiles(opts.input, opts.recursive);
  if (inputFiles.length === 0) {
    console.log('Khong tim thay tep .md hoac .html nao trong thu muc dau vao.');
    process.exit(0);
  }

  const stylesheetHrefs = collectLocalStylesheetUrls();
  const jsdomWindow = new JSDOM('').window;
  const purifier = createDOMPurify(jsdomWindow);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thayquansi-a4-pdf-'));
  let successCount = 0;

  try {
    for (let idx = 0; idx < inputFiles.length; idx += 1) {
      const item = inputFiles[idx];
      const ext = path.extname(item.fullPath).toLowerCase();
      const mode = ext === '.html' || ext === '.htm' ? 'html' : 'markdown';
      const baseName = path.basename(item.fullPath, ext);
      const rawSource = fs.readFileSync(item.fullPath, 'utf8');

      const rendered = renderA4DocumentWithPurifier(
        rawSource,
        {
          mode,
          title: sanitizeDocumentTitle(baseName),
          paperSize: opts.paperSize,
          orientation: opts.orientation,
          marginPreset: opts.marginPreset,
          fontSizePt: opts.fontSizePt,
          theme: opts.theme,
          showPrintHeaderFooter: opts.showPrintHeaderFooter,
          stylesheetHrefs,
          allowRemoteImages: false,
        },
        purifier
      );

      const targetDir = path.join(opts.output, item.relativeDir);
      fs.mkdirSync(targetDir, { recursive: true });
      const pdfOutPath = path.join(targetDir, `${rendered.safeTitle}.pdf`);
      const tempHtmlPath = path.join(tmpDir, `doc-${idx}.html`);
      const tempProfileDir = path.join(tmpDir, `profile-${idx}`);

      fs.writeFileSync(tempHtmlPath, rendered.documentHtml, 'utf8');

      execFileSync(
        browserPath,
        [
          '--headless=new',
          '--disable-gpu',
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-extensions',
          '--disable-background-networking',
          `--user-data-dir=${tempProfileDir}`,
          '--no-pdf-header-footer',
          `--print-to-pdf=${pdfOutPath}`,
          pathToFileURL(tempHtmlPath).href,
        ],
        {
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 60_000,
        }
      );

      const pdfStat = fs.statSync(pdfOutPath);
      const headerBytes = Buffer.alloc(5);
      const fd = fs.openSync(pdfOutPath, 'r');
      try {
        fs.readSync(fd, headerBytes, 0, 5, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (headerBytes.toString('ascii') !== '%PDF-') {
        throw new Error(`Tep xuat ra khong dung dinh dang PDF: ${pdfOutPath}`);
      }

      successCount += 1;
      console.log(
        `[${successCount}/${inputFiles.length}] OK: ${path.relative(process.cwd(), pdfOutPath)} (${(pdfStat.size / 1024).toFixed(1)} KiB)`
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(
    `\nHoan tat: da xuat ${successCount}/${inputFiles.length} tep PDF chuan A4 tai ${opts.output}`
  );
}

try {
  main();
} catch (error) {
  console.error(
    `[batch-md-html-to-pdf] LOI: ${error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
}
