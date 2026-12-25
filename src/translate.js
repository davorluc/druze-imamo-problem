export const languages = { en: 'English', de: 'Deutsch', es: 'Español', bs: 'Bosanski' };

export function chooseLocale(saved, preferred = []) {
  if (Object.hasOwn(languages, saved)) return saved;
  return preferred.map(tag => tag.toLowerCase().split('-')[0]).find(tag => Object.hasOwn(languages, tag)) || 'en';
}

const slot = /\{(\w+)(?::(label|number))?\}/g;
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Socket snapshots carry canonical English. Match only anchored templates, leaving
// player names and codes uninterpreted; :label explicitly opts into translation.
export function makeTranslator(locale, ...catalogs) {
  const messages = Object.assign(Object.create(null), ...catalogs.map(c => c[locale]));
  const number = new Intl.NumberFormat(locale, { useGrouping: false });
  const templates = Object.keys(messages).flatMap(source => {
    const fields = [...source.matchAll(slot)];
    if (!fields.length) return [];
    let end = 0;
    let pattern = '^';
    let specificity = source.length;
    for (const field of fields) {
      pattern += escape(source.slice(end, field.index)) + (field[2] === 'number' ? '(\\d+(?:\\.\\d+)?)' : '(.+?)');
      end = field.index + field[0].length;
      specificity -= field[0].length;
    }
    pattern += escape(source.slice(end)) + '$';
    return [{ fields, specificity, regex: new RegExp(pattern, 'u'), translation: messages[source] }];
  }).sort((a, b) => b.specificity - a.specificity);

  function t(source, values, depth = 0) {
    if (typeof source !== 'string' || !source || depth > 3) return source;
    const fill = (text, fields) => text.replace(slot, (original, key, type) => {
      if (!Object.hasOwn(fields, key)) return original;
      const value = fields[key];
      if (type === 'label') return t(value, undefined, depth + 1);
      if (type === 'number' && locale !== 'en') return number.format(value);
      return value;
    });
    if (values) return fill(messages[source] ?? source, values);
    if (Object.hasOwn(messages, source)) return messages[source];
    for (const { regex, fields, translation } of templates) {
      const match = regex.exec(source);
      if (match) return fill(translation, Object.fromEntries(fields.map((f, i) => [f[1], match[i + 1]])));
    }
    return source;
  }
  return t;
}
