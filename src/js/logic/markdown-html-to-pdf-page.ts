import 'katex/dist/katex.min.css';
import type {
  A4FontSizePt,
  A4MarginPreset,
  A4Orientation,
  A4PaperSize,
  A4RenderOptions,
  A4RenderResult,
  A4SourceMode,
  A4ThemePreset,
} from '@/types';
import { onPageReady } from '../i18n/i18n.js';
import { showAlert } from '../ui.js';
import { downloadFile } from '../utils/helpers.js';
import {
  collectSameOriginStylesheetHrefs,
  collectViteDevInlineStyles,
  renderA4Document,
  SAMPLE_PHYSICS_MARKDOWN,
  SAMPLE_TEACHER_HTML,
  sanitizeDocumentTitle,
} from '../utils/a4-doc-renderer.js';

const MAX_INPUT_BYTES = 5 * 1024 * 1024; // 5 MiB text input cap to keep browser instant

const MARKDOWN_SNIPPETS: Readonly<Record<string, string>> = {
  math: '\n$$F = m \\cdot a$$\n',
  table:
    '\n| STT | Nội dung | Kết quả |\n| :---: | :--- | :---: |\n| 1 | Đại lượng mẫu | 10,0 |\n',
  pagebreak: '\n<!-- pagebreak -->\n',
};

function parsePaperSize(value: string): A4PaperSize {
  if (value === 'A5' || value === 'Letter') return value;
  return 'A4';
}

function parseOrientation(value: string): A4Orientation {
  return value === 'landscape' ? 'landscape' : 'portrait';
}

function parseMarginPreset(value: string): A4MarginPreset {
  if (value === 'narrow' || value === 'wide') return value;
  return 'normal';
}

function parseThemePreset(value: string): A4ThemePreset {
  return value === 'exam' ? 'exam' : 'drafting';
}

function parseFontSize(value: string): A4FontSizePt {
  const num = Number(value);
  if (num === 11 || num === 13) return num;
  return 12;
}

function inferModeFromFilename(fileName: string): A4SourceMode | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (
    lower.endsWith('.md') ||
    lower.endsWith('.markdown') ||
    lower.endsWith('.txt')
  ) {
    return 'markdown';
  }
  return null;
}

function stripFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  return lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
}

