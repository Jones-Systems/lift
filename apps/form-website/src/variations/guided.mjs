import { escapeHtml as e } from '../shell.mjs';
import { kit } from '../variation-kit.mjs';
import { buildSession } from '../../public/session-model.mjs';
import { changeLine, detailOf, equipmentAnswer, modeAnswer, nameOf, parts, patternName, patternTabs, placeOf, plainOf, rail, reasonLine, setButtons, timeOptions, walkParts, week } from '../../public/variant-guided-view.mjs';

// The page opens on the usual day. Three questions reshape the same session, and every later section follows it.
export const usual = {mode: 'strength', minutes: 35, equipment: 'dumbbells'};
export const days = [
  {state: {mode: 'strength', minutes: 20, equipment: 'dumbbells'}, title: 'A shorter session'},
  {state: {mode: 'strength', minutes: 35, equipment: 'bodyweight'}, title: 'No equipment'},
  {state: {mode: 'calm', minutes: 20, equipment: 'dumbbells'}, title: 'A calmer day'}
];

const undoIcon = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><path d="M7.5 4.5 3.5 8.5l4 4M4 8.5h7.5a4.5 4.5 0 0 1 0 9H8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const undo = (attribute, label) => `<button type="button" class="g-undo" ${attribute} aria-disabled="true" aria-label="${label}">${undoIcon}<span>Undo</span></button>`;

const question = (id, title, answer, options, open = false) => `<li class="g-q" data-q="${id}"${open ? ' data-open' : ''}>
  <h3><button type="button" class="g-q-head" data-ask="${id}" aria-expanded="${open}" aria-controls="g-q-${id}"><span class="g-q-title">${title}</span><span class="g-q-answer" data-answer="${id}">${answer}</span></button></h3>
  <div class="g-q-body" id="g-q-${id}"><div class="g-q-inner"><div class="g-options g-options-${id}" role="group" aria-label="${title}">${options}</div></div></div>
</li>`;

const start = session => `<section class="g-start v-container" aria-labelledby="g-start-title">
  <div class="g-ask">
    <h1 id="g-start-title">Start where you are.</h1>
    <p class="g-lede">Three short questions, and a session that fits the day you are having.</p>
    <ol class="g-questions" data-questions>
      ${question('mode', 'What suits you today?', modeAnswer.strength, `<button type="button" data-set-mode="strength" aria-pressed="true"><strong>Strength</strong><span>The session planned for today</span></button><button type="button" data-set-mode="calm" aria-pressed="false"><strong>Something calmer</strong><span>Gentle movement and breathing instead</span></button>`, true)}
      ${question('minutes', 'How much time?', '35 minutes', timeOptions(usual).map(minutes => `<button type="button" data-set-minutes="${minutes}" aria-pressed="${minutes === usual.minutes}"><strong>${minutes}</strong><span>minutes</span></button>`).join(''))}
      ${question('equipment', 'What equipment?', equipmentAnswer.dumbbells, Object.entries(equipmentAnswer).map(([id, label]) => `<button type="button" data-set-equipment="${id}" aria-pressed="${id === usual.equipment}"><strong>${label}</strong></button>`).join(''))}
    </ol>
    <div class="g-shortcuts" role="group" aria-label="Or start from a day like this"><p>Or start from a day like this</p><button type="button" class="g-reset" data-day-state='${e(JSON.stringify(usual))}' aria-pressed="true">The usual day</button>${days.map(day => `<button type="button" ${kit.preset(day.state)} aria-pressed="false">${e(day.title)}</button>`).join('')}</div>
  </div>
  <div class="g-sheet" aria-label="Today's example session" role="region">
    <div class="g-sheet-head"><div><p class="g-day">An example Wednesday</p><h2 data-view="title">${e(session.title)}</h2></div><p class="g-total"><strong data-total>${session.minutes}</strong><span> min</span></p></div>
    <div class="g-change"><p data-change-line tabindex="-1">${e(changeLine(usual))}</p>${undo('data-undo', 'Undo the last change')}</div>
    <ol class="g-column" data-column aria-label="Parts of the session, in order">${parts(session)}</ol>
    <div class="g-sheet-foot"><p data-reason>${e(reasonLine(usual))}</p><a class="g-main" href="#session">Try this session</a></div>
    <p class="g-sr" role="status" data-status></p>
  </div>
  <noscript><p class="g-note">The session below is complete, but it needs JavaScript to change with your answers.</p></noscript>
  <p class="g-note">Form is a strength and movement app in development. This is a made-up example, and nothing you tap is saved.</p>
</section>`;

