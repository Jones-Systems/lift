import { escapeHtml, safeHref } from '../shell.mjs';
import { kit } from '../variation-kit.mjs';
import { pageScript, sessionPage } from './session-pages.mjs';
import { BASE, buildSession } from '../../public/session-model.mjs';
import { figure } from '../../public/session-figure.mjs';
import { pegs, sessionBar, setBar } from '../../public/session-bar.mjs';

const base = '/variations/session/';
const session = buildSession(BASE);
const block = id => session.blocks.find(item => item.id === id);

// Where each movement starts and ends in the sample session, so the page can tell its own time.
let clock = 0;
const span = Object.fromEntries(session.blocks.map(item => [item.id, `data-from="${clock}" data-to="${clock += item.minutes}" data-block="${item.id}"`]));
const minutes = id => `<p class="sx-time"><strong>${block(id).minutes}</strong> min</p>`;

// Three things people say. Each one is a real preset for the plan underneath.
const days = [
  ['less', { ...BASE, minutes: 20 }, 'I have a little less time.'],
  ['home', { ...BASE, equipment: 'bodyweight' }, 'Today, I’m training at home.'],
  ['begin', BASE, 'I’d like a clear place to begin.']
];
// Example history from the sample workspace, drawn as plates instead of a table.
const weeks = [{ label: 'Week 1', count: 2 }, { label: 'Week 2', count: 3 }, { label: 'Week 3', count: 2 }, { label: 'This week', count: 0, live: true }];

// Keeps short hyphenated words such as “weight-loss” on one line in large type.
const unbroken = text => escapeHtml(text).replace(/\b[\w]+-[\w]+\b/g, word => `<span class="sx-word">${word}</span>`);

