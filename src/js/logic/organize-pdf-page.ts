import { createIcons, icons } from '../utils/lucide-icons.js';
import { showAlert, showLoader, hideLoader } from '../ui.js';
import { formatBytes, downloadFile } from '../utils/helpers.js';
import {
  renderPagesProgressively,
  cleanupLazyRendering,
} from '../utils/render-utils.js';
import { initPagePreview } from '../utils/page-preview.js';
import { PDFDocument } from 'pdf-lib';
import { loadPdfWithPasswordPrompt } from '../utils/password-prompt.js';
import * as pdfjsLib from 'pdfjs-dist';
import Sortable from 'sortablejs';
import { loadPdfDocument } from '../utils/load-pdf-document.js';
import '../utils/setup-pdf-worker.js';

import { trText, onPageReady } from '../i18n/i18n.js';

interface OrganizeState {
  file: File | null;
  pdfDoc: PDFDocument | null;
  pdfJsDoc: pdfjsLib.PDFDocumentProxy | null;
  totalPages: number;
  sortableInstance: Sortable | null;
}

const organizeState: OrganizeState = {
  file: null,
  pdfDoc: null,
  pdfJsDoc: null,
  totalPages: 0,
  sortableInstance: null,
};

onPageReady(initializePage);

function initializePage() {
  createIcons({ icons });

  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  const dropZone = document.getElementById('drop-zone');
  const processBtn = document.getElementById(
    'process-btn'
  ) as HTMLButtonElement | null;
  if (processBtn) {
    processBtn.disabled = true;
    processBtn.classList.add('hidden');
  }

  if (fileInput) fileInput.addEventListener('change', handleFileUpload);

  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('is-dragover');
    });
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('is-dragover');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
      const droppedFiles = e.dataTransfer?.files;
      if (droppedFiles && droppedFiles.length > 0) handleFile(droppedFiles[0]);
    });
    // Clear value on click to allow re-selecting the same file
    fileInput?.addEventListener('click', () => {
      if (fileInput) fileInput.value = '';
    });
  }

  if (processBtn) processBtn.addEventListener('click', saveChanges);

  document.getElementById('back-to-tools')?.addEventListener('click', () => {
    window.location.href = import.meta.env.BASE_URL;
  });

  const applyOrderBtn = document.getElementById('apply-order-btn');
  if (applyOrderBtn) applyOrderBtn.addEventListener('click', applyCustomOrder);
}

function applyCustomOrder() {
  const orderInput = document.getElementById(
    'page-order-input'
  ) as HTMLInputElement;
  const grid = document.getElementById('page-grid');

  if (!orderInput || !grid) return;

  const orderString = orderInput.value.trim();
  if (!orderString) {
    showAlert('Invalid Order', 'Please enter a page order.');
    return;
  }

  const rawParts = orderString.split(',').map((s) => s.trim());
  const allIntegers = rawParts.every((p) => /^\d+$/.test(p));
  const newOrder = allIntegers ? rawParts.map((p) => Number(p)) : [];

  const currentGridCount = grid.children.length;
  const validNumbers =
    allIntegers &&
    newOrder.length > 0 &&
    newOrder.every((n) => Number.isInteger(n) && n >= 1 && n <= currentGridCount);
  if (!validNumbers) {
    showAlert('Invalid Page Numbers', `Please enter positive numbers.`);
    return;
  }

  if (newOrder.length !== currentGridCount) {
    showAlert(
      'Incorrect Page Count',
      trText(
        'The number of pages specified ({{length}}) does not match the current number of pages in the document ({{currentGridCount}}). Please provide a complete ordering for all pages.',
        { length: newOrder.length, currentGridCount }
      )
    );
    return;
  }

  const uniqueNumbers = new Set(newOrder);
  if (uniqueNumbers.size !== newOrder.length) {
    showAlert(
      'Duplicate Page Numbers',
      'Please ensure all page numbers in the order are unique.'
    );
    return;
  }

  const currentThumbnails = Array.from(grid.children) as HTMLElement[];
  const reorderedThumbnails: HTMLElement[] = newOrder.map(
    (pos) => currentThumbnails[pos - 1]
  );

  if (reorderedThumbnails.some((t) => !t)) {
    showAlert(
      'Invalid Page Order',
      'The specified page order is incomplete or contains invalid page numbers. Please ensure you provide a new position for every original page.'
    );
    return;
  }

  // Clear the grid and append the reordered thumbnails
  grid.innerHTML = '';
  reorderedThumbnails.forEach((thumb) => grid.appendChild(thumb));
  renumberPages();

  initializeSortable(); // Re-initialize sortable on the new order

  showAlert('Success', 'Pages have been reordered.', 'success');
}

function handleFileUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files.length > 0) handleFile(input.files[0]);
}

async function handleFile(file: File) {
  if (
    file.type !== 'application/pdf' &&
    !file.name.toLowerCase().endsWith('.pdf')
  ) {
    showAlert('Invalid File', 'Please select a PDF file.');
    return;
  }

  organizeState.file = file;

  try {
    const result = await loadPdfWithPasswordPrompt(file);
    if (!result) return;
    showLoader('Loading PDF...');

    if (organizeState.pdfJsDoc) {
      try {
        organizeState.pdfJsDoc.destroy();
      } catch {
        // Ignore destroy errors
      }
      organizeState.pdfJsDoc = null;
    }

    organizeState.pdfDoc = await loadPdfDocument(result.bytes);
    organizeState.pdfJsDoc = result.pdf;
    organizeState.file = result.file;
    organizeState.totalPages = organizeState.pdfDoc.getPageCount();

    updateFileDisplay();
    await renderThumbnails();
    hideLoader();
  } catch (error) {
    console.error('Error loading PDF:', error);
    hideLoader();
    showAlert('Error', 'Failed to load PDF file.');
  }
}

function updateFileDisplay() {
  const fileDisplayArea = document.getElementById('file-display-area');
  if (!fileDisplayArea || !organizeState.file) return;

  fileDisplayArea.innerHTML = '';
  const fileDiv = document.createElement('div');
  fileDiv.className =
    'flex items-center justify-between bg-[var(--ds-color-surface-tint)] border border-[var(--ds-color-border)] p-3 rounded-[var(--ds-rounded-sm)]';

  const infoContainer = document.createElement('div');
  infoContainer.className = 'flex flex-col flex-1 min-w-0';

  const nameSpan = document.createElement('div');
  nameSpan.className = 'truncate font-semibold text-[var(--ds-color-heading)] text-sm mb-0.5';
  nameSpan.textContent = organizeState.file.name;

  const metaSpan = document.createElement('div');
  metaSpan.className = 'text-xs text-[var(--ds-color-secondary)] tabular-nums';
  metaSpan.textContent = trText('{{size}} • {{totalPages}} pages', {
    size: formatBytes(organizeState.file.size),
    totalPages: organizeState.totalPages,
  });

  infoContainer.append(nameSpan, metaSpan);

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className =
    'ml-4 text-[var(--ds-color-danger)] hover:bg-[var(--ds-color-danger-surface)] rounded-[var(--ds-rounded-sm)] min-w-[44px] min-h-[44px] flex items-center justify-center flex-shrink-0 transition-colors';
  const removeLabel = trText('Remove {{name}}', {
    name: organizeState.file.name,
  });
  removeBtn.title = removeLabel;
  removeBtn.setAttribute('aria-label', removeLabel);
  removeBtn.innerHTML =
    '<i data-lucide="trash-2" class="w-4 h-4" aria-hidden="true"></i>';
  removeBtn.onclick = () => resetState();

  fileDiv.append(infoContainer, removeBtn);
  fileDisplayArea.appendChild(fileDiv);
  createIcons({ icons });
}

