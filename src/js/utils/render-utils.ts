import * as pdfjsLib from 'pdfjs-dist';
import './setup-pdf-worker.js';

import { trText } from '../i18n/i18n.js';

/**
 * Configuration for progressive rendering
 */
export interface RenderConfig {
  batchSize?: number;
  useLazyLoading?: boolean;
  lazyLoadMargin?: string;
  eagerLoadBatches?: number; // Number of batches to load ahead eagerly (default: 2)
  fileName?: string;
  scale?: number;
  onProgress?: (current: number, total: number) => void;
  onPageRendered?: (pageIndex: number, element: HTMLElement) => void;
  onBatchComplete?: () => void;
  shouldCancel?: () => boolean;
}

/**
 * Page rendering task
 */
interface PageTask {
  pageNumber: number;
  pdfjsDoc: pdfjsLib.PDFDocumentProxy;
  fileName?: string;
  container: HTMLElement;
  scale?: number;
  createWrapper: (
    canvas: HTMLCanvasElement,
    pageNumber: number,
    fileName?: string
  ) => HTMLElement;
  placeholderElement?: HTMLElement;
}

/**
 * Per-invocation lazy loading session so multiple files in the same container
 * never overwrite each other's observers or page-number maps.
 */
interface LazySession {
  observer: IntersectionObserver | null;
  pendingTasks: Map<HTMLElement, PageTask>;
  eagerLoadQueue: PageTask[];
  nextEagerIndex: number;
  generation: number;
}

const activeSessions = new Set<LazySession>();
let lastSession: LazySession | null = null;
let renderGeneration = 0;

/**
 * Creates a placeholder element for a page that will be lazy-loaded
 */
export function createPlaceholder(
  pageNumber: number,
  fileName?: string
): HTMLElement {
  const placeholder = document.createElement('div');
  placeholder.className =
    'page-thumbnail relative cursor-move flex flex-col items-center gap-1 p-2 border border-[var(--ds-color-border)] rounded-[var(--ds-rounded-md)] bg-[var(--ds-color-surface)] transition-colors';
  placeholder.dataset.pageNumber = pageNumber.toString();
  placeholder.dataset.pageIndex = (pageNumber - 1).toString();
  placeholder.dataset.originalPageIndex = (pageNumber - 1).toString();
  if (fileName) {
    placeholder.dataset.fileName = fileName;
  }
  placeholder.dataset.lazyLoad = 'true';

  // Create skeleton loader
  const skeletonContainer = document.createElement('div');
  skeletonContainer.className =
    'relative w-full h-36 bg-[var(--ds-color-surface-muted)] rounded-[var(--ds-rounded-sm)] animate-pulse flex items-center justify-center';

  const loadingText = document.createElement('span');
  loadingText.className = 'text-[var(--ds-color-secondary)] text-xs font-medium';
  loadingText.textContent = trText('Loading...');

  skeletonContainer.appendChild(loadingText);
  placeholder.appendChild(skeletonContainer);

  return placeholder;
}

/**
 * Renders a single page to canvas
 */
export async function renderPageToCanvas(
  pdfjsDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale: number = 1
): Promise<HTMLCanvasElement> {
  const page = await pdfjsDoc.getPage(pageNumber);
  try {
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    const context = canvas.getContext('2d');
    if (!context) {
      canvas.width = 0;
      canvas.height = 0;
      throw new Error(
        trText('Failed to get 2D context for page {{pageNumber}}', {
          pageNumber,
        })
      );
    }

    await page.render({
      canvasContext: context,
      canvas: canvas,
      viewport,
    }).promise;

    return canvas;
  } finally {
    try {
      page.cleanup();
    } catch {
      // Ignore cleanup errors on already-destroyed docs
    }
  }
}

/**
 * Renders a batch of pages
 */
