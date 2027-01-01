import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { API_BASE } from './client';

const kinds = ['guideline', 'review_of_trials', 'trial', 'observational_study', 'other'] as const;
type Kind = typeof kinds[number];
type Metadata = {
  schemaVersion: 1; slug: string; title: string; summary: string; area: string; contentHash: string;
};
export type LibraryBlock = { type: 'findings'; finding: string; study: string; who: string; limits: string }
  | { type: 'interactive'; fallback: string };
/** Reading details the website keeps beside an article. They are optional here, and are not part of its content hash. */
type Presentation = {
  form?: string; minutes?: number; updated?: string; answer?: string[]; clinicianReview?: string | null;
  sourceYears?: number[]; blocks?: LibraryBlock[];
};
export type LibrarySummary = Metadata & Presentation & { kinds: Kind[] };
export type LibraryIndex = { schemaVersion: 1; articles: LibrarySummary[] };
export type LibraryArticle = Metadata & Presentation & {
  sections: { heading: string; paragraphs: string[]; checklist?: string[] }[];
  sources: { kind: Kind; title: string; url: string; publisher?: string; accessed?: string; supports?: string }[];
};
export type LibraryFilters = { area?: string; kind?: Kind; q?: string };
type Cached<T> = { value: T; etag: string | null };
const reserved = new Set(('api v1 health library articles index manifest admin assets search new edit ' +
  'settings auth login logout account me constructor prototype').split(' '));
const segment = (v: unknown): v is string => typeof v === 'string' && v.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const validSlug = (v: unknown) => segment(v) && !reserved.has(v);
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max && /\S/.test(v);
const kind = (v: unknown) => kinds.some(k => k === v);
const digest = (value: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
function fields(v: unknown, allowed: string[]): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(key => allowed.includes(key));
}
function list(v: unknown, max: number, valid: (entry: unknown) => boolean) {
  return Array.isArray(v) && v.length > 0 && v.length <= max && v.every(valid);
}
function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid library response');
}
const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const integer = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const block = (v: unknown) => (fields(v, ['type', 'fallback']) && v.type === 'interactive' && text(v.fallback, 2400)) ||
  (fields(v, ['type', 'finding', 'study', 'who', 'limits']) && v.type === 'findings' &&
    [v.finding, v.study, v.who, v.limits].every(part => text(part, 800)));
// The website's limits for the same fields (apps/form-website/live/src/library.mjs).
const details: Record<keyof Presentation, (v: unknown) => boolean> = {
  form: v => text(v, 80), minutes: v => integer(v, 1, 999), updated: date, answer: v => list(v, 3, p => text(p, 2400)),
  clinicianReview: v => v === null || date(v), sourceYears: v => list(v, 32, year => integer(year, 1000, 9999)),
  blocks: v => list(v, 24, block),
};
const isDetail = (key: string): key is keyof Presentation => Object.hasOwn(details, key);
const detailsOf = (v: object): Presentation => Object.fromEntries(Object.entries(v).filter(([key]) => isDetail(key)));

