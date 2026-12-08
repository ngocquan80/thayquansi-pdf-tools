import { showLoader, hideLoader, showAlert } from '../ui.js';
import { t, trText, onPageReady } from '../i18n/i18n';
import { createIcons, icons } from '../utils/lucide-icons.js';
import * as pdfjsLib from 'pdfjs-dist';
import {
  downloadFile,
  getPDFDocument,
  formatBytes,
  initializeQpdf,
} from '../utils/helpers.js';
import { loadPdfWithPasswordPrompt } from '../utils/password-prompt.js';
import { state } from '../state.js';
import {
  renderPagesProgressively,
  cleanupLazyRendering,
} from '../utils/render-utils.js';
import { initPagePreview } from '../utils/page-preview.js';
import { isCpdfAvailable } from '../utils/cpdf-helper.js';
import { showWasmRequiredDialog } from '../utils/wasm-provider.js';
import JSZip from 'jszip';
import { loadPdfDocument } from '../utils/load-pdf-document.js';
import type { QpdfInstanceExtended } from '@/types';
import '../utils/setup-pdf-worker.js';
import {
  parseRangeGroups,
  evenOddIndices,
  allPagesIndices,
  nTimesGroups,
  bookmarkSplitGroups,
  groupFilename,
  uniqueZipName,
  extractPagesWithQpdf,
} from '../utils/split-pdf-helpers.js';

class UserValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserValidationError';
  }
}

