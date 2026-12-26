import { stem } from './ranking.js';

/** `asked`: everyday things people say when this entry would help them, written ahead of time. Without them most spoken questions miss. */
export interface SpokenEntry { readonly title: string; readonly summary: string; readonly asked: readonly string[] }

const words = (text: string): string[] =>
  (text.toLowerCase().replace(/['’](?:s|t|m|re|ve|ll|d)\b/gu, '').match(/[\p{L}\p{N}]+/gu) ?? []).map(stem);

/**
 * Lists the entries whose words are closest to what someone said, best first (BM25). It never decides that an entry
 * answers the question: whoever reads the list must be able to say that none does.
 */
export function createClosestEntries<Entry extends SpokenEntry>(entries: readonly Entry[]) {
  const indexed = entries.map(entry => {
    const all = words([entry.title, entry.summary, ...entry.asked].join(' ')), counts = new Map<string, number>();
    for (const word of all) counts.set(word, (counts.get(word) ?? 0) + 1);
    return { entry, counts, length: all.length };
  });
  const usual = indexed.reduce((sum, item) => sum + item.length, 0) / Math.max(1, indexed.length);
  const holding = new Map<string, number>();
  for (const { counts } of indexed) for (const word of counts.keys()) holding.set(word, (holding.get(word) ?? 0) + 1);
  return (said: string, limit: number): Entry[] => {
    const asked = [...new Set(words(said))];
    return indexed.map(({ entry, counts, length }) => ({ entry, score: asked.reduce((sum, word) => {
      const count = counts.get(word) ?? 0, inEntries = holding.get(word) ?? 0;
      return count === 0 ? sum : sum + Math.log(1 + (indexed.length - inEntries + 0.5) / (inEntries + 0.5)) * count * 2.2 / (count + 1.2 * (0.25 + 0.75 * length / usual));
    }, 0) })).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, Math.max(0, limit)).map(item => item.entry);
  };
}
