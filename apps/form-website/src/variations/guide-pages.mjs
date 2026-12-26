import {escapeHtml as e, safeHref} from '../shell.mjs';
import {pen} from '../../public/variant-guide-pen.mjs';
import {figure} from '../../public/variant-guide-figures.mjs';
import {BASE, buildSession} from '../../public/session-model.mjs';

const base = '/variations/guide/';
const line = (d, extra = '') => `<path pathLength="1" d="${d}"${extra}/>`;
const fill = (d, tone) => `<path class="gp-fill" d="${d}" style="fill:var(--g-${tone})"/>`;
const word = (x, y, text, turn = 0, extra = '') => `<text x="${x}" y="${y}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}${extra}>${e(text)}</text>`;
const doodle = (id, width, height, body) => `<svg class="gp-doodle gp-doodle-${id}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true" focusable="false">${body}</svg>`;

/** One pen drawing for each article, about that article's own subject. */
const doodles = {
  'a-movement-week-that-fits': () => doodle('week', 322, 226,
    fill('M66 84l40-3 2 46-41 2Z', 'mint') + fill('M250 80l38 3-1 45-39-1Z', 'mint')
    + line('M16 82c42-4 86-5 130-3 48 2 98 0 160 1M14 130c50-3 96-1 146-2s100 1 148-1M16 82c-2 16-1 32-2 48M62 80c2 18 0 32 2 49M107 79c0 18 2 34 1 50M151 80c1 16-1 32 1 48M203 79c-1 17 1 33 0 49M248 80c1 17-1 32 0 48M306 80c2 16 0 32 2 47')
    + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => word([32, 80, 122, 172, 218, 262, 288][i] - (i === 6 ? 2 : 0), 70, i === 6 ? '' : day)).join('')
    + line('M160 90c12 10 22 20 34 30M194 88c-10 12-22 22-34 34') + line('M76 106l9 11 18-24') + line('M258 106l9 11 17-24')
    + line('M178 140c6 40 74 46 88 2M256 150l10-10 9 11') + word(118, 200, 'late shift?', -3) + word(214, 214, 'move it', -4)
    + word(20, 26, 'the week you really have', -2)),
  'a-clearance-note-is-not-a-training-program': () => doodle('clearance', 250, 176,
    line('M18 34c44-3 78-2 118-4M18 68c30-2 58-1 92-3M18 102c40-2 70 0 104-3') + word(20, 26, 'who said it?') + word(20, 60, 'and when?') + word(20, 94, 'which limits?')
    + line('M70 76c40-10 82-2 80 14-2 18-60 22-106 16C4 100 2 82 40 76c14-3 30-4 46-3') + line('M158 92c20-2 30 10 34 30M181 112l12 12 8-15') + word(148, 150, 'keep these', -4) + word(148, 170, 'together', -4)),
  'a-routine-map-without-a-weight-promise': () => doodle('map', 256, 184,
    fill('M100 74l20-26 24 4 14 24-12 22-32 2Z', 'coral')
    + line('M14 140c26 2 30-34 54-42 12-4 18-6 28-6') + line('M100 74l20-26 24 4 14 24-12 22-32 2ZM120 48l8 22 30 6M128 70l-14 30') + line('M66 99c6 40 44 58 84 46 30-10 36-42 82-50') + line('M221 82l14 12-12 14')
    + line('M8 132c8-8 14 4 6 12-8 6-14-4-6-12') + word(98, 34, 'the usual snag', 3) + word(70, 176, 'another way round', -3)),
  'ask-about-access-before-a-visit': () => doodle('access', 256, 190,
    fill('M150 58l58-2 1 92-59 1Z', 'sky')
    + line('M150 150c-2-32-1-62 0-92 20-3 38-3 58-2 1 32 0 62 1 93') + line('M194 104c4-2 7 2 4 5s-8-1-4-5') + line('M10 174c48-2 90-18 140-24M209 149c14 0 28 1 42 0M10 174c80 2 160 1 241 0')
    + line('M150 40c20-2 38-1 58-2M158 32l-9 8 9 8M200 31l9 7-8 9') + word(138, 20, 'how wide?', -2) + word(14, 116, 'a ramp,', -6) + word(18, 138, 'or steps?', -6)),
  'before-your-first-strength-plan': () => doodle('first', 262, 196,
    fill('M36 92l22-2 1 62-22 1Z', 'amber') + fill('M142 90l22 1-1 61-22 0Z', 'amber')
    + line('M36 92c8-2 15-1 22-2 2 20 0 42 1 62-8 1-15 0-22 1-2-20 0-41-1-61') + line('M142 90c8 0 14 1 22 1 0 21-1 41-1 61-8 0-14 1-22 0 0-21 1-41 1-62') + line('M24 106c-2 11-1 22 0 32M176 106c2 11 1 22 0 32M59 118c28-2 54-1 82-2M59 127c28-1 54 0 82-1')
    + line('M178 78c-14 8-26 12-32 10 6-6 10-12 12-20C130 52 146 14 204 14c50 0 72 22 62 42-10 22-52 28-88 22') + word(162, 42, 'who can I') + word(170, 62, 'ask here?') + word(44, 188, 'a good first question', -2)),
  'keep-your-discharge-instructions-readable': () => doodle('discharge', 276, 178,
    fill('M14 60l128-4 2 24-129 3Z', 'sun')
    + line('M14 18c46-3 90-3 140-2 2 50 0 100 2 154-48 2-94 0-142 1-2-50 1-102 0-153') + line('M30 38c30-2 60-1 92-2M30 68c36-1 60-2 96-2M30 98c30 0 58-2 104-2M30 128c26-1 50 0 78-1M30 150c20 0 40-1 62-1')
    + line('M164 66l10 12 20-28') + word(200, 72, 'still true') + line('M166 128c-6-14 20-18 18-4-2 8-10 8-9 18M175 152l1 1') + word(196, 140, 'ask at the', -2) + word(196, 160, 'follow-up', -2)),
  'review-your-week-without-chasing-a-streak': () => doodle('review', 268, 172,
    line('M20 40c10-14 32-10 32 6s-26 22-36 8c-4-6 0-14 8-18') + line('M122 38c10-14 32-10 32 6s-26 22-36 8c-4-6 0-14 8-18') + line('M224 40c10-14 32-10 32 6s-26 22-36 8c-4-6 0-14 8-18')
    + line('M62 46c14-6 30-6 44-1M98 36l10 9-12 8M164 46c14-6 30-6 44-1M200 36l10 9-12 8') + word(10, 92, 'before') + word(108, 92, 'during') + word(218, 92, 'after')
    + line('M40 124v28M52 122v30M64 124v28M76 122v29M34 146c18-6 34-14 52-22') + line('M28 116c22 14 42 26 68 42M98 114c-22 16-46 32-72 46') + word(116, 142, 'no streak to keep', -2))
};
const whole = text => e(text).replace(/\w+-\w+/g, '<span class="gp-whole">$&</span>');
const slugOf = article => article.slug ?? article.href.split('/').filter(Boolean).at(-1);

