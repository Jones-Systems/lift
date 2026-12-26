import { escapeHtml as e } from '../../src/shell.mjs';
import { page, scene } from './public-pages.mjs';
export const topics = {
  start: ['Getting started', ['strength-beginners', 'joint-aware-movement']],
  week: ['Your week', ['everyday-longevity', 'weight-management', 'recovery-consistency']],
  return: ['Returning', ['after-physical-therapy', 'return-after-illness']],
};
const topicOf = (a) => Object.values(topics).find(([, ids]) => ids.includes(a.siteId))?.[0] ?? 'Journal';
const minutes = (a) =>
  Math.max(
    1,
    Math.round(
      [a.summary, ...a.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.checklist ?? [])])]
        .join(' ')
        .split(/\s+/).length / 220,
    ),
  );
const day = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

const about = (a) => `${topicOf(a)} · ${minutes(a)} min read`;
const key = (name) => name.toLowerCase().replaceAll(' ', '-');
const entry = (a) =>
  `<article class="entry" data-topic="${key(topicOf(a))}">${scene(a.siteId)}<div class="stack stack--tight"><p class="t-meta">${about(a)}</p><h3 class="t-card"><a href="/blog/${a.slug}/">${e(a.title)}</a></h3><p class="t-meta">${e(a.summary)}</p></div></article>`;
export const blog = (articles, lead = articles[0]) =>
  !lead
    ? page('Journal', '<h1>No articles yet</h1>')
    : page(
        'The Form Journal',
        `<div class="wrap"><header class="journal-top"><div class="stack"><h1 class="t-page">The Form Journal</h1><p class="t-lede">Practical planning guides with their sources and limits in plain sight.</p><a href="/blog/compose/">Write an article</a></div>
<div class="stack stack--tight"><fieldset class="topics" hidden><legend class="sr">Filter by topic</legend>${[['all', 'All', articles.length], ...Object.values(topics).map(([n, ids]) => [n, n, articles.filter((a) => ids.includes(a.siteId)).length])].map(([v, n, c], i) => `<button class="chip" type="button" value="${key(v)}" aria-pressed="${i === 0}">${n} <span>${c}</span></button>`).join('')}</fieldset><p class="sr" role="status" data-found></p></div></header>
<article class="lead" data-topic="${key(topicOf(lead))}">${scene(lead.siteId)}<div class="stack"><p class="t-meta">${about(lead)}</p><h2 class="t-section"><a href="/blog/${lead.slug}/">${e(lead.title)}</a></h2><p>${e(lead.summary)}</p><p class="t-meta">Reviewed ${day(lead.lifecycle.review.date)}</p></div></article>
<div class="entries">${articles
          .filter((a) => a !== lead)
          .map(entry)
          .join('')}</div>
</div>`,
        { active: 'blog' },
      );
export const reader = (a, articles) => {
  return page(
    a.title,
    `<div class="wrap reader"><header class="reader-head"><p class="t-meta"><a href="/blog/">Journal</a> · ${about(a)}</p><h1 class="t-page">${e(a.title)}</h1><p class="t-lede">${e(a.summary)}</p></header><div class="reader-art">${scene(a.siteId)}</div>
<nav class="contents" aria-label="In this article">${a.sections.map((s, i) => `<a href="#section-${i}"${i === 0 ? ' aria-current="true"' : ''}>${e(s.heading)}</a>`).join('')}</nav>
<article class="prose"><div class="byline t-meta"><span>By ${e(a.author)}</span><span>Reviewed ${day(a.lifecycle.review.date)}. ${a.lifecycle.review.scope === 'source-author-editorial' ? 'Source-author editorial review; not independent or clinical review.' : e(a.lifecycle.review.scope)}</span></div>
${a.sections.map((s, i) => `<h2 id="section-${i}">${e(s.heading)}</h2>${s.paragraphs.map((p) => `<p>${e(p)}</p>`).join('')}${s.checklist ? `<div class="takeaway"><h3 class="t-small">Training takeaway</h3><ul class="list">${s.checklist.map((c) => `<li><label><input type="checkbox"><span>${e(c)}</span></label></li>`).join('')}</ul><div><button class="btn btn--compact btn--quiet" type="button">Print this list</button></div></div>` : ''}`).join('')}
<h2 id="sources">Sources and scope</h2><ol>${a.sources.map((s) => `<li><a href="${e(s.url)}">${e(s.title)}</a>, ${e(s.publisher)}. Checked ${day(s.accessed)}.<br><span class="t-meta">${e(s.supports)}</span></li>`).join('')}</ol><h2>Related articles</h2>${articles
      .filter((other) => other !== a)
      .sort((x, y) => Number(topicOf(y) === topicOf(a)) - Number(topicOf(x) === topicOf(a)))
      .slice(0, 2)
      .map(entry)
      .join('')}</article></div>`,
    { active: 'blog', head: '<div class="progress" aria-hidden="true"></div>' },
  );
};

