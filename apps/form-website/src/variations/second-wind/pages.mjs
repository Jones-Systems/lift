import {variationPage, demoPanel} from '../../variation-kit.mjs';
import {escapeHtml as esc} from '../../shell.mjs';
import {phone, screens} from '../../../public/second-wind-app.mjs';
import {clinicianFirst} from '../../../public/second-wind-pages.mjs';
import {BASE, buildSession} from '../../../public/session-model.mjs';
import {dumbbell, leaf, mug, picture, poplar, pot, put, shadow, sheetPaper, shoe, sprig, swash, sway, tree, whole} from './ending.mjs';

// The inner pages are smaller rooms in the same day. Each opens on one picture that answers the
// breeze, then lays its content out in its own way: a branch, three places, a pile of paper, a page to read.
const scene = (name, inner, box = '0 0 760 560') => `<svg class="sw-scene sw-scene-${name}" viewBox="${box}" aria-hidden="true" focusable="false">${inner}</svg>`;
const knob = (x, y) => `<circle cx="${x}" cy="${y}" r="11" fill="#e0a33b"/>`;

const scenes = {
  // A hallway on a busy day: the bag is packed, and twenty minutes are marked on the clock.
  'everyday-strength': scene('hall', `<path d="M96 210C120 60 330 20 500 44s236 130 214 282-60 178-330 178S66 360 96 210Z" fill="#f8e7c4"/><path d="M250 520L420 250h150L470 520z" fill="#ffe9b4" opacity=".75"/>
<circle cx="664" cy="132" r="54" fill="#fffdf8"/><path d="M664 132V90a42 42 0 0 1 36.400 63z" fill="#e0a33b"/><path d="M664 132V98M664 132l24 14" stroke="#3f1c36" stroke-width="7" stroke-linecap="round"/><circle cx="664" cy="132" r="54" fill="none" stroke="#5b2a4e" stroke-width="9"/>
<path d="M120 122h440" stroke="#7a4069" stroke-width="15" stroke-linecap="round"/>
${sway(4, 180, 122, '<path d="M180 130c-10 16-54 20-66 46-10 30-14 120-10 168 30 12 122 12 152 0 4-48 0-138-10-168-12-26-56-30-66-46z" fill="#5f7f73"/><path d="M180 146v206M180 146l-28 30M180 146l28 30" stroke="#3f6256" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M122 206c-6 40-8 80-6 116M238 206c6 40 8 80 6 116" stroke="#3f6256" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="194" cy="220" r="5" fill="#f3c768"/><circle cx="194" cy="262" r="5" fill="#f3c768"/><circle cx="194" cy="304" r="5" fill="#f3c768"/>')}
${sway(6, 340, 122, `<path d="M300 240c4-70 24-108 40-108s36 38 40 108" fill="none" stroke="#7a4069" stroke-width="10"/><path d="M356 196h34a10 10 0 0 1 10 10v66h-54v-66a10 10 0 0 1 10-10z" fill="#a8789a"/><path d="M356 196h34a10 10 0 0 1 9 14 18 12 0 0 1-52 0 10 10 0 0 1 9-14z" fill="#7a4069"/>${put(304, 262, .5, '<rect x="-20" y="-78" width="40" height="74" rx="13" fill="#5b2a4e"/><rect x="-14" y="-104" width="28" height="30" rx="10" fill="#7a4069"/>', -14)}<path d="M262 238h156l12 138a16 16 0 0 1-16 18H266a16 16 0 0 1-16-18z" fill="#fffdf8"/><path d="M255 316h170l3 34H252z" fill="#7a4069"/><path d="M254 358h175l1 10H253z" fill="#e0a33b"/>`)}
${sway(9, 490, 122, '<path d="M476 128c-14 60-18 150-20 206h40c0-60 0-130 6-198z" fill="#f1e2eb"/><path d="M494 128c18 46 30 100 36 160h38c-10-70-30-126-58-164z" fill="#a8789a"/><path d="M458 292h38v14h-39zM526 250h38l3 14h-39z" fill="#7a4069"/>')}
${[180, 340, 490].map(x => knob(x, 122)).join('')}
<path d="M112 440h452" stroke="#cf9026" stroke-width="24" stroke-linecap="round"/><path d="M112 433h452" stroke="#efb954" stroke-width="8" stroke-linecap="round"/><path d="M150 452l-14 72M526 452l14 72" stroke="#8a560c" stroke-width="13" stroke-linecap="round"/>${shadow(332, 528, 230, 9)}${shoe(236, 524, .86, '#a8789a', '#f1e2eb')}${shoe(276, 530, .96)}${dumbbell(420, 528, .6)}${shadow(674, 530, 70, 8)}${pot(674, 530, .92)}${sprig(674, 428, 1.360, 6, 7)}`),

  // A new path, taken from its very beginning.
  'movement-after-weight-loss': scene('path', `<circle cx="520" cy="190" r="156" fill="#f3c768" opacity=".28"/><circle cx="520" cy="190" r="112" fill="#efb954" opacity=".45"/><circle cx="520" cy="190" r="74" fill="#e0a33b"/>
<path d="M70 330C160 226 290 220 400 262s170 10 256 14c54 4 84 40 88 104 4 70-20 118-70 122H96C28 500 24 384 70 330Z" fill="#b3c8ba"/><path d="M40 400c70-70 190-84 300-44s210 22 310-14c60-16 96 20 98 74s-26 100-80 102H92C16 514 0 440 40 400Z" fill="#86a394"/><path d="M30 462c80-50 220-58 340-26s240 26 340-4c34-2 48 22 42 52-6 36-40 50-90 50H104C40 534 4 492 30 462Z" fill="#5f7f73"/>
<path d="M476 318c-20 40-126 34-150 76s60 36 40 72-140 20-170 68h210c60-44 114-50 104-94s-74-28-58-58 56-24 48-64z" fill="#fbf5ea"/>
${tree(626, 372, .96, 4)}${poplar(688, 388, .8, 5)}
<path d="M168 420V236" stroke="#8a560c" stroke-width="12" stroke-linecap="round"/><path d="M118 250h112l26 21-26 21H118a7 7 0 0 1-7-7v-28a7 7 0 0 1 7-7z" fill="#fffdf8"/><path d="M216 306H108l-24 20 24 20h108a7 7 0 0 0 7-7v-26a7 7 0 0 0-7-7z" fill="#e0a33b"/>${sway(14, 168, 236, '<path d="M168 236c26-20 44 10 74-6v-34c-30 16-48-14-74 6z" fill="#7a4069"/>')}
${shadow(352, 526, 112, 9)}${shoe(318, 512, 1.120, '#a8789a', '#f1e2eb')}${shoe(376, 526, 1.240)}${sprig(92, 500, .9, -8)}${sprig(700, 508, .8, 14)}`),

  // A comfortable chair, the clinician's note within reach, and no hurry at all.
  'returning-to-movement': scene('chair', `<path d="M70 250C70 90 260 30 430 40s290 100 286 262-90 206-350 206S70 410 70 250Z" fill="#dde9e2"/><path d="M280 518L400 120h170l-60 398z" fill="#f8e7c4" opacity=".85"/>${shadow(350, 522, 214, 11)}
<path d="M154 518h-44M132 516V150c0-44 40-60 74-56" fill="none" stroke="#8a560c" stroke-width="10" stroke-linecap="round"/>${sway(5, 206, 96, '<path d="M206 84l58 84H148z" fill="#e0a33b"/><path d="M156 156h100l8 12H148z" fill="#cf9026"/><path d="M186 172a20 14 0 0 0 40 0z" fill="#fffdf8"/>')}
<path d="M246 232c0-62 40-86 108-86s108 24 108 86v170H246z" fill="#7a4069"/><path d="M282 246c0-40 26-58 72-58s72 18 72 58v126H282z" fill="#8c4f7b"/><path d="M256 372h196v78H256z" fill="#a8789a"/><path d="M214 330a34 34 0 0 1 68 0v146h-54a14 14 0 0 1-14-14zM426 330a34 34 0 0 1 68 0v132a14 14 0 0 1-14 14h-54z" fill="#5b2a4e"/><path d="M228 440h252v36a10 10 0 0 1-10 10H238a10 10 0 0 1-10-10z" fill="#5b2a4e"/><path d="M254 488l-8 32M454 488l8 32" stroke="#cf9026" stroke-width="12" stroke-linecap="round"/>
${sway(4, 460, 306, '<path d="M424 312c10-24 62-24 74 0l8 124h-86z" fill="#fffdf8"/><path d="M421 354h80l2 18h-83zM420 392h84l1 9h-85z" fill="#e0a33b"/><path d="M426 436v18M440 436v18M454 436v18M468 436v18M482 436v18M496 436v18" stroke="#fffdf8" stroke-width="5" stroke-linecap="round"/>')}
<g transform="rotate(-10 336 336)"><path d="M300 290c26-14 52-14 76 0v62c-24-12-50-12-76 0z" fill="#e0a33b"/><path d="M300 304c26-14 52-14 76 0" stroke="#fffdf8" stroke-width="7" fill="none"/></g>
<path d="M534 404h166" stroke="#cf9026" stroke-width="17" stroke-linecap="round"/><path d="M574 412l-14 108M660 412l14 108" stroke="#8a560c" stroke-width="11" stroke-linecap="round"/>${shadow(618, 524, 78, 7)}<g transform="rotate(5 646 330)"><rect x="602" y="262" width="92" height="132" rx="12" fill="#5b2a4e"/><rect x="611" y="278" width="74" height="106" rx="5" fill="#fffdf8"/><rect x="630" y="252" width="36" height="22" rx="8" fill="#e0a33b"/><circle cx="626" cy="300" r="8" fill="#5f7f73"/><g fill="#dcc7a5"><rect x="640" y="297" width="34" height="6" rx="3"/><rect x="620" y="320" width="54" height="6" rx="3"/><rect x="620" y="336" width="44" height="6" rx="3"/><rect x="620" y="352" width="50" height="6" rx="3"/></g></g>${mug(566, 398, .72)}${shoe(520, 526, .82, '#5f7f73', '#dde9e2')}`),

  // What you tap in the sample, about to blow away.
  privacy: scene('page', `<path d="M70 262C70 110 220 40 390 50s320 90 310 250-130 200-330 200S70 412 70 262Z" fill="#dde9e2"/>${shadow(300, 506, 210, 11)}
<g transform="rotate(-5 300 300)"><path d="M150 100h310a16 16 0 0 1 16 16v372a16 16 0 0 1-16 16H150a16 16 0 0 1-16-16V116a16 16 0 0 1 16-16z" fill="#e9d6b6" transform="translate(12 12)"/><rect x="134" y="96" width="342" height="404" rx="16" fill="#fffdf8"/><g fill="#5b2a4e">${[0, 1, 2, 3, 4, 5].map(ring => `<rect x="${172 + ring * 49}" y="80" width="11" height="34" rx="5.500"/>`).join('')}</g>
${[0, 1, 2, 3].map(row => `<rect x="172" y="${166 + row * 78}" width="${[96, 72, 110, 84][row]}" height="12" rx="6" fill="#dcc7a5"/>`).join('')}${[[186, 210, 90], [226, 208, 80], [186, 288, 96], [226, 290, 78], [266, 286, 88], [186, 366, 84], [186, 444, 92], [226, 446, 80]].map(([x, y, turn], index) => leaf(x, y, turn, ['#5f7f73', '#7f9a8c'][index % 2], .86)).join('')}
${[[266, 206], [306, 288], [226, 368], [266, 370], [266, 444]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="14" ry="9" fill="none" stroke="#cdbfae" stroke-width="2.500" stroke-dasharray="5 5"/>`).join('')}</g>
<path d="M330 214c70-44 120 30 190-14s70-104 20-100-44 74 20 84 96-26 132-46" fill="none" stroke="#e0a33b" stroke-width="7" stroke-linecap="round"/>
${[[392, 178, 60, '#5f7f73', 40, -26, 40], [470, 236, 110, '#e0a33b', 52, 12, -50], [548, 262, 40, '#3f6256', 60, -20, 60], [608, 128, 84, '#7f9a8c', 64, -34, -40], [668, 212, 130, '#5f7f73', 70, -16, 70]].map(([x, y, turn, fill, dx, dy, spin]) => `<g data-drift="${dx} ${dy} ${spin * .1}">${leaf(x, y, turn, fill, 1.150)}</g>`).join('')}`),

  // The door is open to look around. The key stays on its hook for now.
  account: scene('door', `<path d="M60 270C66 110 240 34 400 44s300 100 300 254-100 212-330 212S52 420 60 270Z" fill="#f8e7c4"/>