// How each note is cut, folded and tilted. "v" folds along an upright crease, "h" along a level one.
const cuts = {
  'a-movement-week-that-fits': {fold: 'v', tone: 'paper', back: 'sun', tilt: -1.4, verb: 'Plan the week'},
  'a-clearance-note-is-not-a-training-program': {fold: 'h', tone: 'pink', back: 'paper', tilt: 2.2, verb: 'Read the note'},
  'a-routine-map-without-a-weight-promise': {fold: 'v', tone: 'mint', back: 'paper', tilt: 1.1, verb: 'Follow the map'},
  'ask-about-access-before-a-visit': {fold: 'v', tone: 'paper', back: 'paper', tilt: 1.2, verb: 'See the questions'},
  'before-your-first-strength-plan': {fold: 'v', tone: 'sun', back: 'paper', tilt: -1.6, verb: 'Start with questions'},
  'keep-your-discharge-instructions-readable': {fold: 'h', tone: 'sky', back: 'paper', tilt: 1.8, verb: 'Sort the page'},
  'review-your-week-without-chasing-a-streak': {fold: 'v', tone: 'lilac', back: 'paper', tilt: -1, verb: 'Look back kindly'}
};
const spare = {fold: 'h', tone: 'paper', back: 'sun', tilt: -1, verb: 'Read it'};

/** A folded note. The whole paper is one link, named by its title. */
function note(article, {level = 3, index = 0, size = ''} = {}) {
  const slug = slugOf(article), cut = cuts[slug] ?? spare, id = `note-${slug}`;
  return `<article class="gp-note gp-cut-${cuts[slug] ? slug.split('-').slice(0, 3).join('-') : 'spare'} gp-fold-${cut.fold}${size ? ` gp-note-${size}` : ''}" data-arrive style="--tilt:${cut.tilt}deg;--i:${index};--paper:var(--g-${cut.tone});--back:var(--g-${cut.back})${cut.back === 'sun' ? ';--crease:rgb(214 120 0/.4)' : ''}"><a href="${e(safeHref(article.href))}" aria-labelledby="${e(id)}" aria-describedby="${e(id)}-about"><i class="gp-cast" aria-hidden="true"></i><div class="gp-face gp-face-a"><h${level} id="${e(id)}">${whole(article.title)}</h${level}><p id="${e(id)}-about">${e(article.description)}</p></div><div class="gp-face gp-face-b">${doodles[slug]?.() ?? ''}<span class="gp-more" aria-hidden="true">${cut.verb} <span>→</span></span></div><i class="gp-ear" aria-hidden="true"></i></a></article>`;
}

