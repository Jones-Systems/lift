import type { Context, Env, Hono } from 'hono';
import { hash } from '../canonical.js';
import { DomainError } from '../errors.js';
import { filters, slug, type Article } from './loader.js';

function cached(c: Context, value: unknown, status: 200 | 404 = 200) {
  const body = JSON.stringify(value), etag = '"' + hash(body) + '"';
  c.header('ETag', etag);
  c.header('Cache-Control', 'public, max-age=300');
  const tags = c.req.header('if-none-match')?.split(',').map(tag => tag.trim().replace(/^W\//, ''));
  if (status === 200 && (tags?.includes(etag) || tags?.includes('*'))) return c.body(null, 304);
  return c.body(body, status, { 'Content-Type': 'application/json; charset=utf-8' });
}

export function mountLibraryRoutes<E extends Env>(app: Hono<E>, articles: readonly Article[]) {
  const bySlug = new Map(articles.map(article => [article.slug, article]));
  const index = articles.map(({ sections, sources, ...summary }) => ({
    summary: { ...summary, kinds: [...new Set(sources.map(source => source.kind))] },
    search: [summary.title, summary.summary, ...sections.flatMap(s => [s.heading, ...s.paragraphs, ...s.checklist ?? []])].join(' ').toLowerCase(),
  }));
  app.get('/v1/library/articles', c => {
    const query = filters.safeParse(c.req.query());
    if (!query.success || Object.values(c.req.queries()).some(values => values.length !== 1))
      throw new DomainError(422, 'invalid_request', 'Check the library filters.');
    const { area, kind, q } = query.data, term = q?.toLowerCase();
    const matches = index.filter(({ summary, search }) => (!area || summary.area === area) &&
      (!kind || summary.kinds.includes(kind)) && (!term || search.includes(term)));
    return cached(c, { schemaVersion: 1, articles: matches.map(match => match.summary) });
  });
  app.get('/v1/library/articles/:slug', c => {
    const key = slug.safeParse(c.req.param('slug'));
    const article = key.success && bySlug.get(key.data);
    return article ? cached(c, article) : cached(c, { error: { code: 'not_found', message: 'Article not found.' } }, 404);
  });
}
