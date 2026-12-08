import { createIcons, icons } from '../utils/lucide-icons.js';
import { showAlert, showLoader, hideLoader } from '@/js/ui.js';
import { downloadFile, formatBytes } from '@/js/utils/helpers.js';
import {
  createDragHandle,
  enableFileListReorder,
  enableFileListSort,
  moveItem,
} from '@/js/utils/sortable-file-list.js';
import { PDFDocument, degrees } from 'pdf-lib';
import {
  getSelectedQuality,
  compressImageFile,
} from '@/js/utils/image-compress.js';
import {
  IMAGE_ACCEPT,
  IMAGE_FORMATS_LABEL,
  detectImageFormat,
  isValidImageFile,
  preprocessImageFile,
  readJpegExifOrientation,
} from '@/js/utils/image-input-utils.js';

import { trText, onPageReady } from '../i18n/i18n.js';

let files: File[] = [];

onPageReady(initializePage);

function initializePage() {
  createIcons({ icons });

  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  const dropZone = document.getElementById('drop-zone');
  const addMoreBtn = document.getElementById('add-more-btn');
  const clearFilesBtn = document.getElementById('clear-files-btn');
  const processBtn = document.getElementById('process-btn');
  const formatDisplay = document.getElementById('supported-formats');

  if (formatDisplay) {
    formatDisplay.textContent = IMAGE_FORMATS_LABEL;
  }

  if (fileInput) {
    fileInput.accept = IMAGE_ACCEPT;
    fileInput.addEventListener('change', handleFileUpload);
  }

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
      if (droppedFiles && droppedFiles.length > 0) {
        handleFiles(droppedFiles);
      }
    });

    fileInput?.addEventListener('click', () => {
      if (fileInput) fileInput.value = '';
    });
  }

  if (addMoreBtn) {
    addMoreBtn.addEventListener('click', () => {
      fileInput?.click();
    });
  }

  if (clearFilesBtn) {
    clearFilesBtn.addEventListener('click', () => {
      files = [];
      updateUI();
    });
  }

  if (processBtn) {
    processBtn.addEventListener('click', convertToPdf);
  }

  document.getElementById('back-to-tools')?.addEventListener('click', () => {
    window.location.href = import.meta.env.BASE_URL;
  });
}

function handleFileUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    handleFiles(input.files);
  }
}

function handleFiles(newFiles: FileList) {
  const incoming = Array.from(newFiles);
  const validFiles = incoming.filter(isValidImageFile);

  if (validFiles.length < incoming.length) {
    showAlert(
      'Invalid Files',
      trText(
        'Some files were skipped. Only {{formats}} images are supported.',
        { formats: IMAGE_FORMATS_LABEL }
      )
    );
  }

  if (validFiles.length > 0) {
    files = [...files, ...validFiles];
    updateUI();
  }
}

const resetState = () => {
  files = [];
  updateUI();
};

function updateUI() {
  const fileDisplayArea = document.getElementById('file-display-area');
  const fileControls = document.getElementById('file-controls');
  const optionsDiv = document.getElementById('jpg-to-pdf-options');

  if (!fileDisplayArea || !fileControls || !optionsDiv) return;

  fileDisplayArea.innerHTML = '';

  if (files.length > 0) {
    fileControls.classList.remove('hidden');
    optionsDiv.classList.remove('hidden');

    files.forEach((file, index) => {
      const fileDiv = document.createElement('div');
      fileDiv.className =
        'flex items-center justify-between bg-[var(--ds-color-surface-tint)] border border-[var(--ds-color-border)] p-3 rounded-[var(--ds-rounded-sm)] text-sm';

      const infoContainer = document.createElement('div');
      infoContainer.className = 'flex items-center gap-2 overflow-hidden';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'truncate font-semibold text-[var(--ds-color-heading)]';
      nameSpan.textContent = file.name;

      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'flex-shrink-0 text-[var(--ds-color-secondary)] text-xs tabular-nums';
      sizeSpan.textContent = trText('({{size}})', {
        size: formatBytes(file.size),
      });

      infoContainer.append(createDragHandle(), nameSpan, sizeSpan);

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
        files = files.filter((_, i) => i !== index);
        updateUI();
      };

      fileDiv.append(infoContainer, removeBtn);
      fileDisplayArea.appendChild(fileDiv);
    });
    enableFileListReorder(fileDisplayArea, (oldIndex, newIndex) => {
      files = moveItem(files, oldIndex, newIndex);
      updateUI();
    });
    enableFileListSort(fileControls, files, (sorted) => {
      files = sorted;
      updateUI();
    });
    createIcons({ icons });
  } else {
    fileControls.classList.add('hidden');
    optionsDiv.classList.add('hidden');
  }
}