/** A blue ballpoint, lying where someone left it. */
const ballpoint = (className = '') => `<svg class="gp-pen ${className}" viewBox="0 0 220 26" width="220" height="26" aria-hidden="true" focusable="false"><path d="M2 13 26 6h12v14H26Z" fill="#fffefb" stroke="#191c24" stroke-width="1.6" stroke-linejoin="round"/><path d="M2 13l9-2.6v5.2Z" fill="#191c24"/><path d="M38 5h120v16H38Z" fill="#2344c4"/><path d="M38 8h120v3H38Z" fill="#fff" opacity=".35"/><path d="M158 5h40c8 0 12 4 12 8s-4 8-12 8h-40Z" fill="#ffcf5c"/><path d="M150 1h44c4 0 4 5 0 5h-44Z" fill="#191c24"/></svg>`;

/** The reading cards on the home page. `articles` hold raw {href,title,description}. */
export const reading = articles => {
  const lead = articles.findIndex(article => slugOf(article) === 'a-movement-week-that-fits');
  const order = lead > 0 ? [articles[lead], ...articles.filter((_, index) => index !== lead)] : articles;
  return `<div class="gp-desk">${order.map((article, index) => note(article, {index, size: index ? '' : 'lead'})).join('')}<div class="gp-desk-pen" data-arrive aria-hidden="true">${ballpoint()}</div></div>`;
};

const tick = '<svg class="gp-tick" viewBox="0 0 30 26" width="30" height="26" aria-hidden="true" focusable="false"><path pathLength="1" d="M3 13c4 3 6 6 8 10C15 14 20 7 27 2"/></svg>';
/** What is real is cut out of coloured paper. What is only intended is still a dashed outline. */
const cross = '<svg class="gp-tick" viewBox="0 0 30 26" width="30" height="26" aria-hidden="true" focusable="false"><path pathLength="1" d="M5 3c7 6 14 13 20 20"/><path pathLength="1" d="M25 4C18 10 10 17 4 23"/></svg>';
const nowAndLater = ({now, later, never = false, nowTitle = 'Works in this preview', laterTitle = 'Not here yet', nowNote = '', laterNote = '', }) => `<div class="gp-status">
  <section class="gp-now" data-arrive><h2>${nowTitle}</h2><ul>${now.map((item, index) => `<li style="--i:${index}">${tick}<span>${item}</span></li>`).join('')}</ul>${nowNote ? `<p>${nowNote}</p>` : ''}</section>
  <section class="${never ? 'gp-wont' : 'gp-later'}" data-arrive><h2>${laterTitle}</h2><ul>${later.map((item, index) => `<li style="--i:${index}">${never ? `${cross}<span>${item}</span>` : item}</li>`).join('')}</ul>${laterNote ? `<p>${laterNote}</p>` : ''}</section>
</div>`;

const sample = (demo, title, text, open) => `<section class="g-band g-band-sun gp-sample" aria-labelledby="sample-title"><div class="g-band-in"><div class="gp-sample-head"><h2 id="sample-title">${title}</h2><p>${text}</p></div>${demo({open})}</div></section>`;

/* How it works: each part of the leaflet already shows a small piece of its own screen. */
const mini = (tones, extra = '') => `<span class="gp-mini"${extra}>${tones.map(tone => `<i style="--tone:var(--g-${tone})"></i>`).join('')}</span>`;
const week = ['amber', 'sky', 'coral', 'leaf'];
const tallyMarks = doodle('sets', 92, 62, line('M12 8c2 16-2 32 1 46') + line('M34 6c-2 18 2 32-1 48') + '<path class="gp-ghost" d="M56 8c2 16-2 30 1 45"/>');
const bars = `<svg class="gp-doodle gp-bars" viewBox="0 0 150 92" width="150" height="92" aria-hidden="true" focusable="false"><g><path d="M16 84V52l26-2v34Z"/><path d="M62 84V30l27-1v55Z"/><path d="M109 84V51l26 1v32Z"/></g>${line('M4 85c46-3 94-2 142-1')}${word(24, 42, '2')}${word(71, 20, '3')}${word(117, 42, '2')}</svg>`;
const parts = [
  ['today', 'Today', 'Find a clear starting point.', 'mint', `<span class="gp-lineup">${[['squat', 'amber'], ['push', 'sky'], ['pull', 'coral'], ['deadbug', 'leaf']].map(([id, tone]) => `<i style="--tone:var(--g-${tone})">${figure(id)}</i>`).join('')}</span><span class="gp-live-word">Monday, 30 min</span>`],
  ['plan', 'Plan', 'Look over the week, and see the reasons behind it.', 'sky', ['Mon', 'Wed', 'Fri'].map((day, index) => `<span class="gp-day"><b>${day}</b>${mini(week, ` style="--i:${index}"`)}</span>`).join('')],
  ['workout', 'Workout', 'Write down what really happened.', 'coral', `<span class="gp-sets">${figure('squat', {className: 'gp-leaf-figure'})}${tallyMarks}</span><span class="gp-live-word">2 of 3 sets</span>`],
  ['progress', 'Progress', 'See what you have confirmed you did, with no promised results.', 'pink', `${bars}<span class="gp-live-word">sessions a week</span>`],
  ['coach', 'Coach', 'Ask questions, and understand a change.', 'lilac', '<span class="g-hand gp-why">but why?</span>']
];
const ring = '<svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M58 9C108 1 176 6 191 32c12 26-44 42-100 43C40 76 5 62 8 38 11 16 62 5 118 7c22 1 40 4 52 10"/></svg>';
const leaflet = open => `<ol class="gp-leaflet">${parts.map(([id, name, text, tone, live], index) => `<li class="gp-leaf-${id}" style="--n:${index};--s:${index % 2 ? -1 : 1};--tone:var(--g-${tone})"><a href="#demo" data-demo-jump="${id}"${id === open ? ' aria-current="true"' : ''}><h3><span class="gp-ring">${name}${ring}</span></h3><p>${text}</p><span class="gp-live" aria-hidden="true">${live}</span></a></li>`).join('')}</ol>`;