function metadata(v: unknown, extra: string[]): v is Metadata & Record<string, unknown> {
  return fields(v, ['schemaVersion', 'slug', 'title', 'summary', 'area', 'contentHash', ...Object.keys(details), ...extra]) &&
    Object.entries(v).every(([key, value]) => !isDetail(key) || details[key](value)) &&
    v.schemaVersion === 1 && validSlug(v.slug) && segment(v.area) && text(v.title, 180) && text(v.summary, 600) &&
    typeof v.contentHash === 'string' && /^[a-f0-9]{64}$/.test(v.contentHash);
}
function parseIndex(value: unknown): LibraryIndex {
  check(fields(value, ['schemaVersion', 'articles']) && value.schemaVersion === 1 &&
    Array.isArray(value.articles) && value.articles.length <= 1000);
  const slugs = new Set<string>();
  for (const item of value.articles) {
    check(metadata(item, ['kinds']) && !slugs.has(item.slug) && Array.isArray(item.kinds) &&
      list(item.kinds, kinds.length, kind) && new Set(item.kinds).size === item.kinds.length);
    slugs.add(item.slug);
  }
  return value as LibraryIndex;
}
function source(v: unknown) {
  if (!fields(v, ['kind', 'title', 'url', 'publisher', 'accessed', 'supports']) || !kind(v.kind) ||
      !text(v.title, 240) || !text(v.url, 2048) || v.url !== v.url.trim()) return false;
  const url = new URL(v.url);
  return url.protocol === 'https:' && !url.username && !url.password &&
    (v.publisher === undefined || text(v.publisher, 160)) && (v.supports === undefined || text(v.supports, 800)) &&
    (v.accessed === undefined || date(v.accessed));
}
// Plain code order, so the hash does not depend on the phone's language.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') return '{' + Object.entries(value)
    .sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
  return JSON.stringify(value);
}
async function parseArticle(value: unknown, summary: LibrarySummary) {
  check(metadata(value, ['sections', 'sources']) && value.slug === summary.slug &&
    value.contentHash === summary.contentHash && value.title === summary.title &&
    value.summary === summary.summary && value.area === summary.area);
  check(list(value.sections, 24, s => fields(s, ['heading', 'paragraphs', 'checklist']) && text(s.heading, 160) &&
    list(s.paragraphs, 12, p => text(p, 2400)) &&
    (s.checklist === undefined || list(s.checklist, 12, p => text(p, 400)))) && list(value.sources, 32, source));
  const article = value as LibraryArticle;
  const content = Object.fromEntries(Object.entries(article).filter(([key]) => key !== 'contentHash' && !isDetail(key)));
  check([...new Set(article.sources.map(s => s.kind))].join() === summary.kinds.join() &&
    await digest(canonical(content)) === article.contentHash);
  return article;
}
/** The index is read each time, so its reading details are newer than a saved article's. */
function withDetails(article: LibraryArticle, summary: LibrarySummary): LibraryArticle {
  const whole = { ...article, ...detailsOf(summary) }, count = article.sources.length;
  check(!whole.sourceYears || whole.sourceYears.length === count);
  for (const [, refs] of JSON.stringify(whole).matchAll(/\[\[(s\d+(?:,s\d+)*)\]\]/g)) {
    check(refs!.split(',').every(ref => integer(Number(ref.slice(1)), 1, count)));
  }
  return whole;
}

