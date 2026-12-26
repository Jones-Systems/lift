import { escapeHtml, safeHref } from '../shell.mjs';
import { kit } from '../variation-kit.mjs';
import { pageScript, sessionPage } from './session-pages.mjs';
import { BASE, buildSession } from '../../public/session-model.mjs';
import { figure, VIEW } from '../../public/session-figure.mjs';
import { pegs, sessionBar, setBar } from '../../public/session-bar.mjs';

const base = '/variations/session/';
const session = buildSession(BASE);
const block = id => session.blocks.find(item => item.id === id);

// Where each movement starts and ends in the sample session, so the page can tell its own time.
let clock = 0;
const span = Object.fromEntries(session.blocks.map(item => [item.id, `data-from="${clock}" data-to="${clock += item.minutes}" data-block="${item.id}"`]));
const minutes = id => `<p class="sx-time sx-time-${id}"><strong>${block(id).minutes}</strong> min</p>`;
// The part of you each movement is for, in everyday words, and the person who shows it.
const area = { warmup: 'Your whole body', squat: 'Legs and hips', pull: 'Back and arms', push: 'Chest and shoulders', carry: 'Grip and middle', cooldown: 'Your breath' };
const move = { warmup: 'hinge', squat: 'squat', pull: 'row', push: 'press', carry: 'carry', cooldown: 'breathe' };
const first = 'squat';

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
      <div class="sx-hero-copy"><p>Form is a strength and movement app we’re still building. This is one sample workout: ${session.minutes} minutes, some dumbbells.</p><div class="sx-actions"><a class="v-button" href="#session-start">Start the session</a><a class="sx-link" href="/app/sample/">Open the full sample workspace</a></div></div>
      <div class="sx-hero-show">
        <div class="sx-hero-person">${session.blocks.map(item => `<div data-person="${item.id}" style="--w:${VIEW[move[item.id]][0]}"${item.id === first ? '' : ' hidden'}>${figure(move[item.id], { t: 0 })}</div>`).join('')}</div>
        <div class="sx-app sx-hero-app" role="group" aria-label="Today’s workout in the app">
          <p class="sx-app-bar"><b>Today’s workout</b><span>${session.minutes} min</span></p>
          <div class="sx-now">${session.blocks.map(item => `<div data-scene="${item.id}"${item.id === first ? '' : ' hidden'}><p class="sx-area sx-tint-${item.id}">${area[item.id]}</p><p class="sx-move">${escapeHtml(item.name)}</p><p>${escapeHtml(item.detail)}</p></div>`).join('')}</div>
          <ol class="sx-app-list">${session.blocks.map(item => `<li><button type="button" data-row="${item.id}" aria-pressed="${item.id === first}"><i class="sx-dot-${item.id}" aria-hidden="true"></i>${escapeHtml(item.name)}<span>${item.minutes} min</span></button></li>`).join('')}</ol>
          <p class="sx-app-note">Sample data, not exercise instructions.</p>
        </div>
      </div>
      <div class="sx-hero-stage">${sessionBar(session, { size: 'hero', interactive: true })}</div>
    </section>

    <div class="sx-walk" id="session-start">
      <section class="sx-warm" ${span.warmup} aria-labelledby="session-warm-title">
        <div class="sx-warm-copy">${minutes('warmup')}<h2 id="session-warm-title">Start with your everyday.</h2><p>A plan should begin with you, not with a workout. These are the things Form would like to know first, with this sample’s answers.</p></div>
        <div class="sx-warm-person" data-scrub="hinge">${figure('hinge', { t: 0 })}</div>
        <dl class="sx-asks"><div data-arrive="left"><dt>What you’re working toward</dt><dd>${session.title}</dd></div><div data-arrive="left"><dt>What your week looks like</dt><dd>${session.day}, ${session.minutes} minutes</dd></div><div data-arrive="left"><dt>What you have to train with</dt><dd>Dumbbells</dd></div></dl>
      </section>

      <section class="sx-log" id="session-wheel" ${span.squat} aria-labelledby="session-wheel-title">
        <div class="sx-log-in">
          <div class="sx-log-copy">${minutes('squat')}<h2 id="session-wheel-title">Log the set you did. Nothing more.</h2><p>How many, and how heavy? Turn the wheels, log it, move on.</p></div>
          <div class="sx-log-person">${figure('squat', { t: 0 })}</div>
          <div class="sx-app sx-log-card"><div class="sx-log-head"><p class="sx-area sx-tint-squat">${area.squat}</p><h3>${escapeHtml(block('squat').name)}</h3><p>Aim for ${escapeHtml(block('squat').detail)}</p></div>${kit.wheel()}</div>
          <div class="sx-log-bar">${setBar({ target: 3 })}</div>
        </div>
      </section>

      <section class="sx-lifts" aria-label="Row and press">
        <div class="sx-lift sx-lift-row" id="session-row" ${span.pull}><div class="sx-lift-person" data-scrub="row">${figure('row', { t: 0 })}</div><div>${minutes('pull')}<h2>Then your back and arms.</h2><p>${escapeHtml(block('pull').name)}, ${escapeHtml(block('pull').detail)}.</p></div></div>
        <div class="sx-lift sx-lift-press" id="session-press" ${span.push}><div class="sx-lift-person" data-scrub="press">${figure('press', { t: 0 })}</div><div>${minutes('push')}<h2>Chest and shoulders, lying down.</h2><p>${escapeHtml(block('push').name)}, ${escapeHtml(block('push').detail)}.</p></div></div>
      </section>

      <section class="sx-adapt" id="session-how" aria-labelledby="session-how-title" ${kit.scope()}>
        <div class="sx-adapt-head"><h2 id="session-how-title">Keep the purpose.<br>Adjust the plan.</h2><p>Form starts from a simple idea: useful guidance should leave room for your time, your equipment and your experience. So what’s different today?</p></div>
        <div class="sx-says" role="group" aria-label="What changed today?">${days.map(([id, state, text]) => `<button type="button" class="sx-say sx-say-${id}" ${kit.preset(state)} aria-pressed="${state === BASE}" data-arrive="${id === 'home' ? 'right' : 'left'}">“${text}”</button>`).join('')}</div>
        <div class="sx-adapt-stage"><div class="sx-adapt-main"><div class="sx-adapt-bar"><p class="sx-adapt-total"><strong data-view="total">${session.minutes}</strong> minutes, <span data-view="day">${session.day}</span><b class="sx-back" data-back hidden></b></p>${sessionBar(session, { size: 'full' })}</div>
        <div class="sx-adapt-tools">${kit.minutes()}${kit.equipment()}<div class="sx-adapt-back">${kit.undo()}${kit.reset({ label: 'Back to 35 minutes' })}</div>${kit.status('Try it. This is a sample plan, and nothing is saved.')}</div></div>
        <div class="sx-app sx-plan-app"><p class="sx-app-bar"><b data-view="title">${session.title}</b><span><b data-view="total">${session.minutes}</b> min</span></p>${kit.blocks({ session })}</div></div>
        ${kit.ledger({ level: 3 })}
        <p class="sx-adapt-more"><a class="sx-link" href="${base}use-cases/">Find your own starting point</a><a class="sx-link" href="${base}how-it-works/">See how Form works</a></p>
      </section>

      <section class="sx-carry" id="session-carry" ${span.carry} aria-labelledby="session-carry-title">
        <div class="sx-carry-copy">${minutes('carry')}<h2 id="session-carry-title" data-carry-title>Last one. Pick it up and walk.</h2><p data-carry-text>${escapeHtml(block('carry').name)}, ${escapeHtml(block('carry').detail)}. On a short day, this is the part that moves to Friday.</p></div>
        <div class="sx-carry-lane" data-carry><div class="sx-friday" aria-hidden="true" data-friday hidden><i></i><span>Friday</span></div><div class="sx-carry-person">${figure('carry', { t: 0.15 })}</div></div>
      </section>

      <section class="sx-cool" id="session-cool" ${span.cooldown} aria-labelledby="session-cool-title">
        <div class="sx-cool-person">${figure('breathe', { t: 0 })}</div>
        <div class="sx-cool-copy">${minutes('cooldown')}<h2 id="session-cool-title">Breathe out. That was a session.</h2><p>The idea: what you log makes the next one clearer, and you can look back, question it and correct it.</p><p class="sx-cool-sets" data-summary>You haven’t logged a squat yet. <a href="#session-wheel">Go back and add one</a>, or just enjoy the sit.</p></div>
        <div class="sx-cool-weeks"><h3>Sessions, week by week</h3>${pegs(weeks)}<p class="v-small">Weeks 1 to 3 are made up. Log three sets and this week gets its first plate, until you reload.</p></div>
      </section>
      <div class="sx-clock is-aside" aria-hidden="true"><span class="sx-clock-name" data-clock-name>Warm-up</span>${sessionBar(session, { size: 'mini' })}<span class="sx-clock-time"><b data-clock-minutes>0</b> of <span data-clock-total>${session.minutes}</span> min</span></div>

    </div>

    <section class="sx-look" id="demo" aria-labelledby="session-look-title">
      <div class="sx-look-copy"><h2 id="session-look-title">Now have a look around.</h2><p>This is a different, shorter sample week. Pick a day, change the plan and mark some sets. It shows the experience we’re building.</p><a class="sx-link" href="/app/sample/">Open the full sample workspace</a></div>
      ${demo.replace('<div class="demo-session">', () => `<div class="sx-look-person" data-look-person>${figure('press', { t: 0 })}</div><div class="demo-session">`)}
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