const howPage = demo => ({path: 'how-it-works/index.html', title: 'How Form works', active: 'how', body: `
  <section class="g-band g-band-pen gp-how-top" aria-labelledby="how-title"><div class="g-band-in"><h1 id="how-title">A plan you can ${pen.circle('understand.')}</h1><p>Form is being built as a more personal way into strength and movement. It has five parts, and they are meant to work as one.</p></div></section>
  <section class="g-band g-band-sun gp-how" aria-labelledby="parts-title"><div class="g-band-in"><div class="gp-how-head"><h2 id="parts-title">Pick a part. The sample ${pen.underline('turns to it.')}</h2><p>It all runs in your browser with made-up data, and starts fresh when you reload.</p></div><div class="gp-how-pair">${leaflet('today')}${demo({open: 'today'})}</div></div></section>
  <section class="gp-room gp-honest" aria-label="What works now and what is still to come">${nowAndLater({
    now: ['Moving between the five parts', 'Choosing how long the sample session is', 'Marking sample sets as done', 'Reading written example answers'],
    nowNote: 'All with made-up data that lives only on this page.',
    later: ['Suggestions made for you', 'Logging in as a member', 'Paying', 'Coaching by voice', 'Checking a photo', 'Keeping your phone in step'],
    laterNote: 'These are ideas we intend to build. None of them is available on this website.'
  })}</section>
  <section class="gp-room gp-onward"><h2>Which one ${pen.swipe('sounds like you?')}</h2><a class="g-link" href="${base}use-cases/">Find a starting point <span aria-hidden="true">→</span></a></section>`});

