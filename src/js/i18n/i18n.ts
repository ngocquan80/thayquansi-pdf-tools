import i18next from 'i18next';
import HttpBackend from 'i18next-http-backend';
import { setStoredItem } from '../utils/safe-storage.js';
import { fillPlaceholders } from './placeholders.js';
import enCommon from '../../../public/locales/en/common.json';
import enTools from '../../../public/locales/en/tools.json';
import viCommon from '../../../public/locales/vi/common.json';
import viTools from '../../../public/locales/vi/tools.json';
import viUi from '../../../public/locales/vi/ui.json';

export const LANGUAGE_CHOICE_KEY = 'bentopdf-language';

// Vietnamese-only slim UI edition (keeps supportedLanguages for upstream type compatibility)
export const uiLanguages = ['vi'] as const;
export const supportedLanguages = [
  'vi',
  'en',
  'ar',
  'be',
  'ru',
  'fr',
  'de',
  'es',
  'zh',
  'zh-TW',
  'tr',
  'id',
  'it',
  'pt',
  'pl',
  'nl',
  'da',
  'sv',
  'ko',
  'ja',
  'uk',
  'sk',
  'ca',
  'fa',
] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

export const languageNames: Record<SupportedLanguage, string> = {
  vi: 'Tiếng Việt',
  en: 'English',
  ar: 'العربية',
  be: 'Беларуская',
  ru: 'Русский',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  zh: '中文',
  'zh-TW': '繁體中文（台灣）',
  tr: 'Türkçe',
  id: 'Bahasa Indonesia',
  it: 'Italiano',
  pt: 'Português',
  pl: 'Polski',
  nl: 'Nederlands',
  da: 'Dansk',
  sv: 'Svenska',
  ko: '한국어',
  ja: '日本語',
  uk: 'Українська',
  sk: 'Slovenčina',
  ca: 'Català',
  fa: 'فارسی',
};

// Longest codes first so multi-part tags win over their prefix.
const LANGUAGE_PATTERN = [...supportedLanguages]
  .sort((a, b) => b.length - a.length)
  .join('|');

const URL_LANGUAGE_REGEX = new RegExp(`^/(${LANGUAGE_PATTERN})(?:/|$)`);

export const getLanguageFromUrl = (): SupportedLanguage => {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
  let path = window.location.pathname;

  if (basePath && basePath !== '/' && path.startsWith(basePath)) {
    path = path.slice(basePath.length) || '/';
  }

  if (!path.startsWith('/')) {
    path = '/' + path;
  }

  const langMatch = path.match(URL_LANGUAGE_REGEX);
  if (
    langMatch &&
    supportedLanguages.includes(langMatch[1] as SupportedLanguage)
  ) {
    return langMatch[1] as SupportedLanguage;
  }

  const envDefault = import.meta.env.VITE_DEFAULT_LANGUAGE;
  if (envDefault === 'vi' || envDefault === 'en') {
    return envDefault;
  }

  return 'vi';
};

let initPromise: Promise<typeof i18next> | null = null;

const runInit = async (): Promise<typeof i18next> => {
  const currentLang = getLanguageFromUrl();
  const isBundled = currentLang === 'vi' || currentLang === 'en';

  await i18next.use(HttpBackend).init({
    lng: currentLang,
    fallbackLng: 'en',
    supportedLngs: supportedLanguages as unknown as string[],
    ns: currentLang === 'en' ? ['common', 'tools'] : ['common', 'tools', 'ui'],
    defaultNS: 'common',
    preload: [currentLang],
    partialBundledLanguages: !isBundled,
    resources: {
      en: {
        common: enCommon,
        tools: enTools,
        ui: {},
      },
      vi: {
        common: viCommon,
        tools: viTools,
        ui: viUi,
      },
    },
    backend: {
      loadPath: `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}locales/{{lng}}/{{ns}}.json`,
    },
    interpolation: {
      escapeValue: false,
    },
  });

  if (!i18next.hasResourceBundle(currentLang, 'tools')) {
    try {
      await i18next.loadNamespaces('tools');
    } catch (error) {
      console.warn('[i18n] Could not load tool messages:', error);
    }
  }
  if (currentLang !== 'en' && !i18next.hasResourceBundle(currentLang, 'ui')) {
    try {
      await i18next.loadNamespaces('ui');
    } catch (error) {
      console.warn('[i18n] Could not load interface messages:', error);
    }
  }

  return i18next;
};

export const initI18n = (): Promise<typeof i18next> => {
  initPromise ??= runInit();
  return initPromise;
};

const domReady = (): Promise<void> =>
  document.readyState === 'loading'
    ? new Promise((resolve) =>
        document.addEventListener('DOMContentLoaded', () => resolve(), {
          once: true,
        })
      )
    : Promise.resolve();

const I18N_READY_TIMEOUT_MS = 5000;

export const onPageReady = (callback: () => void | Promise<void>): void => {
  const i18nReady = Promise.race([
    initI18n().then(
      (): void => undefined,
      (): void => undefined
    ),
    new Promise<void>((resolve) => setTimeout(resolve, I18N_READY_TIMEOUT_MS)),
  ]);
  const holdDrop = (event: DragEvent) => event.preventDefault();
  window.addEventListener('dragover', holdDrop);
  window.addEventListener('drop', holdDrop);
  void Promise.all([domReady(), i18nReady]).then(() => {
    window.removeEventListener('dragover', holdDrop);
    window.removeEventListener('drop', holdDrop);
    return callback();
  });
};

export const t = (key: string, options?: Record<string, unknown>): string => {
  return i18next.t(key, options);
};

export const hasKey = (key: string): boolean => i18next.exists(key);

export const trText = (
  text: string,
  params?: Record<string, string | number>
): string => {
  const language = i18next.language;
  let template = text;
  if (i18next.isInitialized && language && language !== 'en') {
    const translated = i18next.getResource(language, 'ui', text, {
      keySeparator: false,
    });
    if (typeof translated === 'string' && translated) template = translated;
  }
  return fillPlaceholders(template, params);
};

const escapeForHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const trHtml = (
  text: string,
  params?: Record<string, string | number>
): string => escapeForHtml(trText(text, params));

export const changeLanguage = (lang: SupportedLanguage): void => {
  if (!supportedLanguages.includes(lang)) return;
  setStoredItem(LANGUAGE_CHOICE_KEY, lang);
  window.location.reload();
};

// Apply translations to all elements with data-i18n attribute
export const applyTranslations = (): void => {
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const key = element.getAttribute('data-i18n');
    if (key) {
      const translation = t(key);
      if (translation && translation !== key) {
        element.textContent = translation;
      }
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    const key = element.getAttribute('data-i18n-placeholder');
    if (key && element instanceof HTMLInputElement) {
      const translation = t(key);
      if (translation && translation !== key) {
        element.placeholder = translation;
      }
    }
  });

  document.querySelectorAll('[data-i18n-title]').forEach((element) => {
    const key = element.getAttribute('data-i18n-title');
    if (key) {
      const translation = t(key);
      if (translation && translation !== key) {
        (element as HTMLElement).title = translation;
      }
    }
  });

  document.documentElement.lang = i18next.language;
  document.documentElement.dir = ['ar', 'fa'].includes(i18next.language)
    ? 'rtl'
    : 'ltr';
};

export const rewriteLinks = (): void => {
  // Vietnamese is served natively at root paths without /vi/ URL prefixes.
  return;
};

export default i18next;
