import { trHtml, trText } from '../i18n/i18n.js';
import { escapeHtml } from './helpers.js';
export type WasmPackage = 'pymupdf' | 'ghostscript' | 'cpdf';

interface WasmProviderConfig {
  pymupdf?: string;
  ghostscript?: string;
  cpdf?: string;
}

const STORAGE_KEY = 'bentopdf:wasm-providers';

const CDN_DEFAULTS: Record<WasmPackage, string> = {
  pymupdf: '',
  ghostscript: '',
  cpdf: '',
};

function getSameOriginBaseUrl(): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  if (typeof location !== 'undefined' && location.origin) {
    return `${location.origin}${base}`;
  }
  return base;
}

function envOrDefault(envVar: string | undefined, fallback: string): string {
  const trimmed = (envVar || '').trim();
  return trimmed || fallback;
}

const ENV_DEFAULTS: Record<WasmPackage, string> = {
  pymupdf: envOrDefault(import.meta.env.VITE_WASM_PYMUPDF_URL, ''),
  ghostscript: envOrDefault(import.meta.env.VITE_WASM_GS_URL, ''),
  cpdf: envOrDefault(
    import.meta.env.VITE_WASM_CPDF_URL,
    getSameOriginBaseUrl()
  ),
};

function hostnameOf(url: string): string | null {
  if (!url) return null;
  try {
    const base =
      typeof location !== 'undefined' && location.origin
        ? location.origin
        : 'http://localhost';
    return new URL(url, base).hostname;
  } catch {
    return null;
  }
}

function collectBuiltinTrustedHosts(): Set<string> {
  const hosts = new Set<string>();
  if (typeof location !== 'undefined' && location.hostname) {
    hosts.add(location.hostname);
  }
  for (const url of Object.values(CDN_DEFAULTS)) {
    const h = hostnameOf(url);
    if (h) hosts.add(h);
  }
  for (const url of Object.values(ENV_DEFAULTS)) {
    const h = hostnameOf(url);
    if (h) hosts.add(h);
  }
  return hosts;
}

const BUILTIN_TRUSTED_HOSTS = collectBuiltinTrustedHosts();

function isOutdatedCdnPin(packageName: WasmPackage, url: string): boolean {
  const current = CDN_DEFAULTS[packageName];
  if (!current) return false;
  const packageUrl = current.slice(0, current.lastIndexOf('@'));
  return (
    url !== current &&
    (url.startsWith(`${packageUrl}@`) || url.startsWith(`${packageUrl}/`))
  );
}

function withTrailingSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

class WasmProviderManager {
  private config: WasmProviderConfig;
  private validationCache: Map<WasmPackage, boolean> = new Map();
  private trustedHosts: Set<string> = new Set<string>(BUILTIN_TRUSTED_HOSTS);

  constructor() {
    this.config = this.loadConfig();
  }

  private isTrustedUrl(url: string): boolean {
    const host = hostnameOf(url);
    return !!host && this.trustedHosts.has(host);
  }