/* Pick a line in your own voice, and one sample plan refolds beside it. The choice works in CSS alone. */
const plan = (state, {open = {}, shut = false} = {}) => `<ol class="gp-fold${shut ? ' gp-fold-shut' : ''}">${buildSession(state).blocks.map((block, index) => {
  const tone = {warmup: 'mint', squat: 'amber', pull: 'coral', push: 'sky', carry: 'lilac', cooldown: 'mint'}[block.id], moved = !block.minutes;
  return `<li class="${moved ? 'gp-tucked' : ''}" data-part="${block.id}" style="--m:${block.minutes};--s:${index % 2 ? -1 : 1};--tone:var(--g-${tone})"><span class="gp-part">${e(block.name)}${open[block.id] ? '<b class="g-hand" aria-hidden="true">?</b>' : ''}${moved ? `<span class="gp-hush">. ${e(block.detail)}</span>` : ''}</span>${shut || moved ? '' : `${figure(block.id, {equipment: state.equipment})}<span class="gp-min">${block.minutes}<i> min</i></span>`}</li>`;
}).join('')}</ol>`;
const phone = body => `<div class="gp-phone"><svg viewBox="0 0 300 560" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path vector-effect="non-scaling-stroke" d="M46 5C120 1 200 4 258 5c24 2 36 16 37 40 3 150-1 320 0 468-1 26-14 40-38 42-70 4-140 0-212 1C20 554 7 540 5 514 3 360 7 200 5 48 6 22 20 8 46 5Z"/><path vector-effect="non-scaling-stroke" d="M126 20c16-2 32-1 48 0"/></svg>${body}</div>`;
const pointer = (way, d) => `<svg class="gp-doodle gp-point gp-point-${way}" viewBox="0 0 70 40" width="70" height="40" aria-hidden="true" focusable="false">${d}</svg>`;
const pointers = [
  pointer('kept', line('M66 30C48 36 24 30 8 14') + line('M6 32 5 12l19 4')), pointer('out', line('M66 10C50 24 28 30 8 28') + line('M22 16 6 28l17 9')), pointer('ask', line('M66 28C46 20 28 18 8 20') + line('M22 8 6 20l17 11'))
];
const voices = [
  {id: 'everyday-strength', say: 'Some weeks are all over the place.',
    screen: phone(`<p class="gp-screen-top"><b>Monday</b><span class="gp-screen-min"><s>35</s> <strong>20</strong> min</span></p>${plan({...BASE, minutes: 20})}<p class="g-hand gp-saved">15 min back</p><p class="gp-screen-small">Made-up sample</p>`),
    kept: 'All three main lifts, one set shorter.', out: 'The carry. It moves to Friday.', ask: 'How long have I really got today?'},
  {id: 'movement-after-weight-loss', say: 'My body has changed.',
    screen: phone(`<p class="gp-screen-top"><b>A new page</b><span class="gp-screen-min"><strong>35</strong> min</span></p>${plan({...BASE, equipment: 'bodyweight'}, {open: {squat: true, pull: true, push: true}})}<p class="gp-screen-small">Made-up sample</p>`),
    kept: 'Your goal, and room to question every part.', out: 'Promises about weight or results.', ask: 'Does this suit me now? Form can’t tell you that.'},
  {id: 'returning-to-movement', say: 'I’m coming back from an injury.',
    screen: phone(`<p class="gp-screen-top"><b>First things first</b></p><div class="gp-care"><svg class="gp-paperclip" viewBox="0 0 34 84" width="34" height="84" aria-hidden="true" focusable="false"><path d="M10 24v36c0 18 18 18 18 0V18C28 4 6 4 6 18v46"/></svg><b>From my clinician</b><ul class="g-hand"><li>What am I cleared for?</li><li>Which limits still apply?</li><li>Who do I ask next?</li></ul></div>${plan(BASE, {shut: true})}<p class="gp-screen-small">Made-up sample</p>`),
    kept: 'Your clinician’s guidance, right on top.', out: 'Any guess about whether you are ready.', ask: 'What do my instructions cover, and what do they leave out?'}
];
export const pick = ({title = `Which one sounds ${pen.underline('like you?')}`} = {}) => `<section class="g-band gp-pick" aria-labelledby="pick-title" data-pick><div class="g-band-in"><div class="gp-pick-ask"><h2 id="pick-title">${title}</h2><fieldset class="gp-voices"><legend class="gp-hush">Pick a line. The sample plan beside it changes.</legend>${voices.map((voice, index) => `<label class="gp-voice"><input type="radio" name="gp-voice" value="${voice.id}"${index ? '' : ' checked'}><span>“${voice.say}”</span><svg class="gp-tick" viewBox="0 0 30 26" width="30" height="26" aria-hidden="true" focusable="false"><path pathLength="1" d="M3 13c4 3 6 6 8 10C15 14 20 7 27 2"/></svg></label>`).join('')}</fieldset></div>
  <div class="gp-takes" aria-live="polite" data-arrive>${voices.map(voice => `<div class="gp-take" data-take="${voice.id}">${voice.screen}<div class="gp-take-notes"><dl><div><dt>Kept</dt><dd class="g-hand">${pointers[0]}<span>${voice.kept}</span></dd></div><div><dt>Left out</dt><dd class="g-hand">${pointers[1]}<span>${voice.out}</span></dd></div><div><dt>Ask first</dt><dd class="g-hand">${pointers[2]}<span>${voice.ask}</span></dd></div></dl><a class="gp-take-more" href="${base}use-cases/${voice.id}/">Read more about this start</a></div></div>`).join('')}</div></div></section>`;

