export type ScanWarningLevel = 'none' | 'partial' | 'full';

export interface PdfToMarkdownOptions {
  includeImages?: boolean;
  pageBreaks?: boolean;
}

export interface PdfToMarkdownProgress {
  phase: 'runtime' | 'packages' | 'init' | 'converting';
  percent: number;
  message: string;
}

export interface PdfToMarkdownResult {
  markdown: string;
  pageCount: number;
  textPages: number;
  imageOnlyPages: number;
  rawCharCount: number;
  scanWarning: ScanWarningLevel;
}

interface WorkerMessage {
  id: number;
  type: 'progress' | 'result' | 'warmed' | 'error';
  phase?: PdfToMarkdownProgress['phase'];
  percent?: number;
  message?: string;
  result?: PdfToMarkdownResult;
  error?: string;
}

interface PendingJob {
  resolve: (result: PdfToMarkdownResult) => void;
  reject: (reason: Error) => void;
  onProgress?: (progress: PdfToMarkdownProgress) => void;
}

let worker: Worker | null = null;
let engineReady = false;
let jobCounter = 0;
const pendingJobs = new Map<number, PendingJob>();

function getWorkerUrl(): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}workers/pymupdf-markdown.worker.js`;
}

function getAssetBaseUrl(): string {
  const configured = (import.meta.env.VITE_WASM_PYMUPDF_URL || '').trim();
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  const raw = configured || `${base}wasm/pymupdf/`;
  if (typeof location !== 'undefined' && location.origin) {
    const resolved = new URL(raw, location.origin).href;
    return resolved.endsWith('/') ? resolved : `${resolved}/`;
  }
  return raw.endsWith('/') ? raw : `${raw}/`;
}

function resetWorkerWithError(error: Error): void {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  engineReady = false;
  for (const job of pendingJobs.values()) {
    job.reject(error);
  }
  pendingJobs.clear();
}

function getOrCreateWorker(): Worker {
  if (worker) return worker;

  const instance = new Worker(getWorkerUrl(), { type: 'module' });

  instance.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    const job = pendingJobs.get(data.id);
    if (!job) return;

    if (data.type === 'progress') {
      job.onProgress?.({
        phase: data.phase ?? 'converting',
        percent: data.percent ?? 0,
        message: data.message ?? 'Đang xử lý...',
      });
      return;
    }

    if (data.type === 'result' && data.result) {
      engineReady = true;
      pendingJobs.delete(data.id);
      job.resolve(data.result);
      return;
    }

    if (data.type === 'error') {
      pendingJobs.delete(data.id);
      job.reject(
        new Error(data.error || 'Không thể chuyển đổi tệp PDF sang Markdown.')
      );
    }
  });

  instance.addEventListener('error', (event: ErrorEvent) => {
    const message =
      event.message ||
      'Bộ xử lý PyMuPDF WASM gặp sự cố khi khởi chạy trong trình duyệt.';
    resetWorkerWithError(new Error(message));
  });

  instance.addEventListener('messageerror', () => {
    resetWorkerWithError(
      new Error('Không thể nhận dữ liệu kết quả từ bộ xử lý cục bộ.')
    );
  });

  worker = instance;
  return instance;
}

export function isPyMuPdfMarkdownReady(): boolean {
  return engineReady;
}

export async function convertPdfToMarkdown(
  file: Blob,
  options: PdfToMarkdownOptions = {},
  onProgress?: (progress: PdfToMarkdownProgress) => void
): Promise<PdfToMarkdownResult> {
  const activeWorker = getOrCreateWorker();
  const id = ++jobCounter;
  const buffer = await file.arrayBuffer();

  return new Promise<PdfToMarkdownResult>((resolve, reject) => {
    pendingJobs.set(id, { resolve, reject, onProgress });
    activeWorker.postMessage(
      {
        id,
        type: 'convert',
        assetBaseUrl: getAssetBaseUrl(),
        buffer,
        options: {
          includeImages: Boolean(options.includeImages),
          pageBreaks: options.pageBreaks !== false,
        },
      },
      [buffer]
    );
  });
}

export function terminatePyMuPdfMarkdownWorker(): void {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  engineReady = false;
  pendingJobs.clear();
}
