import { showLoader, hideLoader, showAlert } from '../ui.js';
import { downloadFile, formatBytes } from '../utils/helpers.js';
import { createIcons, icons } from '../utils/lucide-icons.js';
import { PDFDocument as PDFLibDocument } from 'pdf-lib';
import {
  renderPagesProgressively,
  cleanupLazyRendering,
} from '../utils/render-utils.js';
import { rotatePdfPages } from '../utils/pdf-operations.js';
import { loadPdfWithPasswordPrompt } from '../utils/password-prompt.js';
import * as pdfjsLib from 'pdfjs-dist';
import { loadPdfDocument } from '../utils/load-pdf-document.js';
import '../utils/setup-pdf-worker.js';

import { trText, onPageReady } from '../i18n/i18n.js';

interface RotateState {
  file: File | null;
  pdfDoc: PDFLibDocument | null;
  pdfJsDoc: pdfjsLib.PDFDocumentProxy | null;
  rotations: number[];
}

const pageState: RotateState = {
  file: null,
  pdfDoc: null,
  pdfJsDoc: null,
  rotations: [],
};

function resetState() {
  cleanupLazyRendering();
  if (pageState.pdfJsDoc) {
    try {
      pageState.pdfJsDoc.destroy();
    } catch {
      // Ignore destroy errors
    }
    pageState.pdfJsDoc = null;
  }
  pageState.file = null;
  pageState.pdfDoc = null;
  pageState.rotations = [];

  const fileDisplayArea = document.getElementById('file-display-area');
  if (fileDisplayArea) fileDisplayArea.innerHTML = '';

  const toolOptions = document.getElementById('tool-options');
  if (toolOptions) toolOptions.classList.add('hidden');

  const pageThumbnails = document.getElementById('page-thumbnails');
  if (pageThumbnails) pageThumbnails.innerHTML = '';

  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  if (fileInput) fileInput.value = '';
}

function updateAllRotationDisplays() {
  for (let i = 0; i < pageState.rotations.length; i++) {
    const container = document.querySelector(`[data-page-index="${i}"]`);
    if (container) {
      const wrapper = container.querySelector(
        '.thumbnail-wrapper'
      ) as HTMLElement;
      if (wrapper)
        wrapper.style.transform = `rotate(${pageState.rotations[i]}deg)`;
    }
  }
}