/* Use cases: each starting point has its own piece of paper and its own small story. */
const stripArt = () => `<div class="gp-strip-art" data-arrive aria-hidden="true">${[['mint', 'warm-up', .95], ['amber', 'squat', 1.15], ['coral', 'row', 1.05], ['sky', 'press', 1], ['lilac', 'carry', .95]].map(([tone, name, wide], index) => `<span style="--tone:var(--g-${tone});--wide:${wide}">${name === 'carry' ? '' : `<b>${name}</b>`}</span>`).join('')}<div class="gp-strip-note"><svg class="gp-doodle" viewBox="0 0 70 44" width="70" height="44">${line('M64 36C48 40 22 34 8 14M4 30 6 10l18 7')}</svg><em class="g-hand">carry can wait till Friday</em></div></div>`;
const askArt = () => `<div class="gp-ask-art" data-arrive aria-hidden="true">${figure('carry', {className: 'gp-ask-figure'})}<span class="gp-slip" style="--turn:-5deg;--i:0">What suits me now?</span><span class="gp-slip" style="--turn:4deg;--i:1">What can stay?</span><span class="gp-slip" style="--turn:-2deg;--i:2">Who should I ask?</span></div>`;
const clipArt = () => `<div class="gp-clip-art" data-arrive aria-hidden="true"><div class="gp-sheet gp-sheet-plan"><b>The plan</b>${doodle('lines', 200, 70, line('M4 14c50-3 100-2 180-3M4 38c60-3 90-1 150-2M4 60c30-2 60-1 96-2'))}</div><div class="gp-sheet gp-sheet-care"><b>From your clinician</b>${doodle('lines', 200, 84, line('M4 14c40-3 90-2 170-3M4 40c60-3 100-2 186-2M4 66c30-2 50-1 84-2'))}<svg class="gp-paperclip" viewBox="0 0 34 84" width="34" height="84"><path d="M10 24v36c0 18 18 18 18 0V18C28 4 6 4 6 18v46"/></svg></div><span class="gp-clip-note"><svg class="gp-doodle" viewBox="0 0 60 44" width="60" height="44">${line('M56 36C36 42 16 32 10 10M2 24 9 8l16 9')}</svg><em class="g-hand">this goes on top</em></span></div>`;

const cases = {
  'everyday-strength': {
    art: stripArt, hero: 'Strength around ' + pen.underline('real life'),
    text: 'A shorter session, different equipment, a week that went its own way. See how a plan could bend with your day and still make sense.',
    story: `<div class="gp-loop"><h2>Four small steps, round and round.</h2><p>Form is being built around keeping the point of a session, even when the day changes.</p><div class="gp-loop-ring" data-arrive>${['over', 'down', 'back', 'up'].map(way => `<svg class="gp-doodle gp-turn gp-turn-${way}" viewBox="0 0 84 40" width="84" height="40" aria-hidden="true" focusable="false">${line('M6 26C24 6 52 4 74 20')}${line('M60 24l16-2-3-16')}</svg>`).join('')}<ol><li><b>Say</b> what your day looks like.</li><li><b>Look over</b> the plan it suggests.</li><li><b>Change</b> what does not fit.</li><li><b>Write down</b> what you really did.</li></ol></div></div>`,
    now: ['Pick a length for a made-up session', 'Mark sample sets and watch the count'], later: ['A training plan made for you'],
    laterNote: 'The sample is the same for everyone.', related: 'For a week that never goes to plan', ask: 'Make it shorter', open: 'plan'
  },
  'movement-after-weight-loss': {
    art: askArt, hero: `Movement after ${pen.underline('weight loss')}`,
    text: 'A place to explore a new routine, and to ask better questions about strength and movement. No weight-loss or clinical results are promised.',
    story: `<div class="gp-visible"><h2>When the old plan no longer fits</h2><p>Your body or your routine changes, and the plan you had can feel like someone else’s. Form is meant to keep three things where you can see them.</p><ul data-arrive><li>your goals</li><li>what is going on around them</li><li>what was changed</li></ul></div>`,
    now: ['See the idea, using a made-up plan', 'Try the tabs and the sample answers'], later: ['Tell what is safe for you', 'Tell what suits you'],
    laterTitle: 'It cannot do this', laterNote: 'Your own circumstances need someone who knows them.', related: 'For a routine with no promise attached', ask: 'Look around the sample', open: 'workout'
  },
  'returning-to-movement': {
    art: clipArt, hero: `Returning to ${pen.underline('movement')}`,
    text: 'After illness or injury, your clinician’s guidance comes first. Explore how clearance notes and training notes could be kept clear, side by side.',
    story: `<div class="gp-first"><h2>Your clinician first. ${pen.swipe('Then the plan.')}</h2><p>Follow the instructions and limits your clinician gives you. Form does not replace clinical care, and it does not judge whether you are ready to exercise again.</p><p>This page is general information for planning. It is not rehabilitation, diagnosis or treatment. Form’s part is meant to be small: helping you keep the notes around a plan in order, so you can look it over and question it.</p></div>`,
    now: ['See how a plan and its notes could sit together', 'Try the sample with made-up data'], later: ['Say you are ready to exercise', 'Diagnose, treat or rehabilitate', 'Replace your clinician'],
    laterTitle: 'It does not do this', laterNote: '', related: 'For the notes you carry home', ask: 'Look around the sample'
  }
};
const known = item => cases[item.id] ?? {art: askArt, hero: e(item.name), text: e(item.text), story: `<div class="gp-visible"><h2>Your day comes first.</h2><p>${e(item.detail)}</p></div>`, now: ['Try the sample with made-up data'], later: ['A plan made for you'], related: 'Related reading', ask: 'Look around the sample'};

