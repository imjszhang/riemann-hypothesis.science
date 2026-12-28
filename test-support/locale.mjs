import { fileURLToPath } from 'node:url';
import locale from '../presentation/i18n/locale.cjs';
import classroomContent from '../presentation/i18n/content.mjs';
import shelf from '../presentation/shelf.json' with { type: 'json' };
import { loadMessages, messageReferences } from '../presentation/adapters/localization.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
export const messages = await loadMessages(root);
export function classroomLocale(initial = 'zh-CN') {
  return locale.createLocale({ initial, messages, translations: classroomContent, shelf });
}

// Check the reader-facing copy used by a particular control or source section, not unrelated translations.
export function referencedCopy(source, lang = 'zh-CN') {
  return messageReferences(source).map(key => {
    if (!Object.hasOwn(messages[lang], key)) throw new Error('Unknown message: ' + key);
    const entry = messages[lang][key];
    return typeof entry === 'string' ? entry : [entry.one, entry.other].join('\n');
  }).join('\n');
}

export function withCopy(source, lang) {
  return source + '\n' + referencedCopy(source, lang);
}
