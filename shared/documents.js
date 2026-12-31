export function makeDocuments() {
  const options = ['loop-1', 'loop-3', 'fork-1', 'fork-3'];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { target: options[Math.floor(Math.random() * options.length)], options };
}
