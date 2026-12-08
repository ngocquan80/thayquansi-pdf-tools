import { showLoader, hideLoader, showAlert } from '../ui.js';
import {
  downloadFile,
  formatBytes,
  readFileAsArrayBuffer,
  getPDFDocument,
  getCleanPdfFilename,
} from '../utils/helpers.js';
import { createIcons, icons } from '../utils/lucide-icons.js';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFPageProxy } from 'pdfjs-dist';
import { t, trText, onPageReady } from '../i18n/i18n';
import { loadPdfWithPasswordPrompt } from '../utils/password-prompt.js';
import '../utils/setup-pdf-worker.js';

let files: File[] = [];

const updateUI = () => {
  const fileDisplayArea = document.getElementById('file-display-area');
  const optionsPanel = document.getElementById('options-panel');
  const dropZone = document.getElementById('drop-zone');

  if (!fileDisplayArea || !optionsPanel || !dropZone) return;

  fileDisplayArea.innerHTML = '';

  if (files.length > 0) {
    optionsPanel.classList.remove('hidden');

    files.forEach((file) => {
      const fileDiv = document.createElement('div');
      fileDiv.className =
        'flex items-center justify-between bg-[var(--ds-color-surface-tint)] border border-[var(--ds-color-border)] p-3 rounded-[var(--ds-rounded-sm)] text-sm';

      const infoContainer = document.createElement('div');
      infoContainer.className = 'flex flex-col overflow-hidden';

      const nameSpan = document.createElement('div');
      nameSpan.className = 'truncate font-semibold text-[var(--ds-color-heading)] text-sm mb-0.5';
      nameSpan.textContent = file.name;

      const metaSpan = document.createElement('div');
      metaSpan.className = 'text-xs text-[var(--ds-color-secondary)] tabular-nums';
      metaSpan.textContent = trText('{{size}} • {{loadingPageCount}}', {
        size: formatBytes(file.size),
        loadingPageCount: t('common.loadingPageCount'),
      }); // Initial state

      infoContainer.append(nameSpan, metaSpan);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className =
        'ml-4 text-[var(--ds-color-danger)] hover:bg-[var(--ds-color-danger-surface)] rounded-[var(--ds-rounded-sm)] min-w-[44px] min-h-[44px] flex items-center justify-center flex-shrink-0 transition-colors';
      const removeLabel = trText('Remove {{name}}', { name: file.name });
      removeBtn.title = removeLabel;
      removeBtn.setAttribute('aria-label', removeLabel);
      removeBtn.innerHTML =
        '<i data-lucide="trash-2" class="w-4 h-4" aria-hidden="true"></i>';
      removeBtn.onclick = () => {
        files = [];
        updateUI();
      };

      fileDiv.append(infoContainer, removeBtn);
      fileDisplayArea.appendChild(fileDiv);

      // Fetch page count asynchronously
      readFileAsArrayBuffer(file)
        .then((buffer) => {
          return getPDFDocument(buffer).promise;
        })
        .then((pdf) => {
          metaSpan.textContent = trText('{{size}} • {{numPages}} {{value}}', {
            size: formatBytes(file.size),
            numPages: pdf.numPages,
            value: pdf.numPages !== 1 ? t('common.pages') : t('common.page'),
          });
          return pdf.destroy();
        })
        .catch((e) => {
          console.warn('Error loading PDF page count:', e);
          metaSpan.textContent = formatBytes(file.size);
        });
    });

    // Initialize icons immediately after synchronous render
    createIcons({ icons });
  } else {
    optionsPanel.classList.add('hidden');
  }
};

const resetState = () => {
  files = [];
  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  if (fileInput) fileInput.value = '';
  const qualitySlider = document.getElementById(
    'jpg-quality'
  ) as HTMLInputElement;
  const qualityValue = document.getElementById('jpg-quality-value');
  if (qualitySlider) qualitySlider.value = '0.9';
  if (qualityValue) qualityValue.textContent = '90%';
  updateUI();
};

async function convert() {
  if (files.length === 0) {
    showAlert(
      t('tools:pdfToJpg.alert.noFile'),
      t('tools:pdfToJpg.alert.noFileExplanation')
    );
    return;
  }
  let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    const result = await loadPdfWithPasswordPrompt(files[0], files, 0);
    if (!result) return;
    showLoader(t('tools:pdfToJpg.loader.converting'));
    const { pdf } = result;
    pdfDoc = pdf;

    const qualityInput = document.getElementById(
      'jpg-quality'
    ) as HTMLInputElement;
    const quality = qualityInput ? parseFloat(qualityInput.value) : 0.9;

    if (pdf.numPages === 1) {
      const page = await pdf.getPage(1);
      const blob = await renderPage(page, quality);
      downloadFile(blob, getCleanPdfFilename(files[0].name) + '.jpg');
    } else {
      const zip = new JSZip();
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const blob = await renderPage(page, quality);
        zip.file(`page_${i}.jpg`, blob);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadFile(zipBlob, getCleanPdfFilename(files[0].name) + '_jpgs.zip');
    }

    showAlert(
      t('common.success'),
      t('tools:pdfToJpg.alert.conversionSuccess'),
      'success',
      () => {
        resetState();
      }
    );
  } catch (e) {
    console.error(e);
    showAlert(t('common.error'), t('tools:pdfToJpg.alert.conversionError'));
  } finally {
    if (pdfDoc) {
      try {
        await pdfDoc.destroy();
      } catch {
        // Ignore destroy errors
      }
    }
    hideLoader();
  }
}

async function renderPage(
  page: PDFPageProxy,
  quality: number
): Promise<Blob> {
  const viewport = page.getViewport({ scale: 2.0 });
  const canvas = document.createElement('canvas');
  try {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error(trText('Canvas context failed'));
    }
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context,
      viewport: viewport,
      canvas,
    }).promise;

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error(trText('Canvas toBlob failed')));
          }
        },
        'image/jpeg',
        quality
      )
    );
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    try {
      page.cleanup();
    } catch {
      // Ignore cleanup errors
    }
  }
}

onPageReady(() => {
  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  const dropZone = document.getElementById('drop-zone');
  const processBtn = document.getElementById('process-btn');
  const backBtn = document.getElementById('back-to-tools');
  const qualitySlider = document.getElementById(
    'jpg-quality'
  ) as HTMLInputElement;
  const qualityValue = document.getElementById('jpg-quality-value');

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      window.location.href = import.meta.env.BASE_URL;
    });
  }

  if (qualitySlider && qualityValue) {
    qualitySlider.addEventListener('input', () => {
      qualityValue.textContent = trText('{{value}}%', {
        value: Math.round(parseFloat(qualitySlider.value) * 100),
      });
    });
  }

  const handleFileSelect = (newFiles: FileList | null) => {
    if (!newFiles || newFiles.length === 0) return;
    const validFiles = Array.from(newFiles).filter(
      (file) =>
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf')
    );

    if (validFiles.length === 0) {
      showAlert(
        t('tools:pdfToJpg.alert.invalidFile'),
        t('tools:pdfToJpg.alert.invalidFileExplanation')
      );
      return;
    }

    files = [validFiles[0]];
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

  if (processBtn) {
    processBtn.addEventListener('click', convert);
  }
});