<path d="M170 522V226a150 150 0 0 1 300 0v296z" fill="#fffdf8"/><path d="M200 522V230a120 120 0 0 1 240 0v292z" fill="#dfe9e0"/><path d="M200 330c60-34 160-40 240-6v198H200z" fill="#b3c8ba"/><circle cx="352" cy="250" r="44" fill="#e0a33b"/><circle cx="352" cy="250" r="66" fill="#f3c768" opacity=".35"/><path d="M200 376c80-40 170-26 240 0v146H200z" fill="#86a394"/><path d="M328 366c0 40-60 60-70 156h110c-6-80-20-110-26-156z" fill="#fbf5ea"/><path d="M200 230a120 120 0 0 1 12-52l78 34v330l-90-20z" fill="#7a4069"/><path d="M222 224l48 14v90l-48-6zM222 346l48 8v110l-48-8z" fill="#5b2a4e"/><circle cx="278" cy="366" r="8" fill="#e0a33b"/><path d="M146 524h350" stroke="#dcc7a5" stroke-width="20" stroke-linecap="round"/>
<path d="M520 192h110" stroke="#7a4069" stroke-width="15" stroke-linecap="round"/>${knob(575, 192)}${sway(22, 575, 194, '<path d="M575 200v28" stroke="#cf9026" stroke-width="5"/><circle cx="575" cy="254" r="25" fill="none" stroke="#e0a33b" stroke-width="13"/><path d="M575 282v76M575 330h22M575 352h28" stroke="#e0a33b" stroke-width="13" stroke-linecap="round" fill="none"/>')}
${shadow(664, 530, 66, 8)}${pot(664, 530, .78, '#5b2a4e')}${sprig(664, 444, 1.040, 8, 8)}${shadow(110, 528, 56, 7)}${pot(110, 528, .58, '#7a4069')}${sprig(110, 466, .84, -6, 8)}`)
};

/** The shared opening: words on the left, one picture on the right, both standing on the same ground. */
const opening = ({kicker, title, lede, art, more = '', name}) => `<header class="sw-open sw-open-${name}"><div class="v-container sw-open-grid"><div class="sw-open-copy"><p class="sw-kicker">${esc(kicker)}</p><h1>${title}</h1><p class="sw-lede">${esc(lede)}</p></div><div class="sw-open-art">${art}</div>${more}</div>${ground}</header>`;
const ground = '<svg class="sw-open-ground" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 70C230 6 520 0 770 34s470 58 670 6V120H0Z" fill="#fbf5ea"/></svg>';
const stroke = words => `<em>${esc(words)}${swash}</em>`;
const sample = `<div class="sw-sample" id="demo">${demoPanel()}</div>`;

// How Form works: five parts along one growing branch, with the app beside them showing each one.
const short = {...BASE, minutes: 20};
const pick = (kind, value, label, on, name) => `<button type="button" data-walk-${kind}="${value}" aria-pressed="${on}"${name ? ` aria-label="${name}"` : ''}>${label}</button>`;
const tools = (label, buttons) => `<div class="sw-choices" role="group" aria-label="${label}" hidden>${buttons}</div>`;
const parts = [
  ['today', 'Today', 'Find a clear starting point: one session, how long it takes and what you need for it.', '#f8e7c4', '<circle cx="80" cy="84" r="27" fill="#e0a33b"/><path d="M80 40v-9M80 137v-9M36 84h-9M133 84h-9M49 53l-7-7M118 122l-7-7M49 115l-7 7M118 46l-7 7" stroke="#cf9026" stroke-width="7" stroke-linecap="round"/>', tools('Time today', pick('minutes', 20, '20 min', true) + pick('minutes', 35, '35 min', false) + pick('minutes', 50, '50 min', false))],
  ['plan', 'Plan', 'See the week and what shaped it. When something moves, the reason is written beside it.', '#dde9e2', '<rect x="42" y="48" width="78" height="76" rx="11" fill="#fffdf8"/><path d="M53 48h56a11 11 0 0 1 11 11v11H42V59a11 11 0 0 1 11-11z" fill="#5b2a4e"/><rect x="52" y="82" width="13" height="30" rx="6" fill="#7a4069"/><rect x="74" y="82" width="13" height="19" rx="6" fill="#5f7f73"/><rect x="96" y="82" width="13" height="26" rx="6" fill="#e0a33b"/>', tools('Day of the week', pick('day', 'mon', 'Mon', false, 'Monday') + pick('day', 'wed', 'Wed', true, 'Wednesday') + pick('day', 'fri', 'Fri', false, 'Friday'))],
  ['workout', 'Workout', 'Record what actually happened, one set at a time.', '#f1e2eb', dumbbell(80, 108, .46), '<div class="sw-choices" hidden><button type="button" class="sw-log" data-walk-log>Log a set</button></div>'],
  ['progress', 'Progress', 'See the sessions you confirmed. The numbers here are made up, and no outcomes are promised.', '#dde9e2', '<path d="M46 116V94M69 116V80M92 116V88M115 116V62" stroke="#7a4069" stroke-width="13" stroke-linecap="round"/><path d="M115 40c10-14 20-12 26-10 0 12-10 20-26 10z" fill="#5f7f73"/>', ''],
  ['coach', 'Coach', 'Ask a question when you want to understand a change. The reason is on the plan too.', '#f8e7c4', '<path d="M38 80c0-26 18-40 43-40s43 14 43 40-18 37-43 37c-6 0-12-1-17-2l-19 12 3-20C42 101 38 92 38 80z" fill="#5f7f73"/><g fill="#fffdf8"><circle cx="62" cy="80" r="6"/><circle cx="81" cy="80" r="6"/><circle cx="100" cy="80" r="6"/></g>', '']
];
const stepLeaf = (fill, icon) => `<svg class="sw-step-leaf" viewBox="0 0 160 172" aria-hidden="true" focusable="false"><path d="M80 166C30 164-2 122 10 74 20 30 54 4 92 6c42 2 66 40 62 84-4 46-34 76-74 76Z" fill="${fill}"/>${icon}</svg>`;
const walk = `<div class="sw-walk" data-walk><div class="sw-walk-sky" aria-hidden="true">${ground}</div><div class="v-container sw-walk-grid">
<header class="sw-open-copy sw-walk-intro"><p class="sw-kicker">The idea behind Form</p><h1>A plan you can ${stroke('understand.')}</h1><p class="sw-lede">Form is developing a more personal approach to strength and movement. Here is what this preview can already show you, and what is still only intended.</p></header>
<div class="sw-walk-stage"><div class="sw-walk-hold"><svg class="sw-walk-shade" viewBox="0 0 480 640" aria-hidden="true" focusable="false"><path d="M42 300C30 130 120 24 256 34s210 130 196 300-96 270-222 268S54 470 42 300Z" fill="#f3d9a4" opacity=".7"/><ellipse cx="240" cy="630" rx="130" ry="10" fill="#3f1c36" opacity=".14"/>${sprig(404, 540, 1.500, 24, 9)}${sprig(66, 520, 1.250, -24, 10)}</svg><div class="sw-walk-window">${phone(screens.today(short))}</div><p class="sw-fine sw-walk-status" role="status" data-now></p></div></div>
<p class="sw-fine sw-walk-note">A fictional example, not exercise instruction. Nothing you tap is saved or sent.</p>
<div class="sw-walk-path"><svg class="sw-limb" viewBox="0 0 200 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M66 20C66 110 150 190 150 280S66 410 66 510 150 640 150 750 54 860 46 1000"/></svg>
<h2 class="sw-walk-title">One connected practice.</h2><ol>${parts.map(([id, name, line, fill, icon, extra]) => `<li class="sw-step sw-step-${id}" data-step="${id}">${stepLeaf(fill, icon)}<div><h3>${name}</h3><p>${line}</p>${extra}</div></li>`).join('')}</ol></div></div>
<div class="v-container sw-walk-foot"><a class="sw-link" href="#demo">Try the longer sample</a></div></div>`;

const sprout = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 39V18" stroke="#3f6256" stroke-width="4" stroke-linecap="round"/><path d="M20 22C6 22 3 12 4 5c10-1 17 5 16 17z" fill="#5f7f73"/><path d="M20 18c0-10 7-16 16-15 1 9-4 16-16 15z" fill="#7f9a8c"/></svg>';
const seed = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 6c9 5 13 13 11 21-2 6-7 9-12 8C10 33 7 25 10 17c2-5 6-9 10-11z" fill="#cf9026"/><path d="M19 12c-4 5-5 11-3 17" stroke="#f3c768" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
const works = ['Moving between the five parts', 'Choosing a session length', 'Logging a sample set', 'Reading the written example answers'];
const waiting = ['Personalized recommendations', 'Real membership login', 'Checkout', 'Voice coaching', 'Photo assessment', 'Syncing with the mobile app'];
const bed = `<section class="sw-bed v-container" aria-label="What the preview can do"><div class="sw-bed-plot">
<div class="sw-bed-up"><h2>What works today</h2><ul>${works.map(item => `<li>${sprout}${item}</li>`).join('')}</ul><p>All in your browser, with made-up data only. It lives in this page’s memory and is gone when you reload.</p></div>
<div class="sw-bed-down"><svg class="sw-soil" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 26C90 0 190 2 300 16s210 18 300-4V40H0Z" fill="#ecd9b8"/></svg><h2>What is not here yet</h2><ul>${waiting.map(item => `<li>${seed}${item}</li>`).join('')}</ul><p>None of these is available in this website release.</p></div></div>${sample}</section>`;

