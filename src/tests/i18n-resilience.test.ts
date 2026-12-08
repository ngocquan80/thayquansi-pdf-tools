import { describe, it, expect, vi, beforeEach } from 'vitest';

const blockStorage = () => {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  });
};

const failLocaleFetches = () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('NetworkError')))
  );
};

describe('i18n resilience on hardened/offline browsers', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it('getLanguageFromUrl defaults to Vietnamese and does not throw when localStorage access is blocked', async () => {
    blockStorage();
    const { getLanguageFromUrl } = await import('../js/i18n/i18n');
    expect(() => getLanguageFromUrl()).not.toThrow();
    expect(getLanguageFromUrl()).toBe('vi');
  });

  it('initI18n succeeds immediately offline with blocked storage and failing locale fetches', async () => {
    blockStorage();
    failLocaleFetches();
    const start = Date.now();
    const { initI18n, t, trText } = await import('../js/i18n/i18n');
    await expect(initI18n()).resolves.toBeDefined();
    expect(Date.now() - start).toBeLessThan(1000);
    expect(t('simpleMode.title')).not.toBe('simpleMode.title');
    expect(trText('Delete page')).toBe('Xóa trang này');
  });

  it('t() serves bundled Vietnamese translations without network fetches', async () => {
    failLocaleFetches();
    const { initI18n, t } = await import('../js/i18n/i18n');
    await initI18n();
    expect(t('simpleMode.title')).toBe('Bộ Tiện Ích PDF 0đ cho Giáo viên');
    expect(t('tools:mergePdf.name')).toBe('Ghép PDF');
    expect(t('common.error')).toBe('Lỗi');
  });

  it('changeLanguage does not throw when storage is blocked', async () => {
    blockStorage();
    const { changeLanguage } = await import('../js/i18n/i18n');
    expect(() => changeLanguage('vi')).not.toThrow();
  });
});
