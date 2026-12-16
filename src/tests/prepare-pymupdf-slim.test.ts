import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  PYMUPDF_SLIM_ASSETS,
  patchPyodideJs,
  preparePyMuPdfSlim,
} from '../../scripts/prepare-pymupdf-slim.mjs';

describe('prepare-pymupdf-slim', () => {
  it('patches jsDelivr fallback URL in pyodide.js to r.indexURL and strips missing sourceMappingURL', () => {
    const sample =
      'return n.sys.path.insert(0,""),d.version.includes("dev")||n.setCdnUrl(`https://cdn.jsdelivr.net/pyodide/v${d.version}/full/`),n._pyodide.set_excepthook();\n//# sourceMappingURL=pyodide.mjs.map\n';
    const patched = patchPyodideJs(sample);
    expect(patched).not.toContain('cdn.jsdelivr.net');
    expect(patched).toContain('n.setCdnUrl(r.indexURL)');
    expect(patched).not.toContain('sourceMappingURL=pyodide.mjs.map');
  });

  it('extracts exactly 7 slim runtime assets plus LICENSE.txt under Cloudflare Pages 25 MiB limit', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pymupdf-slim-test-'));
    try {
      const repoRoot = path.resolve(__dirname, '../..');
      const summary = preparePyMuPdfSlim({ repoRoot, targetDir: tmpDir });

      expect(summary.fileCount).toBe(PYMUPDF_SLIM_ASSETS.length + 1);
      expect(summary.maxFileBytes).toBeLessThan(25 * 1024 * 1024);

      const pyodideJs = fs.readFileSync(path.join(tmpDir, 'pyodide.js'), 'utf8');
      expect(pyodideJs).not.toMatch(/cdn\.jsdelivr\.net/i);
      expect(fs.existsSync(path.join(tmpDir, 'LICENSE.txt'))).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
