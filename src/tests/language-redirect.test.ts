// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const source = fs.readFileSync(
  path.resolve(__dirname, '../js/language-redirect.js'),
  'utf-8'
);

function runRedirectScript(initialLang = 'en') {
  let redirect: string | null = null;
  const document = {
    documentElement: { lang: initialLang },
  };
  const window = {
    location: {
      pathname: '/',
      replace: (url: string) => {
        redirect = url;
      },
    },
  };
  new Function('document', 'window', source)(document, window);
  return { redirect, lang: document.documentElement.lang };
}

describe('language-redirect.js (Vietnamese-only root edition)', () => {
  it('never redirects and forces document lang="vi"', () => {
    const result = runRedirectScript('en');
    expect(result.redirect).toBeNull();
    expect(result.lang).toBe('vi');
  });

  it('does not throw when documentElement is absent', () => {
    expect(() =>
      new Function('document', 'window', source)({}, {})
    ).not.toThrow();
  });
});
