/* The two languages travel in the same HTML file, including when opened via file://. */
(() => {
  'use strict';
  const { createLocale, DEFAULT_LOCALE, normalizeLocale } = window.ClassroomLocale;
  const bundle = JSON.parse(document.getElementById('classroom-locales').textContent);
  const storageKey = 'cl-locale';
  const button = document.getElementById('languageToggle');
  function readLanguage() {
    const explicit = normalizeLocale(new URLSearchParams(location.search).get('lang'));
    if (explicit) return explicit;
    try { return normalizeLocale(localStorage.getItem(storageKey)) || DEFAULT_LOCALE; }
    catch { return DEFAULT_LOCALE; }
  }
  const locale = createLocale({ ...bundle, initial: readLanguage() });

  // Mark only static text nodes. Dynamic components redraw themselves from their own state.
  function translateShell() {
    document.documentElement.lang = locale.locale;
    document.title = locale.t('common.title');
    for (const attr of ['text', 'title', 'aria-label', 'placeholder', 'alt', 'data-expand', 'data-collapse']) {
      const key = attr === 'text' ? 'data-i18n' : 'data-i18n-' + attr;
      for (const el of document.querySelectorAll('[' + key + ']')) {
        const text = locale.t(el.getAttribute(key));
        if (attr === 'text') el.textContent = text;
        else el.setAttribute(attr, text);
      }
    }
    const label = button.querySelector('span');
    label.lang = locale.locale === 'en' ? 'zh-CN' : 'en';
    label.textContent = label.lang === 'en' ? 'EN' : '中文';
    button.removeAttribute('lang');
    button.title = locale.t('common.switch');
    button.setAttribute('aria-label', button.title);
  }

  function bindCatalog({ catalog, project }) {
    locale.bind({ catalog: { ...catalog, project } });
    for (const item of catalog.references) {
      const en = bundle.guideIds[item.id];
      if (!en) continue;
      const source = item.content.resourceId;
      Object.defineProperty(item.content, 'resourceId', {
        enumerable: true, get: () => locale.locale === 'en' ? en : source
      });
    }
  }

  function withLanguage(search) {
    const q = new URLSearchParams(search);
    q.set('lang', locale.locale);
    return '?' + q.toString();
  }
  function changeLanguage(lang) {
    const next = window.ClassroomLocale.requireLocale(lang);
    try { localStorage.setItem(storageKey, next); } catch { /* Private browsing */ }
    const q = new URLSearchParams(location.search);
    q.set('lang', next);
    try { history.replaceState(history.state, '', '?' + q.toString() + location.hash); }
    catch { /* Some file viewers do not allow history changes. */ }
    return locale.setLocale(next);
  }
  window.ClassroomI18n = Object.freeze(Object.assign(Object.create(locale), {
    bindCatalog, changeLanguage, withLanguage, readLanguage
  }));
  button.addEventListener('click', () => changeLanguage(locale.locale === 'en' ? 'zh-CN' : 'en'));
  locale.subscribe(translateShell);
  translateShell();
})();