const howPage = () => `<div class="sw-inner" data-sw-pages>${walk}${bed}</div>`;

// Use cases: three places to begin, each at its own size.
const starts = {
  'everyday-strength': {title: `Strength around ${stroke('real life')}`, thumb: 'a-movement-week-that-fits'},
  'movement-after-weight-loss': {title: `Movement after ${stroke('weight loss')}`, thumb: 'a-routine-map-without-a-weight-promise'},
  'returning-to-movement': {title: `Returning to ${stroke('movement')}`, thumb: 'a-clearance-note-is-not-a-training-program'}
};
// The same facts and limits as the shared texts, in everyday words.
const plain = {
  'everyday-strength': {
    text: 'Less time, different equipment, or a week that goes off plan. See how a plan you can change could still make sense.',
    detail: ['Form is being built to keep the purpose of your plan when life changes it. You explain what is different, look at the plan it suggests, adjust it, and record what you actually did.', 'The working example on this website shows made-up session lengths and set counters. It does not create a personal training program.']
  },
  'movement-after-weight-loss': {
    text: 'A place to explore a new routine and ask better questions about strength and movement. No weight-loss or clinical results are promised.',
    detail: ['When your body or routine changes, an old plan can stop making sense.', 'Form means to show your goals, your situation and every change to the plan where you can see them. This preview only demonstrates the idea. It cannot tell what is safe or suitable for you.']
  },
  'returning-to-movement': {
    text: 'After illness or injury, your clinician’s guidance comes first. See the idea of keeping clearance notes and your plan clearly side by side.',
    detail: ['This page is general information to help you plan. It is not rehabilitation, diagnosis or treatment.', 'Follow the instructions and restrictions your clinician gave you. Form does not replace clinical care, and it does not judge whether you are ready to exercise again. It is meant to help you keep a plan in order, so you can look it over and question it.']
  }
};
// The app screen that belongs to each starting point. A choice changes it where it stands, and so does logging a set.
const look = (label, view, on) => `<button type="button" data-look="${esc(JSON.stringify(view))}" aria-pressed="${on}">${label}</button>`;
const looks = {
  'everyday-strength': {at: 'today', html: screens.today(short), title: 'What changed today?', limit: 'A fictional example, not exercise instruction. Nothing is saved.', buttons: [look('A shorter session', {screen: 'today', minutes: 20, say: 'The example day is now 20 minutes.'}, true), look('No equipment', {screen: 'plan', equipment: 'bodyweight', say: 'The example plan now needs no equipment.'}, false), look('A busy week', {screen: 'plan', minutes: 20, day: 'fri', say: 'Wednesday’s carry moves to Friday.'}, false)]},
  'movement-after-weight-loss': {at: 'plan', html: screens.plan(BASE), title: 'Look at another day', limit: 'A fictional example, not exercise instruction. Nothing is saved.', buttons: [look('Monday', {screen: 'plan', day: 'mon'}, false), look('Wednesday', {screen: 'plan', day: 'wed'}, true), look('Friday', {screen: 'plan', day: 'fri'}, false)]},
  'returning-to-movement': {at: 'note', html: screens.note(clinicianFirst), title: 'The note first, then a sample set', limit: 'A fictional example. General information, not medical advice or exercise instruction. Your clinician’s guidance still comes first. Nothing is saved.', buttons: [look('Read the note', {screen: 'note', equipment: 'bodyweight', minutes: 20}, true)]}
};
const lookAt = id => `<div class="sw-look" data-at="${looks[id].at}">${scenes[id]}<div class="sw-look-phone">${phone(looks[id].html)}</div></div>`;
const lookMore = (base, id) => { const {title, buttons, limit} = looks[id]; return `<div class="sw-look-more"><div class="sw-look-choices" hidden><p id="sw-look-title">${title}</p><div class="sw-choices" role="group" aria-labelledby="sw-look-title">${buttons.join('')}<button type="button" class="sw-log" data-look-log>Log a set</button></div><p class="sw-fine sw-look-now" role="status" data-now></p></div><p class="sw-fine">${limit}</p><a class="sw-link" href="${base}how-it-works/#demo">Try the longer sample</a></div>`; };
const place = (base, item, name) => `<article class="sw-place sw-place-${name}"><div class="sw-place-copy"${name === 'first' ? '' : ' data-arrive'}><h2><a href="${base}use-cases/${item.id}/">${esc(item.name)}</a></h2><p>${esc(plain[item.id]?.text ?? item.text)}</p><span class="sw-sheet-more">Explore this starting point</span></div>${scenes[item.id]}</article>`;
const placesPage = (base, items) => `<div class="sw-inner" data-sw-pages><div class="sw-places"><header class="sw-open sw-open-places"><div class="v-container sw-places-intro"><p class="sw-kicker">Where are you starting from?</p><h1>Room for ${stroke('real life.')}</h1><p class="sw-lede">Three places to start, each with its limits written down. The examples show a product that is still being built.</p></div>${ground}</header><section class="v-container sw-places-list" aria-label="Starting points">${items.map((item, index) => place(base, item, ['first', 'second', 'third'][index] ?? 'third')).join('')}</section></div></div>`;