async function rasterizeToPngBytes(file: File): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        canvas.width = 0;
        canvas.height = 0;
        reject(new Error(trText('Canvas context failed')));
        return;
      }
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob(async (blob) => {
        try {
          if (!blob) {
            reject(new Error(trText('Canvas toBlob failed')));
            return;
          }
          resolve(new Uint8Array(await blob.arrayBuffer()));
        } catch (err) {
          reject(err);
        } finally {
          canvas.width = 0;
          canvas.height = 0;
        }
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(trText('Failed to load image: {{name}}', { name: file.name }))
      );
    };
    img.src = url;
  });
}

async function imagesToPdfLocal(imageFiles: File[]): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  for (const file of imageFiles) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const format = detectImageFormat(bytes);

    let embedded;
    let exifOrientation = 1;
    if (format === 'jpeg') {
      exifOrientation = readJpegExifOrientation(bytes);
      embedded = await pdfDoc.embedJpg(bytes);
    } else if (format === 'png') {
      embedded = await pdfDoc.embedPng(bytes);
    } else if (format === 'webp' || format === 'bmp' || format === 'gif') {
      const pngBytes = await rasterizeToPngBytes(file);
      embedded = await pdfDoc.embedPng(pngBytes);
    } else {
      throw new Error(
        trText('Failed to load image: {{name}}', { name: file.name })
      );
    }

    const rawW = embedded.width;
    const rawH = embedded.height;
    const swapAxes = exifOrientation === 6 || exifOrientation === 8;
    const visRawW = swapAxes ? rawH : rawW;
    const visRawH = swapAxes ? rawW : rawH;

    const maxPagePts = 842; // A4 long edge in points for readable scaling
    const scale =
      visRawW > maxPagePts || visRawH > maxPagePts
        ? Math.min(maxPagePts / visRawW, maxPagePts / visRawH)
        : 1;
    const pageW = Math.max(1, visRawW * scale);
    const pageH = Math.max(1, visRawH * scale);
    const drawW = Math.max(1, rawW * scale);
    const drawH = Math.max(1, rawH * scale);

    const page = pdfDoc.addPage([pageW, pageH]);
    if (exifOrientation === 6) {
      page.drawImage(embedded, {
        x: 0,
        y: pageH,
        width: drawW,
        height: drawH,
        rotate: degrees(-90),
      });
    } else if (exifOrientation === 8) {
      page.drawImage(embedded, {
        x: pageW,
        y: 0,
        width: drawW,
        height: drawH,
        rotate: degrees(90),
      });
    } else if (exifOrientation === 3) {
      page.drawImage(embedded, {
        x: pageW,
        y: pageH,
        width: drawW,
        height: drawH,
        rotate: degrees(180),
      });
    } else {
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: pageW,
        height: pageH,
      });
    }
  }
  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes as unknown as BlobPart], {
    type: 'application/pdf',
  });
}

async function convertToPdf() {
  if (files.length === 0) {
    showAlert('No Files', 'Please select at least one image file.');
    return;
  }

  showLoader('Processing images...');

  try {
    const quality = getSelectedQuality();
    const processedFiles: File[] = [];
    for (const file of files) {
      try {
        // Avoid double canvas rasterization for WebP when compressImageFile will encode JPEG directly
        const source =
          quality === 'high' ? await preprocessImageFile(file) : file;
        const compressed = await compressImageFile(source, quality);
        processedFiles.push(compressed);
      } catch (error: unknown) {
        console.warn(error);
        throw error;
      }
    }

    showLoader('Converting images to PDF...');
    const pdfBlob = await imagesToPdfLocal(processedFiles);

    downloadFile(pdfBlob, 'images_to_pdf.pdf');

    showAlert('Success', 'PDF created successfully!', 'success', () => {
      resetState();
    });
  } catch (e: unknown) {
    console.error('[ImageToPDF]', e);
    showAlert(
      'Conversion Error',
      e instanceof Error ? e.message : 'Failed to convert images to PDF.'
    );
  } finally {
    hideLoader();
  }
}
