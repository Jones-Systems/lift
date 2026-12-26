import {escapeHtml, safeHref} from '../../shell.mjs';

export function ending({articles = []}) {
  const stories = articles.map(item => ({href: escapeHtml(safeHref(item.href)), title: escapeHtml(item.title), description: escapeHtml(item.description)}));
  return `<section class="sw-journal v-container" aria-labelledby="sw-journal-title">
      <header class="sw-section-head sw-section-head-row"><div><p class="sw-kicker">The Form journal</p><h2 id="sw-journal-title">Reading for the way back.</h2></div><a class="sw-link" href="/variations/second-wind/journal/">All articles</a></header>
      <div class="sw-articles">${stories.map(story => `<a class="sw-article" href="${story.href}"><h3>${story.title}</h3><p>${story.description}</p><span class="sw-return-more">Read the article</span></a>`).join('')}</div>
    </section>

    <section class="sw-closing" aria-labelledby="sw-closing-title"><div class="v-container"><h2 id="sw-closing-title">Begin again, at your own pace.</h2><p>No account is needed to look around. Real memberships are not open yet.</p><a class="v-button" href="#adapt">Try the 20-minute day</a></div></section>`;
}
