#!/usr/bin/env node
/**
 * Extract ONLY the minimal Pyodide + PyMuPDF + pymupdf4llm runtime assets
 * (~28.1 MiB across 7 files, max single file 16.44 MiB < Cloudflare Pages 25 MiB cap)
 * from the pinned `@bentopdf/pymupdf-wasm` devDependency.
 *
 * Cuts ~26.9 MiB of unused wheels (numpy, opencv_python, lxml, fonttools, pdf2docx,
 * python_docx, typing_extensions) and strips the jsDelivr fallback URL in pyodide.js
 * so the runtime is 100% same-origin air-gapped.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultRepoRoot = path.resolve(__dirname, '..');

export const PYMUPDF_SLIM_ASSETS = [
  'pyodide.js',
  'pyodide-lock.json',
  'pyodide.asm.js',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pymupdf-1.26.3-cp313-none-pyodide_2025_0_wasm32.whl',
  'pymupdf4llm-0.0.27-py3-none-any.whl',
];

export const PYMUPDF_REQUIRED_DIST_FILES = [
  ...PYMUPDF_SLIM_ASSETS.map((name) => `wasm/pymupdf/${name}`),
  'wasm/pymupdf/LICENSE.txt',
];

const JSDELIVR_FALLBACK_LITERAL =
  'n.setCdnUrl(`https://cdn.jsdelivr.net/pyodide/v${d.version}/full/`)';

/**
 * Rewrite pyodide.js so it never references cdn.jsdelivr.net and never triggers
 * missing source-map 404 warnings in browser consoles.
 */
export function patchPyodideJs(source) {
  let patched = source;
  if (patched.includes(JSDELIVR_FALLBACK_LITERAL)) {
    patched = patched.replace(
      JSDELIVR_FALLBACK_LITERAL,
      'n.setCdnUrl(r.indexURL)'
    );
  } else {
    patched = patched.replace(
      /setCdnUrl\(`https:\/\/cdn\.jsdelivr\.net\/pyodide\/v\$\{[^}]+\}\/full\/`\)/g,
      'setCdnUrl(r.indexURL)'
    );
  }

  patched = patched.replace(/\r?\n?\/\/# sourceMappingURL=pyodide\.mjs\.map\s*$/m, '\n');

  if (/cdn\.jsdelivr\.net/i.test(patched)) {
    throw new Error(
      '[prepare-pymupdf-slim] FAIL: cdn.jsdelivr.net still present after patching pyodide.js'
    );
  }
  return patched;
}

export function preparePyMuPdfSlim({
  repoRoot = defaultRepoRoot,
  targetDir = path.join(repoRoot, 'dist', 'wasm', 'pymupdf'),
} = {}) {
  const pkgDir = path.join(
    repoRoot,
    'node_modules',
    '@bentopdf',
    'pymupdf-wasm'
  );
  const assetsSrcDir = path.join(pkgDir, 'assets');
  const licenseSrcPath = path.join(pkgDir, 'LICENSE');

  if (!fs.existsSync(assetsSrcDir)) {
    throw new Error(
      `[prepare-pymupdf-slim] Missing ${assetsSrcDir}. Run "npm install" first.`
    );
  }

  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });

  let totalBytes = 0;
  let maxFileBytes = 0;
  let maxFileName = '';

  for (const fileName of PYMUPDF_SLIM_ASSETS) {
    const srcPath = path.join(assetsSrcDir, fileName);
    if (!fs.existsSync(srcPath)) {
      throw new Error(
        `[prepare-pymupdf-slim] Expected asset not found: ${srcPath}`
      );
    }

    const dstPath = path.join(targetDir, fileName);
    if (fileName === 'pyodide.js') {
      const original = fs.readFileSync(srcPath, 'utf8');
      const patched = patchPyodideJs(original);
      fs.writeFileSync(dstPath, patched, 'utf8');
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }

    const size = fs.statSync(dstPath).size;
    totalBytes += size;
    if (size > maxFileBytes) {
      maxFileBytes = size;
      maxFileName = fileName;
    }
  }

  if (!fs.existsSync(licenseSrcPath)) {
    throw new Error(
      `[prepare-pymupdf-slim] Missing AGPL-3.0 LICENSE at ${licenseSrcPath}`
    );
  }
  const licenseDst = path.join(targetDir, 'LICENSE.txt');
  fs.copyFileSync(licenseSrcPath, licenseDst);
  totalBytes += fs.statSync(licenseDst).size;

  return {
    targetDir,
    fileCount: PYMUPDF_SLIM_ASSETS.length + 1,
    totalBytes,
    maxFileBytes,
    maxFileName,
  };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const targetArg = process.argv[2];
  const targetDir = targetArg
    ? path.resolve(defaultRepoRoot, targetArg)
    : path.join(defaultRepoRoot, 'public', 'wasm', 'pymupdf');
  const summary = preparePyMuPdfSlim({ repoRoot: defaultRepoRoot, targetDir });
  console.log(
    `[prepare-pymupdf-slim] Copied ${summary.fileCount} files (${(
      summary.totalBytes / 1048576
    ).toFixed(2)} MiB; largest=${summary.maxFileName} ${(
      summary.maxFileBytes / 1048576
    ).toFixed(2)} MiB) to ${summary.targetDir}`
  );
}
