import { describe, it, expect, vi, beforeEach } from 'vitest';

const STORAGE_KEY = 'bentopdf:wasm-providers';

async function loadProvider(stored?: Record<string, string>) {
  localStorage.clear();
  if (stored) localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  vi.resetModules();
  return (await import('../js/utils/wasm-provider')).WasmProvider;
}

function storedConfig(): Record<string, string> {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('WasmProvider air-gapped local defaults', () => {
  it('defaults to local/disabled air-gapped URLs with zero jsDelivr URLs', async () => {
    const provider = await loadProvider();
    expect(provider.getUrl('pymupdf')).toBeUndefined();
    expect(provider.getUrl('ghostscript')).toBeUndefined();
    expect(provider.getUrl('cpdf')).toBe(`${window.location.origin}/`);
  });

  it('scrubs outdated CDN URLs saved in the browser and falls back to local defaults', async () => {
    const provider = await loadProvider({
      pymupdf: 'https://cdn.jsdelivr.net/npm/@bentopdf/pymupdf-wasm@0.11.14/',
      ghostscript:
        'https://cdn.jsdelivr.net/npm/@bentopdf/gs-wasm@0.1.0/assets/',
      cpdf: 'https://cdn.jsdelivr.net/npm/coherentpdf@2.5.4/dist/',
    });

    expect(provider.getUrl('pymupdf')).toBeUndefined();
    expect(provider.getUrl('ghostscript')).toBeUndefined();
    expect(provider.getUrl('cpdf')).toBe(`${window.location.origin}/`);
    expect(provider.isUserConfigured('pymupdf')).toBe(false);
    expect(storedConfig()).toEqual({});
  });

  it('scrubs unversioned CDN URLs saved by older releases', async () => {
    const provider = await loadProvider({
      ghostscript: 'https://cdn.jsdelivr.net/npm/@bentopdf/gs-wasm/assets/',
      cpdf: 'https://cdn.jsdelivr.net/npm/coherentpdf/dist/',
    });

    expect(provider.getUrl('ghostscript')).toBeUndefined();
    expect(provider.getUrl('cpdf')).toBe(`${window.location.origin}/`);
    expect(storedConfig()).toEqual({});
  });

  it('keeps a self-hosted URL the user explicitly configured', async () => {
    const provider = await loadProvider({
      pymupdf: 'http://localhost/wasm/pymupdf/',
    });

    expect(provider.getUrl('pymupdf')).toBe('http://localhost/wasm/pymupdf/');
    expect(storedConfig().pymupdf).toBe('http://localhost/wasm/pymupdf/');
  });
});
