// Three pages that ask one friendly question and shape what the visitor has not seen yet.
// The logic, the words and the section views live in public/welcome and are shared by all three.
import {ANSWERS, CONTENT, OPENINGS, OPENING_TALK, PAGES} from '../../public/welcome/content.mjs';
import {esc, nextList, parts, sectionBody} from '../../public/welcome/views.mjs';

/** Exactly what the build may publish from public/welcome. */
export const welcomeAssets = ['early.mjs', 'model.mjs', 'content.mjs', 'views.mjs', 'demos.mjs', 'page.mjs', 'takeover.mjs', 'inpage.mjs', 'coach.mjs', 'welcome.css', 'Bricolage700.ttf', 'bricolagegrotesque-OFL.txt', 'figure-chair.webp', 'figure-hinge.webp', 'figure-lunge.webp', 'figure-open.webp', 'figure-rise.webp', 'figure-row.webp'];
const files = '../../assets/welcome';
const pages = [
  {id: 'takeover', script: 'takeover.mjs', name: 'The gentle takeover', tone: '#fcfbf7'},
  {id: 'section', script: 'inpage.mjs', name: 'Part of the page', tone: '#eaf2ef'},
  {id: 'coach', script: 'coach.mjs', name: 'The coach asks', tone: '#fcfbf7'}
];
const menu = [['app', 'The app'], ['coach', 'The coach'], ['week', 'Your week'], ['care', 'Straight answers']];

const section = (id, slot) => `<section class="w-sec s-${id}" id="${id}" data-w="${id}" data-block data-slot="${slot}" data-for="normal"><div class="w-in"><div data-fitline></div><div class="w-body" data-body>${sectionBody(id)}</div></div></section>`;
const picks = extra => `<ul class="q-list">${ANSWERS.map(answer => `<li><button type="button" class="q-pick" data-pick="${answer.id}"${extra}><span class="q-label">${esc(answer.label)}</span><span class="q-hint">${esc(answer.hint)}<b data-now-text hidden> Your answer now.</b></span>${extra ? `<span class="q-said">${answer.id === 'looking' ? 'Chosen. The page stays as it is' : 'Chosen for the page below'}</span>` : ''}</button></li>`).join('')}</ul>`;

const question = `<section class="w-sec s-question w-js" id="question" data-block aria-labelledby="question-title"><div class="w-in"><div class="w-head"><h2 id="question-title" tabindex="-1">What would you like to work on?</h2><p>Your answer shapes the page below this point. What you have read stays as it is.</p></div>${picks(' aria-pressed="false"')}<div class="q-reply" data-reply-box><p data-reply-text>Choose what is closest, or keep reading. Without an answer you get the whole usual page.</p><div class="q-act" data-reply-act><button type="button" class="w-btn w-btn-quiet" data-reply-do="on">Keep reading</button></div></div><div class="q-next"><h3>Next on this page</h3><ol data-next>${nextList(PAGES.section, id => CONTENT[id].normal.title).join('')}</ol></div><p class="q-note">Your answer stays in this browser tab. Nothing is sent.</p></div></section>`;

const extras = {
  takeover: `<dialog class="take" data-ask-panel aria-labelledby="take-title" aria-describedby="take-text"><div class="take-in"><button type="button" class="take-close" data-no>Close</button><div class="take-words"><h2 id="take-title" tabindex="-1">What brings you here?</h2><p id="take-text">The parts of this page you have not reached yet will fit your answer. What you have read stays the same.</p></div>${picks('')}<div class="take-foot"><button type="button" class="w-btn w-btn-quiet" data-no data-no-text>No thanks, keep the usual page</button><p>Your answer stays in this browser tab. Nothing is sent.</p></div></div></dialog>
<div class="fitbar" data-bar role="group" aria-labelledby="bar-text" tabindex="-1" hidden><p id="bar-text" data-bar-text></p><div class="fitbar-act"><span data-bar-act></span><button type="button" data-bar-do="close">Close</button></div></div>`,
  section: '',
  coach: `<aside class="corner w-js" data-coach aria-label="Coach"><div class="corner-panel" id="corner-panel" data-coach-panel hidden><div class="corner-top"><h2 data-coach-title tabindex="-1">Coach</h2><button type="button" class="corner-close" data-coach-close>Close</button></div><dl class="t-log" data-coach-log></dl><div class="corner-act" data-coach-act></div><p class="corner-note">A written example, not a live chat. Your answer stays in this browser tab.</p></div></aside>`
};
/** The invitation stands in the page before the footer. On a wide screen it rests beside the ending. */
const letter = `<aside class="letter" data-letter hidden aria-labelledby="letter-title"><h2 id="letter-title">A letter once a month?</h2><p>One short email about <span data-letter-about>strength and movement</span>. No advertising, and one tap to stop.</p><p class="letter-note">This is a picture of the idea. Nothing can be typed here, and no address is collected or sent.</p><p class="letter-said" data-letter-said></p><div class="letter-act"><button type="button" class="w-btn w-btn-main" data-letter-yes>Yes, show me how</button><button type="button" class="w-btn w-btn-quiet" data-letter-no>No thanks</button></div></aside>`;

