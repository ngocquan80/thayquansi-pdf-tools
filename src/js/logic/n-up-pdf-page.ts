import { showLoader, hideLoader, showAlert } from '../ui.js';
import { downloadFile, formatBytes, hexToRgb } from '../utils/helpers.js';
import { createIcons, icons } from '../utils/lucide-icons.js';
import {
  PDFDocument as PDFLibDocument,
  degrees,
  rgb,
  PageSizes,
} from 'pdf-lib';
import { loadPdfWithPasswordPrompt } from '../utils/password-prompt.js';
import { loadPdfDocument } from '../utils/load-pdf-document.js';

import { trText, onPageReady } from '../i18n/i18n.js';

interface NUpState {
  file: File | null;
  pdfDoc: PDFLibDocument | null;
}

const pageState: NUpState = {
  file: null,
  pdfDoc: null,
};

function resetState() {
  pageState.file = null;
  pageState.pdfDoc = null;

  const fileDisplayArea = document.getElementById('file-display-area');
  if (fileDisplayArea) fileDisplayArea.innerHTML = '';

  const toolOptions = document.getElementById('tool-options');
  if (toolOptions) toolOptions.classList.add('hidden');

  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  if (fileInput) fileInput.value = '';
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
      result.pdf.destroy();
      pageState.file = result.file;
      pageState.pdfDoc = await loadPdfDocument(result.bytes);
      hideLoader();

      const pageCount = pageState.pdfDoc.getPageCount();
      metaSpan.textContent = trText('{{size}} • {{pageCount}} pages', {
        size: formatBytes(pageState.file.size),
        pageCount,
      });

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

async function nUpTool() {
  if (!pageState.pdfDoc || !pageState.file) {
    showAlert('Error', 'Please upload a PDF first.');
    return;
  }

  const n = parseInt(
    (document.getElementById('pages-per-sheet') as HTMLSelectElement).value
  );
  const pageSizeKey = (
    document.getElementById('output-page-size') as HTMLSelectElement
  ).value as keyof typeof PageSizes;
  let orientation = (
    document.getElementById('output-orientation') as HTMLSelectElement
  ).value;
  const useMargins = (
    document.getElementById('add-margins') as HTMLInputElement
  ).checked;
  const addBorder = (document.getElementById('add-border') as HTMLInputElement)
    .checked;
  const borderColor = hexToRgb(
    (document.getElementById('border-color') as HTMLInputElement).value
  );

  showLoader('Creating N-Up PDF...');

  try {
    const sourceDoc = pageState.pdfDoc;
    const newDoc = await PDFLibDocument.create();
    const sourcePages = sourceDoc.getPages();

    if (sourcePages.length === 0) {
      showAlert('Error', 'This PDF has no pages.');
      return;
    }

    const gridDims: Record<number, [number, number]> = {
      2: [2, 1],
      4: [2, 2],
      9: [3, 3],
      16: [4, 4],
    };
    const dims = gridDims[n] || [2, 2];

    const getEffectiveBox = (
      page: ReturnType<PDFLibDocument['getPages']>[number]
    ) => {
      const mediaBox = page.getMediaBox();
      const cropBox = page.getCropBox() || mediaBox;
      const left = Math.max(mediaBox.x, cropBox.x);
      const bottom = Math.max(mediaBox.y, cropBox.y);
      const right = Math.min(
        mediaBox.x + mediaBox.width,
        cropBox.x + cropBox.width
      );
      const top = Math.min(
        mediaBox.y + mediaBox.height,
        cropBox.y + cropBox.height
      );
      const valid = right > left && top > bottom;
      const box = valid
        ? { left, bottom, right, top }
        : {
            left: mediaBox.x,
            bottom: mediaBox.y,
            right: mediaBox.x + mediaBox.width,
            top: mediaBox.y + mediaBox.height,
          };
      const rot = ((page.getRotation().angle % 360) + 360) % 360;
      const boxW = box.right - box.left;
      const boxH = box.top - box.bottom;
      const visW = rot === 90 || rot === 270 ? boxH : boxW;
      const visH = rot === 90 || rot === 270 ? boxW : boxH;
      return { box, rot, boxW, boxH, visW, visH };
    };

    const margin = useMargins ? 36 : 0;
    const gutter = useMargins ? 10 : 0;

    let [baseW, baseH] = PageSizes[pageSizeKey] || PageSizes.A4;
    if (baseW > baseH) [baseW, baseH] = [baseH, baseW];

    if (orientation === 'auto') {
      const firstInfo = getEffectiveBox(sourcePages[0]);
      const pCellW = (baseW - margin * 2 - gutter * (dims[0] - 1)) / dims[0];
      const pCellH = (baseH - margin * 2 - gutter * (dims[1] - 1)) / dims[1];
      const lCellW = (baseH - margin * 2 - gutter * (dims[0] - 1)) / dims[0];
      const lCellH = (baseW - margin * 2 - gutter * (dims[1] - 1)) / dims[1];
      const portraitScale = Math.min(
        pCellW / firstInfo.visW,
        pCellH / firstInfo.visH
      );
      const landscapeScale = Math.min(
        lCellW / firstInfo.visW,
        lCellH / firstInfo.visH
      );
      orientation = landscapeScale > portraitScale ? 'landscape' : 'portrait';
    }

    let [pageWidth, pageHeight] =
      orientation === 'landscape' ? [baseH, baseW] : [baseW, baseH];

    const usableWidth = pageWidth - margin * 2;
    const usableHeight = pageHeight - margin * 2;

    for (let i = 0; i < sourcePages.length; i += n) {
      showLoader(
        trText('Processing sheet {{n}}...', { n: Math.floor(i / n) + 1 })
      );
      const chunk = sourcePages.slice(i, i + n);
      const outputPage = newDoc.addPage([pageWidth, pageHeight]);

      const cellWidth = (usableWidth - gutter * (dims[0] - 1)) / dims[0];
      const cellHeight = (usableHeight - gutter * (dims[1] - 1)) / dims[1];

      for (let j = 0; j < chunk.length; j++) {
        const sourcePage = chunk[j];
        const info = getEffectiveBox(sourcePage);
        const embeddedPage = await newDoc.embedPage(sourcePage, info.box);

        const scale = Math.min(cellWidth / info.visW, cellHeight / info.visH);
        const visScaledW = info.visW * scale;
        const visScaledH = info.visH * scale;
        const uW = info.boxW * scale;
        const uH = info.boxH * scale;

        const row = Math.floor(j / dims[0]);
        const col = j % dims[0];
        const cellX = margin + col * (cellWidth + gutter);
        const cellY =
          pageHeight - margin - (row + 1) * cellHeight - row * gutter;

        const destX = cellX + (cellWidth - visScaledW) / 2;
        const destY = cellY + (cellHeight - visScaledH) / 2;

        let drawX = destX;
        let drawY = destY;
        let drawAngle = 0;

        if (info.rot === 90) {
          drawAngle = -90;
          drawX = destX;
          drawY = destY + visScaledH;
        } else if (info.rot === 180) {
          drawAngle = 180;
          drawX = destX + visScaledW;
          drawY = destY + visScaledH;
        } else if (info.rot === 270) {
          drawAngle = 90;
          drawX = destX + visScaledW;
          drawY = destY;
        }

        outputPage.drawPage(embeddedPage, {
          x: drawX,
          y: drawY,
          width: uW,
          height: uH,
          ...(drawAngle !== 0 ? { rotate: degrees(drawAngle) } : {}),
        });

        if (addBorder) {
          outputPage.drawRectangle({
            x: destX,
            y: destY,
            width: visScaledW,
            height: visScaledH,
            borderColor: rgb(borderColor.r, borderColor.g, borderColor.b),
            borderWidth: 1,
          });
        }
      }
    }

    const newPdfBytes = await newDoc.save();
    downloadFile(
      new Blob([new Uint8Array(newPdfBytes)], { type: 'application/pdf' }),
      pageState.file.name
    );

    showAlert(
      'Success',
      'N-Up PDF created successfully!',
      'success',
      function () {
        resetState();
      }
    );
  } catch (e) {
    console.error(e);
    showAlert('Error', 'An error occurred while creating the N-Up PDF.');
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
  const addBorderCheckbox = document.getElementById('add-border');
  const borderColorWrapper = document.getElementById('border-color-wrapper');

  if (backBtn) {
    backBtn.addEventListener('click', function () {
      window.location.href = import.meta.env.BASE_URL;
    });
  }

  if (addBorderCheckbox && borderColorWrapper) {
    addBorderCheckbox.addEventListener('change', function () {
      borderColorWrapper.classList.toggle(
        'hidden',
        !(addBorderCheckbox as HTMLInputElement).checked
      );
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
    processBtn.addEventListener('click', nUpTool);
  }
});