async function renderPageBatch(
  tasks: PageTask[],
  onPageRendered?: (pageIndex: number, element: HTMLElement) => void
): Promise<void> {
  for (const task of tasks) {
    try {
      const canvas = await renderPageToCanvas(
        task.pdfjsDoc,
        task.pageNumber,
        task.scale || 0.5
      );

      const wrapper = task.createWrapper(
        canvas,
        task.pageNumber,
        task.fileName
      );

      // Free temporary canvas backing store if wrapper copied it (e.g. via toDataURL)
      if (!wrapper.contains(canvas)) {
        canvas.width = 0;
        canvas.height = 0;
      }

      let placeholder: Element | null = task.placeholderElement || null;
      if (!placeholder) {
        const fileFilter = task.fileName
          ? `[data-file-name="${CSS.escape(task.fileName)}"]`
          : '';
        placeholder = task.container.querySelector(
          `${fileFilter}[data-page-number="${task.pageNumber}"][data-lazy-load="true"]`
        );
      }

      if (placeholder && placeholder.parentNode) {
        const parent = placeholder.parentNode;
        parent.insertBefore(wrapper, placeholder);
        parent.removeChild(placeholder);
      } else if (task.placeholderElement) {
        // Placeholder was explicitly removed (e.g. user deleted the page before it rendered)
        continue;
      } else {
        const fileFilter = task.fileName
          ? `[data-file-name="${CSS.escape(task.fileName)}"]`
          : '';
        const existingRendered = task.container.querySelector(
          `${fileFilter}[data-page-number="${task.pageNumber}"]:not([data-lazy-load="true"])`
        );
        if (existingRendered) {
          continue;
        }

        task.container.appendChild(wrapper);
      }

      if (onPageRendered) {
        onPageRendered(task.pageNumber - 1, wrapper);
      }
    } catch (error) {
      console.error(`Error rendering page ${task.pageNumber}:`, error);
    }
  }
}

/**
 * Sets up Intersection Observer for lazy loading (scoped to a single session)
 */
function setupLazyRendering(
  container: HTMLElement,
  config: RenderConfig,
  session: LazySession
): IntersectionObserver {
  const options = {
    root: container.closest('.overflow-auto') || null,
    rootMargin: config.lazyLoadMargin || '200px',
    threshold: 0.01,
  };

  const observer = new IntersectionObserver((entries) => {
    if (session.generation !== renderGeneration || config.shouldCancel?.()) {
      observer.disconnect();
      return;
    }

    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const placeholder = entry.target as HTMLElement;
        const task = session.pendingTasks.get(placeholder);

        if (task) {
          // Immediately unobserve to prevent multiple triggers
          observer.unobserve(placeholder);
          session.pendingTasks.delete(placeholder);
          task.placeholderElement = placeholder;

          renderPageBatch([task], config.onPageRendered)
            .then(() => {
              if (session.generation !== renderGeneration) return;
              if (config.onBatchComplete) {
                config.onBatchComplete();
              }

              if (session.pendingTasks.size === 0 && session.observer) {
                session.observer.disconnect();
                session.observer = null;
                activeSessions.delete(session);
              }
            })
            .catch((error) => {
              console.error(
                `Error lazy loading page ${task.pageNumber}:`,
                error
              );
            });
        }
      }
    });
  }, options);

  session.observer = observer;
  activeSessions.add(session);
  lastSession = session;
  return observer;
}

/**
 * Request idle callback with fallback
 */
function requestIdleCallbackPolyfill(callback: () => void): void {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(callback);
  } else {
    setTimeout(callback, 16); // ~60fps
  }
}

/**
 * Main function to render pages progressively with optional lazy loading
 */
export async function renderPagesProgressively(
  pdfjsDoc: pdfjsLib.PDFDocumentProxy,
  container: HTMLElement,
  createWrapper: (
    canvas: HTMLCanvasElement,
    pageNumber: number,
    fileName?: string
  ) => HTMLElement,
  config: RenderConfig = {}
): Promise<void> {
  const {
    batchSize = 8,
    useLazyLoading = true,
    eagerLoadBatches = 2,
    fileName,
    scale,
    onProgress,
    onPageRendered,
    onBatchComplete,
  } = config;

  const totalPages = pdfjsDoc.numPages;
  const sessionGeneration = renderGeneration;

  const initialRenderCount = useLazyLoading
    ? Math.min(20, totalPages)
    : totalPages;

  const placeholders: HTMLElement[] = [];
  for (let i = 1; i <= totalPages; i++) {
    const placeholder = createPlaceholder(i, fileName);
    container.appendChild(placeholder);
    placeholders.push(placeholder);
  }

  const tasks: PageTask[] = [];
  const effectiveScale = scale ?? (useLazyLoading ? 0.5 : 1);

  // Create tasks for all pages with direct placeholder references
  for (let i = 1; i <= totalPages; i++) {
    tasks.push({
      pageNumber: i,
      pdfjsDoc,
      fileName,
      container,
      scale: effectiveScale,
      createWrapper,
      placeholderElement: placeholders[i - 1],
    });
  }

  const session: LazySession = {
    observer: null,
    pendingTasks: new Map(),
    eagerLoadQueue: [],
    nextEagerIndex: 0,
    generation: sessionGeneration,
  };

  // If lazy loading is enabled, set up observer for pages beyond initial render
  if (useLazyLoading && totalPages > initialRenderCount) {
    const observer = setupLazyRendering(container, config, session);

    for (let i = initialRenderCount + 1; i <= totalPages; i++) {
      const placeholder = placeholders[i - 1];
      const task = tasks[i - 1];
      session.pendingTasks.set(placeholder, task);
      observer.observe(placeholder);
    }

    const eagerStartIndex = initialRenderCount;
    const eagerEndIndex = Math.min(
      eagerStartIndex + eagerLoadBatches * batchSize,
      totalPages
    );
    session.eagerLoadQueue = tasks.slice(eagerStartIndex, eagerEndIndex);
    session.nextEagerIndex = 0;
  }

  // Render initial pages in batches
  const initialTasks = tasks.slice(0, initialRenderCount);

  for (let i = 0; i < initialTasks.length; i += batchSize) {
    if (sessionGeneration !== renderGeneration || config.shouldCancel?.()) {
      return;
    }

    const batch = initialTasks.slice(i, i + batchSize);

    await new Promise<void>((resolve, reject) => {
      requestIdleCallbackPolyfill(() => {
        if (sessionGeneration !== renderGeneration || config.shouldCancel?.()) {
          resolve();
          return;
        }
        renderPageBatch(batch, onPageRendered)
          .then(() => {
            if (onProgress) {
              onProgress(
                Math.min(i + batchSize, initialRenderCount),
                totalPages
              );
            }

            if (onBatchComplete) {
              onBatchComplete();
            }

            resolve();
          })
          .catch(reject);
      });
    });
  }

  // Start eager loading AFTER initial batch is complete
  if (
    sessionGeneration === renderGeneration &&
    useLazyLoading &&
    eagerLoadBatches > 0 &&
    totalPages > initialRenderCount
  ) {
    renderEagerBatch(session, config);
  }
}