const walk = session => {
  const list = walkParts(session), first = list[0];
  return `<section class="g-walk" id="session" aria-labelledby="g-walk-title" data-walk><div class="v-container">
  <div class="g-walk-top"><h2 id="g-walk-title">Your session, one part at a time</h2><p class="g-walk-count"><strong data-walk-minutes>0</strong> of <span data-walk-total>${session.minutes}</span> min</p></div>
  <ol class="g-rail" data-rail aria-label="Parts of the session">${rail(session, 0)}</ol>
  <div class="g-stage" data-stage>
    <div class="g-stage-words" data-stage-words><p class="g-stage-role" data-stage-role>${e(placeOf(first, 0, list.length))}</p><h3 data-stage-name tabindex="-1">${e(nameOf(first))}</h3><p class="g-stage-detail" data-stage-detail>${e(detailOf(first))}</p><p class="g-stage-plain" data-stage-plain>${e(plainOf(first))}</p></div>
    <div class="g-stage-do">
      <div class="g-sets" data-sets role="group" aria-label="Mark what you have done">${setButtons(first)}</div>
      <div class="g-after"><p data-walk-say role="status">Tap when you have done it.</p>${undo('data-walk-undo', 'Undo the last mark')}</div>
      <p class="g-sr" role="status" data-walk-place></p>
      <div class="g-steps"><button type="button" class="g-quiet" data-walk-back aria-disabled="true">Back</button><button type="button" class="g-main" data-walk-next><span>Next:</span> <span data-next-name>${e(list[1].name)}</span></button><a class="g-main" href="#week" data-walk-week hidden>See it in your week</a></div>
      <div class="g-breath" data-breath-box hidden><button type="button" data-breathe aria-pressed="false">Try five slow breaths</button><p data-breath-say aria-live="polite">About a minute. The screen brightens as you breathe in.</p></div>
    </div>
  </div>
  <p class="g-note">Example numbers only. This is not exercise instruction or a personal assessment.</p>
</div></section>`;
};

const weekSection = () => {
  const list = week(usual), today = list.find(day => day.today);
  return `<section class="g-week v-container" id="week" aria-labelledby="g-week-title">
  <div class="g-week-words"><h2 id="g-week-title">Change today,<br>and the week adjusts</h2><p>When a day gets shorter or calmer, the rest of the week makes room for it. Try it on this Wednesday.</p>
    <div class="g-week-try" role="group" aria-label="Change Wednesday"><button type="button" data-day-state='${e(JSON.stringify(usual))}' aria-pressed="true">35 minutes</button><button type="button" data-day-state='${e(JSON.stringify(days[0].state))}' aria-pressed="false">20 minutes</button><button type="button" data-day-state='${e(JSON.stringify(days[2].state))}' aria-pressed="false">Calmer</button></div>
    <div class="g-change"><p data-change-line tabindex="-1">${e(changeLine(usual))}</p>${undo('data-undo', 'Undo the last change')}</div>
  </div>
  <div class="g-week-chart"><p class="g-chart-title">Minutes each day</p><div class="g-days" data-week>${list.map(day => day.minutes ? `<button type="button" class="g-dayb" data-day-id="${day.id}" aria-pressed="${day.today}" style="--m:${day.minutes}" aria-label="${day.name}, ${day.minutes} minutes"><span class="g-day-num">${day.minutes}</span><span class="g-day-bar"></span><span class="g-day-name">${day.name.slice(0, 3)}</span></button>` : `<div class="g-dayb" data-day-id="${day.id}" style="--m:0"><span class="g-day-num"></span><span class="g-day-bar"></span><span class="g-day-name">${day.name.slice(0, 3)}</span></div>`).join('')}</div>
    <p class="g-day-text" data-day-text><strong>${today.name}: ${e(lowerFirst(today.title))}.</strong> ${e(today.text)}</p></div>
</section>`;
};
const lowerFirst = text => text.charAt(0).toLowerCase() + text.slice(1);