/** What stands beside the words in each opening, and where its buttons lead when that differs. */
const besides = {
  takeover: '<div class="w-open-person" role="img" aria-label="A person walks upright with a dumbbell in each hand."></div>',
  coach: `<div class="w-open-talk"><div data-open-talk>${parts.talkLog(OPENING_TALK, {topic: 0, answer: null, applied: false})}</div><p class="w-js">In a moment I will ask you one question. You can skip it.</p></div>`
};
const starts = {
  section: '<a class="w-btn w-btn-main w-js" href="#question">Choose what to work on</a><a class="w-btn w-btn-quiet" href="#screen">Try the app screen</a>',
  coach: '<a class="w-btn w-btn-main" href="#screen">Try the app screen</a><a class="w-btn w-btn-quiet" href="#coach">Ask something else</a>'
};

function welcomePage({id, script, name, tone}) {
  const opening = OPENINGS[id];
  const body = (id === 'section' ? question : '') + PAGES[id].map((topic, index) => section(topic, index + 1)).join('');
  const links = [...id === 'section' ? [['question', 'What to work on']] : [], ...menu.filter(([to]) => PAGES[id].includes(to))];
  return `<!doctype html><html lang="en" data-version="${id}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${tone}"><meta name="robots" content="noindex"><meta name="description" content="A page about form, a strength and movement app in development, that can fit itself to what brings you here."><title>${esc(name)} · form</title><script src="${files}/early.mjs"></script><link rel="preload" href="${files}/Bricolage700.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="${files}/welcome.css"></head><body class="w-${id}"><a class="w-skip" href="#top">Skip to content</a>
<header class="w-header"><a class="w-logo" href="#top" aria-label="form, top of the page">form</a><button type="button" class="w-chip" data-chip data-ask hidden><span><em>For </em><b></b></span><i>Change</i></button>${id === 'coach' ? '<button type="button" class="w-ask w-js" data-coach-toggle aria-expanded="false" aria-controls="corner-panel">Coach</button>' : ''}<button type="button" class="w-menu w-js" data-menu aria-expanded="false" aria-controls="menu">Menu</button><div class="w-nav" id="menu"><nav aria-label="On this page">${links.map(([to, label]) => `<a href="#${to}"${to === 'question' ? ' class="w-js"' : ''}>${label}</a>`).join('')}</nav><button type="button" class="w-how w-js" role="switch" aria-checked="false" data-how-switch><span class="w-how-track" aria-hidden="true"></span>Show how this works</button></div></header>
${id === 'coach' ? extras.coach : ''}<p class="w-hidden" role="status" data-live></p>
<main id="main"><section class="w-open" id="top" data-block><div class="w-open-in"><h1 tabindex="-1">${esc(opening.title)}</h1><div class="w-open-side"><p>${esc(opening.text)}</p><p class="w-open-act">${starts[id] ?? '<a class="w-btn w-btn-main" href="#screen">Try the app screen</a><a class="w-btn w-btn-quiet" href="#day">See how a day changes</a>'}</p></div>${besides[id] ?? ''}</div></section><div data-flow>${body}</div></main>
${id === 'takeover' ? letter : ''}<footer class="w-foot" id="foot"><a class="w-logo" href="#top" aria-label="form, top of the page">form</a><p>form is in development. Every session, number and conversation on this page is an example, not personal or medical advice. If you are coming back after an illness or an injury, ask your clinician first.</p><p class="w-credit">The people in the pictures: Human Base Meshes, Blender Studio, CC0 1.0. BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.</p><p><a href="../../original/">The original website</a></p></footer>
${id === 'coach' ? '' : extras[id]}
<div class="how-bar" data-how-bar hidden><p data-how-sum></p><button type="button" class="how-more" data-how-more aria-expanded="false" aria-controls="how-rest">Explain</button><div class="how-rest" id="how-rest"><p class="how-key"><span class="k-seen">Seen, so it stays</span><span class="k-fit">Shaped by an answer</span><span class="k-ahead">Still ahead</span></p><div class="how-act"><button type="button" data-how-do="ask">Ask now</button><button type="button" data-how-do="fresh">Start fresh</button><button type="button" data-how-do="off">Hide</button></div></div></div>
<script type="module" src="${files}/${script}"></script></body></html>`;
}

export const welcomePages = () => pages.map(page => ({path: `variations/welcome-${page.id}/index.html`, html: welcomePage(page)}));
