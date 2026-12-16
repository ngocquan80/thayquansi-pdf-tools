import { describe, it, expect } from 'vitest';
import type { A4RenderOptions } from '@/types';
import {
  buildA4PrintCss,
  renderA4Document,
  resolvePaperMetrics,
  SAMPLE_PHYSICS_MARKDOWN,
  SAMPLE_TEACHER_HTML,
  sanitizeDocumentTitle,
} from '../js/utils/a4-doc-renderer.js';

const BASE_OPTIONS: A4RenderOptions = {
  mode: 'markdown',
  title: 'Phieu Vat li 10',
  paperSize: 'A4',
  orientation: 'portrait',
  marginPreset: 'normal',
  fontSizePt: 12,
  theme: 'drafting',
  showPrintHeaderFooter: true,
};

describe('a4-doc-renderer', () => {
  it('renders Vietnamese Markdown with KaTeX physics formulas, tables, tasklists, and page breaks', () => {
    const result = renderA4Document(SAMPLE_PHYSICS_MARKDOWN, BASE_OPTIONS);

    expect(result.hasMath).toBe(true);
    expect(result.wordCount).toBeGreaterThan(80);
    expect(result.strippedExternalCount).toBe(0);
    expect(result.bodyHtml).toContain('class="katex"');
    expect(result.bodyHtml).toContain('PHIẾU HỌC TẬP VẬT LÍ 10');
    expect(result.bodyHtml).toContain('<table');
    expect(result.bodyHtml).toContain('a4-page-break');
    expect(result.bodyHtml).toContain('type="checkbox"');
    expect(result.bodyHtml).toContain('disabled="disabled"');
    expect(result.documentHtml).toContain('@page {');
    expect(result.documentHtml).toContain('size: A4 portrait;');
    expect(result.documentHtml).toContain('margin: 18mm;');
  });

  it('extracts title and body from full HTML documents and supports exam black-and-white theme', () => {
    const result = renderA4Document(SAMPLE_TEACHER_HTML, {
      ...BASE_OPTIONS,
      mode: 'html',
      title: '',
      theme: 'exam',
      orientation: 'landscape',
      marginPreset: 'narrow',
      fontSizePt: 13,
      showPrintHeaderFooter: false,
    });

    expect(result.safeTitle).toBe('Thông báo họp tổ chuyên môn');
    expect(result.bodyHtml).toContain('BIÊN BẢN SINH HOẠT TỔ VẬT LÍ');
    expect(result.bodyHtml).not.toContain('<html');
    expect(result.documentHtml).toContain('size: A4 landscape;');
    expect(result.documentHtml).toContain('margin: 10mm;');
    expect(result.documentHtml).toContain('--a4-font-size: 13pt;');
    expect(result.documentHtml).toContain('--a4-ink: #000000;');
    expect(result.documentHtml).not.toContain('@bottom-center');
  });

  it('strips XSS payloads, non-checkbox inputs, and outbound remote asset URLs to stay 100% air-gapped', () => {
    const hostileHtml = `
      <h1>Bản thử nghiệm</h1>
      <script>window.pwned = true;</script>
      <iframe src="https://evil.example/embed"></iframe>
      <img src="https://tracker.example/pixel.png" onerror="alert(1)" alt="tracker" />
      <img src="data:image/png;base64,iVBORw0KGgo=" alt="local-inline" />
      <p style="background-image: url(https://tracker.example/bg.png)">Nội dung an toàn</p>
      <a href="javascript:alert(1)">Link nguy hiểm</a>
      <a href="https://thayquansi.id.vn/">Link tham khảo</a>
      <input type="text" value="blocked" />
      <input type="checkbox" checked />
    `;

    const result = renderA4Document(hostileHtml, {
      ...BASE_OPTIONS,
      mode: 'html',
    });

    expect(result.bodyHtml).not.toContain('<script');
    expect(result.bodyHtml).not.toContain('<iframe');
    expect(result.bodyHtml).not.toContain('onerror');
    expect(result.bodyHtml).not.toContain('javascript:');
    expect(result.bodyHtml).not.toContain('tracker.example');
    expect(result.bodyHtml).not.toContain('type="text"');
    expect(result.bodyHtml).toContain('data:image/png;base64,iVBORw0KGgo=');
    expect(result.bodyHtml).toContain('https://thayquansi.id.vn/');
    expect(result.bodyHtml).toContain('type="checkbox"');
    expect(result.strippedExternalCount).toBeGreaterThanOrEqual(2);
  });

  it('resolves paper dimensions and sanitizes filenames safely', () => {
    expect(resolvePaperMetrics('A4', 'portrait', 'normal')).toEqual({
      paperSize: 'A4',
      orientation: 'portrait',
      widthMm: 210,
      heightMm: 297,
      marginMm: 18,
    });
    expect(resolvePaperMetrics('A5', 'landscape', 'wide')).toEqual({
      paperSize: 'A5',
      orientation: 'landscape',
      widthMm: 210,
      heightMm: 148,
      marginMm: 25,
    });
    expect(sanitizeDocumentTitle('Đề/thi: Vật lí*10?\n')).toBe(
      'Đề thi Vật lí 10'
    );
    expect(sanitizeDocumentTitle('   ', 'mac-dinh')).toBe('mac-dinh');

    const css = buildA4PrintCss({
      ...BASE_OPTIONS,
      paperSize: 'Letter',
      orientation: 'landscape',
      marginPreset: 'wide',
      fontSizePt: 11,
    });
    expect(css).toContain('size: Letter landscape;');
    expect(css).toContain('margin: 25mm;');
    expect(css).toContain('--a4-font-size: 11pt;');
  });

  it('strips UTF-8 BOM from Windows-saved Markdown and HTML files so first heading renders properly', () => {
    const bomMd = '\uFEFF# Đề kiểm tra giữa kì\n\nNội dung có dấu.';
    const res = renderA4Document(bomMd, BASE_OPTIONS);
    expect(res.bodyHtml).toContain('<h1>Đề kiểm tra giữa kì</h1>');
    expect(res.bodyHtml).not.toContain('\uFEFF');
  });
});
