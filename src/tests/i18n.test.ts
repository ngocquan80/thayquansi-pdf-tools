import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  changeLanguage,
  getLanguageFromUrl,
  LANGUAGE_CHOICE_KEY,
  rewriteLinks,
  supportedLanguages,
} from '@/js/i18n/i18n';

describe('getLanguageFromUrl', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, pathname: '/' },
      writable: true,
      configurable: true,
    });
    localStorage.clear();
    vi.stubEnv('BASE_URL', '/');
    vi.stubEnv('VITE_DEFAULT_LANGUAGE', 'vi');
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
    vi.unstubAllEnvs();
  });

  it('should return language from URL path when explicitly prefixed', () => {
    window.location.pathname = '/de/about';
    expect(getLanguageFromUrl()).toBe('de');
  });

  it('should prioritize URL path over localStorage', () => {
    window.location.pathname = '/fr/';
    localStorage.setItem(LANGUAGE_CHOICE_KEY, 'es');
    expect(getLanguageFromUrl()).toBe('fr');
  });

  it('should default to Vietnamese for unprefixed URLs ignoring stale localStorage', () => {
    window.location.pathname = '/merge-pdf.html';
    localStorage.setItem('i18nextLng', 'en');
    localStorage.setItem(LANGUAGE_CHOICE_KEY, 'en');
    expect(getLanguageFromUrl()).toBe('vi');
  });

  it('should match zh-TW from the URL', () => {
    window.location.pathname = '/zh-TW/merge-pdf';
    expect(getLanguageFromUrl()).toBe('zh-TW');
  });

  it('should match every supported language from the URL', () => {
    supportedLanguages.forEach((lang) => {
      window.location.pathname = `/${lang}/`;
      expect(getLanguageFromUrl()).toBe(lang);
      window.location.pathname = `/${lang}/merge-pdf`;
      expect(getLanguageFromUrl()).toBe(lang);
    });
  });
});

describe('changeLanguage', () => {
  const originalLocation = window.location;
  let reloadMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    reloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      value: {
        pathname: '/merge-pdf.html',
        search: '',
        hash: '',
        reload: reloadMock,
      },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
  });

  it('stores supported language choice and reloads', () => {
    changeLanguage('vi');
    expect(localStorage.getItem(LANGUAGE_CHOICE_KEY)).toBe('vi');
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });
});

describe('rewriteLinks', () => {
  it('leaves root-served Vietnamese links unmodified', () => {
    document.body.innerHTML =
      '<a href="/merge-pdf.html">merge</a>' +
      '<a href="/split-pdf.html">split</a>';

    rewriteLinks();

    const links = document.querySelectorAll('a');
    expect(links[0].getAttribute('href')).toBe('/merge-pdf.html');
    expect(links[1].getAttribute('href')).toBe('/split-pdf.html');
  });
});