// Coming back after illness or injury, the page shows questions to keep, never a session. They are the ones in the related article.
const questions = ['Who gave the instructions, and when?', 'What activity or setting do the instructions cover?', 'Which restrictions remain in place?', 'What is the agreed route for questions or reassessment?'];
const keepNote = `<div class="sw-keep" data-grow><div class="sw-sheet sw-keep-sheet" data-arrive>${sheetPaper(520, 560, '#fffdf8', .3)}<h2>Worth keeping beside a plan</h2><p>For someone who already has explicit clearance and their own instructions. These questions do not give that clearance.</p><ul>${questions.map(question => `<li>${esc(question)}</li>`).join('')}</ul><p>Your clinician’s answers come first. Form cannot fill them in for you.</p></div></div>`;

// A shorter day, a full day and a longer one, grown from the same example session. A leaf is one part of it, sized by its minutes.
const leafFill = {warmup: '#9db5a8', cooldown: '#9db5a8', squat: '#5b2a4e', pull: '#7a4069', push: '#a8789a', carry: '#e0a33b', single: '#3f6256', mobility: '#5f7f73'};
const blade = (long, fill) => `<path class="sw-plant-leaf" d="M0 0C${long * .25} ${long * -.34} ${long * .78} ${long * -.32} ${long} 0C${long * .78} ${long * .2} ${long * .25} ${long * .26} 0 0Z" fill="${fill}"/>`;
const plant = minutes => {
  const tall = minutes * 6.2, foot = tall + 96, along = part => [120 + Math.sin(part * 3.1) * minutes * .42, foot - 24 - tall * part];
  const blocks = buildSession({...BASE, minutes}).blocks.filter(block => block.minutes);
  let spent = 0;
  const leaves = blocks.map((block, index) => {
    spent += block.minutes;
    const last = index === blocks.length - 1, [x, y] = along(last ? 1 : spent / minutes);
    return `<g style="--i:${index}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${last ? -74 : index % 2 ? -26 : -154})${last || index % 2 ? '' : ' scale(1 -1)'}">${blade(24 + block.minutes * 7.4, leafFill[block.id])}</g>`;
  });
  const spine = Array.from({length: 13}, (_, step) => along(step / 12).map(value => value.toFixed(1)).join(' ')).join('L');
  const blown = minutes === 20 ? `<path d="M158 ${foot - 96}c20-30 46-8 38-46" fill="none" stroke="#cf9026" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 11"/><g data-drift="16 -14 26"><g transform="translate(186 ${foot - 158}) rotate(-38)">${blade(61, leafFill.carry)}</g></g>` : '';
  return `<svg class="sw-plant" viewBox="0 0 240 ${foot.toFixed(0)}" aria-hidden="true" focusable="false"><ellipse cx="120" cy="${foot - 16}" rx="86" ry="15" fill="#d9c6a2"/><g data-sway="${minutes === 20 ? 7 : 5} 120 ${foot - 20}"><path class="sw-plant-stem" pathLength="1" d="M${spine}"/>${leaves.join('')}</g>${blown}</svg>`;
};
const sizes = [[20, 'The three main lifts stay. The carry moves to Friday.'], [35, 'The full plan for the day.'], [50, 'A split squat and a mobility flow join in.']];
const garden = `<div class="sw-garden" data-grow><h2>One day, three sizes</h2><p>Each leaf is one part of the example session. The bigger the leaf, the more minutes it gets.</p><ul>${sizes.map(([minutes, line]) => `<li><div><h3><span>${minutes}</span> min</h3>${plant(minutes)}</div><p>${line}</p></li>`).join('')}</ul><p class="sw-fine">The purpose of the day stays the same at any length. A fictional example, not exercise instruction.</p></div>`;