function createPageWrapper(
  canvas: HTMLCanvasElement,
  pageNumber: number
): HTMLElement {
  const pageIndex = pageNumber - 1;

  const container = document.createElement('div');
  container.className =
    'page-thumbnail relative bg-[var(--ds-color-surface-muted)] border border-[var(--ds-color-border)] rounded-[var(--ds-rounded-md)] overflow-hidden';
  container.dataset.pageIndex = pageIndex.toString();
  container.dataset.pageNumber = pageNumber.toString();

  const canvasWrapper = document.createElement('div');
  canvasWrapper.className =
    'thumbnail-wrapper flex items-center justify-center p-2 h-36 pointer-events-none';
  canvasWrapper.style.transition = 'transform 0.3s ease';
  // Apply initial rotation if it exists
  const initialRotation = pageState.rotations[pageIndex] || 0;
  canvasWrapper.style.transform = `rotate(${initialRotation}deg)`;

  canvas.className = 'max-w-full max-h-full object-contain shadow-xs';
  canvasWrapper.appendChild(canvas);

  const pageLabel = document.createElement('div');
  pageLabel.className =
    'page-number-badge absolute top-1 left-1 bg-[var(--ds-color-primary)] text-[var(--ds-color-on-primary)] text-xs font-semibold tabular-nums px-2 py-1 rounded-[var(--ds-rounded-sm)]';
  pageLabel.textContent = trText('{{pageNumber}}', { pageNumber });

  container.appendChild(canvasWrapper);
  container.appendChild(pageLabel);

  // Per-page rotation controls - Left and Right buttons only
  const controls = document.createElement('div');
  controls.className = 'flex items-center justify-center gap-2 p-2 bg-[var(--ds-color-surface)] border-t border-[var(--ds-color-border)]';

  const rotateLeftBtn = document.createElement('button');
  rotateLeftBtn.type = 'button';
  rotateLeftBtn.className =
    'dp-btn-secondary flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] px-3 py-2 text-xs cursor-pointer';
  const leftLabel = trText('Rotate page {{pageNumber}} left 90°', {
    pageNumber,
  });
  rotateLeftBtn.title = leftLabel;
  rotateLeftBtn.setAttribute('aria-label', leftLabel);
  rotateLeftBtn.innerHTML =
    '<i data-lucide="rotate-ccw" class="w-4 h-4" aria-hidden="true"></i>';
  rotateLeftBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    e.preventDefault();
    pageState.rotations[pageIndex] = pageState.rotations[pageIndex] - 90;
    const wrapper = container.querySelector(
      '.thumbnail-wrapper'
    ) as HTMLElement;
    if (wrapper)
      wrapper.style.transform = `rotate(${pageState.rotations[pageIndex]}deg)`;
  });

  const rotateRightBtn = document.createElement('button');
  rotateRightBtn.type = 'button';
  rotateRightBtn.className =
    'dp-btn-secondary flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] px-3 py-2 text-xs cursor-pointer';
  const rightLabel = trText('Rotate page {{pageNumber}} right 90°', {
    pageNumber,
  });
  rotateRightBtn.title = rightLabel;
  rotateRightBtn.setAttribute('aria-label', rightLabel);
  rotateRightBtn.innerHTML =
    '<i data-lucide="rotate-cw" class="w-4 h-4" aria-hidden="true"></i>';
  rotateRightBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    e.preventDefault();
    pageState.rotations[pageIndex] = pageState.rotations[pageIndex] + 90;
    const wrapper = container.querySelector(
      '.thumbnail-wrapper'
    ) as HTMLElement;
    if (wrapper)
      wrapper.style.transform = `rotate(${pageState.rotations[pageIndex]}deg)`;
  });

  controls.append(rotateLeftBtn, rotateRightBtn);
  container.appendChild(controls);

  // Re-create icons scoped to this container only
  setTimeout(function () {
    createIcons({ icons, nameAttr: 'data-lucide', attrs: {} });
  }, 0);

  return container;
}

async function renderThumbnails() {
  const pageThumbnails = document.getElementById('page-thumbnails');
  if (!pageThumbnails || !pageState.pdfJsDoc) return;

  pageThumbnails.innerHTML = '';

  await renderPagesProgressively(
    pageState.pdfJsDoc,
    pageThumbnails,
    createPageWrapper,
    {
      batchSize: 8,
      useLazyLoading: true,
      lazyLoadMargin: '200px',
      eagerLoadBatches: 2,
      onBatchComplete: function () {
        createIcons({ icons });
      },
    }
  );

  createIcons({ icons });
}

async function updateUI() {
  const fileDisplayArea = document.getElementById('file-display-area');
  const toolOptions = document.getElementById('tool-options');

  if (!fileDisplayArea) return;

  fileDisplayArea.innerHTML = '';

  if (pageState.file) {
    const fileDiv = document.createElement('div');
    fileDiv.className =
      'flex items-center justify-between bg-[var(--ds-color-surface-tint)] border border-[var(--ds-color-border)] p-3 rounded-[var(--ds-rounded-sm)] text-sm';

    const infoContainer = document.createElement('div');
    infoContainer.className = 'flex flex-col overflow-hidden';

    const nameSpan = document.createElement('div');
    nameSpan.className = 'truncate font-semibold text-[var(--ds-color-heading)] text-sm mb-0.5';
    nameSpan.textContent = pageState.file.name;

    const metaSpan = document.createElement('div');
    metaSpan.className = 'text-xs text-[var(--ds-color-secondary)] tabular-nums';
    metaSpan.textContent = trText('{{size}} • Loading...', {
      size: formatBytes(pageState.file.size),
    });

    infoContainer.append(nameSpan, metaSpan);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className =
      'ml-4 text-[var(--ds-color-danger)] hover:bg-[var(--ds-color-danger-surface)] rounded-[var(--ds-rounded-sm)] min-w-[44px] min-h-[44px] flex items-center justify-center flex-shrink-0 transition-colors';
    const removeLabel = trText('Remove {{name}}', {
      name: pageState.file.name,
    });
    removeBtn.title = removeLabel;
    removeBtn.setAttribute('aria-label', removeLabel);
    removeBtn.innerHTML =
      '<i data-lucide="trash-2" class="w-4 h-4" aria-hidden="true"></i>';
    removeBtn.onclick = function () {
      resetState();
    };

    fileDiv.append(infoContainer, removeBtn);
    fileDisplayArea.appendChild(fileDiv);
    createIcons({ icons });

    try {
      const result = await loadPdfWithPasswordPrompt(pageState.file);
      if (!result) {
        resetState();
        return;
      }
      showLoader('Loading PDF...');

      if (pageState.pdfJsDoc) {
        try {
          pageState.pdfJsDoc.destroy();
        } catch {
          // Ignore destroy errors
        }
        pageState.pdfJsDoc = null;
      }

      pageState.pdfDoc = await loadPdfDocument(result.bytes);

      pageState.pdfJsDoc = result.pdf;

      const pageCount = pageState.pdfDoc.getPageCount();
      pageState.rotations = new Array(pageCount).fill(0);

      metaSpan.textContent = trText('{{size}} • {{pageCount}} pages', {
        size: formatBytes(pageState.file.size),
        pageCount,
      });

      await renderThumbnails();
      hideLoader();

      if (toolOptions) toolOptions.classList.remove('hidden');
    } catch (error) {
      console.error('Error loading PDF:', error);
      hideLoader();
      showAlert('Error', 'Failed to load PDF file.');
      resetState();
    }
  } else {
    if (toolOptions) toolOptions.classList.add('hidden');
  }
}

