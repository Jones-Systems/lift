import { indexArticles, kinds, slug, verifyArticle } from './schema.mjs';
import { escape, reader, topic } from './reader.mjs';

const endpoint = '/v1/library/articles';
const base = '/app/library/';

function pills(label, name, choices) {
  const buttons = choices.map(([key, title], i) =>
    `<button type="button" class="pill" data-filter="${name}" value="${key}" aria-pressed="false"${
      name === 'area' && i >= 5 ? ' data-extra' : ''}><span aria-hidden="true">✓</span>${escape(title)}</button>`);
  return `<fieldset><legend>${label}</legend><div>${buttons.join('')}
    ${name === 'area' && choices.length > 5 ? '<button type="button" data-more aria-expanded="false">More topics</button>' : ''}
    </div></fieldset>`;
}
export function catalogue(items, member = false) {
  const heading = '<h1 class="t-page">Library</h1>';
  if (!items.length) return `${heading}<div class="library-empty">
    <p class="t-lede">The first articles are still being checked.</p>
    <a class="btn" href="/app/exercises/">Browse exercises</a></div>`;
  const topics = [...new Set(items.map(a => a.area))].sort();
  return `<div class="library-head">${heading}<label>Search articles
    <input type="search" maxlength="200" placeholder="Search the library"></label></div>
    <div class="library-filters">
      ${pills('Topic', 'area', topics.map(key => [key, topic(key)]))}
      ${pills('Kind of source', 'kind', Object.entries(kinds))}
    </div>
    <div class="library-count"><p role="status">${count(items.length)}</p>
      <button type="button" data-clear>Clear filters</button></div>
    <p class="t-lede" data-none hidden>No articles match. Try another word or clear the filters.</p>
    <div class="library-results">${items.map((a, i) => {
      const figure = a.figures?.[0];
      const url = member ? base + '?article=' + a.slug : '/library/' + a.slug + '/';
      return `<article data-area="${a.area}" data-kinds="${a.kinds.join(' ')}" data-slug="${a.slug}" data-rank="${i}">
        <p class="library-meta">${escape(topic(a.area))}${a.minutes ? ` · ${a.minutes} min read` : ''}</p>
        <h2><a href="${url}">${escape(a.title)}</a></h2>
        <p>${escape(a.summary)}</p>
        ${figure ? `<img loading="lazy" src="/${figure.file}" alt="${escape(figure.label)}"/>` : ''}</article>`;
    }).join('')}</div>`;
}
function count(n) { return n + (n === 1 ? ' article' : ' articles'); }

export function bindLibrary(root, page = window, signal) {
  const url = new URL(page.location.href);
  const back = root.querySelector('[data-library-back]');
  if (back) {
    const link = new URL(back.href);
    for (const key of ['area', 'kind', 'q']) {
      if (url.searchParams.has(key)) link.searchParams.set(key, url.searchParams.get(key));
    }
    back.href = link.href;
    return;
  }
  const search = root.querySelector('input');
  if (!search) return;
  const buttons = [...root.querySelectorAll('[data-filter]')];
  const entries = [...root.querySelectorAll('[data-slug]')];
  const more = root.querySelector('[data-more]');
  const params = new URLSearchParams();
  for (const button of buttons) {
    const key = button.dataset.filter;
    if (url.searchParams.get(key) === button.value) params.set(key, button.value);
  }
  search.value = (url.searchParams.get('q') ?? '').slice(0, 200);
  function update() {
    const q = search.value.trim().toLowerCase();
    if (q) params.set('q', search.value);
    else params.delete('q');
    url.search = params.toString();
    page.history.replaceState(page.history.state, '', url);
    for (const button of buttons)
      button.setAttribute('aria-pressed', String(params.get(button.dataset.filter) === button.value));
    let matches = 0;
    for (const entry of entries) {
      const { area, kinds, slug } = entry.dataset;
      entry.hidden = Boolean((params.has('area') && params.get('area') !== area) ||
        (params.has('kind') && !kinds.split(' ').includes(params.get('kind'))) ||
        (q && !entry.textContent.toLowerCase().includes(q)));
      if (entry.hidden) continue;
      entry.dataset.rank = String(matches++);
      const link = entry.querySelector('a');
      const target = new URL(link.href);
      target.search = url.search;
      if (url.pathname.startsWith('/app/')) target.searchParams.set('article', slug);
      link.href = target.href;
    }
    root.querySelector('[role=status]').textContent = count(matches);
    root.querySelector('[data-none]').hidden = matches > 0;
  }
  for (const button of buttons) button.addEventListener('click', () => {
    const key = button.dataset.filter;
    if (params.get(key) === button.value) params.delete(key);
    else params.set(key, button.value);
    update();
  }, { signal });
  more?.addEventListener('click', () => {
    const expand = more.getAttribute('aria-expanded') !== 'true';
    more.setAttribute('aria-expanded', String(expand));
    more.textContent = expand ? 'Fewer topics' : 'More topics';
  }, { signal });
  root.querySelector('[data-clear]').addEventListener('click', () => {
    search.value = '';
    params.delete('area');
    params.delete('kind');
    update();
    search.focus();
  }, { signal });
  search.addEventListener('input', update, { signal });
  update();
}

export async function mountLibraryView(container, { api, signal, page = window }) {
  if (signal?.aborted) return;
  const key = new URL(page.location.href).searchParams.get('article');
  container.className = 'library';
  container.innerHTML = '<p role="status">Loading the library…</p>';
  try {
    let body;
    if (key !== null) {
      if (!slug(key)) throw new Error('Invalid article');
      const article = await verifyArticle(await api.get(endpoint + '/' + key, { signal }));
      if (article.slug !== key) throw new Error('Unexpected article');
      body = reader(article, base);
    } else {
      body = catalogue(indexArticles(await api.get(endpoint, { signal })), true);
    }
    if (signal?.aborted) return;
    container.innerHTML = body;
    bindLibrary(container, page, signal);
    if (key && /^#(?:sources|source-\d+)$/.test(page.location.hash))
      container.querySelector(page.location.hash)?.scrollIntoView();
  } catch (error) {
    if (signal?.aborted) return;
    const missing = error.status === 404;
    container.innerHTML = `<p role="alert">${missing ? 'This article is no longer available.' :
      'The library couldn’t load. Please try again.'}</p><a target="_self" href="${base}">${missing ? 'All articles' : 'Try again'}</a>`;
  }
}