// A routine drawn as a fold-out map, following the exercise in the related article.
const pin = fill => `<svg class="sw-map-pin" viewBox="0 0 60 76" aria-hidden="true" focusable="false"><path d="M30 74C16 54 4 44 4 28a26 26 0 0 1 52 0c0 16-12 26-26 46Z" fill="${fill}"/><circle cx="30" cy="28" r="10" fill="#fffdf8"/></svg>`;
const ring = '<svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M150 7C104-1 22 3 8 27S64 58 118 55 196 38 189 21 128 2 78 9"/></svg>';
const map = `<div class="sw-map-wrap" data-grow><h2>Map the routine, not a result</h2><p>Pick one you can describe without a scale. This one is cooking a meal you planned.</p><div class="sw-map"><svg class="sw-map-route" viewBox="0 0 660 170" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M-6 140C40 150 60 96 112 96S196 150 250 128 296 60 330 66 420 146 470 126 520 40 566 52 640 60 672 20"/></svg><ol><li>${pin('#5f7f73')}<h3>Before</h3><p>Shopping, storage, <span class="sw-ring">available time${ring}</span> and someone else’s schedule.</p></li><li>${pin('#e0a33b')}<h3>The routine</h3><p>The meal you planned, on a day it could really fit.</p></li><li>${pin('#7a4069')}<h3>Afterward</h3><p>What happened, and what made it harder or easier.</p></li></ol></div><p class="sw-map-tip">Circle the part you can influence this week.</p><p class="sw-fine">A planning exercise, not a promise of weight loss.</p></div>`;
const asides = {'everyday-strength': garden, 'movement-after-weight-loss': map, 'returning-to-movement': keepNote};