const field = (name, label, max, area = false) => `<label class="field">${label}
${area ? `<textarea class="input" name="${name}" rows="4" maxlength="${max}"></textarea>` : `<input class="input" name="${name}" maxlength="${max}">`}</label>`;
export const composer = () =>
  page(
    'Write an article',
    `
<div class="compose-bar"><div class="wrap"><div class="grow"><h1 class="t-card">Write an article</h1><p id="saved" role="status">Draft · only in this tab</p></div>
<div class="tabs"><button data-pane="write" aria-pressed="true">Write</button><button data-pane="preview" aria-pressed="false">Preview</button></div>
<button class="btn btn--quiet" id="save">Save in this browser</button><button class="btn" id="download" aria-describedby="checks">Download draft</button></div></div>
<div class="wrap"><ol class="path"><li aria-current="step">Draft here</li><li>Editorial review</li><li>Separate approval</li><li>Release</li></ol>
<div class="compose"><form method="post" class="stack pane-write" id="draft">
<section class="block"><h2 class="t-card">Basics</h2>
${field('title', 'Title', 180)}${field('slug', 'Slug · lowercase words separated by hyphens', 80)}
${field('summary', 'Summary', 600, true)}${field('author', 'Author', 160)}
<label class="field">Collection<select class="input" name="siteId">${Object.values(topics)
      .flatMap(([, ids]) => ids.map((id) => `<option>${id}</option>`))
      .join('')}</select></label></section>
<div class="stack" id="sections"></div><button class="btn btn--quiet" type="button" data-add="sections">Add section</button>
<div class="stack" id="sources"></div><button class="btn btn--quiet" type="button" data-add="sources">Add source</button>
<fieldset class="block"><legend>Publication rights</legend>
<label><input type="radio" name="rights" value="pending" checked> Not sure yet</label>
<label><input type="radio" name="rights" value="original"> I wrote this</label>
<label><input type="radio" name="rights" value="permission-confirmed"> I have permission</label>
${field('statement', 'Permission note (required for third-party work)', 1200)}</fieldset></form>
<div class="stack pane-preview"><section class="block"><h2 class="t-card">Checks</h2><p id="checks" role="status"></p>
<p>Downloads are drafts. Committing a draft to a public repository makes it public.</p></section>
<section class="panel stack"><h2 class="t-meta">Live preview</h2><div class="prose" id="preview"></div></section></div></div></div>
<template id="sections-template"><section class="block"><h2 class="t-card">Section</h2>
${field('heading', 'Heading', 160)}${field('paragraphs', 'Text · one paragraph per line', 19208, true)}${field('checklist', 'Optional checklist · one item per line', 4812, true)}
<button class="btn btn--quiet" type="button">Remove section</button></section></template>
<template id="sources-template"><section class="block"><h2 class="t-card">Source</h2>
${field('sourceTitle', 'Source title', 240)}${field('publisher', 'Publisher', 160)}${field('url', 'Source URL · https', 2048)}
${field('supports', 'What does this source support?', 800, true)}
<label class="field">Date checked<input class="input" type="date" name="accessed"></label>
<button class="btn btn--quiet" type="button">Remove source</button></section></template>`,
    { script: 'blog-composer', foot: false },
  );
