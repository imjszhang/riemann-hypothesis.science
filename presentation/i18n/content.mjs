// Node entry points use the same editions as the embedded reader.
import en from './en/content.json' with { type: 'json' };
import zh from './zh-CN/content.json' with { type: 'json' };
import narration from './narration.json' with { type: 'json' };

export default { en, 'zh-CN': zh, narration };
