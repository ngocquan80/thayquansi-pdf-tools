import { showLoader, hideLoader, showAlert } from '../ui.js';
import { t, trText, onPageReady } from '../i18n/i18n';
import {
  downloadFile,
  readFileAsArrayBuffer,
  formatBytes,
  getPDFDocument,
  getCleanPdfFilename,
} from '../utils/helpers.js';
import { state } from '../state.js';
import { createIcons, icons } from '../utils/lucide-icons.js';
import { batchDecryptIfNeeded } from '../utils/password-prompt.js';
import { deduplicateFileName } from '../utils/deduplicate-filename.js';
import {
  convertPdfToMarkdown,
  isPyMuPdfMarkdownReady,
  type PdfToMarkdownResult,
} from '../utils/pymupdf-markdown-client.js';
import '../utils/setup-pdf-worker.js';

interface ConvertedMarkdownItem {
  sourceName: string;
  outName: string;
  result: PdfToMarkdownResult;
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function formatNumberVi(value: number): string {
  return value.toLocaleString('vi-VN');
}

onPageReady(() => {
  const fileInput = document.getElementById(
    'file-input'
  ) as HTMLInputElement | null;
  const dropZone = document.getElementById('drop-zone');
  const processBtn = document.getElementById(
    'process-btn'
  ) as HTMLButtonElement | null;
  const fileDisplayArea = document.getElementById('file-display-area');
  const convertOptions = document.getElementById('convert-options');
  const fileControls = document.getElementById('file-controls');
  const addMoreBtn = document.getElementById('add-more-btn');
  const clearFilesBtn = document.getElementById('clear-files-btn');
  const backBtn = document.getElementById('back-to-tools');
  const pageBreaksCheckbox = document.getElementById(
    'page-breaks'
  ) as HTMLInputElement | null;
  const includeImagesCheckbox = document.getElementById(
    'include-images'
  ) as HTMLInputElement | null;
  const engineCacheNote = document.getElementById('engine-cache-note');

  const resultPanel = document.getElementById('result-panel');
  const resultStats = document.getElementById('result-stats');
  const copyMdBtn = document.getElementById(
    'copy-md-btn'
  ) as HTMLButtonElement | null;
  const copyMdLabel = document.getElementById('copy-md-label');
  const downloadMdBtn = document.getElementById(
    'download-md-btn'
  ) as HTMLButtonElement | null;
  const downloadZipBtn = document.getElementById(
    'download-zip-btn'
  ) as HTMLButtonElement | null;
  const scanWarningBanner = document.getElementById('scan-warning-banner');
  const scanWarningText = document.getElementById('scan-warning-text');
  const resultFileSelectorWrap = document.getElementById(
    'result-file-selector-wrap'
  );
  const resultFileSelect = document.getElementById(
    'result-file-select'
  ) as HTMLSelectElement | null;
  const markdownOutput = document.getElementById(
    'markdown-output'
  ) as HTMLTextAreaElement | null;
  const copyStatusLive = document.getElementById('copy-status-live');

  let convertedItems: ConvertedMarkdownItem[] = [];
  let selectedResultIndex = 0;
  let cachedZipBlob: Blob | null = null;
  let copyResetTimer: ReturnType<typeof setTimeout> | null = null;
  let renderGeneration = 0;

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      window.location.href = import.meta.env.BASE_URL;
    });
  }

  const clearResults = () => {
    convertedItems = [];
    selectedResultIndex = 0;
    cachedZipBlob = null;
    if (resultPanel) resultPanel.classList.add('hidden');
    if (scanWarningBanner) scanWarningBanner.classList.add('hidden');
    if (resultFileSelectorWrap) resultFileSelectorWrap.classList.add('hidden');
    if (downloadZipBtn) {
      downloadZipBtn.classList.add('hidden');
      downloadZipBtn.classList.remove('inline-flex');
    }
    if (markdownOutput) markdownOutput.value = '';
    if (resultStats) resultStats.textContent = '';
  };

  const renderSelectedResult = () => {
    const item = convertedItems[selectedResultIndex];
    if (!item || !resultPanel || !markdownOutput) return;

    const md = item.result.markdown;
    const words = countWords(md);
    const chars = md.length;

    markdownOutput.value = md;
    if (resultStats) {
      resultStats.textContent = `${item.outName} • ${formatNumberVi(item.result.pageCount)} trang • ${formatNumberVi(words)} từ • ${formatNumberVi(chars)} ký tự`;
    }

    if (scanWarningBanner && scanWarningText) {
      if (item.result.scanWarning === 'full') {
        scanWarningText.textContent =
          'Cảnh báo PDF ảnh scan: Tệp này hầu như không có lớp văn bản chọn được (PDF dạng ảnh chụp/scan), nên nội dung Markdown trống hoặc rất ít. Thầy/cô cần nhận dạng chữ (OCR) trước khi chuyển sang Markdown.';
        scanWarningBanner.classList.remove('hidden');
      } else if (item.result.scanWarning === 'partial') {
        scanWarningText.textContent = `Lưu ý: Có ${item.result.imageOnlyPages}/${item.result.pageCount} trang trong tệp này là ảnh scan không có lớp chữ. Phần nội dung chữ trên các trang đó sẽ không trích xuất được.`;
        scanWarningBanner.classList.remove('hidden');
      } else {
        scanWarningBanner.classList.add('hidden');
      }
    }

    if (copyMdBtn) {
      copyMdBtn.disabled = md.length === 0;
    }
  };

  const showResults = (items: ConvertedMarkdownItem[]) => {
    convertedItems = items;
    selectedResultIndex = 0;
    cachedZipBlob = null;

    if (!resultPanel || items.length === 0) return;

    if (resultFileSelectorWrap && resultFileSelect) {
      if (items.length > 1) {
        resultFileSelect.textContent = '';
        items.forEach((item, idx) => {
          const opt = document.createElement('option');
          opt.value = String(idx);
          opt.textContent = `${idx + 1}. ${item.outName} (${item.result.pageCount} trang)`;
          resultFileSelect.appendChild(opt);
        });
        resultFileSelect.value = '0';
        resultFileSelectorWrap.classList.remove('hidden');
      } else {
        resultFileSelectorWrap.classList.add('hidden');
      }
    }

    if (downloadZipBtn) {
      const showZip = items.length > 1;
      downloadZipBtn.classList.toggle('hidden', !showZip);
      downloadZipBtn.classList.toggle('inline-flex', showZip);
    }

    renderSelectedResult();
    resultPanel.classList.remove('hidden');
    createIcons({ icons });

    if (engineCacheNote && isPyMuPdfMarkdownReady()) {
      engineCacheNote.textContent =
        'Bộ máy PyMuPDF4LLM đã sẵn sàng trong trình duyệt — các lần chuyển đổi tiếp theo sẽ xử lý ngay lập tức và hoàn toàn cục bộ.';
    }

    resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const updateUI = () => {
    if (!fileDisplayArea || !convertOptions || !processBtn || !fileControls)
      return;

    const currentGen = ++renderGeneration;
    fileDisplayArea.textContent = '';

    if (state.files.length > 0) {
      state.files.forEach((file, index) => {
        const fileDiv = document.createElement('div');
        fileDiv.className =
          'flex items-center justify-between bg-[var(--ds-color-surface-tint)] border border-[var(--ds-color-border)] p-3 rounded-[var(--ds-rounded-sm)] text-sm';

        const infoContainer = document.createElement('div');
        infoContainer.className = 'flex flex-col overflow-hidden min-w-0';

        const nameSpan = document.createElement('div');
        nameSpan.className =
          'truncate font-semibold text-[var(--ds-color-heading)] text-sm mb-0.5';
        nameSpan.textContent = file.name;

        const metaSpan = document.createElement('div');
        metaSpan.className =
          'text-xs text-[var(--ds-color-secondary)] tabular-nums';
        metaSpan.textContent = trText('{{size}} • {{loadingPageCount}}', {
          size: formatBytes(file.size),
          loadingPageCount: t('common.loadingPageCount'),
        });

        infoContainer.append(nameSpan, metaSpan);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className =
          'ml-4 text-[var(--ds-color-danger)] hover:bg-[var(--ds-color-danger-surface)] rounded-[var(--ds-rounded-sm)] min-w-[44px] min-h-[44px] flex items-center justify-center flex-shrink-0 transition-colors';
        const removeLabel = trText('Remove {{name}}', { name: file.name });
        removeBtn.title = removeLabel;
        removeBtn.setAttribute('aria-label', removeLabel);
        const trashIcon = document.createElement('i');
        trashIcon.setAttribute('data-lucide', 'trash-2');
        trashIcon.className = 'w-4 h-4';
        trashIcon.setAttribute('aria-hidden', 'true');
        removeBtn.appendChild(trashIcon);
        removeBtn.onclick = () => {
          state.files = state.files.filter((_: File, i: number) => i !== index);
          clearResults();
          updateUI();
        };

        fileDiv.append(infoContainer, removeBtn);
        fileDisplayArea.appendChild(fileDiv);

        readFileAsArrayBuffer(file)
          .then((buffer) => {
            if (!buffer || currentGen !== renderGeneration) return null;
            return getPDFDocument({ data: buffer }).promise;
          })
          .then(async (pdfDoc) => {
            if (!pdfDoc) return;
            try {
              if (currentGen === renderGeneration) {
                metaSpan.textContent = trText('{{size}} • {{numPages}} trang', {
                  size: formatBytes(file.size),
                  numPages: pdfDoc.numPages,
                });
              }
            } finally {
              await pdfDoc.destroy().catch(() => {});
            }
          })
          .catch(() => {
            if (currentGen === renderGeneration) {
              metaSpan.textContent = formatBytes(file.size);
            }
          });
      });

      createIcons({ icons });
      fileControls.classList.remove('hidden');
      fileControls.classList.add('flex');
      convertOptions.classList.remove('hidden');
      processBtn.disabled = false;
    } else {
      fileControls.classList.add('hidden');
      fileControls.classList.remove('flex');
      convertOptions.classList.add('hidden');
      processBtn.disabled = true;
    }
  };

  const resetState = () => {
    state.files = [];
    state.pdfDoc = null;
    if (fileInput) fileInput.value = '';
    clearResults();
    updateUI();
  };

  const convert = async () => {
    if (state.files.length === 0) {
      showAlert(
        'Chưa chọn tệp',
        'Vui lòng chọn ít nhất một tệp PDF từ máy để chuyển sang Markdown.'
      );
      return;
    }

    if (processBtn) processBtn.disabled = true;

    try {
      clearResults();
      const includeImages = includeImagesCheckbox?.checked ?? false;
      const pageBreaks = pageBreaksCheckbox?.checked ?? true;

      showLoader('Đang kiểm tra tệp PDF...', 5);
      const decryptedFiles = await batchDecryptIfNeeded(state.files);
      state.files = decryptedFiles;

      if (state.files.length === 0) {
        hideLoader();
        updateUI();
        showAlert(
          'Chưa có tệp hợp lệ',
          'Tất cả tệp PDF có mật khẩu đã bị bỏ qua. Vui lòng nhập mật khẩu hoặc chọn tệp PDF khác.',
          'warning'
        );
        return;
      }

      const items: ConvertedMarkdownItem[] = [];
      const usedNames = new Set<string>();
      const totalFiles = state.files.length;

      for (let i = 0; i < totalFiles; i++) {
        const file = state.files[i];
        const filePrefix =
          totalFiles > 1 ? `[${i + 1}/${totalFiles}] ${file.name}` : file.name;

        const basePercent = isPyMuPdfMarkdownReady()
          ? Math.round((i / totalFiles) * 90)
          : 10;

        showLoader(
          isPyMuPdfMarkdownReady()
            ? `Đang chuyển đổi ${filePrefix}...`
            : 'Đang nạp bộ máy PyMuPDF4LLM cục bộ (chỉ tải lần đầu)...',
          basePercent
        );

        const result = await convertPdfToMarkdown(
          file,
          { includeImages, pageBreaks },
          (progress) => {
            if (progress.phase === 'converting') {
              const pct =
                totalFiles > 1
                  ? Math.min(95, Math.round(((i + 0.5) / totalFiles) * 100))
                  : progress.percent;
              showLoader(`Đang chuyển đổi ${filePrefix}...`, pct);
            } else {
              showLoader(progress.message, progress.percent);
            }
          }
        );

        const cleanBase = getCleanPdfFilename(file.name);
        const outName = deduplicateFileName(`${cleanBase}.md`, usedNames);
        items.push({
          sourceName: file.name,
          outName,
          result,
        });
      }

      hideLoader();
      showResults(items);
    } catch (e: unknown) {
      hideLoader();
      const message = e instanceof Error ? e.message : String(e);
      showAlert(
        'Không thể chuyển đổi',
        `Đã xảy ra lỗi khi chuyển PDF sang Markdown: ${message}`
      );
    } finally {
      if (processBtn) processBtn.disabled = state.files.length === 0;
    }
  };

  const handleCopyMarkdown = async () => {
    const item = convertedItems[selectedResultIndex];
    if (!item || !item.result.markdown) return;

    const text = item.result.markdown;
    let copied = false;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied && markdownOutput) {
      try {
        markdownOutput.focus();
        markdownOutput.select();
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }

    if (copied) {
      if (copyMdLabel) copyMdLabel.textContent = '✓ Đã sao chép';
      if (copyStatusLive) {
        copyStatusLive.textContent = `Đã sao chép nội dung Markdown của ${item.outName} vào bộ nhớ tạm.`;
      }
      if (copyResetTimer) clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        if (copyMdLabel) copyMdLabel.textContent = 'Sao chép Markdown';
      }, 2200);
    } else {
      showAlert(
        'Không thể tự động sao chép',
        'Trình duyệt không cấp quyền clipboard tự động. Thầy/cô hãy bấm vào khung mã Markdown bên dưới rồi nhấn Ctrl+A và Ctrl+C.',
        'warning'
      );
    }
  };

  const handleDownloadCurrentMd = () => {
    const item = convertedItems[selectedResultIndex];
    if (!item) return;
    const blob = new Blob([item.result.markdown], {
      type: 'text/markdown;charset=utf-8',
    });
    downloadFile(blob, item.outName);
  };

  const handleDownloadZip = async () => {
    if (convertedItems.length <= 1) return;
    try {
      if (!cachedZipBlob) {
        showLoader('Đang nén các tệp Markdown thành gói ZIP...', 80);
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        for (const item of convertedItems) {
          zip.file(item.outName, item.result.markdown);
        }
        cachedZipBlob = await zip.generateAsync({ type: 'blob' });
        hideLoader();
      }
      downloadFile(cachedZipBlob, 'pdf-sang-markdown.zip');
    } catch (e: unknown) {
      hideLoader();
      showAlert(
        'Lỗi tạo tệp ZIP',
        e instanceof Error ? e.message : 'Không thể đóng gói tệp ZIP.'
      );
    }
  };

  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const allFiles = Array.from(files);
    const pdfFiles = allFiles.filter(
      (f) =>
        f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );

    if (pdfFiles.length === 0) {
      showAlert(
        'Tệp không hợp lệ',
        'Vui lòng chọn tệp có định dạng PDF (.pdf) từ máy tính hoặc điện thoại.'
      );
      return;
    }

    if (pdfFiles.length < allFiles.length) {
      showAlert(
        'Đã bỏ qua tệp không phải PDF',
        `Đã nạp ${pdfFiles.length} tệp PDF hợp lệ và bỏ qua ${allFiles.length - pdfFiles.length} tệp sai định dạng.`,
        'warning'
      );
    }

    state.files = [...state.files, ...pdfFiles];
    clearResults();
    updateUI();
  };

  if (fileInput && dropZone) {
    fileInput.addEventListener('change', (e) => {
      handleFileSelect((e.target as HTMLInputElement).files);
    });

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('is-dragover');
    });

    dropZone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
    });

    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
      handleFileSelect(e.dataTransfer?.files ?? null);
    });

    fileInput.addEventListener('click', () => {
      fileInput.value = '';
    });
  }

  if (addMoreBtn && fileInput) {
    addMoreBtn.addEventListener('click', () => {
      fileInput.click();
    });
  }

  if (clearFilesBtn) {
    clearFilesBtn.addEventListener('click', () => {
      resetState();
    });
  }

  if (processBtn) {
    processBtn.addEventListener('click', convert);
  }

  if (copyMdBtn) {
    copyMdBtn.addEventListener('click', handleCopyMarkdown);
  }

  if (downloadMdBtn) {
    downloadMdBtn.addEventListener('click', handleDownloadCurrentMd);
  }

  if (downloadZipBtn) {
    downloadZipBtn.addEventListener('click', handleDownloadZip);
  }

  if (resultFileSelect) {
    resultFileSelect.addEventListener('change', () => {
      const idx = parseInt(resultFileSelect.value, 10);
      if (!Number.isNaN(idx) && idx >= 0 && idx < convertedItems.length) {
        selectedResultIndex = idx;
        renderSelectedResult();
      }
    });
  }
});