async function read<T>(file: File, validate: (value: unknown) => T | Promise<T>): Promise<Cached<T> | undefined> {
  if (!file.exists) return;
  try {
    const record: unknown = JSON.parse(await file.text());
    check(fields(record, ['etag', 'value']) && (record.etag === null ||
      (typeof record.etag === 'string' && /^(?:W\/)?"[^"\r\n]{1,128}"$/.test(record.etag))));
    return { etag: record.etag, value: await validate(record.value) };
  } catch {
    file.delete();
    return;
  }
}
function save<T>(file: File, entry: Cached<T>) {
  if (!file.exists) file.create();
  file.write(JSON.stringify(entry));
}

// Multiple views may construct clients for the same disk cache. Order their
// commits so a late detail response cannot undo a withdrawal.
let pending = Promise.resolve();
function serial<T>(work: () => Promise<T>) {
  const result = pending.then(work);
  pending = result.then(() => undefined, () => undefined);
  return result;
}

export function createLibraryClient(base = API_BASE, request = fetch) {
  const endpoint = base.replace(/\/$/, '') + '/v1/library/articles';
  let prefix: Promise<string> | undefined;
  const cache = async (key: string) => new File(Paths.cache, `library-${await (prefix ??= digest(endpoint))}-${key}.json`);
  async function get<T>(path: string, cached: Cached<T> | undefined, parse: (data: unknown) => T | Promise<T>, onSaved?: () => void) {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (cached?.etag) headers['If-None-Match'] = cached.etag;
    let response: Response;
    try {
      response = await request(endpoint + path, { method: 'GET', headers, credentials: 'omit', cache: 'no-store' });
    } catch (error) {
      if (cached) { onSaved?.(); return cached; }
      throw error;
    }
    if (response.status === 304 && cached?.etag) return cached;
    if (response.status === 404 && path.startsWith('/')) return null;
    if (response.status !== 200) throw new Error('Library unavailable');
    return { value: await parse(await response.json()), etag: response.headers.get('etag') };
  }
  async function refresh(onSaved?: () => void) {
    const file = await cache('index');
    const old = await read(file, parseIndex);
    const next = await get('', old, parseIndex, onSaved);
    check(next);
    if (next !== old) {
      const approved = new Map(next.value.articles.map(a => [a.slug, a.contentHash]));
      save(file, next);
      for (const item of old?.value.articles ?? []) {
        if (approved.get(item.slug) !== item.contentHash) {
          const detail = await cache(item.slug);
          if (detail.exists) detail.delete();
        }
      }
    }
    return next.value;
  }
  // `onSaved` is called when Form could not be reached and the answer is the copy saved on this phone.
  return {
    list(filters: LibraryFilters = {}, onSaved?: () => void): Promise<LibraryIndex> {
      return serial(async () => {
        check(fields(filters, ['area', 'kind', 'q']) && (filters.area === undefined || segment(filters.area)) &&
          (filters.kind === undefined || kind(filters.kind)) &&
          (filters.q === undefined || (typeof filters.q === 'string' && filters.q.trim().length <= 200)));
        const index = await refresh(onSaved);
        const q = filters.q?.trim().toLowerCase();
        const articles = index.articles.filter(a => (!filters.area || a.area === filters.area) &&
          (!filters.kind || a.kinds.includes(filters.kind)));
        if (!q) return { schemaVersion: 1, articles };
        // The service searches the entire body. Offline, only downloaded sections are available.
        const query = new URLSearchParams({ q });
        if (filters.area) query.set('area', filters.area);
        if (filters.kind) query.set('kind', filters.kind);
        let response: Response;
        try {
          response = await request(endpoint + '?' + query, { method: 'GET', credentials: 'omit', cache: 'no-store' });
        } catch {
          onSaved?.();
          const matches = [];
          for (const a of articles) {
            const cached = await read(await cache(a.slug), v => parseArticle(v, a));
            const body = cached?.value.sections.flatMap(s => [s.heading, ...s.paragraphs, ...s.checklist ?? []]) ?? [];
            if ([a.title, a.summary, ...body].join(' ').toLowerCase().includes(q)) matches.push(a);
          }
          return { schemaVersion: 1, articles: matches };
        }
        check(response.status === 200);
        const result = parseIndex(await response.json());
        const allowed = new Map(articles.map(a => [a.slug, a.contentHash]));
        check(result.articles.every(a => allowed.get(a.slug) === a.contentHash));
        return result;
      });
    },
    article(slug: string, onSaved?: () => void): Promise<LibraryArticle | null> {
      return serial(async () => {
        check(validSlug(slug));
        const index = await refresh(onSaved);
        const summary = index.articles.find(a => a.slug === slug);
        if (!summary) return null;
        const file = await cache(slug);
        const parse = (v: unknown) => parseArticle(v, summary);
        const old = await read(file, parse);
        const next = await get('/' + slug, old, parse, onSaved);
        if (!next) {
          if (file.exists) file.delete();
          save(await cache('index'), { etag: null, value: { schemaVersion: 1,
            articles: index.articles.filter(a => a.slug !== slug) } });
          return null;
        }
        if (next !== old) save(file, next);
        return withDetails(next.value, summary);
      });
    },
  };
}
export type LibraryClient = ReturnType<typeof createLibraryClient>;