/**
 * Manually observe a placeholder element (useful for dynamically created placeholders)
 */
export function observePlaceholder(
  placeholder: HTMLElement,
  task: PageTask
): void {
  if (!lastSession || !lastSession.observer) {
    console.warn('No active observer to register placeholder');
    return;
  }
  lastSession.pendingTasks.set(placeholder, task);
  lastSession.observer.observe(placeholder);
}

/**
 * Eagerly renders the next batch in the background
 */
function renderEagerBatch(session: LazySession, config: RenderConfig): void {
  const { eagerLoadBatches = 2, batchSize = 8 } = config;

  if (
    session.generation !== renderGeneration ||
    eagerLoadBatches <= 0 ||
    session.eagerLoadQueue.length === 0
  ) {
    return;
  }

  if (config.shouldCancel?.()) return;

  const { nextEagerIndex, eagerLoadQueue } = session;

  if (nextEagerIndex >= eagerLoadQueue.length) {
    return; // All eager batches rendered
  }

  const batchEnd = Math.min(nextEagerIndex + batchSize, eagerLoadQueue.length);
  const batch = eagerLoadQueue.slice(nextEagerIndex, batchEnd);

  requestIdleCallbackPolyfill(async () => {
    if (session.generation !== renderGeneration || config.shouldCancel?.()) {
      return;
    }

    const tasksToRender = batch.filter(
      (task) =>
        task.placeholderElement &&
        session.pendingTasks.has(task.placeholderElement)
    );

    tasksToRender.forEach((task) => {
      const placeholder = task.placeholderElement;
      if (placeholder && session.observer) {
        session.observer.unobserve(placeholder);
        session.pendingTasks.delete(placeholder);
      }
    });

    if (tasksToRender.length === 0) {
      session.nextEagerIndex = batchEnd;
      if (batchEnd < eagerLoadQueue.length) {
        renderEagerBatch(session, config);
      }
      return;
    }

    await renderPageBatch(tasksToRender, config.onPageRendered);

    if (session.generation !== renderGeneration) return;

    if (config.onBatchComplete) {
      config.onBatchComplete();
    }

    session.nextEagerIndex = batchEnd;

    if (batchEnd < eagerLoadQueue.length) {
      renderEagerBatch(session, config);
    } else if (session.pendingTasks.size === 0 && session.observer) {
      session.observer.disconnect();
      session.observer = null;
      activeSessions.delete(session);
    }
  });
}

/**
 * Cleanup function to disconnect all active observers
 */
export function cleanupLazyRendering(): void {
  renderGeneration++;
  for (const session of activeSessions) {
    if (session.observer) {
      session.observer.disconnect();
      session.observer = null;
    }
    session.pendingTasks.clear();
    session.eagerLoadQueue = [];
    session.nextEagerIndex = 0;
  }
  activeSessions.clear();
  lastSession = null;
}
