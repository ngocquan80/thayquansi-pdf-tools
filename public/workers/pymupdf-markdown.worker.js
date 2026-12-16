/**
 * Dedicated ES Module Web Worker for client-side PDF to Markdown conversion
 * using slim Pyodide + PyMuPDF + pymupdf4llm (~28.1 MiB, 100% same-origin).
 */

const SLIM_WHEELS = [
  'pymupdf-1.26.3-cp313-none-pyodide_2025_0_wasm32.whl',
  'pymupdf4llm-0.0.27-py3-none-any.whl',
];

const PYTHON_BOOTSTRAP = `
import pymupdf
import pymupdf4llm
import json

pymupdf.TOOLS.store_shrink(100)

def _convert_pdf_to_markdown(input_path, embed_images, page_breaks):
    doc = pymupdf.open(input_path)
    page_count = doc.page_count
    text_pages = 0
    image_only_pages = 0
    raw_char_count = 0

    for page in doc:
        txt = (page.get_text("text") or "").strip()
        non_ws = len("".join(txt.split()))
        raw_char_count += non_ws
        if non_ws >= 15:
            text_pages += 1
        elif len(page.get_images()) > 0:
            image_only_pages += 1

    # Repair corrupted xref tables in-place when possible (matches BentoPDF)
    try:
        repaired_bytes = doc.tobytes(garbage=4, deflate=True)
        doc.close()
        with open(input_path, "wb") as f:
            f.write(repaired_bytes)
    except Exception:
        try:
            doc.close()
        except Exception:
            pass

    if page_count == 0:
        return json.dumps({
            "markdown": "",
            "pageCount": 0,
            "textPages": 0,
            "imageOnlyPages": 0,
            "rawCharCount": 0,
            "scanWarning": "none",
        })

    md_result = pymupdf4llm.to_markdown(
        input_path,
        embed_images=bool(embed_images),
        page_chunks=bool(page_breaks),
    )

    if isinstance(md_result, list):
        parts = []
        for chunk in md_result:
            text = chunk.get("text", "") if isinstance(chunk, dict) else str(chunk)
            parts.append(text.strip())
        markdown_text = "\\n\\n---\\n\\n".join(parts).strip()
    else:
        markdown_text = (md_result or "").strip()

    if text_pages == 0 and raw_char_count < 20:
        scan_warning = "full"
    elif image_only_pages > 0 and text_pages < page_count:
        scan_warning = "partial"
    else:
        scan_warning = "none"

    pymupdf.TOOLS.store_shrink(100)

    return json.dumps({
        "markdown": markdown_text,
        "pageCount": page_count,
        "textPages": text_pages,
        "imageOnlyPages": image_only_pages,
        "rawCharCount": raw_char_count,
        "scanWarning": scan_warning,
    })
`;

let pyodideInstance = null;
let initPromise = null;
let docCounter = 0;

function normalizeBaseUrl(rawUrl) {
  const base = rawUrl || `${self.location.origin}/wasm/pymupdf/`;
  const resolved = new URL(base, self.location.origin).href;
  return resolved.endsWith('/') ? resolved : `${resolved}/`;
}

function postProgress(id, phase, percent, message) {
  self.postMessage({
    id,
    type: 'progress',
    phase,
    percent,
    message,
  });
}

async function ensurePyodide(assetBaseUrl, requestId) {
  if (pyodideInstance) {
    return pyodideInstance;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const base = normalizeBaseUrl(assetBaseUrl);

    postProgress(
      requestId,
      'runtime',
      15,
      'Đang tải bộ máy Pyodide WASM (~12 MB, chỉ tải lần đầu)...'
    );

    const pyodideModule = await import(`${base}pyodide.js`);
    if (typeof pyodideModule.loadPyodide !== 'function') {
      throw new Error('Không tìm thấy hàm loadPyodide trong gói WASM cục bộ.');
    }

    const pyodide = await pyodideModule.loadPyodide({
      indexURL: base,
    });

    postProgress(
      requestId,
      'packages',
      50,
      'Đang nạp lõi PyMuPDF (~16,5 MB, tự lưu đệm cho lần sau)...'
    );

    await pyodide.loadPackage(`${base}${SLIM_WHEELS[0]}`);

    postProgress(
      requestId,
      'packages',
      80,
      'Đang nạp mô-đun PyMuPDF4LLM...'
    );

    await pyodide.loadPackage(`${base}${SLIM_WHEELS[1]}`);

    postProgress(
      requestId,
      'init',
      88,
      'Đang khởi tạo bộ chuyển đổi PDF sang Markdown...'
    );

    pyodide.runPython(PYTHON_BOOTSTRAP);
    pyodideInstance = pyodide;
    return pyodide;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    pyodideInstance = null;
    throw err;
  }
}

self.addEventListener('message', async (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  const { id, type, assetBaseUrl, buffer, options } = data;

  if (type === 'warmup') {
    try {
      await ensurePyodide(assetBaseUrl, id);
      self.postMessage({ id, type: 'warmed' });
    } catch (error) {
      self.postMessage({
        id,
        type: 'error',
        error: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }

  if (type !== 'convert') return;

  const inputPath = `/md_input_${++docCounter}.pdf`;
  let pyodide = null;

  try {
    pyodide = await ensurePyodide(assetBaseUrl, id);

    postProgress(id, 'converting', 92, 'Đang phân tích cấu trúc và chuyển sang Markdown...');

    const bytes = new Uint8Array(buffer);
    pyodide.FS.writeFile(inputPath, bytes);

    const convertFn = pyodide.globals.get('_convert_pdf_to_markdown');
    let rawJson;
    try {
      rawJson = convertFn(
        inputPath,
        Boolean(options?.includeImages),
        options?.pageBreaks !== false
      );
    } finally {
      if (convertFn && typeof convertFn.destroy === 'function') {
        convertFn.destroy();
      }
    }

    const parsed = JSON.parse(String(rawJson));
    self.postMessage({
      id,
      type: 'result',
      result: parsed,
    });
  } catch (error) {
    self.postMessage({
      id,
      type: 'error',
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    if (pyodide) {
      try {
        pyodide.FS.unlink(inputPath);
      } catch {
        // Ignore missing temp file cleanup errors
      }
    }
  }
});
