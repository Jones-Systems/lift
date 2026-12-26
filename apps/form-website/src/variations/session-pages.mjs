import {escapeHtml as e} from '../shell.mjs';
import {demoPanel} from '../variation-kit.mjs';
import {BASE, MINUTES, buildSession} from '../../public/session-model.mjs';
import {figure} from '../../public/session-figure.mjs';
import {sessionBar} from '../../public/session-bar.mjs';

// A title may wrap between words, never inside "weight-loss".
const title = article => e(article.title).replace(/\w+(?:-\w+)+/g, '<span class="sp-whole">$&</span>');

export const pageScript = '/assets/session-pages.mjs';

const plate = (colour, extra = '') => `<i class="sp-plate sp-${colour}${extra ? ` ${extra}` : ''}"></i>`;
const person = (move, options) => `<span class="sp-person" data-person="${move}">${figure(move, options)}</span>`;

// Each starting point keeps one colour and one person on every page it appears on.
const looks = {
  'everyday-strength': {move: 'carry', t: 0.15, colour: 'blue'},
  'movement-after-weight-loss': {move: 'squat', t: 0, colour: 'red'},
  'returning-to-movement': {move: 'breathe', t: 0, colour: 'lilac'}
};
// Journal articles are plates too: one colour each, on the pile, at the top of the page and in the progress bar.
const covers = {
  'a-movement-week-that-fits': {colour: 'amber', move: 'row'},
  'review-your-week-without-chasing-a-streak': {colour: 'green', move: 'breathe'},
  'before-your-first-strength-plan': {colour: 'red', move: 'squat'},
  'a-routine-map-without-a-weight-promise': {colour: 'blue', move: 'hinge'},
  'ask-about-access-before-a-visit': {colour: 'cool', move: 'carry'},
  'a-clearance-note-is-not-a-training-program': {colour: 'lilac', move: 'breathe'},
  'keep-your-discharge-instructions-readable': {colour: 'coral', move: 'breathe'}
};
const coverOf = slug => covers[slug] ?? {colour: 'amber', move: 'breathe'};

const stops = [
  ['today', 'Today', 'Find a clear starting point.', 'amber'],
  ['plan', 'Plan', 'Look at the week and the context behind it.', 'blue'],
  ['workout', 'Workout', 'Record what actually happened.', 'red'],
  ['coach', 'Coach', 'Ask questions and understand an adjustment.', 'lilac'],
  ['progress', 'Progress', 'See confirmed history, without promised outcomes.', 'green']
];

function howPage() {
  return `<div class="sp sp-how">
    <header class="sp-top v-container"><h1>A plan you can understand.</h1><p class="sp-lede">Form is developing a more personal approach to strength and movement. Walk along the bar to see what this working preview shows, then try it. Further down is what isn’t here yet.</p></header>
    <section class="sp-walk" aria-labelledby="how-walk-title" data-walk>
      <div class="v-container"><h2 id="how-walk-title">One connected practice.</h2></div>
      <div class="sp-walk-stage v-container" aria-hidden="true"><b class="sp-rod"></b><div class="sp-walk-plates">${stops.map(([id, , , colour], index) => `<span class="sp-mv${index === stops.length - 1 ? ' sp-last' : ''}" style="--i:${index}" data-plate-for="${id}">${plate(colour)}</span>`).join('')}</div><div class="sp-walker" data-walker>${figure('carry', {t: 0.15})}</div></div>
      <div class="sp-ground"><ol class="sp-stops v-container">${stops.map(([id, name, text, colour]) => `<li><a class="sp-stop sp-${colour}" href="#demo" data-demo-jump="${id}"><strong>${name}</strong><span>${text}</span></a></li>`).join('')}</ol></div>
    </section>
    <section class="sp-try" aria-labelledby="how-try-title">
      <div class="v-container sp-try-in">
        <div class="sp-try-copy"><h2 id="how-try-title">Try the working example.</h2><p>All of this works right here in your browser:</p>
          <ul class="sp-loaded" data-line>${[['The tabs, from Today to Progress', 'amber'], ['Choosing a session length', 'blue'], ['Logging sample sets', 'red'], ['Written example responses', 'lilac']].map(([text, colour], index) => `<li class="sp-${colour}" style="--i:${index}">${text}</li>`).join('')}</ul>
          <p>It uses made-up data only. It lives in this page’s memory and resets when you reload.</p></div>
        <div id="demo" class="sp-demo">${demoPanel()}</div>
      </div>
    </section>
    <section class="sp-notyet v-container" aria-labelledby="how-notyet-title">
      <div><h2 id="how-notyet-title">Not on the bar yet.</h2><p>We would rather leave a space than pretend. None of these are available in this website release.</p></div>
      <ul class="sp-ghosts" data-line>${['Personalized recommendations', 'Real membership login', 'Checkout', 'Voice coaching', 'Photo assessment', 'Mobile synchronization'].map((text, index) => `<li style="--i:${index}">${text}</li>`).join('')}</ul>
    </section>
  </div>`;
}

