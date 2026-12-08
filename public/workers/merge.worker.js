let cpdfLoaded = false;

function loadCpdf(cpdfUrl) {
  if (cpdfLoaded) return Promise.resolve();

  return new Promise((resolve, reject) => {
    if (typeof coherentpdf !== 'undefined') {
      cpdfLoaded = true;
      resolve();
      return;
    }

    try {
      self.importScripts(cpdfUrl);
      cpdfLoaded = true;
      resolve();
    } catch (error) {
      reject(new Error('Failed to load CoherentPDF: ' + error.message));
    }
  });
}

self.onmessage = async function (e) {
  const {
    command,
    files,
    jobs,
    cpdfUrl,
    retainPageLabels,
    removeDuplicateFonts,
  } = e.data;

  if (!cpdfUrl) {
    self.postMessage({
      status: 'error',
      message: 'CoherentPDF module URL not provided.',
    });
    return;
  }

  try {
    await loadCpdf(cpdfUrl);
  } catch (error) {
    self.postMessage({
      status: 'error',
      message: error.message,
    });
    return;
  }

  if (command === 'merge') {
    mergePDFs(
      files,
      jobs,
      retainPageLabels === true,
      removeDuplicateFonts === true
    );
  }
};

function mergePDFs(files, jobs, retainPageLabels, removeDuplicateFonts) {
  const loadedPdfs = {};
  let mergedPdf = null;
  try {
    const pdfsToMerge = [];
    const rangesToMerge = [];

    for (const file of files) {
      const uint8Array = new Uint8Array(file.data);
      const pdfDoc = coherentpdf.fromMemory(uint8Array, '');
      loadedPdfs[file.name] = pdfDoc;
    }

    for (const job of jobs) {
      const sourcePdf = loadedPdfs[job.fileName];
      if (!sourcePdf) continue;

      let range;
      if (job.rangeType === 'all') {
        range = coherentpdf.all(sourcePdf);
      } else if (job.rangeType === 'specific') {
        if (!coherentpdf.validatePagespec(job.rangeString)) {
          throw new Error('INVALID_PAGESPEC:' + job.rangeString);
        }
        try {
          range = coherentpdf.parsePagespec(sourcePdf, job.rangeString);
        } catch {
          throw new Error('INVALID_PAGESPEC:' + job.rangeString);
        }
      } else if (job.rangeType === 'single') {
        const pageNum = job.pageIndex + 1;
        range = coherentpdf.range(pageNum, pageNum);
      } else if (job.rangeType === 'range') {
        range = coherentpdf.range(job.startPage, job.endPage);
      }

      pdfsToMerge.push(sourcePdf);
      rangesToMerge.push(range);
    }

    if (pdfsToMerge.length === 0) {
      throw new Error('No valid files or pages to merge.');
    }

    mergedPdf = coherentpdf.mergeSame(
      pdfsToMerge,
      retainPageLabels,
      removeDuplicateFonts,
      rangesToMerge
    );

    const mergedPdfBytes = coherentpdf.toMemory(mergedPdf, false, true);
    const buffer = mergedPdfBytes.buffer;

    self.postMessage(
      {
        status: 'success',
        pdfBytes: buffer,
      },
      [buffer]
    );
  } catch (error) {
    self.postMessage({
      status: 'error',
      message: error.message || 'Unknown error during merge',
    });
  } finally {
    if (mergedPdf) {
      try {
        coherentpdf.deletePdf(mergedPdf);
      } catch {
        // Ignore cleanup errors
      }
    }
    Object.values(loadedPdfs).forEach((pdf) => {
      try {
        coherentpdf.deletePdf(pdf);
      } catch {
        // Ignore cleanup errors
      }
    });
  }
}
