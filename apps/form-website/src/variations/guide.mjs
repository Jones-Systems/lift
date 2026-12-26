import {variationPage} from '../variation-kit.mjs';
import {pen} from '../../public/variant-guide-pen.mjs';
import {strip} from './guide-strip.mjs';
import {demo} from './guide-demo.mjs';
import {bodyParts} from './guide-body.mjs';
import {week} from './guide-week.mjs';
import * as pages from './guide-pages.mjs';

const base = '/variations/guide/';

export function renderVariant({articles}) {
  return `<div class="guide-page">
    <section id="guide-figure" class="g-hero" aria-labelledby="guide-title">
      <div class="g-hero-words"><h1 id="guide-title">A plan that ${pen.circle('explains')} itself.</h1><p>Form is a strength and movement app in development. Tell this sample session how long you have, and it folds to fit.</p></div>
      ${strip()}
    </section>
    <section class="g-band g-band-sun" data-arrive aria-labelledby="guide-inside-title"><div class="g-band-in"><h2 id="guide-inside-title">Have a go. ${pen.tally('Log a set.')}</h2>${demo()}</div></section>
    ${bodyParts()}
    ${week()}
    ${pages.pick?.() ?? ''}
    <section id="guide-reading" class="g-reading" aria-labelledby="guide-reading-title">
      <div class="g-reading-head"><h2 id="guide-reading-title">Ideas to take ${pen.swipe('with you.')}</h2><a class="g-link" href="${base}journal/">Visit the journal <span aria-hidden="true">→</span></a></div>
      ${pages.reading(articles)}
    </section>
    <section class="g-band g-band-pen g-closing" data-arrive aria-labelledby="guide-closing-title"><div class="g-band-in"><h2 id="guide-closing-title">A little more<br>${pen.circle('understanding.')}</h2><div class="g-closing-next"><span class="g-closing-strip" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><p>Form is in development. This guide shows the idea and how it is meant to feel.</p><p class="g-actions"><a class="v-button" href="#guide-figure" data-fold-again>Fold the plan again</a><a class="g-link" href="${base}how-it-works/">How Form is meant to work <span aria-hidden="true">→</span></a></p></div></div></section>
  </div>`;
}

const footer = `<footer class="g-footer"><div class="g-footer-in"><div class="g-footer-brand"><a class="v-logo" href="${base}">form<span class="v-logo-dot" aria-hidden="true"></span></a><p>A considered approach to strength and movement. In development: sign-up and payment are not open yet.</p></div><nav aria-label="Footer navigation"><a href="${base}journal/">Read the journal</a><a href="${base}use-cases/">Explore use cases</a><a href="${base}privacy/">Privacy and choices</a><a href="${base}account/">Accounts</a><a href="/variations/">Compare all six designs</a><a href="/original/">Original website</a></nav><p class="g-footer-small">The examples use made-up data. No clinical outcomes or personal advice are promised.</p></div></footer>`;

const assets = '<link rel="preload" href="/assets/Kalam-400.ttf" as="font" type="font/ttf" crossorigin>' + ['strip', 'demo', 'body', 'week', 'pages'].map(part => `<link rel="stylesheet" href="/assets/variant-guide-${part}.css">`).join('')
  + ['pen', 'figures', 'strip', 'demo', 'body', 'pages', 'path'].map(part => `<link rel="modulepreload" href="/assets/variant-guide-${part}.mjs">`).join('');

/** Gives every page of this direction its own chrome and parts, and swaps in the inner pages it writes itself. */
export function dressGuide(records, {variant, articles, useCases}) {
  const own = new Map(pages.innerPages({articles, useCases, demo}).map(page => [`variations/guide/${page.path}`, page]));
  for (const record of records) {
    if (!record.path.startsWith('variations/guide/')) continue;
    const page = own.get(record.path);
    if (page) record.html = variationPage(variant, page.title, `<div class="guide-page guide-inner">${page.body}</div>`, {active: page.active});
    record.html = record.html
      .replace('</head>', () => `${assets}</head>`)
      .replace('content="#F2F2EE"', 'content="#F1F4F7"')
      // The review switcher leads to other designs, so this site's own header leaves it out.
      .replace(/<div class="v-switch"[\s\S]*?<\/div>(?=<\/header>)/, '')
      .replace(/<footer class="v-footer[\s\S]*?<\/footer>/, () => footer)
      .replace('</body>', () => '<script type="module" src="/assets/variant-guide.mjs"></script></body>');
  }
}
