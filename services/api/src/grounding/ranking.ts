import { fillerWords, subjectGroups, topicGroups, weakWords } from './vocabulary.js';

export interface RankedText { readonly title: string; readonly summary: string }
interface Token { readonly word: string; readonly stem: string }
interface Term { readonly concepts: readonly string[]; readonly kind: 'subject' | 'topic' | 'weak' }
interface Phrase { readonly stems: readonly string[]; readonly concept: string }

// Calibrated on a private evaluation set, including each question asked of a corpus without its target entry.
const summaryWeight = 0.7; // A title match counts fully; a summary-only match counts less.
const weakWeight = 0.4;
const minimumCoverage = 0.45; // Matched share of the question's topic weight; anything less abstains.
const relativeCutoff = 0.8; // Entries scoring below this share of the best one are dropped.
const unknownWordLimit = 2; // Words absent from the corpus count against an entry, but only up to this many.
const commonShare = 0.2; // A concept in more than this share of entries is too common to identify one.
const commonFloor = 3;

// Small suffix stripper: plurals, -ing, -ed, -ly and a final e. Applied alike to entries, questions and vocabulary.
export function stem(word: string): string {
  if (word === 'fasted') return 'fasting'; // Not eating, as opposed to moving fast.
  if (word.length < 3 || word === 'fasting' || !/^[a-z]+$/.test(word)) return word;
  let root = word;
  if (root.endsWith('ies') && root.length > 4) root = `${root.slice(0, -3)}y`;
  else if (/(?:ss|sh|ch|x|zz)es$/.test(root)) root = root.slice(0, -2);
  else if (/[^sui]s$/.test(root)) root = root.slice(0, -1);
  for (const suffix of ['ing', 'ed', 'ly']) {
    const base = root.slice(0, -suffix.length);
    if (!root.endsWith(suffix) || base.length < 3 || !/[aeiouy]/.test(base)) continue;
    root = /..([bdgkmnprt])\1$/.test(base) ? base.slice(0, -1) : base;
    break;
  }
  return root.length > 3 && root.endsWith('e') ? root.slice(0, -1) : root;
}