const placePage = (base, item, items, articles) => {
  const related = articles.find(article => article.slug === item.reading), others = items.filter(other => other !== item);
  const words = plain[item.id] ?? {text: item.text, detail: [item.detail]};
  return `<div class="sw-inner" data-sw-pages>${opening({name: 'place', kicker: 'A Form use case', title: starts[item.id]?.title ?? esc(item.name), lede: words.text, art: lookAt(item.id), more: lookMore(base, item.id)})}
<section class="v-container sw-context"><div class="sw-context-copy"><h2 data-arrive>Your situation comes first.</h2>${words.detail.map((part, index) => `<p${index ? '' : ' class="sw-context-first"'}>${esc(part)}</p>`).join('')}
<article class="sw-sheet sw-related" data-arrive>${sheetPaper(520, 200, '#fff6e0')}${picture(item.reading)}<div class="sw-sheet-copy"><p class="sw-kicker">Related reading</p><h3><a href="${base}journal/${item.reading}/">${whole(related?.title ?? 'Read the article')}</a></h3></div></article></div>${asides[item.id] ?? sample}</section>
<nav class="v-container sw-others" aria-label="Other starting points"><h2>Starting somewhere else?</h2>${others.map(other => `<a href="${base}use-cases/${other.id}/">${scenes[other.id] ?? ''}<span>${esc(other.name)}</span></a>`).join('')}</nav></div>`;
};