onPageReady(() => {
  const modeMarkdownBtn = document.getElementById(
    'mode-markdown-btn'
  ) as HTMLButtonElement | null;
  const modeHtmlBtn = document.getElementById(
    'mode-html-btn'
  ) as HTMLButtonElement | null;
  const fileInput = document.getElementById(
    'file-input'
  ) as HTMLInputElement | null;
  const uploadFileBtn = document.getElementById(
    'upload-file-btn'
  ) as HTMLButtonElement | null;
  const loadSampleBtn = document.getElementById(
    'load-sample-btn'
  ) as HTMLButtonElement | null;
  const clearSourceBtn = document.getElementById(
    'clear-source-btn'
  ) as HTMLButtonElement | null;
  const titleInput = document.getElementById(
    'doc-title-input'
  ) as HTMLInputElement | null;
  const paperSizeSelect = document.getElementById(
    'paper-size-select'
  ) as HTMLSelectElement | null;
  const orientationSelect = document.getElementById(
    'orientation-select'
  ) as HTMLSelectElement | null;
  const marginSelect = document.getElementById(
    'margin-select'
  ) as HTMLSelectElement | null;
  const themeSelect = document.getElementById(
    'theme-select'
  ) as HTMLSelectElement | null;
  const fontSizeSelect = document.getElementById(
    'font-size-select'
  ) as HTMLSelectElement | null;
  const printHeaderFooterCheckbox = document.getElementById(
    'print-header-footer'
  ) as HTMLInputElement | null;
  const docStatsPill = document.getElementById('doc-stats-pill');
  const editorPaneLabel = document.getElementById('editor-pane-label');
  const markdownSnippetsBar = document.getElementById('markdown-snippets-bar');
  const editorDropTarget = document.getElementById('editor-drop-target');
  const sourceEditor = document.getElementById(
    'source-editor'
  ) as HTMLTextAreaElement | null;
  const externalStrippedBadge = document.getElementById(
    'external-stripped-badge'
  );
  const previewFrame = document.getElementById(
    'a4-preview-frame'
  ) as HTMLIFrameElement | null;
  const printPdfBtn = document.getElementById(
    'print-pdf-btn'
  ) as HTMLButtonElement | null;
  const downloadHtmlBtn = document.getElementById(
    'download-html-btn'
  ) as HTMLButtonElement | null;
  const backBtn = document.getElementById('back-to-tools');

  if (!sourceEditor || !previewFrame) return;

  if (backBtn && backBtn.tagName === 'BUTTON') {
    backBtn.addEventListener('click', () => {
      window.location.href = import.meta.env.BASE_URL;
    });
  }

  let currentMode: A4SourceMode = 'markdown';
  let previewBlobUrl: string | null = null;
  let lastRenderResult: A4RenderResult | null = null;
  let renderDebounceTimer: number | null = null;

  const getCurrentOptions = (): A4RenderOptions => ({
    mode: currentMode,
    title: titleInput?.value ?? '',
    paperSize: parsePaperSize(paperSizeSelect?.value ?? 'A4'),
    orientation: parseOrientation(orientationSelect?.value ?? 'portrait'),
    marginPreset: parseMarginPreset(marginSelect?.value ?? 'normal'),
    fontSizePt: parseFontSize(fontSizeSelect?.value ?? '12'),
    theme: parseThemePreset(themeSelect?.value ?? 'drafting'),
    showPrintHeaderFooter: Boolean(printHeaderFooterCheckbox?.checked),
    stylesheetHrefs: collectSameOriginStylesheetHrefs(),
    inlineStyles: collectViteDevInlineStyles(),
    allowRemoteImages: false,
  });

  const updateModeButtons = () => {
    const isMd = currentMode === 'markdown';
    if (modeMarkdownBtn && modeHtmlBtn) {
      modeMarkdownBtn.setAttribute('aria-selected', String(isMd));
      modeHtmlBtn.setAttribute('aria-selected', String(!isMd));

      const activeClasses = [
        'bg-[var(--ds-color-primary)]',
        'text-[var(--ds-color-on-primary)]',
      ];
      const inactiveClasses = [
        'text-[var(--ds-color-on-surface)]',
        'hover:text-[var(--ds-color-primary)]',
      ];

      if (isMd) {
        modeMarkdownBtn.classList.add(...activeClasses);
        modeMarkdownBtn.classList.remove(...inactiveClasses);
        modeHtmlBtn.classList.remove(...activeClasses);
        modeHtmlBtn.classList.add(...inactiveClasses);
      } else {
        modeHtmlBtn.classList.add(...activeClasses);
        modeHtmlBtn.classList.remove(...inactiveClasses);
        modeMarkdownBtn.classList.remove(...activeClasses);
        modeMarkdownBtn.classList.add(...inactiveClasses);
      }
    }

    if (editorPaneLabel) {
      editorPaneLabel.textContent = isMd
        ? 'Nội dung Markdown (.md)'
        : 'Mã nguồn HTML (.html)';
    }
    if (markdownSnippetsBar) {
      markdownSnippetsBar.classList.toggle('hidden', !isMd);
    }
    sourceEditor.placeholder = isMd
      ? 'Dán nội dung Markdown hoặc kéo thả tệp .md / .html trực tiếp vào khung này...'
      : 'Dán mã nguồn HTML hoặc kéo thả tệp .html / .htm trực tiếp vào khung này...';
  };

  const renderPreviewNow = () => {
    const options = getCurrentOptions();
    const result = renderA4Document(sourceEditor.value, options);
    lastRenderResult = result;

    const nextBlob = new Blob([result.documentHtml], {
      type: 'text/html;charset=utf-8',
    });
    const nextUrl = URL.createObjectURL(nextBlob);
    const previousUrl = previewBlobUrl;
    previewBlobUrl = nextUrl;

    previewFrame.src = nextUrl;
    if (previousUrl) {
      window.setTimeout(() => {
        URL.revokeObjectURL(previousUrl);
      }, 2000);
    }

    if (docStatsPill) {
      const orientationLabel =
        options.orientation === 'landscape' ? 'Khổ ngang' : 'Khổ dọc';
      const mathTag = result.hasMath ? ' · Có công thức KaTeX' : '';
      docStatsPill.textContent = `${result.wordCount} từ · ${options.paperSize} · ${orientationLabel}${mathTag}`;
    }

    if (externalStrippedBadge) {
      if (result.strippedExternalCount > 0) {
        externalStrippedBadge.textContent = `Đã chặn ${result.strippedExternalCount} liên kết tải ngoài (giữ 100% cục bộ)`;
        externalStrippedBadge.classList.remove('hidden');
        externalStrippedBadge.classList.add('inline-flex');
      } else {
        externalStrippedBadge.textContent = '';
        externalStrippedBadge.classList.remove('inline-flex');
        externalStrippedBadge.classList.add('hidden');
      }
    }
  };

  const schedulePreviewRender = () => {
    if (renderDebounceTimer !== null) {
      window.clearTimeout(renderDebounceTimer);
    }
    renderDebounceTimer = window.setTimeout(() => {
      renderDebounceTimer = null;
      renderPreviewNow();
    }, 180);
  };

  const handleFileLoad = async (file: File) => {
    const inferredMode = inferModeFromFilename(file.name);
    if (!inferredMode) {
      showAlert(
        'Định dạng chưa hỗ trợ',
        'Vui lòng chọn tệp văn bản .md, .markdown, .txt, .html hoặc .htm.'
      );
      return;
    }

    if (file.size > MAX_INPUT_BYTES) {
      showAlert(
        'Tệp vượt quá dung lượng cho phép',
        'Vui lòng chọn tệp văn bản nhỏ hơn 5 MB để trình duyệt xem trước và in mượt mà.'
      );
      return;
    }

    try {
      const text = await file.text();
      currentMode = inferredMode;
      updateModeButtons();
      sourceEditor.value = text;
      if (titleInput) {
        titleInput.value = sanitizeDocumentTitle(stripFileExtension(file.name));
      }
      renderPreviewNow();
    } catch (error) {
      console.error('[markdown-html-to-pdf] Failed to read local file:', error);
      showAlert(
        'Không đọc được tệp',
        'Không thể đọc tệp từ máy. Thầy/cô vui lòng kiểm tra lại tệp mã hóa UTF-8 rồi thử lại.'
      );
    }
  };

  const triggerPrintPdf = () => {
    if (!sourceEditor.value.trim()) {
      showAlert(
        'Chưa có nội dung',
        'Thầy/cô vui lòng nhập, dán nội dung hoặc nạp mẫu phiếu học tập trước khi xuất PDF.'
      );
      return;
    }

    renderPreviewNow();
    const targetTitle = sanitizeDocumentTitle(
      titleInput?.value || lastRenderResult?.safeTitle,
      'tai-lieu-a4'
    );

    const runPrint = () => {
      const frameWin = previewFrame.contentWindow;
      if (!frameWin) {
        showAlert(
          'Không mở được hộp thoại in',
          'Trình duyệt chưa sẵn sàng khung xem trước. Thầy/cô vui lòng thử bấm lại sau 1 giây.'
        );
        return;
      }

      const originalParentTitle = document.title;
      document.title = targetTitle;

      const restoreTitle = () => {
        document.title = originalParentTitle;
      };

      const fallbackTimer = window.setTimeout(restoreTitle, 4000);
      frameWin.addEventListener(
        'afterprint',
        () => {
          window.clearTimeout(fallbackTimer);
          restoreTitle();
        },
        { once: true }
      );

      frameWin.focus();
      frameWin.print();
    };

    previewFrame.addEventListener('load', runPrint, { once: true });
  };

  const triggerDownloadHtml = () => {
    if (!sourceEditor.value.trim()) {
      showAlert(
        'Chưa có nội dung',
        'Thầy/cô vui lòng nhập hoặc tải nội dung trước khi lưu tệp HTML.'
      );
      return;
    }

    renderPreviewNow();
    if (!lastRenderResult) return;
    const blob = new Blob([lastRenderResult.documentHtml], {
      type: 'text/html;charset=utf-8',
    });
    downloadFile(blob, `${lastRenderResult.safeTitle}.html`);
  };

  modeMarkdownBtn?.addEventListener('click', () => {
    if (currentMode === 'markdown') return;
    currentMode = 'markdown';
    updateModeButtons();
    renderPreviewNow();
  });

  modeHtmlBtn?.addEventListener('click', () => {
    if (currentMode === 'html') return;
    currentMode = 'html';
    updateModeButtons();
    renderPreviewNow();
  });

  uploadFileBtn?.addEventListener('click', () => {
    fileInput?.click();
  });

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) {
      void handleFileLoad(file);
    }
    fileInput.value = '';
  });

  loadSampleBtn?.addEventListener('click', () => {
    if (currentMode === 'html') {
      sourceEditor.value = SAMPLE_TEACHER_HTML;
      if (titleInput) titleInput.value = 'bien-ban-sinh-hoat-to-vat-li';
    } else {
      sourceEditor.value = SAMPLE_PHYSICS_MARKDOWN;
      if (titleInput) titleInput.value = 'phieu-hoc-tap-vat-li-10';
    }
    renderPreviewNow();
  });

  clearSourceBtn?.addEventListener('click', () => {
    sourceEditor.value = '';
    renderPreviewNow();
    sourceEditor.focus();
  });

  markdownSnippetsBar
    ?.querySelectorAll<HTMLButtonElement>('[data-insert-snippet]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.insertSnippet || '';
        const snippet = MARKDOWN_SNIPPETS[key];
        if (!snippet) return;
        const start = sourceEditor.selectionStart ?? sourceEditor.value.length;
        const end = sourceEditor.selectionEnd ?? start;
        const before = sourceEditor.value.slice(0, start);
        const after = sourceEditor.value.slice(end);
        sourceEditor.value = `${before}${snippet}${after}`;
        const caret = start + snippet.length;
        sourceEditor.focus();
        sourceEditor.setSelectionRange(caret, caret);
        schedulePreviewRender();
      });
    });

  sourceEditor.addEventListener('input', schedulePreviewRender);
  titleInput?.addEventListener('input', schedulePreviewRender);
  paperSizeSelect?.addEventListener('change', renderPreviewNow);
  orientationSelect?.addEventListener('change', renderPreviewNow);
  marginSelect?.addEventListener('change', renderPreviewNow);
  themeSelect?.addEventListener('change', renderPreviewNow);
  fontSizeSelect?.addEventListener('change', renderPreviewNow);
  printHeaderFooterCheckbox?.addEventListener('change', renderPreviewNow);
  printPdfBtn?.addEventListener('click', triggerPrintPdf);
  downloadHtmlBtn?.addEventListener('click', triggerDownloadHtml);

  if (editorDropTarget) {
    editorDropTarget.addEventListener('dragover', (event) => {
      event.preventDefault();
      editorDropTarget.classList.add('ring-2', 'ring-[var(--ds-color-primary)]');
    });
    editorDropTarget.addEventListener('dragleave', () => {
      editorDropTarget.classList.remove(
        'ring-2',
        'ring-[var(--ds-color-primary)]'
      );
    });
    editorDropTarget.addEventListener('drop', (event) => {
      event.preventDefault();
      editorDropTarget.classList.remove(
        'ring-2',
        'ring-[var(--ds-color-primary)]'
      );
      const file = event.dataTransfer?.files?.[0];
      if (file) {
        void handleFileLoad(file);
      }
    });
  }

  window.addEventListener('beforeunload', () => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      previewBlobUrl = null;
    }
  });

  // Initial worksheet sample so teachers immediately see crisp A4 + KaTeX rendering
  sourceEditor.value = SAMPLE_PHYSICS_MARKDOWN;
  updateModeButtons();
  renderPreviewNow();
});