function usesPage({base, useCases}) {
  return `<div class="sp sp-uses">
    <header class="sp-top v-container"><h1>Room for real life.</h1><p class="sp-lede">Three people, three different starting points, with context and clear limits. The examples illustrate a product in development.</p></header>
    <div class="sp-lineup v-container sp-arrive"><b class="sp-rod" aria-hidden="true"></b>${useCases.map((item, index) => {
      const look = looks[item.id];
      return `<article class="sp-start sp-${look.colour}" style="--i:${index}"><div class="sp-start-stage" aria-hidden="true"><span class="sp-field sp-mv${index === useCases.length - 1 ? ' sp-last' : ''}"></span>${person(look.move, {t: look.t})}</div><div class="sp-start-copy"><h2>${e(item.name)}</h2><p>${e(item.text)}</p><a class="sp-go" href="${base}use-cases/${item.id}/">Explore this starting point<span class="sp-hidden">: ${e(item.name)}</span></a></div></article>`;
    }).join('')}</div>
  </div>`;
}

// Only the first starting point is about a shorter day, so only that page shows the plan changing length.
function lengths() {
  const session = buildSession(BASE);
  return `<section class="sp-lengths v-container" aria-labelledby="lengths-title" data-lengths>
    <div class="sp-lengths-head"><h2 id="lengths-title">One Wednesday, three lengths.</h2><div class="sp-lengths-pick" role="group" aria-label="Sample session length">${MINUTES.strength.map(minutes => `<button type="button" data-length="${minutes}" aria-pressed="${minutes === BASE.minutes}">${minutes} min</button>`).join('')}</div></div>
    ${sessionBar(session, {size: 'full'})}
    <div class="sp-lengths-why" role="status"><p data-length-change><strong>${session.label}:</strong> ${e(session.trimmed.join('. '))}</p><p data-length-why>${e(session.why[0])}</p></div>
  </section>`;
}

function usePage({base, useCases, articles, item}) {
  const look = looks[item.id];
  const reading = articles.find(article => article.slug === item.reading);
  const others = useCases.filter(other => other.id !== item.id);
  return `<div class="sp sp-use sp-${look.colour}">
    <header class="sp-use-top v-container"><div class="sp-use-field sp-arrive" aria-hidden="true"><b class="sp-rod"></b><span class="sp-field sp-mv sp-last"></span>${person(look.move, {t: look.t})}</div><div class="sp-use-copy"><h1>${e(item.name)}</h1><p class="sp-lede">${e(item.text)}</p><a class="v-button" href="#demo">Explore the sample</a></div></header>
    ${item.id === 'everyday-strength' ? lengths() : ''}
    <section class="sp-context v-container" aria-labelledby="context-title">
      <div class="sp-context-copy"><h2 id="context-title">Context comes first.</h2>${item.detail.split(/(?<=\.) (?=The working|The preview|Follow the|Form does not)/).map(text => `<p>${e(text)}</p>`).join('')}
        ${reading ? `<a class="sp-slab sp-${coverOf(reading.slug).colour}" href="${reading.href}"><small>Related reading</small><strong>${title(reading)}</strong></a>` : `<p><a class="sp-go" href="${base}journal/${item.reading}/">Related reading</a></p>`}</div>
      <div id="demo" class="sp-demo">${demoPanel()}</div>
    </section>
    <nav class="sp-others v-container" aria-label="Other starting points"><h2>Or start somewhere else.</h2>${others.map(other => `<a class="sp-other sp-${looks[other.id].colour}" href="${base}use-cases/${other.id}/">${person(looks[other.id].move, {t: looks[other.id].t})}<strong>${e(other.name)}</strong></a>`).join('')}</nav>
  </div>`;
}

