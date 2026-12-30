/* Serialization is shared by the two printable views. Untrusted text is
 * inserted with textContent. Only the classroom can supply styles or images. */
(() => {
  'use strict';
  function documentText({ el }, title, styles, draw) {
    const doc = document.implementation.createHTMLDocument(title);
    doc.documentElement.lang = window.ClassroomI18n.locale;
    const charset = doc.createElement('meta');
    charset.setAttribute('charset', 'utf-8');
    doc.head.prepend(charset);
    const guard = el(doc.head, 'meta');
    guard.httpEquiv = 'Content-Security-Policy';
    guard.content = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
    const view = el(doc.head, 'meta');
    view.name = 'viewport';
    view.content = 'width=device-width, initial-scale=1';
    el(doc.head, 'style', '', styles);
    draw(doc.body);
    return '<!doctype html>\n' + doc.documentElement.outerHTML + '\n';
  }
  window.ClassroomDocument = Object.freeze({ documentText });
})();
