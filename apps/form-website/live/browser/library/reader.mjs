import { check, kinds } from './schema.mjs';

export const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const topic = area => area.replaceAll('-', ' ').replace(/^./, c => c.toUpperCase());

export function citations(value, count) {
  return escape(value).replace(/\[\[(s\d+(?:,s\d+)*)\]\]/g, (_, refs) => {
    const links = refs.split(',').map(ref => {
      const number = Number(ref.slice(1));
      check(number > 0 && number <= count);
      return `<a href="#source-${number}" aria-label="Source ${number}">${number}</a>`;
    });
    return `<sup>[${links.join(', ')}]</sup>`;
  });
}

// Future interactive renderers can enhance this fallback without changing the reading order.
function blockMarkup(block, cite) {
  if (block.type === 'interactive') return `<p class="library-example">${cite(block.fallback)}</p>`;
  check(block.type === 'findings');
  return `<dl>${[['Finding', block.finding], ['Kind of study', block.study], ['Who was studied', block.who],
    ['Limits', block.limits]].map(([label, value]) => `<dt>${label}</dt><dd>${cite(value)}</dd>`).join('')}</dl>`;
}

export function reader(article, back) {
  const { sources, sections, answer = [article.summary], blocks = [], figures = [] } = article;
  const cite = value => citations(value, sources.length);
  const paragraphs = values => values.map(value => `<p>${cite(value)}</p>`).join('');
  const review = article.clinicianReview === null ? 'This article has not had a clinician review.'
    : article.clinicianReview ? 'Clinician reviewed on ' + escape(article.clinicianReview) + '.'
    : 'Clinician review status is unavailable.';
  return `<article class="library-reader">
    <aside><a data-library-back target="_self" href="${escape(back)}">← All articles</a>
      <p>${escape(topic(article.area))}</p>
      ${article.minutes ? `<p>${escape(article.form)} · ${article.minutes} min read</p><p>Updated ${article.updated}</p>` : ''}
      <a href="#sources">Sources (${sources.length})</a></aside>
    <div class="library-copy">
      <h1 class="t-page">${escape(article.title)}</h1>
      <p class="library-meta">${review}</p>
      <div class="library-answer">${paragraphs(answer)}</div>
      ${sections.map(s => `<h2>${escape(s.heading)}</h2>${paragraphs(s.paragraphs)}
        ${s.checklist ? `<ul>${s.checklist.map(item => `<li>${cite(item)}</li>`).join('')}</ul>` : ''}`).join('')}
      ${article.body ?? ''}
      ${blocks.map(b => blockMarkup(b, cite)).join('')}
      ${figures.map(f => `<figure><img src="/${f.file}" alt="${escape(f.label)}"/></figure>`).join('')}
      <h2 id="sources">Sources</h2>
      <ol>${sources.map((s, i) => {
        const year = article.sourceYears?.[i] ?? (s.accessed ? 'Accessed ' + s.accessed.slice(0, 4) : 'Year unavailable');
        return `<li id="source-${i + 1}"><a href="${escape(new URL(s.url).href)}">${escape(s.title)}</a>
          <p class="library-meta">${year} · ${kinds[s.kind]}</p></li>`;
      }).join('')}</ol>
    </div></article>`;
}