// The journal: a pile of paper on a table, the lead article on top.
const journalPage = articles => {
  const lead = articles.find(article => article.slug === 'before-your-first-strength-plan') ?? articles[0], others = articles.filter(article => article !== lead);
  const entry = (article, index) => `<article class="sw-entry${index % 6 === 0 || index % 6 === 5 ? ' sw-sheet sw-entry-tall' : ''}" data-arrive>${index % 6 === 0 ? sheetPaper(470, 520, '#f6f8f1') : index % 6 === 5 ? sheetPaper(470, 520, '#fff6e0') : ''}${picture(article.slug)}<div class="sw-sheet-copy"><h2><a href="${esc(article.href)}">${whole(article.title)}</a></h2><p>${esc(article.description)}</p><span class="sw-sheet-more">Read the full article</span></div></article>`;
  return `<div class="sw-inner" data-sw-pages>${opening({name: 'journal', kicker: 'Useful perspective', title: `The Form ${stroke('journal')}`, lede: 'General information with its sources linked, and practical prompts for planning. Each article says how it was reviewed: an editorial review is not a clinical one.', art: `<article class="sw-sheet sw-journal-lead">${sheetPaper(620, 520)}${picture(lead.slug)}<div class="sw-sheet-copy"><h2><a href="${esc(lead.href)}">${whole(lead.title)}</a></h2><p>${esc(lead.description)}</p><span class="sw-sheet-more">Read the full article</span></div></article>`})}
<section class="v-container sw-entries" aria-label="Journal articles">${others.map(entry).join('')}</section></div>`;
};