const useCasesPage = useCases => ({path: 'use-cases/index.html', title: 'Room for real life', active: 'use-cases', body: `
  <section class="gp-room gp-cases-top"><h1>Room for ${pen.swipe('real life.')}</h1><p>Three different places to start from, each with its own limits said out loud. They show a product that is still being made.</p></section>
  ${pick()}
  <section class="gp-room gp-cases" aria-label="The three starting points">${useCases.map(item => `<article class="gp-case gp-case-${e(item.id)}"><div class="gp-case-words"><h2>${e(item.name)}</h2><p>${known(item).text}</p><a class="g-link" href="${base}use-cases/${e(item.id)}/" aria-label="Read more: ${e(item.name)}">Read more <span aria-hidden="true">→</span></a></div>${known(item).art()}</article>`).join('')}</section>`});

const casePage = (item, {demo, articles}) => {
  const view = known(item), related = articles.find(article => article.href.endsWith(`/${item.reading}/`));
  return {path: `use-cases/${item.id}/index.html`, title: item.name, active: 'use-cases', body: `
  <section class="gp-room gp-case-top gp-top-${e(item.id)}"><div class="gp-case-top-words"><h1>${view.hero}</h1><p>${view.text}</p><p class="g-actions"><a class="v-button" href="#demo">${view.ask}</a><a class="g-link" href="${base}use-cases/">All starting points</a></p></div>${view.art()}</section>
  <section class="gp-room gp-story">${view.story}${related ? `<div class="gp-story-note"><p class="g-hand">${view.related}</p>${note(related, {size: 'slim'})}</div>` : ''}</section>
  ${sample(demo, 'Have a look around.', 'Made-up sessions and sample sets. Nothing you tap is saved or sent.', view.open ?? 'today')}
  <section class="gp-room gp-honest" aria-label="What the preview does and does not do">${nowAndLater({now: view.now, later: view.later, nowTitle: 'The preview does this', laterTitle: view.laterTitle ?? 'It does not do this', laterNote: view.laterNote, never: true})}</section>`};
};

/* Journal */
const journalPage = articles => {
  // The wall alternates wide and tall papers, so the order follows their shapes. Anything new joins at the end.
  const shape = ['a-movement-week-that-fits', 'a-clearance-note-is-not-a-training-program', 'a-routine-map-without-a-weight-promise', 'keep-your-discharge-instructions-readable', 'ask-about-access-before-a-visit', 'before-your-first-strength-plan', 'review-your-week-without-chasing-a-streak'];
  const place = article => { const at = shape.indexOf(slugOf(article)); return at < 0 ? shape.length : at; };
  const order = [...articles].sort((a, b) => place(a) - place(b));
  return {path: 'journal/index.html', title: 'The Form journal', active: 'journal', body: `
  <section class="gp-room gp-journal-top"><h1>The Form ${pen.circle('journal')}</h1><p>General information and practical prompts for planning, with every source linked. Each piece says how it was reviewed, because an editor’s review is not a clinical one.</p></section>
  <section class="gp-room gp-wall" aria-label="Journal articles">${order.map((article, index) => note(article, {level: 2, index: index % 2, size: index ? '' : 'lead'})).join('')}</section>`};
};

const articlePage = (article, articles) => {
  let body = article.record.html.match(/<article class="ed-article">([\s\S]*?)<\/article>/)?.[1];
  if (!body) throw new Error('Expected reviewed article body');
  // The reviewed words stay exactly as they are. Only the headings gain a span for the highlighter.
  body = body.replaceAll('href="/journal/"', `href="${base}journal/"`).replace(/<h2>([\s\S]*?)<\/h2>/g, '<h2><span class="gp-marker" data-arrive>$1</span></h2>')
    .replace(/(Editorial review )(\d{4}-\d\d-\d\d)/, '$1<span class="gp-whole">$2</span>');
  const slug = slugOf(article), at = articles.findIndex(other => slugOf(other) === slug);
  const next = [1, 2].map(step => articles[(at + step) % articles.length]).filter((other, index, list) => slugOf(other) !== slug && list.indexOf(other) === index);
  return {path: `journal/${slug}/index.html`, title: article.title, active: 'journal', body: `
  <div class="gp-room gp-read" data-read style="--paper:var(--g-${(cuts[slug] ?? spare).tone})"><div class="gp-read-art" aria-hidden="true">${doodles[slug]?.() ?? ''}</div><div class="gp-margin" data-margin aria-hidden="true" hidden>${ballpoint()}<span class="g-hand gp-margin-note" data-margin-note>worth copying onto paper</span></div><article class="gp-article">${body}</article></div>
  <section class="gp-room gp-next" aria-labelledby="next-title"><h2 id="next-title">Two more for ${pen.underline('later.')}</h2><div class="gp-next-notes">${next.map((other, index) => note(other, {index})).join('')}</div></section>`};
};