function renumberPages() {
  const grid = document.getElementById('page-grid');
  if (!grid) return;
  const labels = grid.querySelectorAll('.page-number');
  labels.forEach((label, index) => {
    label.textContent = (index + 1).toString();
  });
}

function attachEventListeners(element: HTMLElement) {
  const duplicateBtn = element.querySelector('.duplicate-btn');
  const deleteBtn = element.querySelector('.delete-btn');

  duplicateBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const clone = element.cloneNode(true) as HTMLElement;
    element.after(clone);
    attachEventListeners(clone);
    renumberPages();
    createIcons({ icons });
    initializeSortable();
  });

  deleteBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const grid = document.getElementById('page-grid');
    if (grid && grid.children.length > 1) {
      element.remove();
      renumberPages();
      initializeSortable();
    } else {
      showAlert(
        'Cannot Delete',
        'You cannot delete the last page of the document.'
      );
    }
  });
}

async function renderThumbnails() {
  const grid = document.getElementById('page-grid');
  const processBtn = document.getElementById(
    'process-btn'
  ) as HTMLButtonElement | null;
  const advancedSettings = document.getElementById('advanced-settings');
  if (!grid || !processBtn || !advancedSettings || !organizeState.pdfJsDoc)
    return;

  cleanupLazyRendering();
  grid.innerHTML = '';
  grid.classList.remove('hidden');
  processBtn.disabled = false;
  processBtn.classList.remove('hidden');
  advancedSettings.classList.remove('hidden');

  const createWrapper = (canvas: HTMLCanvasElement, pageNumber: number) => {
    const wrapper = document.createElement('div');
    wrapper.className =
      'page-thumbnail relative cursor-move flex flex-col items-center gap-1 p-2 border border-[var(--ds-color-border)] hover:border-[var(--ds-color-primary)] rounded-[var(--ds-rounded-md)] bg-[var(--ds-color-ground)] transition-colors group';
    wrapper.dataset.originalPageIndex = (pageNumber - 1).toString();
    wrapper.dataset.pageNumber = pageNumber.toString();

    const imgContainer = document.createElement('div');
    imgContainer.className = 'relative';

    const img = document.createElement('img');
    img.src = canvas.toDataURL();
    img.alt = trText('Page {{pageNumber}}', { pageNumber });
    img.className = 'rounded-md shadow-sm max-w-full h-auto';
    imgContainer.appendChild(img);

    const pageLabel = document.createElement('div');
    pageLabel.className =
      'page-number page-number-badge absolute top-1 left-1 bg-[var(--ds-color-primary)] text-[var(--ds-color-on-primary)] text-xs px-2 py-1 rounded-[var(--ds-rounded-sm)] font-semibold tabular-nums shadow-sm z-10 pointer-events-none';
    pageLabel.textContent = pageNumber.toString();
    imgContainer.appendChild(pageLabel);

    const controlsDiv = document.createElement('div');
    controlsDiv.className =
      'flex items-center justify-center gap-2 mt-1.5 relative z-20';

    const duplicateBtn = document.createElement('button');
    duplicateBtn.type = 'button';
    duplicateBtn.className =
      'duplicate-btn bg-[var(--ds-color-success)] hover:bg-emerald-800 text-white rounded-full w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center';
    const dupLabel = trText('Duplicate Page');
    duplicateBtn.title = dupLabel;
    duplicateBtn.setAttribute('aria-label', dupLabel);
    duplicateBtn.innerHTML =
      '<i data-lucide="copy-plus" class="w-5 h-5" aria-hidden="true"></i>';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className =
      'delete-btn bg-[var(--ds-color-danger)] hover:bg-red-800 text-white rounded-full w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center';
    const delLabel = trText('Delete Page');
    deleteBtn.title = delLabel;
    deleteBtn.setAttribute('aria-label', delLabel);
    deleteBtn.innerHTML =
      '<i data-lucide="x-circle" class="w-5 h-5" aria-hidden="true"></i>';

    controlsDiv.append(duplicateBtn, deleteBtn);
    wrapper.append(imgContainer, controlsDiv);
    attachEventListeners(wrapper);
    return wrapper;
  };

  await renderPagesProgressively(organizeState.pdfJsDoc, grid, createWrapper, {
    batchSize: 8,
    useLazyLoading: true,
    lazyLoadMargin: '300px',
    scale: 0.6,
    onProgress: (current, total) => {
      showLoader(
        trText('Rendering page previews: {{current}}/{{total}}', {
          current,
          total,
        })
      );
    },
    onBatchComplete: () => {
      createIcons({ icons });
      if (organizeState.pdfJsDoc) {
        initPagePreview(grid, organizeState.pdfJsDoc);
      }
      renumberPages();
    },
  });

  createIcons({ icons });
  initializeSortable();
  initPagePreview(grid, organizeState.pdfJsDoc);
  renumberPages();
}