  private loadConfig(): WasmProviderConfig {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return {};
      const parsed = JSON.parse(stored) as WasmProviderConfig;
      const safe: WasmProviderConfig = {};
      let dropped = false;
      for (const key of ['pymupdf', 'ghostscript', 'cpdf'] as WasmPackage[]) {
        const url = parsed[key];
        if (typeof url !== 'string') continue;
        if (isOutdatedCdnPin(key, url)) {
          dropped = true;
          console.warn(
            `[WasmProvider] Ignoring outdated stored URL for ${key}: ${url}. Using the current default instead.`
          );
        } else if (this.isTrustedUrl(url)) {
          safe[key] = url;
        } else {
          dropped = true;
          console.warn(
            `[WasmProvider] Ignoring untrusted stored URL for ${key}: ${url}. ` +
              'Reconfigure via Advanced Settings to re-enable.'
          );
        }
      }
      if (dropped) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
        } catch (e) {
          console.error(
            '[WasmProvider] Failed to scrub untrusted config from localStorage:',
            e
          );
        }
      }
      return safe;
    } catch (e) {
      console.warn(
        '[WasmProvider] Failed to load config from localStorage:',
        e
      );
    }
    return {};
  }

  private getEnvDefault(packageName: WasmPackage): string | undefined {
    const val = ENV_DEFAULTS[packageName];
    if (!val) return undefined;
    if (val.startsWith('/') && typeof location !== 'undefined' && location.origin) {
      return withTrailingSlash(`${location.origin}${val}`);
    }
    return withTrailingSlash(val);
  }

  private saveConfig(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
    } catch (e) {
      console.error('[WasmProvider] Failed to save config to localStorage:', e);
    }
  }

  getUrl(packageName: WasmPackage): string | undefined {
    const stored = this.config[packageName];
    if (stored) {
      if (this.isTrustedUrl(stored)) return stored;
      console.warn(
        `[WasmProvider] Refusing to use untrusted URL for ${packageName}; falling back to env default.`
      );
    }
    return this.getEnvDefault(packageName);
  }

  setUrl(packageName: WasmPackage, url: string): void {
    const normalizedUrl = withTrailingSlash(url);
    const host = hostnameOf(normalizedUrl);
    if (!host) {
      throw new Error(trText('Invalid URL'));
    }
    const envDefault = this.getEnvDefault(packageName);
    if (envDefault && normalizedUrl === withTrailingSlash(envDefault)) {
      this.removeUrl(packageName);
      return;
    }
    this.trustedHosts.add(host);
    this.config[packageName] = normalizedUrl;
    this.validationCache.delete(packageName);
    this.saveConfig();
  }

  removeUrl(packageName: WasmPackage): void {
    delete this.config[packageName];
    this.validationCache.delete(packageName);
    this.saveConfig();
  }

  isConfigured(packageName: WasmPackage): boolean {
    return !!(this.config[packageName] || this.getEnvDefault(packageName));
  }

  isUserConfigured(packageName: WasmPackage): boolean {
    return !!this.config[packageName];
  }

  hasEnvDefault(packageName: WasmPackage): boolean {
    return !!this.getEnvDefault(packageName);
  }

  hasAnyProvider(): boolean {
    return (
      Object.keys(this.config).length > 0 ||
      Object.values(ENV_DEFAULTS).some(Boolean)
    );
  }

  async validateUrl(
    packageName: WasmPackage,
    url?: string
  ): Promise<{ valid: boolean; error?: string }> {
    const testUrl = url || this.config[packageName];
    if (!testUrl) {
      return { valid: false, error: trText('No URL configured') };
    }

    try {
      const parsedUrl = new URL(testUrl);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return {
          valid: false,
          error: trText('URL must start with http:// or https://'),
        };
      }
    } catch {
      return {
        valid: false,
        error: trText(
          'Invalid URL format. Please enter a valid URL (e.g., https://example.com/wasm/)'
        ),
      };
    }

    const normalizedUrl = testUrl.endsWith('/') ? testUrl : `${testUrl}/`;

    try {
      const testFiles: Record<WasmPackage, string> = {
        pymupdf: 'dist/index.js',
        ghostscript: 'gs.js',
        cpdf: 'coherentpdf.browser.min.js',
      };

      const testFile = testFiles[packageName];
      const fullUrl = `${normalizedUrl}${testFile}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s

      const response = await fetch(fullUrl, {
        method: 'GET',
        mode: 'cors',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return {
          valid: false,
          error: trText(
            'Could not find {{testFile}} at the specified URL (HTTP {{status}}). Make sure the file exists.',
            { testFile, status: response.status }
          ),
        };
      }

      const reader = response.body?.getReader();
      if (reader) {
        try {
          await reader.read();
          reader.cancel();
        } catch {
          return {
            valid: false,
            error: trText(
              'File exists but could not be read. Check CORS configuration.'
            ),
          };
        }
      }

      const contentType = response.headers.get('content-type');
      if (
        contentType &&
        !contentType.includes('javascript') &&
        !contentType.includes('application/octet-stream') &&
        !contentType.includes('text/')
      ) {
        return {
          valid: false,
          error: trText(
            'The URL returned unexpected content type: {{contentType}}. Expected a JavaScript file.',
            { contentType }
          ),
        };
      }

      if (!url || url === this.config[packageName]) {
        this.validationCache.set(packageName, true);
      }

      return { valid: true };
    } catch (e: unknown) {
      const errorMessage =
        e instanceof Error ? e.message : trText('Unknown error');

      if (
        errorMessage.includes('Failed to fetch') ||
        errorMessage.includes('NetworkError')
      ) {
        return {
          valid: false,
          error: trText(
            'Network error: Could not connect to the URL. Check that the URL is correct and the server allows CORS requests.'
          ),
        };
      }

      return {
        valid: false,
        error: trText('Network error: {{error}}', { error: errorMessage }),
      };
    }
  }

  getAllProviders(): WasmProviderConfig {
    return {
      pymupdf: this.config.pymupdf || ENV_DEFAULTS.pymupdf,
      ghostscript: this.config.ghostscript || ENV_DEFAULTS.ghostscript,
      cpdf: this.config.cpdf || ENV_DEFAULTS.cpdf,
    };
  }

  clearAll(): void {
    this.config = {};
    this.validationCache.clear();
    this.trustedHosts = new Set<string>(BUILTIN_TRUSTED_HOSTS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('[WasmProvider] Failed to clear localStorage:', e);
    }
  }

  resetToDefaults(): void {
    this.clearAll();
  }

  getPackageDisplayName(packageName: WasmPackage): string {
    const names: Record<WasmPackage, string> = {
      pymupdf: trText('PyMuPDF (Document Processing)'),
      ghostscript: trText('Ghostscript (PDF/A Conversion)'),
      cpdf: trText('CoherentPDF (Bookmarks & Metadata)'),
    };
    return names[packageName];
  }

  getPackageFeatures(packageName: WasmPackage): string[] {
    const features: Record<WasmPackage, string[]> = {
      pymupdf: [
        trText('PDF to Text'),
        trText('PDF to Markdown'),
        trText('PDF to SVG'),
        trText('PDF to Images (High Quality)'),
        trText('PDF to DOCX'),
        trText('PDF to Excel/CSV'),
        trText('Extract Images'),
        trText('Extract Tables'),
        trText('EPUB/MOBI/FB2/XPS/CBZ to PDF'),
        trText('Deskew PDF'),
        trText('PDF Layers'),
      ],
      ghostscript: [trText('PDF/A Conversion'), trText('Font to Outline')],
      cpdf: [
        trText('Merge PDF'),
        trText('Alternate Merge'),
        trText('Split by Bookmarks'),
        trText('Table of Contents'),
        trText('PDF to JSON'),
        trText('JSON to PDF'),
        trText('Add/Edit/Extract Attachments'),
        trText('Edit Bookmarks'),
        trText('PDF Metadata'),
      ],
    };
    return features[packageName];
  }
}

export const WasmProvider = new WasmProviderManager();

export function showWasmRequiredDialog(
  packageName: WasmPackage,
  onConfigure?: () => void
): void {
  const displayName = WasmProvider.getPackageDisplayName(packageName);
  const features = WasmProvider.getPackageFeatures(packageName);

  // Create modal
  const overlay = document.createElement('div');
  overlay.className =
    'fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4';
  overlay.id = 'wasm-required-modal';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'wasm-modal-title');

  const modal = document.createElement('div');
  modal.className =
    'bg-[var(--ds-color-surface)] rounded-[var(--ds-rounded-lg)] max-w-md w-full shadow-2xl border border-[var(--ds-color-border)]';

  const safeDisplayName = escapeHtml(displayName);
  const safeFeatures = features
    .slice(0, 4)
    .map(
      (f) =>
        `<li class="flex items-center gap-2"><span class="text-[var(--ds-color-success)]">✓</span> ${escapeHtml(f)}</li>`
    )
    .join('');

  modal.innerHTML = `
    <div class="p-6">
      <div class="flex items-center gap-3 mb-4">
        <div class="w-12 h-12 rounded-full bg-[var(--ds-color-warning-bg)] flex items-center justify-center">
          <svg class="w-6 h-6 text-[var(--ds-color-warning)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
          </svg>
        </div>
        <div>
          <h2 id="wasm-modal-title" class="font-serif text-lg font-semibold text-[var(--ds-color-heading)]">${trHtml('Advanced Feature Required')}</h2>
          <p class="text-sm text-[var(--ds-color-secondary)]">${trHtml('External processing module needed')}</p>
        </div>
      </div>

      <p class="text-[var(--ds-color-on-surface)] mb-4">
        ${trHtml('This feature requires {{name}} to be configured.', { name: '\u0000' }).replace('\u0000', `<strong class="text-[var(--ds-color-heading)]">${safeDisplayName}</strong>`)}
      </p>

      <div class="bg-[var(--ds-color-surface-muted)] border border-[var(--ds-color-border)] rounded-[var(--ds-rounded-sm)] p-4 mb-4">
        <p class="text-sm text-[var(--ds-color-secondary)] mb-2">${trHtml('Features enabled by this module:')}</p>
        <ul class="text-sm text-[var(--ds-color-on-surface)] space-y-1">
          ${safeFeatures}
          ${features.length > 4 ? `<li class="text-[var(--ds-color-secondary)]">${trHtml('+ {{n}} more...', { n: features.length - 4 })}</li>` : ''}
        </ul>
      </div>

      <p class="text-xs text-[var(--ds-color-secondary)] mb-4">
        ${trHtml('This module is licensed under AGPL-3.0. By configuring it, you agree to its license terms.')}
      </p>
    </div>

    <div class="border-t border-[var(--ds-color-border)] p-4 flex gap-3">
      <button id="wasm-modal-cancel" type="button" class="flex-1 px-4 py-2.5 min-h-[44px] rounded-[var(--ds-rounded-sm)] bg-[var(--ds-color-surface)] border border-[var(--ds-color-border-strong)] text-[var(--ds-color-heading)] hover:bg-[var(--ds-color-surface-muted)] transition-colors font-medium">
        ${trHtml('Cancel')}
      </button>
      ${
        onConfigure
          ? `<button id="wasm-modal-configure" type="button" class="flex-1 px-4 py-2.5 min-h-[44px] rounded-[var(--ds-rounded-sm)] bg-[var(--ds-color-primary)] hover:bg-[var(--ds-color-primary-hover)] text-[var(--ds-color-on-primary)] transition-colors font-medium">${trHtml('Configure')}</button>`
          : ''
      }
    </div>
  `;

  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const cancelBtn = modal.querySelector('#wasm-modal-cancel');
  const configureBtn = modal.querySelector('#wasm-modal-configure');

  const closeModal = () => {
    overlay.remove();
  };

  cancelBtn?.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  configureBtn?.addEventListener('click', () => {
    closeModal();
    if (onConfigure) {
      onConfigure();
    }
  });
}

export function requireWasm(
  packageName: WasmPackage,
  onAvailable?: () => void
): boolean {
  if (WasmProvider.isConfigured(packageName)) {
    onAvailable?.();
    return true;
  }

  showWasmRequiredDialog(packageName);
  return false;
}