/* Account and privacy */
const box = done => `<svg class="gp-box" viewBox="0 0 48 44" width="48" height="44" aria-hidden="true" focusable="false"><path pathLength="1" d="M8 12c10-2 18-1 28-2 1 9 0 18 1 28-10 1-19 0-28 1-1-9 1-18 0-28"/>${done ? '<path class="gp-box-tick" pathLength="1" d="M14 22c4 3 6 7 8 11C27 21 34 11 44 3"/>' : ''}</svg>`;
const accountPage = demo => ({path: 'account/index.html', title: 'Account availability', active: '', body: `
  <section class="gp-room gp-account"><div class="gp-account-words"><h1>Explore ${pen.circle('first.')}</h1><p>You can look at everything here without an account. Real sign-up, login and payment are not open on this website.</p><p class="g-actions"><a class="v-button" href="${base}#demo">Try the sample <span aria-hidden="true">→</span></a></p></div>
  <div class="gp-pad"><h2>What you can do today</h2><ul class="gp-checks"><li>${box(true)}Look around the website</li><li>${box(true)}Try the sample</li></ul><h2>What has to wait</h2><ul class="gp-checks gp-checks-wait"><li>${box(false)}Sign up</li><li>${box(false)}Log in</li><li>${box(false)}Pay, or cancel</li></ul><p class="g-hand gp-pad-note" aria-hidden="true">not yet!</p></div></section>
  <section class="gp-room gp-before" aria-labelledby="before-title"><h2 id="before-title">Before accounts can open</h2><ul>
    <li data-arrive><h3>A secure connection</h3><p>This website needs a checked, secure line to Form’s own service. The private connection used while building does not count.</p></li>
    <li data-arrive style="--i:1"><h3>A login that holds</h3><p>Signing in, and staying signed in safely, has to be tested from start to finish.</p></li>
    <li data-arrive style="--i:2"><h3>Payment both ways</h3><p>Buying and cancelling both have to be tested with a payment provider.</p></li></ul>
    <div class="gp-before-end" data-arrive>${doodle('one', 330, 170, fill('M168 34l136-3 2 88-137 3Z', 'sky') + fill('M22 22l58-2 2 122-59 2Z', 'mint') + line('M22 22c18-3 40-2 58-2 3 40 1 82 2 122-20 3-40 1-59 2-3-40 0-82-1-122M42 32c6-1 12 0 18-1') + line('M168 34c44-4 90-2 136-3 3 30 1 58 2 88-46 3-92 1-137 3-2-30 0-58-1-88M148 142c56-4 116-2 176-3') + line('M84 84c20-22 58 24 82 2'))}<p>When it opens, the app and the website are meant to share one account. Form’s own service will hold who you are and what your membership includes, so both places agree. Trying the sample does not start a membership.</p></div></section>`});

const privacyPage = () => ({path: 'privacy/index.html', title: 'Privacy and choices', active: '', body: `
  <section class="gp-room gp-privacy"><div class="gp-privacy-words"><h1>A clear ${pen.underline('preview.')}</h1><p>The samples on this website do not collect passwords, photos, sound from your microphone or answers about your health.</p></div>
  <div class="gp-scribble" data-scribble><h2>What you tap stays on the page.</h2><p>The sets you mark, the length you choose and the example you pick live in this page’s memory. They are not sent to an account, not saved in your browser and not used for analytics. Reload, and they are gone.</p><div class="gp-tally" data-tally hidden><button type="button" class="v-button" data-tally-add>Leave a mark</button><svg viewBox="0 0 360 96" aria-hidden="true" focusable="false" data-tally-ink></svg><div class="gp-tally-after"><p role="status" aria-live="polite" data-tally-status>Try it. Leave a few marks, then reload.</p><button type="button" class="gp-reload" data-tally-reload>Reload the page</button></div></div></div></section>
  <section class="gp-room gp-choices" aria-labelledby="choices-title"><h2 id="choices-title">Later features, ${pen.swipe('separate choices.')}</h2><ul data-arrive><li><h3>Saving your progress</h3>${box(false)}</li><li><h3>Sending anything to an outside AI service</h3>${box(false)}</li><li><h3>Helping to improve or train Form</h3>${box(false)}</li></ul><div class="gp-choices-end"><p>Each of these must be its own choice, and each must be built and checked before it is offered. None of them is switched on here, and this website does not claim that their privacy has been verified.</p><a class="g-link" href="/privacy/">Read the product’s privacy notes <span aria-hidden="true">→</span></a></div></section>`});

/** Inner pages this direction writes itself: [{path, title, active, body}], path relative to variations/guide/. */
export const innerPages = ({articles, useCases, demo}) => [
  howPage(demo), useCasesPage(useCases), ...useCases.map(item => casePage(item, {demo, articles})),
  journalPage(articles), ...articles.map(article => articlePage(article, articles)), accountPage(demo), privacyPage()
];