async function applyRotations() {
  if (!pageState.pdfDoc || !pageState.file) {
    showAlert('Error', 'Please upload a PDF first.');
    return;
  }

  showLoader('Applying rotations...');

  try {
    const pdfBytes = await pageState.pdfDoc.save();
    const rotatedPdfBytes = await rotatePdfPages(
      new Uint8Array(pdfBytes),
      pageState.rotations
    );
    downloadFile(
      new Blob([rotatedPdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      }),
      pageState.file.name
    );

    showAlert(
      'Success',
      'Rotations applied successfully!',
      'success',
      function () {
        resetState();
      }
    );
  } catch (e) {
    console.error(e);
    showAlert('Error', 'Could not apply rotations.');
  } finally {
    hideLoader();
  }
}

function handleFileSelect(files: FileList | null) {
  if (files && files.length > 0) {
    const file = files[0];
    if (
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf')
    ) {
      pageState.file = file;
      updateUI();
    }
  }
}

onPageReady(function () {
  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  const dropZone = document.getElementById('drop-zone');
  const processBtn = document.getElementById('process-btn');
  const backBtn = document.getElementById('back-to-tools');
  const rotateAllLeft = document.getElementById('rotate-all-left');
  const rotateAllRight = document.getElementById('rotate-all-right');

  if (backBtn) {
    backBtn.addEventListener('click', function () {
      window.location.href = import.meta.env.BASE_URL;
    });
  }

  if (rotateAllLeft) {
    rotateAllLeft.addEventListener('click', function () {
      for (let i = 0; i < pageState.rotations.length; i++) {
        pageState.rotations[i] = pageState.rotations[i] - 90;
      }
      updateAllRotationDisplays();
    });
  }

  if (rotateAllRight) {
    rotateAllRight.addEventListener('click', function () {
      for (let i = 0; i < pageState.rotations.length; i++) {
        pageState.rotations[i] = pageState.rotations[i] + 90;
      }
      updateAllRotationDisplays();
    });
  }

  if (fileInput && dropZone) {
    fileInput.addEventListener('change', function (e) {
      handleFileSelect((e.target as HTMLInputElement).files);
    });

    dropZone.addEventListener('dragover', function (e) {
      e.preventDefault();
      dropZone.classList.add('is-dragover');
    });

    dropZone.addEventListener('dragleave', function (e) {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
    });

    dropZone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        const pdfFiles = Array.from(files).filter(function (f) {
          return (
            f.type === 'application/pdf' ||
            f.name.toLowerCase().endsWith('.pdf')
          );
        });
        if (pdfFiles.length > 0) {
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(pdfFiles[0]);
          handleFileSelect(dataTransfer.files);
        }
      }
    });

    fileInput.addEventListener('click', function () {
      fileInput.value = '';
    });
  }

  if (processBtn) {
    processBtn.addEventListener('click', applyRotations);
  }
});