// An article. The reviewed words are passed through untouched, in their own order; only the page around them is ours.
const topics = {'return-after-illness': 'Returning after illness', 'everyday-longevity': 'Strength for everyday life', 'weight-management': 'Managing weight', 'joint-aware-movement': 'Moving with your joints in mind', 'strength-beginners': 'New to strength', 'after-physical-therapy': 'After physical therapy', 'recovery-consistency': 'Recovery and routine'};
const topic = head => head.replace(/(<p class="ed-kicker">)Form Journal \/ ([\w-]+)(<\/p>)/, (_, open, name, close) => `${open}The Form journal: ${topics[name] ?? name.replaceAll('-', ' ')}${close}`);
const articlePage = (base, article, articles) => {
  const body = article.record.html.match(/<article class="ed-article">([\s\S]*?)<\/article>/)?.[1];
  if (!body) throw new Error('Expected reviewed article body');
  const [, head = '', contents = '', text = body] = body.replaceAll('href="/journal/"', `href="${base}journal/"`).match(/^([\s\S]*?)(<nav aria-label="Article contents">[\s\S]*?<\/nav>)([\s\S]*)$/) ?? [];
  const at = articles.indexOf(article), next = [1, 2].map(step => articles[(at + step) % articles.length]);
  return `<div class="sw-inner" data-sw-pages><article class="sw-read"><header class="sw-open sw-open-read"><div class="v-container sw-open-grid"><div class="sw-open-copy">${topic(head)}</div><div class="sw-open-art">${picture(article.slug)}</div></div>${ground}</header>
<div class="v-container sw-read-body"><div class="sw-read-side"><svg class="sw-read-stem" viewBox="0 0 20 300" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M10 0C0 50 20 100 10 150S0 250 10 300" stroke="#e4d6bd"/><path data-read-stem pathLength="1" d="M10 0C0 50 20 100 10 150S0 250 10 300" stroke="#5f7f73"/></svg>${contents}</div><div class="sw-read-text">${text}</div></div></article>
<aside class="v-container sw-next" aria-labelledby="sw-next-title"><h2 id="sw-next-title">Keep reading</h2>${next.map((other, index) => `<article class="sw-sheet" data-arrive>${sheetPaper(560, 220, ['#fff6e0', '#f6f8f1'][index])}${picture(other.slug)}<div class="sw-sheet-copy"><h3><a href="${esc(other.href)}">${whole(other.title)}</a></h3></div></article>`).join('')}</aside></div>`;
};

const privacyPage = () => `<div class="sw-inner" data-sw-pages>${opening({name: 'privacy', kicker: 'Privacy and choices', title: `A clear ${stroke('preview.')}`, lede: 'The sample workspaces here do not collect passwords or other sign-in details, photos, microphone audio or health answers.', art: scenes.privacy})}
<section class="v-container sw-plain"><div class="sw-plain-big" data-arrive><h2>Demo data stays temporary.</h2><p>The sets you mark, the session length you choose and the example you pick live only in this page’s memory. They are not sent to an account, not saved in your browser and not used for analytics.</p><p class="sw-plain-note">Reload the page, and they are gone.</p></div>
<div class="sw-plain-side"><h2>Separate choices for future features.</h2><p>Three things would each need their own choice from you, and each must be built and checked before it is offered:</p><ul class="sw-buds"><li>${seed}Storing your progress</li><li>${seed}Letting an outside AI service process something</li><li>${seed}Helping to improve or train Form, which would be optional</li></ul><p>This website switches none of them on. It also does not claim that their privacy has been verified for real use.</p><p><a class="sw-link" href="/privacy/">Read the full privacy readiness notes</a></p></div></section></div>`;

const accountPage = base => `<div class="sw-inner" data-sw-pages>${opening({name: 'account', kicker: 'Is membership open?', title: `Explore ${stroke('first.')}`, lede: 'Real website signup, login and payment are not connected in this private preview.', art: scenes.account})}
<section class="v-container sw-plain"><div class="sw-plain-big" data-arrive><h2>What is available now?</h2><p>Look around the whole website and try the sample workspace. It runs on made-up data, and you do not need an account.</p><p class="sw-plain-actions"><a class="v-button" href="${base}#demo">Explore the demo</a><button class="v-button secondary" type="button" disabled>Real signup and checkout unavailable</button></p><p class="sw-plain-note">The demo on this website does not activate a membership.</p></div>
<div class="sw-plain-side"><h2>What remains?</h2><p>Three things are needed before memberships can open:</p><ul class="sw-buds"><li>${seed}A secure connection (HTTPS) between this website and Form’s servers, checked and confirmed</li><li>${seed}Signing in and staying signed in, tested with real login details</li><li>${seed}A payment provider, tested for both buying and cancelling</li></ul><p>Reaching basic information on our servers over a private connection, without that security, is not enough.</p><p>One membership will cover the app and the website. Form’s servers will keep the one record of who you are and what is included.</p></div></section></div>`;

/** Second Wind's own layouts for its inner pages. Returns {path, html} for routes the site already has. */
export function renderPages({variant, base, articles, useCases}) {
  const route = (path, title, html, active) => ({path: `variations/${variant.id}/${path}/index.html`, html: variationPage(variant, title, html, active && {active})});
  return [
    route('how-it-works', 'How Form works', howPage(), 'how'),
    route('use-cases', 'Room for real life', placesPage(base, useCases), 'use-cases'),
    ...useCases.map(item => route(`use-cases/${item.id}`, item.name, placePage(base, item, useCases, articles), 'use-cases')),
    route('journal', 'The Form journal', journalPage(articles), 'journal'),
    ...articles.map(article => route(`journal/${article.slug}`, article.title, articlePage(base, article, articles), 'journal')),
    route('privacy', 'Privacy and choices', privacyPage()),
    route('account', 'Account availability', accountPage(base))
  ];
}