function tokenize(text: string): Token[] {
  const plain = text.toLowerCase().replace(/['’](?:s|t|m|re|ve|ll|d)\b/gu, '');
  return (plain.match(/[\p{L}\p{N}]+/gu) ?? []).map(word => ({ word, stem: stem(word) }));
}

const filler = new Set(fillerWords);
const weak = new Set(weakWords.map(stem));
const subjects = new Set<string>();
const singles = new Map<string, string[]>();
const phrases = new Map<string, Phrase[]>();
for (const [groups, isSubject] of [[subjectGroups, true], [topicGroups, false]] as const) {
  for (const group of groups) {
    const concept = `${isSubject ? 'subject' : 'topic'}:${group[0]}`;
    if (isSubject) subjects.add(concept);
    for (const member of group) {
      const stems = tokenize(member).map(token => token.stem);
      const first = stems[0]!;
      if (stems.length > 1) phrases.set(first, [...phrases.get(first) ?? [], { stems, concept }]);
      else if (!singles.get(first)?.includes(concept)) singles.set(first, [...singles.get(first) ?? [], concept]);
    }
  }
}
for (const list of phrases.values()) list.sort((a, b) => b.stems.length - a.stems.length);

// Filler inside a phrase is skipped, so "hold your breath" is "hold breath".
function phraseEnd(text: readonly Token[], start: number, stems: readonly string[]): number {
  let at = start;
  for (const expected of stems) {
    while (at > start && at < text.length && text[at]!.stem !== expected && filler.has(text[at]!.word)) at += 1;
    if (text[at]?.stem !== expected) return -1;
    at += 1;
  }
  return at;
}
function phraseAt(text: readonly Token[], start: number): { readonly concepts: readonly string[]; readonly end: number } | null {
  const concepts: string[] = [];
  let length = 0;
  let end = -1;
  for (const { stems, concept } of phrases.get(text[start]!.stem) ?? []) {
    if (stems.length < length) break;
    const stop = phraseEnd(text, start, stems);
    if (stop < 0) continue;
    length = stems.length;
    end = Math.max(end, stop);
    if (!concepts.includes(concept)) concepts.push(concept);
  }
  return concepts.length > 0 ? { concepts, end } : null;
}

function questionTerms(question: string): Term[] {
  const text = tokenize(question);
  const terms = new Map<string, Term>();
  const add = (concepts: readonly string[], isWeak: boolean): void => {
    const kind = concepts.every(concept => subjects.has(concept)) ? 'subject' : isWeak ? 'weak' : 'topic';
    terms.set(concepts.join('|'), { concepts, kind });
  };
  for (let at = 0; at < text.length;) {
    const phrase = phraseAt(text, at);
    const { word, stem: root } = text[at]!;
    if (phrase) add(phrase.concepts, false);
    else if (!filler.has(word)) add(singles.get(root) ?? [root], weak.has(root) || /^\p{N}+$/u.test(word));
    at = phrase ? phrase.end : at + 1;
  }
  return [...terms.values()];
}
function entryConcepts(value: string): Set<string> {
  const text = tokenize(value);
  const concepts = new Set<string>();
  for (const [at, token] of text.entries()) {
    for (const concept of phraseAt(text, at)?.concepts ?? []) concepts.add(concept);
    for (const concept of singles.get(token.stem) ?? [token.stem]) concepts.add(concept);
  }
  return concepts;
}

/**
 * Ranks entries for a natural-language question by the topics their title and summary share with it, best first.
 * Equal scores keep the given entry order. Returns nothing unless an entry mentions every subject the question
 * names, has a distinctive topic of the question in its title, and covers enough of the question.
 */
export function createQuestionRanker<Entry extends RankedText>(entries: readonly Entry[]) {
  const indexed = entries.map(entry => ({ entry, title: entryConcepts(entry.title), summary: entryConcepts(entry.summary) }));
  type Indexed = typeof indexed[number];
  const inTitle = (item: Indexed, term: Term): string[] => term.concepts.filter(concept => item.title.has(concept));
  const inSummary = (item: Indexed, term: Term): string[] => term.concepts.filter(concept => item.summary.has(concept));
  const commonLimit = Math.max(commonFloor, indexed.length * commonShare);
  const rarity = (count: number): number => Math.log(1 + (indexed.length - count + 0.5) / (count + 0.5));

  return (question: string, eligible: (entry: Entry) => boolean = () => true): Entry[] => {
    const terms = questionTerms(question).map(term => {
      const count = indexed.filter(item => inTitle(item, term).length > 0 || inSummary(item, term).length > 0).length;
      return { ...term, count, weight: rarity(count) * (term.kind === 'weak' ? weakWeight : 1) };
    });
    const topics = terms.filter(term => term.kind !== 'weak');
    const unknown = topics.filter(term => term.count === 0).length;
    const total = topics.reduce((sum, term) => term.count === 0 ? sum : sum + term.weight, 0)
      + Math.min(unknown, unknownWordLimit) * rarity(0);
    const matches = indexed.filter(item => eligible(item.entry)).flatMap(item => {
      let score = 0;
      let covered = 0;
      let evidence = 0;
      let anchored = false;
      const seen = new Set<string>();
      for (const term of terms) {
        const title = inTitle(item, term);
        const hits = title.length > 0 ? title : inSummary(item, term);
        if (hits.length === 0) {
          if (term.kind === 'subject') return [];
          continue;
        }
        const value = term.weight * (title.length > 0 ? 1 : summaryWeight);
        score += value;
        if (term.kind === 'weak') continue;
        covered += value;
        anchored ||= title.length > 0 && term.count <= commonLimit;
        // One topic is thin evidence unless it is the subject; two words for the same concept are still one topic.
        if (hits.some(concept => !seen.has(concept))) evidence += term.kind === 'subject' ? 2 : 1;
        for (const concept of hits) seen.add(concept);
      }
      return anchored && evidence > 1 && covered / total >= minimumCoverage ? [{ entry: item.entry, score: Number(score.toFixed(6)) }] : [];
    }).sort((a, b) => b.score - a.score);
    return matches.filter(match => match.score >= relativeCutoff * matches[0]!.score).map(match => match.entry);
  };
}