function initializeSortable() {
  const grid = document.getElementById('page-grid');
  if (!grid) return;

  if (organizeState.sortableInstance) organizeState.sortableInstance.destroy();

  organizeState.sortableInstance = Sortable.create(grid, {
    animation: 150,
    ghostClass: 'sortable-ghost',
    chosenClass: 'sortable-chosen',
    dragClass: 'sortable-drag',
    filter: '.duplicate-btn, .delete-btn',
    preventOnFilter: true,
    onStart: (evt) => {
      if (evt.item) evt.item.style.opacity = '0.5';
    },
    onEnd: (evt) => {
      if (evt.item) evt.item.style.opacity = '1';
    },
  });
}

async function saveChanges() {
  showLoader('Building new PDF...');

  try {
    const grid = document.getElementById('page-grid');
    if (!grid) return;

    const finalPageElements = grid.querySelectorAll('.page-thumbnail');
    const finalIndices = Array.from(finalPageElements)
      .map((el) =>
        parseInt((el as HTMLElement).dataset.originalPageIndex || '', 10)
      )
      .filter((index) => !isNaN(index) && index >= 0);

    if (finalIndices.length === 0) {
      showAlert('Error', 'No valid pages to save.');
      return;
    }

    const newPdf = await PDFDocument.create();
    const copiedPages = await newPdf.copyPages(
      organizeState.pdfDoc,
      finalIndices
    );
    copiedPages.forEach((page) => newPdf.addPage(page));

    const pdfBytes = await newPdf.save();
    downloadFile(
      new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }),
      organizeState.file?.name || 'document.pdf'
    );

    hideLoader();
    showAlert('Success', 'PDF organized successfully!', 'success', () =>
      resetState()
    );
  } catch (error) {
    console.error('Error saving changes:', error);
    hideLoader();
    showAlert('Error', 'Failed to save changes.');
  }
}

function resetState() {
  cleanupLazyRendering();
  if (organizeState.sortableInstance) {
    organizeState.sortableInstance.destroy();
    organizeState.sortableInstance = null;
  }

  if (organizeState.pdfJsDoc) {
    try {
      organizeState.pdfJsDoc.destroy();
    } catch {
      // Ignore destroy errors
    }
    organizeState.pdfJsDoc = null;
  }

  organizeState.file = null;
  organizeState.pdfDoc = null;
  organizeState.totalPages = 0;

  const grid = document.getElementById('page-grid');
  if (grid) {
    grid.innerHTML = '';
    grid.classList.add('hidden');
  }
  const processBtn = document.getElementById(
    'process-btn'
  ) as HTMLButtonElement | null;
  if (processBtn) {
    processBtn.disabled = true;
    processBtn.classList.add('hidden');
  }
  document.getElementById('advanced-settings')?.classList.add('hidden');
  const fileDisplayArea = document.getElementById('file-display-area');
  if (fileDisplayArea) fileDisplayArea.innerHTML = '';
}