const places = () => `<section class="g-places" aria-labelledby="g-places-title"><div class="v-container">
  <h2 id="g-places-title">The same movement, wherever you are</h2>
  <div class="g-pattern" role="group" aria-label="Kind of movement" data-patterns>${patternTabs('squat')}</div>
  <div class="g-versions">${[['gym', 'At a gym'], ['dumbbells', 'With dumbbells'], ['bodyweight', 'With no equipment']].map(([id, label]) => `<button type="button" class="g-version" data-set-equipment="${id}" aria-pressed="${id === usual.equipment}"><span class="g-version-where">${label}</span><span class="g-version-name" data-version="${id}">${e(patternName('squat', id))}</span><span class="g-version-use"><span class="g-when-off">Use this today</span><span class="g-when-on">In today’s session</span></span></button>`).join('')}</div>
  <div class="g-change"><p data-change-line tabindex="-1">${e(changeLine(usual))}</p>${undo('data-undo', 'Undo the last change')}</div>
</div></section>`;

// The same working sample, introduced in plainer words on this page.
const plainDemo = demo => demo.replace('Interactive example · synthetic data', 'A sample to try').replace('Fictional session history', 'Example sessions each week');

const idea = demo => `<section class="g-idea v-container" id="demo" aria-labelledby="g-idea-title">
  <div class="g-idea-words"><h2 id="g-idea-title">Look around the rest of Form</h2>
    <dl><div><dt>Begin with your day</dt><dd>Your goals, the time you have and the equipment around you are the starting point.</dd></div><div><dt>See what changed, and why</dt><dd>Every adjustment comes with its reason. You can correct anything that is wrong.</dd></div><div><dt>Look back on it</dt><dd>The sets you log become a record you can look back on.</dd></div></dl>
    <p class="g-links"><a href="/variations/guided/how-it-works/">How Form is taking shape</a><a href="/variations/guided/use-cases/">Other starting points</a></p></div>
  ${plainDemo(demo).replace(/<td>(\d)<\/td>/g, '<td><span class="g-tally" style="--n:$1"></span>$1</td>')}
</section>`;

// The planning article leads: a week that fits is this page's own idea.
const lead = articles => [...articles].sort((a, b) => Number(b.href.includes('movement-week')) - Number(a.href.includes('movement-week')));
const blurbs = {
  'a-movement-week-that-fits': 'How to fit movement into the week you actually have.',
  'a-clearance-note-is-not-a-training-program': 'What a clearance note tells you, what it leaves out, and what to ask next.',
  'a-routine-map-without-a-weight-promise': 'Building a habit around your real week, with no promise about weight.'
};
const reading = articles => `<section class="g-reading v-container" aria-labelledby="g-reading-title">
  <div class="g-reading-top"><h2 id="g-reading-title">Worth a read</h2><a href="/variations/guided/journal/">All of the journal</a></div>
  <div class="g-articles">${lead(articles).map(article => `<a class="g-article" href="${e(article.href)}"><h3>${e(article.title)}</h3><p>${e(blurbs[article.slug] ?? article.description)}</p><span class="g-read">Read the article</span></a>`).join('')}</div>
</section>`;

const closing = `<section class="g-close" aria-labelledby="g-close-title"><div class="v-container"><h2 id="g-close-title">Today is a good place to start.</h2><p>Form is still being made. Sign-up is not open yet, so there is nothing to join. The example is yours to try.</p><a class="g-main" href="#g-start-title">Choose your starting point</a></div></section>`;

export function renderVariant({ demo, articles }) {
  const session = buildSession(usual);
  return `<link rel="preload" as="font" type="font/ttf" crossorigin href="/assets/SchibstedGrotesk_400Regular.ttf"><link rel="preload" as="font" type="font/ttf" crossorigin href="/assets/AtkinsonNext400.ttf"><script src="/assets/variant-guided-live.mjs"></script><div class="guided-page" data-light="usual" ${kit.scope(usual)}>
<div class="g-deep">${start(session)}${walk(session)}</div>
<div class="g-paper">${weekSection()}${places()}${idea(demo)}${reading(articles)}</div>
${closing}
</div><script type="module" src="/assets/variant-guided.mjs"></script>`;
}