export function renderVariant({ demo, articles = [] }) {
  return `<div class="sx">
    <section class="sx-hero" aria-labelledby="session-title">
      <h1 id="session-title">Make room for <br>your kind of strong.</h1>
      <div class="sx-hero-copy"><p>This is one workout: a Wednesday, ${session.minutes} minutes, some dumbbells. Scroll through it, and log a set on the way.</p><div class="sx-actions"><a class="v-button" href="#session-start">Start the session</a><a class="sx-link" href="/app/sample/">Open the full sample workspace</a></div></div>
      <div class="sx-hero-person">${figure('squat', { t: 0 })}</div>
      <div class="sx-hero-stage">${sessionBar(session, { size: 'hero', interactive: true })}</div>
      <p class="sx-hero-pick" role="status" data-pick>Every plate is part of the workout. The wider it is, the longer it takes. Tap one.</p>
    </section>

    <div class="sx-walk" id="session-start">
      <section class="sx-warm" ${span.warmup} aria-labelledby="session-warm-title">
        <div class="sx-warm-copy">${minutes('warmup')}<h2 id="session-warm-title">Start with your everyday.</h2><p>A plan should begin with you, not with a workout. The idea is a short conversation first, while you warm up.</p></div>
        <div class="sx-warm-person" data-scrub="hinge">${figure('hinge', { t: 0 })}</div>
        <ul class="sx-asks" aria-label="What Form would like to know"><li data-arrive="left">What do you want to work toward?</li><li data-arrive="right">What does your week look like?</li><li data-arrive="left">What do you have to train with?</li></ul>
      </section>

      <section class="sx-log" id="session-wheel" ${span.squat} aria-labelledby="session-wheel-title">
        <div class="sx-log-in">
          <div class="sx-log-copy">${minutes('squat')}<h2 id="session-wheel-title">Log the set you did. Nothing more.</h2><p>How many, and how heavy? Turn the wheels, log it, move on.</p></div>
          <div class="sx-log-person">${figure('squat', { t: 0 })}</div>
          <div class="sx-log-card"><div class="sx-log-head"><h3>${escapeHtml(block('squat').name)}</h3><p>Aim for ${escapeHtml(block('squat').detail)}</p></div>${kit.wheel()}</div>
          <div class="sx-log-bar">${setBar({ target: 3 })}</div>
        </div>
      </section>

      <section class="sx-lifts" aria-label="Row and press">
        <div class="sx-lift sx-lift-row" id="session-row" ${span.pull}><div class="sx-lift-person" data-scrub="row">${figure('row', { t: 0 })}</div><div>${minutes('pull')}<h2>Then a row.</h2><p>${escapeHtml(block('pull').name)}, ${escapeHtml(block('pull').detail)}.</p></div></div>
        <div class="sx-lift sx-lift-press" id="session-press" ${span.push}><div class="sx-lift-person" data-scrub="press">${figure('press', { t: 0 })}</div><div>${minutes('push')}<h2>Then a press.</h2><p>${escapeHtml(block('push').name)}, ${escapeHtml(block('push').detail)}.</p></div></div>
      </section>

      <section class="sx-adapt" id="session-how" aria-labelledby="session-how-title" ${kit.scope()}>
        <div class="sx-adapt-head"><h2 id="session-how-title">Keep the purpose.<br>Adjust the plan.</h2><p>Life gets in the way, and that’s fine. Say what changed and watch the same workout make room.</p></div>
        <div class="sx-says" role="group" aria-label="What changed today?">${days.map(([id, state, text]) => `<button type="button" class="sx-say sx-say-${id}" ${kit.preset(state)} aria-pressed="${state === BASE}" data-arrive="${id === 'home' ? 'right' : 'left'}">“${text}”</button>`).join('')}</div>
        <div class="sx-adapt-bar"><p class="sx-adapt-total"><strong data-view="total">${session.minutes}</strong> minutes, <span data-view="day">${session.day}</span><b class="sx-back" data-back hidden></b></p>${sessionBar(session, { size: 'full' })}</div>
        <div class="sx-adapt-tools">${kit.minutes()}${kit.equipment()}<div class="sx-adapt-back">${kit.undo()}${kit.reset({ label: 'Back to 35 minutes' })}</div>${kit.status('Try it. This is a sample plan, and nothing is saved.')}</div>
        ${kit.ledger({ level: 3 })}
        <p class="sx-adapt-more"><a class="sx-link" href="${base}use-cases/">Find your own starting point</a><a class="sx-link" href="${base}how-it-works/">See how Form works</a></p>
      </section>

      <section class="sx-carry" id="session-carry" ${span.carry} aria-labelledby="session-carry-title">
        <div class="sx-carry-copy">${minutes('carry')}<h2 id="session-carry-title" data-carry-title>Last one. Pick it up and walk.</h2><p data-carry-text>${escapeHtml(block('carry').name)}, ${escapeHtml(block('carry').detail)}. On a short day, this is the part that moves to Friday.</p></div>
        <div class="sx-carry-lane" data-carry><div class="sx-carry-person">${figure('carry', { t: 0.15 })}</div></div>
      </section>

      <section class="sx-cool" id="session-cool" ${span.cooldown} aria-labelledby="session-cool-title">
        <div class="sx-cool-person">${figure('breathe', { t: 0 })}</div>
        <div class="sx-cool-copy">${minutes('cooldown')}<h2 id="session-cool-title">Breathe out. That was a session.</h2><p>What you log now makes the next one clearer. You can look back at it, question it, and correct it.</p><p class="sx-cool-sets" data-summary>You haven’t logged a squat yet. <a href="#session-wheel">Go back and add one</a>, or just enjoy the sit.</p></div>
        <div class="sx-cool-weeks"><h3>Sessions, week by week</h3>${pegs(weeks)}<p class="v-small">Weeks 1 to 3 are a made-up example. This week is yours, until you reload.</p></div>
      </section>
      <div class="sx-clock" aria-hidden="true"><span class="sx-clock-name" data-clock-name>Warm-up</span>${sessionBar(session, { size: 'mini' })}<span class="sx-clock-time"><b data-clock-minutes>0</b> of ${session.minutes} min</span></div>

    </div>

    <section class="sx-look" id="demo" aria-labelledby="session-look-title">
      <div class="sx-look-copy"><h2 id="session-look-title">Now have a look around.</h2><p>Try a day, change the plan, ask a sample question. These examples show the experience we’re building.</p><a class="sx-link" href="/app/sample/">Open the full sample workspace</a></div>
      ${demo}
    </section>

    <section class="sx-read" id="session-journal" aria-labelledby="session-journal-title">
      <div class="sx-read-head"><h2 id="session-journal-title">Something to read on a rest day.</h2><a class="sx-link" href="${base}journal/">All journal articles</a></div>
      <ul class="sx-shelf">${articles.map(article => `<li data-arrive="right"><a href="${escapeHtml(safeHref(article.href))}"><h3>${unbroken(article.title)}</h3><p>${escapeHtml(article.description)}</p><span aria-hidden="true">Read</span></a></li>`).join('')}</ul>
    </section>

    <section class="sx-close" aria-labelledby="session-closing-title">
      <h2 id="session-closing-title">Your next step can be a small one.</h2><p>Take the preview for a spin. No account needed.</p><div class="sx-actions"><a class="v-button" href="#session-wheel">Log another set</a><a class="sx-link" href="#session-title">Back to the start</a></div>
      <div class="sx-close-bar" aria-hidden="true"><i></i></div>
    </section>
  </div>`;
}

const sheets = ['session-figure', 'session-bar', 'session-site', 'session-pages'];

/** Dresses every page of this design with its own stylesheets and behaviour; other designs never load them. */
export function finishSessionPage(record, context) {
  const path = record.path.replace(/^variations\/session\//, '');
  const home = path === 'index.html';
  const html = home ? record.html : sessionPage({ ...context, path, html: record.html });
  // These two are not in the main menu, so nothing there is the current page.
  const unlisted = /^(account|privacy)\//.test(path);
  const links = sheets.map(name => `<link rel="stylesheet" href="/assets/${name}.css">`).join('');
  return { ...record, html: (unlisted ? html.replace(/(<nav aria-label="Main navigation">.*?) aria-current="page"/, '$1') : html)
    .replace('</head>', () => `${links}</head>`)
    .replace(/<div class="v-switch"[\s\S]*?<\/div>(?=<\/header>)/, '')
    .replace('<body class="variant-session">', '<body class="variant-session" data-site="session">')
    .replace('</body>', () => `<script type="module" src="${home ? '/assets/session-site.mjs' : pageScript}"></script></body>`) };
}
