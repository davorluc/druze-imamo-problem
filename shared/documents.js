export const stampParts = {
  Animal: ['Cat', 'Rabbit'],
  Object: ['Anchor', 'Key'],
  Stars: ['One star', 'Three stars'],
  Border: ['Circle', 'Square'],
  Sky: ['Sun', 'Moon'],
};

// One near-match per witness: omitting any single report leaves ambiguity.
export function makeVariants(parts, count) {
  const keys = Object.keys(parts).slice(0, count);
  const choices = keys.map(() => Math.random() < 0.5 ? 0 : 1);
  const variant = changes => Object.fromEntries(keys.map((key, i) =>
    [key, parts[key][changes.includes(i) ? 1 - choices[i] : choices[i]]]));
  const target = variant([]);
  const options = [target, ...keys.map((_, i) => variant([i]))];
  if (count === 2 || count === 4) options.push(variant([0, 1]));
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { target, options };
}

export function makeDocuments(count = 3) {
  const { target, options } = makeVariants(stampParts, count);
  const stamp = parts => Object.values(parts).join('-');
  return { target: stamp(target), options: options.map(stamp) };
}
