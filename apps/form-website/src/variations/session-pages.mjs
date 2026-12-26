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

// Each starting point keeps one colour, one person and one thing to say on every page it appears on.
const looks = {
  'everyday-strength': {move: 'carry', t: 0.15, colour: 'blue', says: 'My week looks different.'},
  'movement-after-weight-loss': {move: 'squat', t: 0, colour: 'red', says: 'I’m exploring a new routine.'},
  'returning-to-movement': {move: 'breathe', t: 0, colour: 'lilac', says: 'My clinician’s guidance comes first.'}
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

// ---- App screens. They repeat the page's own sample data, so they never promise more than the sample does. ----
const part = {squat: 'Legs and hips', push: 'Chest and shoulders', pull: 'Back and arms', carry: 'Your middle'};
const sample = [['Goblet squat', '3 × 8–10', 'squat'], ['Dumbbell floor press', '3 × 8–10', 'push'], ['One-arm row', '3 × 10 each side', 'pull'], ['Dead bug', '3 × 8 each side', 'carry']];
const days = ['Monday', 'Wednesday', 'Friday'];
const appBar = (name, side) => `<p class="sx-app-bar"><b>${name}</b>${side ? `<span>${side}</span>` : ''}</p>`;
const rows = items => `<ul class="sp-rows">${items.map(([text, side, id], index) => `<li class="sx-dot-${id}" style="--k:${index + 2}"><i aria-hidden="true"></i>${text}${side}</li>`).join('')}</ul>`;
const weekRows = (each = '30 min · ') => rows(days.map((day, index) => [day, `<span>${each}${sample.length} movements</span>`, ['squat', 'push', 'pull'][index]]));
const screens = {
  today: appBar('Today', 'Monday') + '<p class="sx-move">Full-body dumbbells</p><p>30 min · 4 movements</p>' + rows(sample.map(([name, , id]) => [name, `<span class="sx-area sx-tint-${id}">${part[id]}</span>`, id])),
  plan: appBar('Plan', 'Sample week') + '<p class="sx-move">A week with room to adapt.</p>' + weekRows() + '<p>Change the length in the sample and all three days follow.</p>',
  workout: appBar('Workout', '3 of 12 sets') + '<p class="sx-move">Full-body dumbbells</p>' + rows(sample.map(([name, target, id], index) => [`<b>${name}<small>${target}</small></b>`, `<span class="sp-sets${index ? '' : ' is-done'}" aria-hidden="true"><i></i><i></i><i></i></span>`, id])),
  coach: appBar('Coach', 'Written example') + '<p class="sx-move">What is in this sample plan?</p><p class="sp-answer">This fictional week contains three example sessions.</p><p>No AI is connected here. You pick a question and read an answer we wrote.</p>',
  progress: appBar('Progress', 'Sample history') + `<p class="sx-move">See the work, clearly.</p><ol class="sp-weeks">${[2, 3, 2].map((count, index) => `<li><b>${count}</b><span aria-hidden="true">${['red', 'amber', 'blue'].slice(0, count).map((colour, at) => `<i class="sp-${colour}" style="--k:${index * 2 + at}"></i>`).join('')}</span>Week ${index + 1}</li>`).join('')}</ol><p>Sample sessions each week. Illustrative numbers are not customer outcomes.</p>`
};
const short = buildSession({...BASE, minutes: 20});
const picks = {
  'everyday-strength': appBar('Today’s workout', `${short.minutes} min`) + '<p class="sx-move">A shorter session</p>' + rows(short.blocks.map(block => [e(block.name), `<span>${block.minutes ? `${block.minutes} min` : e(block.detail)}</span>`, block.id])),
  'movement-after-weight-loss': appBar('Your sample plan', '30 min each') + '<p class="sx-move">A week with room to adapt.</p>' + weekRows('') + `<p>Kept in view:</p><p class="sp-tags"><span class="sx-area sx-tint-squat">Goals</span><span class="sx-area sx-tint-push">Context</span><span class="sx-area sx-tint-carry">Adjustments</span></p>`,
  'returning-to-movement': appBar('Kept together', 'The idea') + '<p class="sx-move">Your clinician’s guidance</p>' + rows([['Instructions', '<span>first</span>', 'pull'], ['Restrictions', '<span>first</span>', 'pull'], ['Clearance notes', '<span>first</span>', 'pull'], ['A plan you can review', '<span>second</span>', 'cooldown']]) + '<p>Not rehabilitation, diagnosis or treatment.</p>'
};
const app = (set, name, note, extra = '') => `<div class="sx-app sp-app" role="group" aria-label="${name}"${extra}><div class="sp-screens">${Object.entries(set).map(([id, html], index) => `<div class="sp-screen${index ? ' is-off' : ''}" data-screen="${id}">${html}</div>`).join('')}</div><p class="sx-app-note">${note}</p></div>`;

const stops = [
  ['today', 'Today', 'Find a clear starting point.', 'amber'],
  ['plan', 'Plan', 'Look at the week and the context behind it.', 'blue'],
  ['workout', 'Workout', 'Record what actually happened.', 'red'],
  ['coach', 'Coach', 'Ask questions and understand an adjustment.', 'lilac'],
  ['progress', 'Progress', 'See confirmed history, without promised outcomes.', 'green']
];

// A plate that is not there yet: the same shape as the others, drawn as an outline.
const outline = high => {
  const wide = 84, round = high * .06, top = 2, foot = high - 2, side = wide - round - 2;
  return `<svg viewBox="0 0 ${wide} ${high}" width="${wide}" height="${high}" aria-hidden="true" focusable="false"><path d="M${round + 2} ${top}H${side}A${round} ${high / 2 - 2} 0 0 1 ${side} ${foot}H${round + 2}A${round} ${high / 2 - 2} 0 0 1 ${round + 2} ${top}Z"/><ellipse cx="${side}" cy="${high / 2}" rx="${round}" ry="${high / 2 - 2}"/></svg>`;
};
const missing = [['Personalized recommendations', 196], ['Real membership login', 164], ['Checkout', 126], ['Voice coaching', 150], ['Photo assessment', 178], ['Mobile synchronization', 138]];

function howPage() {
  return `<div class="sp sp-how">
    <header class="sp-top v-container"><h1>A plan you can understand.</h1></header>
    <section class="sp-walk" aria-labelledby="how-walk-title" data-walk>
      <div class="sp-walk-pin v-container">
        <div class="sp-walk-main">
          <p class="sp-lede">Form is developing a more personal approach to strength and movement. Here is what this working preview shows and, further down, what isn’t here yet.</p>
          <div class="sp-walk-head"><h2 id="how-walk-title">One connected practice.</h2><p>Scroll to walk along the bar.</p></div>
          <div class="sp-walk-stage" aria-hidden="true"><b class="sp-rod"></b><div class="sp-walk-plates">${stops.map(([id, , , colour], index) => `<span class="sp-mv${index === stops.length - 1 ? ' sp-last' : ''}" style="--i:${index}" data-plate-for="${id}">${plate(colour)}</span>`).join('')}</div><div class="sp-walker" data-walker>${figure('carry', {t: 0.15})}</div></div>
          <ol class="sp-stops">${stops.map(([id, name, text, colour], index) => `<li><button type="button" class="sp-stop sp-${colour}" data-stop="${id}" aria-pressed="${!index}"><strong>${name}</strong><span>${text}</span></button></li>`).join('')}</ol>
        </div>
        <div class="sp-walk-app">${app(screens, 'A sample app screen for this stop', 'Made-up sample, not exercise instructions.')}<a class="sx-link" href="#demo" data-demo-jump="today" data-walk-more>Try&nbsp;<span data-walk-name>Today</span>&nbsp;in the sample</a></div>
      </div>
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
      <ul class="sp-ghosts" data-line>${missing.map(([text, high], index) => `<li style="--i:${index}">${outline(high)}<span>${text}</span></li>`).join('')}</ul>
    </section>
  </div>`;
}

function usesPage({base, useCases}) {
  const known = useCases.filter(item => looks[item.id]);
  return `<div class="sp sp-uses">
    <header class="sp-top v-container"><h1>Room for real life.</h1><p class="sp-lede">Three made-up starting points, with context and clear limits. Pick the one that sounds like you. The examples illustrate a product in development.</p></header>
    <div class="sp-pick v-container" data-pick><b class="sp-rod" aria-hidden="true"></b>${known.map((item, index) => {
      const look = looks[item.id];
      return `<article class="sp-start sp-${look.colour}${index ? '' : ' is-picked'}" style="--i:${known.length - 1 - index}"><div class="sp-start-stage"><div class="sp-start-move sp-mv${index ? '' : ' sp-last'}" aria-hidden="true"><span class="sp-field"></span>${person(look.move, {t: look.t})}</div><h2>${e(item.name)}</h2><button type="button" class="sp-say" data-choose="${item.id}" aria-pressed="${!index}">“${look.says}”</button></div><div class="sp-start-copy"><p>${e(item.text)}</p><a class="sp-go" href="${base}use-cases/${item.id}/"><span>More about <span class="sp-short">this starting point<span class="sp-hidden">: </span></span><span class="sp-name">${e(item.name)}</span></span></a></div></article>`;
    }).join('')}${app(picks, 'A sample app screen for your choice', 'Made-up sample, not exercise instructions.', ' aria-live="polite"')}</div>
  </div>`;
}

// Only the first starting point is about a shorter day, so only that page shows the plan changing length.
function lengths() {
  const session = buildSession(BASE);
  return `<section class="sp-lengths v-container" aria-labelledby="lengths-title" data-lengths>
    <div class="sp-lengths-head"><h2 id="lengths-title">One session, three lengths.</h2><div class="sp-lengths-pick" role="group" aria-label="Sample session length">${MINUTES.strength.map(minutes => `<button type="button" data-length="${minutes}" aria-pressed="${minutes === BASE.minutes}">${minutes} min</button>`).join('')}</div><p>A made-up example, not exercise instructions. The sample further down uses a different week.</p></div>
    ${sessionBar(session, {size: 'full'})}
    <div class="sp-lengths-why" role="status"><p data-length-change><strong>Full session:</strong> nothing left out.</p><p data-length-why>${e(session.why[0])}</p></div>
  </section>`;
}

// The other two each show their own idea on the bar, in words the page already uses.
const labelled = (plates, extra) => `<ul class="sp-bar ${extra}" data-line>${plates.map(([text, colour, at]) => `<li class="sp-${colour}" style="--i:${at}"><span>${text}</span></li>`).join('')}</ul>`;
const scenes = {
  'movement-after-weight-loss': () => `<section class="sp-swap v-container" aria-labelledby="scene-title"><h2 id="scene-title">Changes in your body or routine can make old plans feel less relevant.</h2>${labelled([['Goals', 'red', 0], ['Context', 'amber', 1], ['Adjustments', 'blue', 2], ['An old plan', 'old', 0]], 'sp-swap-bar')}<p>Form intends to make goals, context, and adjustments visible.</p></section>`,
  'returning-to-movement': () => `<section class="sp-first" aria-labelledby="scene-title"><div class="v-container"><h2 id="scene-title">Your clinician’s guidance comes first.</h2>${labelled([['Your clinician’s note', 'lilac', 0], ['A plan you can review and question', 'cool', 5]], 'sp-first-bar')}<p>Follow the instructions and restrictions given by your clinician.</p></div></section>`
};
// Sentences a scene has already said are not said twice.
const said = {
  'movement-after-weight-loss': ['Changes in your body or routine can make old plans feel less relevant. Form intends to make goals, context, and adjustments visible.'],
  'returning-to-movement': ['Follow the instructions and restrictions given by your clinician.']
};

function usePage({base, useCases, articles, item}) {
  const look = looks[item.id];
  const reading = articles.find(article => article.slug === item.reading);
  const others = useCases.filter(other => other.id !== item.id);
  return `<div class="sp sp-use sp-${look.colour}">
    <header class="sp-use-top v-container"><div class="sp-use-field sp-arrive" aria-hidden="true"><b class="sp-rod"></b><span class="sp-field sp-mv sp-last"></span>${person(look.move, {t: look.t})}</div><div class="sp-use-copy"><h1>${e(item.name)}</h1><p class="sp-lede">${e(item.text)}</p><a class="v-button" href="#demo">Explore the sample</a></div></header>
    ${item.id === 'everyday-strength' ? lengths() : scenes[item.id]()}
    <section class="sp-context v-container" aria-labelledby="context-title">
      <div class="sp-context-copy"><h2 id="context-title">Context comes first.</h2>${item.detail.split(/(?<=\.) (?=The working|The preview|Follow the|Form does not)/).filter(text => !said[item.id]?.includes(text)).map(text => `<p>${e(text)}</p>`).join('')}
        ${reading ? `<a class="sp-slab sp-${coverOf(reading.slug).colour}" href="${reading.href}"><small>Related reading</small><strong>${title(reading)}</strong></a>` : `<p><a class="sp-go" href="${base}journal/${item.reading}/">Related reading</a></p>`}</div>
      <div id="demo" class="sp-demo">${demoPanel()}</div>
    </section>
    <nav class="sp-others v-container" aria-label="Other starting points"><h2>Or start somewhere else.</h2>${others.map(other => `<a class="sp-other sp-${looks[other.id].colour}" href="${base}use-cases/${other.id}/">${person(looks[other.id].move, {t: looks[other.id].t})}<strong>${e(other.name)}</strong></a>`).join('')}</nav>
  </div>`;
}

const calendar = 'a-movement-week-that-fits';
const pileOrder = ['review-your-week-without-chasing-a-streak', 'before-your-first-strength-plan', 'a-routine-map-without-a-weight-promise', 'ask-about-access-before-a-visit', 'a-clearance-note-is-not-a-training-program', 'keep-your-discharge-instructions-readable'];

// A small week on pegs for the lead article: one session moves over a day, and the week still works.
const week = () => {
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const block = (day, row, fill, extra = '') => `<rect${extra} x="${day * 62 + 14}" y="${118 - row * 25}" width="50" height="23" rx="10" style="fill:var(--${fill})"/>`;
  return `<svg class="sp-week" viewBox="0 0 448 190" aria-hidden="true" focusable="false" data-week>${days.map((_, day) => `<rect x="${day * 62 + 34}" y="38" width="10" height="106" rx="5" style="fill:var(--s-steel)"/>`).join('')}<rect x="2" y="141" width="444" height="14" rx="7" style="fill:var(--s-steel-deep)"/>${block(0, 0, 's-red')}${block(0, 1, 's-blue')}${block(4, 0, 's-green')}${block(4, 1, 's-red')}${block(4, 2, 's-amber')}${block(5, 0, 's-cool')}<g data-week-move>${block(2, 0, 's-blue')}${block(2, 1, 's-lilac')}</g>${days.map((day, index) => `<text x="${index * 62 + 39}" y="182" text-anchor="middle">${day}</text>`).join('')}</svg>`;
};

function journalPage({articles}) {
  const lead = articles.find(article => article.slug === calendar) ?? articles[0];
  const place = article => { const index = pileOrder.indexOf(article.slug); return index < 0 ? pileOrder.length : index; };
  const pile = articles.filter(article => article !== lead).sort((a, b) => place(a) - place(b));
  return `<div class="sp sp-journal"><div class="v-container sp-journal-in">
    <header class="sp-journal-top"><h1>The Form journal</h1><p class="sp-lede">Something to read on a rest day. General information with its sources linked, and practical planning prompts.</p><p class="sp-review-note">These articles were checked by their own author (AI-assisted). None has had an independent or clinical review.</p></header>
    <article class="sp-lead sp-${coverOf(lead.slug).colour}">${week()}<h2><a href="${lead.href}">${title(lead)}</a></h2><p>${e(lead.description)}</p><span class="sp-go" aria-hidden="true">Read the full article</span></article>
    <section class="sp-pile" aria-label="More articles"><div class="sp-pile-reader" aria-hidden="true">${person('breathe', {t: 0})}</div><ul>${pile.map((article, index) => `<li class="sp-mv${index ? '' : ' sp-last'}" style="--i:${pile.length - 1 - index}"><a class="sp-slab sp-${coverOf(article.slug).colour}" href="${article.href}"><strong>${title(article)}</strong><span>${e(article.description)}</span></a></li>`).join('')}</ul></section>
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
    <article class="sp-article">${head ? `<header class="sp-article-head"><div class="v-container"><div class="sp-article-title">${head}</div>${slug === calendar ? week() : person(cover.move, {t: 0})}</div></header>` : ''}<div class="sp-article-body v-container">${rest.replace('<nav aria-label="Article contents">', open => `${open}<div class="sp-progress" data-progress aria-hidden="true"><b class="sp-rod"></b>${Array.from({length: parts}, (_, index) => plate(['red', 'blue', 'amber', 'green', 'lilac', 'cool'][index % 6])).join('')}</div>`)}</div></article>
    <nav class="sp-next v-container" aria-label="More to read"><h2>One more?</h2>${next.map(article => `<a class="sp-slab sp-${coverOf(article.slug).colour}" href="${article.href}"><strong>${title(article)}</strong><span>${e(article.description)}</span></a>`).join('')}</nav>
  </div>`;
}

function accountPage({base}) {
  return `<div class="sp sp-account">
    <header class="sp-top v-container"><h1>Explore first.</h1><p class="sp-lede">Real website signup, login and payment are not connected in this private preview. You don’t need them to look around.</p></header>
    <div class="sp-account-in v-container">
      <section class="sp-account-now" aria-labelledby="account-now-title"><h2 id="account-now-title">Look around now,<br>no account needed.</h2><div><p>Browse the website and try the sample workspace. It runs on made-up data.</p><a class="v-button" href="${base}#demo">Explore the demo</a></div>${person('carry', {t: 0.15})}</section>
      <section class="sp-account-later" aria-labelledby="account-later-title"><h2 id="account-later-title">What has to be in place first</h2>
        <div class="sp-empty" aria-hidden="true"><b class="sp-rod"></b><i></i></div>
        <ul><li>A secure web address we have checked.</li><li>Signing in, tested from start to finish.</li><li>A payment provider, with buying and cancelling tested.</li></ul>
        <button class="sp-off" type="button" disabled>Real signup and checkout unavailable</button>
        <p class="sp-tech">Technical note: the address must be verified HTTPS for both the website and its API. Being able to reach the private API over plain HTTP doesn’t count.</p></section>
      <section class="sp-account-one" aria-labelledby="account-one-title"><h2 id="account-one-title">One membership for the app and the website.</h2><p>The app and the website are planned to share one membership and one sign-in. Our servers, not your device, decide what it includes. The demo here never activates a membership.</p></section>
    </div>
  </div>`;
}

function privacyPage() {
  return `<div class="sp sp-privacy">
    <header class="sp-top v-container"><h1>A clear preview.</h1><p class="sp-lede">These sample workspaces collect no credentials, no photos, no microphone audio and no health answers.</p></header>
    <section class="sp-forget" aria-labelledby="privacy-temp-title"><div class="v-container sp-forget-in" data-forget>
      <div><h2 id="privacy-temp-title">Demo data stays temporary.</h2><p>Three things exist while you play, and only in this page’s memory. They are not sent to an account, kept in browser storage or used for analytics. Reloading clears them.</p><button type="button" class="v-button" data-forget-toggle hidden>Show me a reload</button><p class="sp-forget-status" role="status" data-forget-status></p></div>
      ${labelled([['Sample set counts', 'red', 0], ['The length you chose', 'blue', 1], ['The example you picked', 'green', 2]], 'sp-forget-bar')}
    </div></section>
    <section class="sp-choices v-container" aria-labelledby="privacy-choices-title"><div><h2 id="privacy-choices-title">Later features get separate choices.</h2><p>Each of these needs its own clear choice, and a version that has been checked to work that way. This website doesn’t turn any of them on, and we don’t claim their privacy in the finished product has been verified.</p><p><a class="sp-go" href="/privacy/">Read the product privacy readiness notes</a></p></div>
      <ul class="sp-stands" data-line>${[['Storing your progress', 'red'], ['External AI processing', 'blue'], ['Optional improvement or training', 'green']].map(([text, colour], index) => `<li class="sp-${colour}" style="--i:${index}"><i aria-hidden="true"></i><span>${text}</span></li>`).join('')}</ul></section>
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