onPageReady(() => {
  let visualSelectorRendered = false;
  let visualPdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
  let isSplitting = false;

  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  const dropZone = document.getElementById('drop-zone');
  const processBtn = document.getElementById('process-btn');
  const fileDisplayArea = document.getElementById('file-display-area');
  const splitOptions = document.getElementById('split-options');
  const backBtn = document.getElementById('back-to-tools');

  // Split Mode Elements
  const splitModeSelect = document.getElementById(
    'split-mode'
  ) as HTMLSelectElement;
  const rangePanel = document.getElementById('range-panel');
  const visualPanel = document.getElementById('visual-select-panel');
  const evenOddPanel = document.getElementById('even-odd-panel');
  const outputModeWrapper = document.getElementById('output-mode-wrapper');
  const outputSeparateLabel = document.getElementById('output-separate-label');
  const allPagesPanel = document.getElementById('all-pages-panel');
  const bookmarksPanel = document.getElementById('bookmarks-panel');
  const nTimesPanel = document.getElementById('n-times-panel');
  const nTimesWarning = document.getElementById('n-times-warning');

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      window.location.href = import.meta.env.BASE_URL;
    });
  }

  const updateUI = async () => {
    if (state.files.length > 0) {
      const file = state.files[0];
      if (fileDisplayArea) {
        fileDisplayArea.innerHTML = '';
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
        }); // Placeholder

        infoContainer.append(nameSpan, metaSpan);

        // Add remove button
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
          state.files = [];
          state.pdfDoc = null;
          updateUI();
        };

        fileDiv.append(infoContainer, removeBtn);
        fileDisplayArea.appendChild(fileDiv);
        createIcons({ icons });

        // Load PDF Document
        try {
          const result = await loadPdfWithPasswordPrompt(file);
          if (!result) {
            state.files = [];
            updateUI();
            return;
          }
          const pageCount = result.pdf.numPages;
          result.pdf.destroy();
          state.files[0] = result.file;
          state.pdfDoc = await loadPdfDocument(result.bytes);
          metaSpan.textContent = trText('{{size}} • {{pageCount}} pages', {
            size: formatBytes(file.size),
            pageCount,
          });
        } catch (error) {
          console.error('Error loading PDF:', error);
          showAlert('Error', 'Failed to load PDF file.');
          state.files = [];
          updateUI();
          return;
        }
      }

      if (splitOptions) splitOptions.classList.remove('hidden');
    } else {
      if (fileDisplayArea) fileDisplayArea.innerHTML = '';
      if (splitOptions) splitOptions.classList.add('hidden');
      state.pdfDoc = null;
    }
  };

  const renderVisualSelector = async () => {
    if (visualSelectorRendered) return;

    const container = document.getElementById('page-selector-grid');
    if (!container) return;

    visualSelectorRendered = true;
    container.textContent = '';

    // Cleanup any previous lazy loading observers
    cleanupLazyRendering();

    showLoader('Rendering page previews...');

    try {
      if (!state.pdfDoc) {
        // If pdfDoc is not loaded yet (e.g. page refresh), try to load it from the first file
        if (state.files.length > 0) {
          const file = state.files[0];
          hideLoader();
          const result = await loadPdfWithPasswordPrompt(file);
          if (!result) {
            showLoader('Rendering page previews...');
            throw new Error(trText('No PDF document loaded'));
          }
          result.pdf.destroy();
          state.files[0] = result.file;
          state.pdfDoc = await loadPdfDocument(result.bytes);
          showLoader('Rendering page previews...');
        } else {
          throw new Error(trText('No PDF document loaded'));
        }
      }

      const pdfData = await state.pdfDoc.save();
      if (visualPdfDoc) {
        try {
          visualPdfDoc.destroy();
        } catch {
          // Ignore destroy errors
        }
        visualPdfDoc = null;
      }
      const pdf = await getPDFDocument({ data: pdfData }).promise;
      visualPdfDoc = pdf;

      // Function to create wrapper element for each page
      const createWrapper = (canvas: HTMLCanvasElement, pageNumber: number) => {
        const wrapper = document.createElement('div');
        wrapper.className =
          'page-thumbnail-wrapper p-2 border-2 border-[var(--ds-color-border)] rounded-[var(--ds-rounded-md)] cursor-pointer hover:border-[var(--ds-color-primary)] bg-[var(--ds-color-surface)] transition-colors relative group flex flex-col items-center gap-1';
        wrapper.dataset.pageIndex = (pageNumber - 1).toString();
        wrapper.dataset.pageNumber = pageNumber.toString();

        const imgContainer = document.createElement('div');
        imgContainer.className = 'relative';

        const img = document.createElement('img');
        img.src = canvas.toDataURL();
        img.className = 'rounded-md shadow-sm max-w-full h-auto';

        const pageNumDiv = document.createElement('div');
        pageNumDiv.className =
          'page-number-badge absolute top-1 left-1 bg-[var(--ds-color-primary)] text-[var(--ds-color-on-primary)] text-xs px-2 py-1 rounded-[var(--ds-rounded-sm)] font-semibold tabular-nums shadow-sm z-10 pointer-events-none';
        pageNumDiv.textContent = pageNumber.toString();

        imgContainer.append(img, pageNumDiv);
        wrapper.appendChild(imgContainer);

        const handleSelection = (e: Event) => {
          e.stopPropagation();

          const isSelected = wrapper.classList.contains('selected');

          if (isSelected) {
            wrapper.classList.remove('selected', 'border-[var(--ds-color-primary)]', 'bg-[var(--ds-color-surface-tint)]');
            wrapper.classList.add('border-[var(--ds-color-border)]', 'bg-[var(--ds-color-surface)]');
          } else {
            wrapper.classList.add('selected', 'border-[var(--ds-color-primary)]', 'bg-[var(--ds-color-surface-tint)]');
            wrapper.classList.remove('border-[var(--ds-color-border)]', 'bg-[var(--ds-color-surface)]');
          }
        };

        wrapper.addEventListener('click', handleSelection);

        return wrapper;
      };

      // Render pages progressively with lazy loading
      await renderPagesProgressively(pdf, container, createWrapper, {
        batchSize: 8,
        useLazyLoading: true,
        lazyLoadMargin: '400px',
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
        },
      });

      initPagePreview(container, pdf);
    } catch (error) {
      console.error('Error rendering visual selector:', error);
      showAlert('Error', 'Failed to render page previews.');
      // Reset the flag on error so the user can try again.
      visualSelectorRendered = false;
    } finally {
      hideLoader();
    }
  };

  const resetState = () => {
    cleanupLazyRendering();
    if (visualPdfDoc) {
      try {
        visualPdfDoc.destroy();
      } catch {
        // Ignore destroy errors
      }
      visualPdfDoc = null;
    }
    state.files = [];
    state.pdfDoc = null;

    // Reset visual selection
    document
      .querySelectorAll('.page-thumbnail-wrapper.selected')
      .forEach((el) => {
        el.classList.remove('selected', 'border-[var(--ds-color-primary)]', 'bg-[var(--ds-color-surface-tint)]');
        el.classList.add('border-[var(--ds-color-border)]', 'bg-[var(--ds-color-surface)]');
      });
    visualSelectorRendered = false;
    const container = document.getElementById('page-selector-grid');
    if (container) container.innerHTML = '';

    // Reset inputs
    const pageRangeInput = document.getElementById(
      'page-range'
    ) as HTMLInputElement;
    if (pageRangeInput) pageRangeInput.value = '';

    const nValueInput = document.getElementById(
      'split-n-value'
    ) as HTMLInputElement;
    if (nValueInput) nValueInput.value = '5';

    const combineRadio = document.getElementById(
      'output-combine'
    ) as HTMLInputElement;
    if (combineRadio) combineRadio.checked = true;

    // Reset radio buttons to default (range)
    const rangeRadio = document.querySelector(
      'input[name="split-mode"][value="range"]'
    ) as HTMLInputElement;
    if (rangeRadio) {
      rangeRadio.checked = true;
      rangeRadio.dispatchEvent(new Event('change'));
    }

    // Reset split mode select
    if (splitModeSelect) {
      splitModeSelect.value = 'range';
      splitModeSelect.dispatchEvent(new Event('change'));
    }

    updateUI();
  };

  const split = async () => {
    if (isSplitting) return;
    isSplitting = true;
    if (processBtn) (processBtn as HTMLButtonElement).disabled = true;

    const splitMode = splitModeSelect.value;
    const oneFilePerUnit =
      (
        document.querySelector(
          'input[name="split-output-mode"]:checked'
        ) as HTMLInputElement | null
      )?.value === 'separate';

    showLoader('Splitting PDF...');

    let qpdf: QpdfInstanceExtended | null = null;
    const inputPath = '/split-input.pdf';

    try {
      if (!state.pdfDoc) throw new Error(trText('No PDF document loaded.'));
      const srcDoc = state.pdfDoc;

      const totalPages = srcDoc.getPageCount();
      let indicesToExtract: number[] = [];
      let outputGroups: number[][] | null = null;

      let sourceBytes: Uint8Array | null = null;
      const getSourceBytes = async (): Promise<Uint8Array> => {
        if (sourceBytes) return sourceBytes;
        sourceBytes = new Uint8Array(await srcDoc.save());
        return sourceBytes;
      };

      const ensureQpdf = async (): Promise<QpdfInstanceExtended> => {
        if (qpdf) return qpdf;
        const instance = await initializeQpdf();
        instance.FS.writeFile(inputPath, await getSourceBytes());
        qpdf = instance;
        return instance;
      };

      const extractPages = async (indices: number[]): Promise<Uint8Array> => {
        const instance = await ensureQpdf();
        return extractPagesWithQpdf(instance, inputPath, indices);
      };

      switch (splitMode) {
        case 'range': {
          const pageRangeInput = (
            document.getElementById('page-range') as HTMLInputElement
          ).value.trim();
          if (!pageRangeInput)
            throw new UserValidationError(trText('Choose a valid page range.'));

          const { groups: rangeGroups, indices: rangeIndices } =
            parseRangeGroups(pageRangeInput, totalPages);
          if (rangeIndices.length === 0) {
            throw new UserValidationError(
              trText(
                'No valid pages in range. This document has {{totalPages}} page(s) (enter integers from 1 to {{totalPages}}).',
                { totalPages }
              )
            );
          }
          indicesToExtract.push(...rangeIndices);

          if (oneFilePerUnit) outputGroups = rangeGroups;
          break;
        }

        case 'even-odd': {
          const choiceElement = document.querySelector(
            'input[name="even-odd-choice"]:checked'
          ) as HTMLInputElement;
          if (!choiceElement)
            throw new UserValidationError(
              trText('Please select even or odd pages.')
            );
          const choice = choiceElement.value === 'even' ? 'even' : 'odd';
          indicesToExtract = evenOddIndices(choice, totalPages);
          break;
        }
        case 'all':
          indicesToExtract = allPagesIndices(totalPages);
          outputGroups = indicesToExtract.map((i) => [i]);
          break;
        case 'visual':
          indicesToExtract = Array.from(
            document.querySelectorAll('.page-thumbnail-wrapper.selected')
          ).map((el) => parseInt((el as HTMLElement).dataset.pageIndex || '0'));
          if (oneFilePerUnit)
            outputGroups = [...new Set(indicesToExtract)].map((i) => [i]);
          break;
        case 'bookmarks': {
          if (!isCpdfAvailable()) {
            showWasmRequiredDialog('cpdf');
            hideLoader();
            return;
          }
          const { getCpdf } = await import('../utils/cpdf-helper.js');
          const cpdf = await getCpdf();
          const pdf = cpdf.fromMemory(
            new Uint8Array(await getSourceBytes()),
            ''
          );

          const splitPages: number[] = [];
          try {
            cpdf.startGetBookmarkInfo(pdf);
            const bookmarkCount = cpdf.numberBookmarks();
            const bookmarkLevel = (
              document.getElementById('bookmark-level') as HTMLSelectElement
            )?.value;

            for (let i = 0; i < bookmarkCount; i++) {
              const level = cpdf.getBookmarkLevel(i);
              const page = cpdf.getBookmarkPage(pdf, i);

              if (bookmarkLevel === 'all' || level === parseInt(bookmarkLevel)) {
                if (page > 1 && !splitPages.includes(page - 1)) {
                  splitPages.push(page - 1);
                }
              }
            }
          } finally {
            try {
              cpdf.endGetBookmarkInfo();
            } catch {
              // Ignore cleanup errors
            }
            try {
              cpdf.deletePdf(pdf);
            } catch {
              // Ignore cleanup errors
            }
          }

          if (splitPages.length === 0) {
            throw new UserValidationError(
              trText('No bookmarks found at the selected level.')
            );
          }

          const zip = new JSZip();
          const bookmarkGroups = bookmarkSplitGroups(splitPages, totalPages);

          for (let i = 0; i < bookmarkGroups.length; i++) {
            const pdfBytes2 = await extractPages(bookmarkGroups[i]);
            zip.file(`split-${i + 1}.pdf`, pdfBytes2);
          }

          const zipBlob = await zip.generateAsync({ type: 'blob' });
          downloadFile(zipBlob, 'split-by-bookmarks.zip');
          hideLoader();
          showAlert('Success', 'PDF split successfully!', 'success', () => {
            resetState();
          });
          return;
        }

        case 'n-times': {
          const rawN = (
            (document.getElementById('split-n-value') as HTMLInputElement)
              ?.value ?? ''
          ).trim();
          const nValue = /^\d+$/.test(rawN) ? Number(rawN) : NaN;
          if (!Number.isInteger(nValue) || nValue < 1) {
            throw new UserValidationError(trText('N must be at least 1.'));
          }

          const zip2 = new JSZip();
          const chunks = nTimesGroups(nValue, totalPages);

          for (let i = 0; i < chunks.length; i++) {
            const pdfBytes3 = await extractPages(chunks[i]);
            zip2.file(`split-${i + 1}.pdf`, pdfBytes3);
          }

          const zipBlob2 = await zip2.generateAsync({ type: 'blob' });
          downloadFile(zipBlob2, 'split-n-times.zip');
          hideLoader();
          showAlert('Success', 'PDF split successfully!', 'success', () => {
            resetState();
          });
          return;
        }
      }

      const uniqueIndices = [...new Set(indicesToExtract)];
      if (
        uniqueIndices.length === 0 &&
        splitMode !== 'bookmarks' &&
        splitMode !== 'n-times'
      ) {
        throw new UserValidationError(
          trText('No pages were selected for splitting.')
        );
      }

      if (outputGroups && outputGroups.length > 0) {
        if (outputGroups.length === 1) {
          const pdfBytes = await extractPages(outputGroups[0]);
          downloadFile(
            new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
            groupFilename(outputGroups[0])
          );
        } else {
          showLoader('Creating ZIP file...');
          const zip = new JSZip();
          const usedNames = new Map<string, number>();
          for (const group of outputGroups) {
            const pdfBytes = await extractPages(group);
            zip.file(uniqueZipName(groupFilename(group), usedNames), pdfBytes);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          downloadFile(zipBlob, 'split-pages.zip');
        }
      } else {
        const pdfBytes = await extractPages(uniqueIndices);
        downloadFile(
          new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
          'split-document.pdf'
        );
      }

      if (splitMode === 'visual') {
        visualSelectorRendered = false;
      }

      showAlert('Success', 'PDF split successfully!', 'success', () => {
        resetState();
      });
    } catch (e: unknown) {
      if (!(e instanceof UserValidationError)) {
        console.error(e);
      }
      showAlert(
        'Error',
        e instanceof Error
          ? e.message
          : 'Failed to split PDF. Please check your selection.'
      );
    } finally {
      if (qpdf) {
        try {
          qpdf.FS.unlink(inputPath);
        } catch (cleanupError) {
          console.warn('Failed to clean up qpdf input file:', cleanupError);
        }
      }
      isSplitting = false;
      if (processBtn) (processBtn as HTMLButtonElement).disabled = false;
      hideLoader();
    }
  };

  const handleFileSelect = async (files: FileList | null) => {
    if (files && files.length > 0) {
      // Split tool only supports one file at a time
      state.files = [files[0]];
      await updateUI();
    }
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
      const files = e.dataTransfer?.files;
      if (files) {
        const pdfFiles = Array.from(files).filter(
          (f) =>
            f.type === 'application/pdf' ||
            f.name.toLowerCase().endsWith('.pdf')
        );
        if (pdfFiles.length > 0) {
          // Take only the first PDF
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(pdfFiles[0]);
          handleFileSelect(dataTransfer.files);
        }
      }
    });

    // Clear value on click to allow re-selecting the same file
    fileInput.addEventListener('click', () => {
      fileInput.value = '';
    });
  }

  const updateNTimesWarning = () => {
    if (!state.pdfDoc || splitModeSelect?.value !== 'n-times') return;
    const totalPages = state.pdfDoc.getPageCount();
    const rawN = (
      (document.getElementById('split-n-value') as HTMLInputElement)?.value ??
      ''
    ).trim();
    const nValue = /^\d+$/.test(rawN) ? Number(rawN) : NaN;
    if (!Number.isInteger(nValue) || nValue < 1) {
      if (nTimesWarning) nTimesWarning.classList.add('hidden');
      return;
    }
    const remainder = totalPages % nValue;
    if (remainder !== 0 && nTimesWarning) {
      nTimesWarning.classList.remove('hidden');
      const warningText = document.getElementById('n-times-warning-text');
      if (warningText) {
        warningText.textContent = trText(
          'The PDF has {{totalPages}} pages, which is not evenly divisible by {{nValue}}. The last PDF will contain {{remainder}} page(s).',
          { totalPages, nValue, remainder }
        );
      }
    } else if (nTimesWarning) {
      nTimesWarning.classList.add('hidden');
    }
  };

  document
    .getElementById('split-n-value')
    ?.addEventListener('input', updateNTimesWarning);

  if (splitModeSelect) {
    splitModeSelect.addEventListener('change', (e) => {
      const mode = (e.target as HTMLSelectElement).value;

      if (mode !== 'visual') {
        cleanupLazyRendering();
        if (visualPdfDoc) {
          try {
            visualPdfDoc.destroy();
          } catch {
            // Ignore destroy errors
          }
          visualPdfDoc = null;
        }
        visualSelectorRendered = false;
        const container = document.getElementById('page-selector-grid');
        if (container) container.innerHTML = '';
      }

      rangePanel?.classList.add('hidden');
      visualPanel?.classList.add('hidden');
      evenOddPanel?.classList.add('hidden');
      allPagesPanel?.classList.add('hidden');
      bookmarksPanel?.classList.add('hidden');
      nTimesPanel?.classList.add('hidden');
      outputModeWrapper?.classList.add('hidden');
      if (nTimesWarning) nTimesWarning.classList.add('hidden');

      if (mode === 'range') {
        rangePanel?.classList.remove('hidden');
        outputModeWrapper?.classList.remove('hidden');
        if (outputSeparateLabel)
          outputSeparateLabel.textContent = trText('One PDF per range');
      } else if (mode === 'visual') {
        visualPanel?.classList.remove('hidden');
        outputModeWrapper?.classList.remove('hidden');
        if (outputSeparateLabel)
          outputSeparateLabel.textContent = trText('One PDF per page');
        renderVisualSelector();
      } else if (mode === 'even-odd') {
        evenOddPanel?.classList.remove('hidden');
      } else if (mode === 'all') {
        allPagesPanel?.classList.remove('hidden');
      } else if (mode === 'bookmarks') {
        bookmarksPanel?.classList.remove('hidden');
      } else if (mode === 'n-times') {
        nTimesPanel?.classList.remove('hidden');
        updateNTimesWarning();
      }
    });
  }

  if (processBtn) {
    processBtn.addEventListener('click', split);
  }
});