const pileOrder = ['review-your-week-without-chasing-a-streak', 'before-your-first-strength-plan', 'a-routine-map-without-a-weight-promise', 'ask-about-access-before-a-visit', 'a-clearance-note-is-not-a-training-program', 'keep-your-discharge-instructions-readable'];

// A small week on pegs for the lead article: one session moves over a day, and the week still works.
const week = () => {
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const block = (day, row, fill, extra = '') => `<rect${extra} x="${day * 62 + 14}" y="${118 - row * 25}" width="50" height="23" rx="10" style="fill:var(--${fill})"/>`;
  return `<svg class="sp-week" viewBox="0 0 448 190" aria-hidden="true" focusable="false" data-week>${days.map((_, day) => `<rect x="${day * 62 + 34}" y="38" width="10" height="106" rx="5" style="fill:var(--s-steel)"/>`).join('')}<rect x="2" y="141" width="444" height="14" rx="7" style="fill:var(--s-steel-deep)"/>${block(0, 0, 's-red')}${block(0, 1, 's-blue')}${block(4, 0, 's-green')}${block(4, 1, 's-red')}${block(4, 2, 's-amber')}${block(5, 0, 's-cool')}<g data-week-move>${block(2, 0, 's-blue')}${block(2, 1, 's-lilac')}</g>${days.map((day, index) => `<text x="${index * 62 + 39}" y="182" text-anchor="middle">${day}</text>`).join('')}</svg>`;
};

function journalPage({articles}) {
  const lead = articles.find(article => article.slug === 'a-movement-week-that-fits') ?? articles[0];
  const place = article => { const index = pileOrder.indexOf(article.slug); return index < 0 ? pileOrder.length : index; };
  const pile = articles.filter(article => article !== lead).sort((a, b) => place(a) - place(b));
  return `<div class="sp sp-journal"><div class="v-container sp-journal-in">
    <header class="sp-journal-top"><h1>The Form journal</h1><p class="sp-lede">Something to read on a rest day. General information with its sources linked, and practical planning prompts.</p></header>
    <article class="sp-lead sp-${coverOf(lead.slug).colour}">${week()}<h2><a href="${lead.href}">${title(lead)}</a></h2><p>${e(lead.description)}</p><span class="sp-go" aria-hidden="true">Read the full article</span></article>
    <section class="sp-pile" aria-label="More articles"><div class="sp-pile-reader" aria-hidden="true">${person('breathe', {t: 0})}</div><ul>${pile.map((article, index) => `<li class="sp-mv${index ? '' : ' sp-last'}" style="--i:${pile.length - 1 - index}"><a class="sp-slab sp-${coverOf(article.slug).colour}" href="${article.href}"><strong>${title(article)}</strong><span>${e(article.description)}</span></a></li>`).join('')}</ul></section>
    <p class="sp-review-note">An editorial review is not a clinical review. Each article says which one it has had.</p>
  </div></div>`;
}

function articlePage({articles, html, slug}) {
  const body = html.match(/<article class="v-article">([\s\S]*?)<\/article>/)?.[1];
  if (!body) return null;
  const cover = coverOf(slug);
  const split = body.indexOf('<nav aria-label="Article contents">');
  // The reviewed words stay exactly as they are; only wrappers are added around them.
  const [head, rest] = split < 0 ? ['', body] : [body.slice(0, split), body.slice(split)];
  const parts = (rest.match(/<section[ >]/g) ?? []).length;
  const at = articles.findIndex(article => article.slug === slug);
  const next = [1, 2].map(step => articles[(at + step) % articles.length]).filter(article => article && article.slug !== slug);
  return `<div class="sp sp-read sp-${cover.colour}">
    <div class="sp-progress" data-progress aria-hidden="true"><b class="sp-rod"></b>${Array.from({length: parts}, (_, index) => plate(['red', 'blue', 'amber', 'green', 'lilac', 'cool'][index % 6])).join('')}</div>
    <article class="sp-article">${head ? `<header class="sp-article-head"><div class="v-container"><div class="sp-article-title">${head}</div>${person(cover.move, {t: 0})}</div></header>` : ''}<div class="sp-article-body v-container">${rest}</div></article>
    <nav class="sp-next v-container" aria-label="More to read"><h2>One more?</h2>${next.map(article => `<a class="sp-slab sp-${coverOf(article.slug).colour}" href="${article.href}"><strong>${title(article)}</strong><span>${e(article.description)}</span></a>`).join('')}</nav>
  </div>`;
}

function accountPage({base}) {
  return `<div class="sp sp-account">
    <header class="sp-top v-container"><h1>Explore first.</h1><p class="sp-lede">Real website signup, login and payment are not connected in this private preview. You don’t need them to look around.</p></header>
    <div class="sp-account-in v-container">
      <section class="sp-account-now" aria-labelledby="account-now-title"><h2 id="account-now-title">Open today,<br>no account needed</h2><div><p>Browse the website and try the sample workspace. It runs on made-up data.</p><a class="v-button" href="${base}#demo">Explore the demo</a></div>${person('carry', {t: 0.15})}</section>
      <section class="sp-account-later" aria-labelledby="account-later-title"><h2 id="account-later-title">What has to be in place first</h2>
        <ul class="sp-ghosts" data-line><li style="--i:0">A verified HTTPS address for the website and its API</li><li style="--i:1">Signed-in sessions, checked end to end</li><li style="--i:2">A payment provider, with buying and cancelling tested</li></ul>
        <p>Being able to reach the private API over plain HTTP doesn’t count towards any of these.</p>
        <button class="sp-off" type="button" disabled>Real signup and checkout unavailable</button></section>
      <p class="sp-account-one">When it does open, the app and the website will share one membership and one identity, decided on the server. The demo here never activates a membership.</p>
    </div>
  </div>`;
}

function privacyPage() {
  return `<div class="sp sp-privacy">
    <header class="sp-top v-container"><h1>A clear preview.</h1><p class="sp-lede">These sample workspaces collect no credentials, no photos, no microphone audio and no health answers.</p></header>
    <section class="sp-forget" aria-labelledby="privacy-temp-title"><div class="v-container sp-forget-in" data-forget>
      <div><h2 id="privacy-temp-title">Demo data stays temporary.</h2><p>Three things exist while you play, and only in this page’s memory. They are not sent to an account, kept in browser storage or used for analytics. Reloading clears them.</p><button type="button" class="v-button" data-forget-toggle hidden>Show me a reload</button><p class="sp-forget-status" role="status" data-forget-status></p></div>
      <ul class="sp-forget-bar" data-line><li class="sp-red" style="--i:0">Sample set counts</li><li class="sp-blue" style="--i:1">The length you chose</li><li class="sp-green" style="--i:2">The example you picked</li></ul>
    </div></section>
    <section class="sp-choices v-container" aria-labelledby="privacy-choices-title"><div><h2 id="privacy-choices-title">Later features get separate choices.</h2><p>Each of these needs its own clear choice, and a version that has been checked to work that way. This website doesn’t turn any of them on, and we don’t claim their privacy in production has been verified.</p><p><a class="sp-go" href="/privacy/">Read the product privacy readiness notes</a></p></div>
      <ul class="sp-ghosts" data-line><li style="--i:0">Storing your progress</li><li style="--i:1">External AI processing</li><li style="--i:2">Optional improvement or training</li></ul></section>
  </div>`;
}

/** Gives each inner page of this design its own layout. Paths it does not know pass through untouched. */
export function sessionPage({path, html, base = '/variations/session/', articles = [], useCases = []}) {
  const [section, slug] = path.replace(/\/?index\.html$/, '').split('/');
  const item = useCases.find(entry => entry.id === slug && looks[slug]);
  const context = {base, articles, useCases, html, slug, item};
  let main = null;
  if (section === 'how-it-works') main = howPage();
  else if (section === 'use-cases' && !slug) main = usesPage(context);
  else if (section === 'use-cases' && item) main = usePage(context);
  else if (section === 'journal' && !slug) main = journalPage(context);
  else if (section === 'journal') main = articlePage(context);
  else if (section === 'account') main = accountPage(context);
  else if (section === 'privacy') main = privacyPage();
  return main ? html.replace(/<main id="main">[\s\S]*<\/main>/, () => `<main id="main">${main}</main>`) : html;
}
