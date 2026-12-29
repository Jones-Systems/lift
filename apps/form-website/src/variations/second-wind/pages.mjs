// Second Wind's inner pages: type, quiet light and the same working plan as the home page.
// The facts and limits are those of the shared pages, said in everyday words.
import {escapeHtml as esc} from '../../shell.mjs';
import {kit, variationPage, demoPanel} from '../../variation-kit.mjs';
import {BASE, buildSession} from '../../../public/session-model.mjs';
import {planPanel} from './panel.mjs';
import {plainSample, summaryOf} from './summaries.mjs';

const intro = ({kicker, title, lede, aside = '', name}) => `<header class="sw-intro sw-intro-${name}"><div class="v-container sw-intro-grid"><div class="sw-intro-copy">${kicker ? `<p class="sw-kicker">${esc(kicker)}</p>` : ''}<h1>${title}</h1><p class="sw-lede">${esc(lede)}</p></div>${aside}</div></header>`;
const inner = body => `<div class="sw-page sw-inner">${body}</div>`;
const sample = `<section class="sw-tour" aria-labelledby="sw-tour-title"><div class="v-container sw-tour-grid"><header class="sw-head"><h2 id="sw-tour-title">Try the longer sample.</h2><p>Five parts of the app with made-up entries. They live in this page’s memory and are gone when you reload.</p></header><div id="demo">${plainSample(demoPanel())}</div></div></section>`;
const limit = '<p class="sw-fine">A fictional example, not exercise instruction. Nothing you tap is saved or sent.</p>';

/* How Form works */
const parts = [
  ['Today', 'Find a clear starting point: one session, how long it takes and what you need for it.'],
  ['Plan', 'See the week and what shaped it. When something moves, the reason is written beside it.'],
  ['Workout', 'Record what actually happened, one set at a time.'],
  ['Coach', 'Ask a question when you want to understand a change. The reason is on the plan too.'],
  ['Progress', 'See the sessions you confirmed. The numbers here are made up, and no outcomes are promised.']
];
const shapes = [
  ['Time', 'How many sets you do, and which day the finisher falls on.', 'The movement patterns you train.'],
  ['Equipment', 'Which version of each movement you do: machine, dumbbell or bodyweight.', 'The order of the session, and what it is for.'],
  ['The day itself', 'Whether today is a strength day or a calmer mobility day.', 'The shape of your week. Strength moves, it does not disappear.']
];
const works = ['Moving between the five parts', 'Choosing a session length', 'Logging a sample set', 'Reading the written example answers'];
const waiting = ['Personalized recommendations', 'Real membership login', 'Checkout', 'Voice coaching', 'Photo assessment', 'Syncing with the mobile app'];
const list = items => `<ul>${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;

const howPage = () => inner(`<div ${kit.scope()} data-plan-scope>${intro({name: 'how', title: 'A plan you can understand.', lede: 'Form is developing a more personal approach to strength and movement. Change the example, and see what this preview can already show you.', aside: planPanel({equipment: true, mode: true})})}</div>
<section class="sw-shapes" aria-labelledby="sw-shapes-title"><div class="v-container"><header class="sw-head"><h2 id="sw-shapes-title">Three things shape a session. You can see all of them.</h2></header>
<div class="sw-shape-list">${shapes.map(([name, changes, stays]) => `<div><h3>${name}</h3><dl><dt>Changes</dt><dd>${changes}</dd><dt>Stays</dt><dd>${stays}</dd></dl></div>`).join('')}</div><p class="sw-fine">This is the intended experience. Personalized recommendations are not available in this preview.</p></div></section>
<section class="sw-practice" aria-labelledby="sw-practice-title"><div class="v-container sw-starts-grid"><header class="sw-head"><h2 id="sw-practice-title">Five parts, one plan.</h2></header><ul>${parts.map(([name, text]) => `<li><h3>${name}</h3><p>${text}</p></li>`).join('')}</ul></div></section>
${sample}
<section class="sw-status" aria-label="What the preview can do"><div class="v-container sw-status-grid"><div><h2>What works today</h2>${list(works)}<p>All in your browser, with made-up data only.</p></div><div><h2>What is not here yet</h2>${list(waiting)}<p>None of these is available in this website release.</p></div></div></section>`);

/* Use cases */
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
const words = item => plain[item.id] ?? {text: item.text, detail: [item.detail]};
const placesPage = (base, items) => inner(`${intro({name: 'places', title: 'Room for real life.', lede: 'Three places to start, each with its limits written down. The examples show a product that is still being built.'})}
<section class="sw-places v-container" aria-label="Starting points">${items.map(item => `<article><h2><a href="${base}use-cases/${item.id}/">${esc(item.name)}</a></h2><p>${esc(words(item).text)}</p></article>`).join('')}</section>`);

// A shorter day, a full day and a longer one, on the same scale.
const sizes = [[20, 'The three main lifts stay. The carry moves to Friday.'], [35, 'The full plan for the day.'], [50, 'A split squat and a mobility flow join in.']];
const threeSizes = `<section class="sw-sizes" aria-labelledby="sw-sizes-title" data-grow><div class="v-container"><header class="sw-head"><h2 id="sw-sizes-title">One day, three sizes.</h2><p>The purpose of the day stays the same at any length.</p></header><ul>${sizes.map(([minutes, line]) => `<li><h3><b>${minutes}</b> min</h3><div class="sw-size-bar" style="--w:${minutes / 50}" aria-hidden="true">${buildSession({...BASE, minutes}).blocks.filter(block => block.minutes).map(block => `<i data-id="${block.id}" style="flex-grow:${block.minutes}"></i>`).join('')}</div><p>${line}</p></li>`).join('')}</ul>${limit}</div></section>`;
const routine = [['Before', 'Shopping, storage, available time and someone else’s schedule.'], ['The routine', 'The meal you planned, on a day it could really fit.'], ['Afterward', 'What happened, and what made it harder or easier.']];
const routineMap = `<section class="sw-shapes" aria-labelledby="sw-map-title"><div class="v-container"><header class="sw-head"><h2 id="sw-map-title">Map the routine, not a result.</h2><p>Pick one you can describe without a scale. This one is cooking a meal you planned. Mark the part you can influence this week.</p></header><div class="sw-shape-list">${routine.map(([name, text]) => `<div><h3>${name}</h3><p>${text}</p></div>`).join('')}</div><p class="sw-fine">A planning exercise, not a promise of weight loss.</p></div></section>`;
const questions = ['Who gave the instructions, and when?', 'What activity or setting do the instructions cover?', 'Which restrictions remain in place?', 'What is the agreed route for questions or reassessment?'];
const note = `<div class="sw-card sw-note" role="group" aria-labelledby="sw-note-title"><h2 id="sw-note-title">Worth keeping beside a plan</h2>${list(questions)}<p>For someone who already has explicit clearance and their own instructions. These questions do not give that clearance, and Form cannot answer them for you.</p></div>`;

const heading = {'everyday-strength': 'The purpose stays when the day changes.', 'movement-after-weight-loss': 'Start from the body you have now.', 'returning-to-movement': 'Your clinician decides. Form keeps things in order.'};
// Each example opens on the day its page is about.
const openAt = {'everyday-strength': {...BASE, minutes: 20}, 'movement-after-weight-loss': {...BASE, mode: 'calm', minutes: 20}};
const placePage = (base, item, items, articles) => {
  const related = articles.find(article => article.slug === item.reading), others = items.filter(other => other !== item);
  const state = openAt[item.id] ?? BASE;
  const aside = {'everyday-strength': planPanel({state, equipment: true}), 'movement-after-weight-loss': planPanel({state, mode: true}), 'returning-to-movement': note}[item.id] ?? '';
  const {text, detail} = words(item);
  return inner(`<div ${item.id === 'returning-to-movement' ? '' : `${kit.scope(state)} data-plan-scope`}>${intro({name: 'place', title: esc(item.name), lede: text, aside})}</div>
<section class="sw-context v-container"><h2>${heading[item.id] ?? 'Your situation comes first.'}</h2><div>${detail.map(part => `<p>${esc(part)}</p>`).join('')}${item.id === 'returning-to-movement' ? '' : limit}<p class="sw-related">Related reading<br><a href="${base}journal/${item.reading}/">${esc(related?.title ?? 'Read the article')}</a></p></div></section>
${{'everyday-strength': threeSizes, 'movement-after-weight-loss': routineMap}[item.id] ?? ''}
<nav class="sw-others v-container" aria-label="Other starting points"><h2>Starting somewhere else?</h2>${others.map(other => `<a href="${base}use-cases/${other.id}/">${esc(other.name)}</a>`).join('')}</nav>`);
};

/* The journal */
const journalPage = articles => {
  const lead = articles.find(article => article.slug === 'before-your-first-strength-plan') ?? articles[0], others = articles.filter(article => article !== lead);
  const entry = (article, level) => `<h${level}><a href="${esc(article.href)}">${esc(article.title)}</a></h${level}><p>${esc(summaryOf(article))}</p>`;
  return inner(`${intro({name: 'journal', title: 'The Form journal', lede: 'General information with its sources linked, and practical prompts for planning. Each article says how it was reviewed: an editorial review is not a clinical one.', aside: `<article class="sw-lead">${entry(lead, 2)}</article>`})}
<section class="sw-entries v-container" aria-label="Journal articles">${others.map(article => `<article>${entry(article, 2)}</article>`).join('')}</section>`);
};

// The reviewed words are passed through untouched, in their own order; only the page around them is ours.
const topics = {'return-after-illness': 'Returning after illness', 'everyday-longevity': 'Strength for everyday life', 'weight-management': 'Managing weight', 'joint-aware-movement': 'Moving with your joints in mind', 'strength-beginners': 'New to strength', 'after-physical-therapy': 'After physical therapy', 'recovery-consistency': 'Recovery and routine'};
const topic = head => head.replace(/(<p class="ed-kicker">)Form Journal \/ ([\w-]+)(<\/p>)/, (_, open, name, close) => `${open}The Form journal: ${topics[name] ?? name.replaceAll('-', ' ')}${close}`);
const articlePage = (base, article, articles) => {
  const body = article.record.html.match(/<article class="ed-article">([\s\S]*?)<\/article>/)?.[1];
  if (!body) throw new Error('Expected reviewed article body');
  const [, head = '', contents = '', text = body] = body.replaceAll('href="/journal/"', `href="${base}journal/"`).match(/^([\s\S]*?)(<nav aria-label="Article contents">[\s\S]*?<\/nav>)([\s\S]*)$/) ?? [];
  const at = articles.indexOf(article), next = [1, 2].map(step => articles[(at + step) % articles.length]);
  return inner(`<article class="sw-read"><header class="sw-intro sw-intro-read"><div class="v-container"><div class="sw-intro-copy">${topic(head)}</div></div></header>
<div class="v-container sw-read-body"><div class="sw-read-side">${contents}</div><div class="sw-read-text">${text}</div></div></article>
<aside class="sw-others v-container" aria-labelledby="sw-next-title"><h2 id="sw-next-title">Keep reading</h2>${next.map(other => `<a href="${esc(other.href)}">${esc(other.title)}</a>`).join('')}</aside>`);
};

const privacyPage = () => inner(`${intro({name: 'privacy', title: 'Nothing you tap is kept.', lede: 'The sample workspaces here do not collect passwords or other sign-in details, photos, microphone audio or health answers.'})}
<section class="sw-status"><div class="v-container sw-status-grid"><div><h2>Demo data stays temporary.</h2><p>The sets you mark, the session length you choose and the example you pick live only in this page’s memory. They are not sent to an account, not saved in your browser and not used for analytics.</p><p><strong>Reload the page, and they are gone.</strong></p></div>
<div><h2>Separate choices for future features.</h2><p>Three things would each need their own choice from you, and each must be built and checked before it is offered:</p>${list(['Storing your progress', 'Letting an outside AI service process something', 'Helping to improve or train Form, which would be optional'])}<p>This website switches none of them on. It also does not claim that their privacy has been verified for real use.</p><p><a class="sw-link" href="/privacy/">Read the full privacy readiness notes</a></p></div></div></section>`);

const accountPage = base => inner(`${intro({name: 'account', title: 'Explore first.', lede: 'Real website signup, login and payment are not connected in this private preview.'})}
<section class="sw-status"><div class="v-container sw-status-grid"><div><h2>What is available now?</h2><p>Look around the whole website and try the sample workspace. It runs on made-up data, and you do not need an account.</p><p><a class="sw-main-button" href="${base}#demo">Explore the demo</a></p><p><button class="sw-off" type="button" disabled>Real signup and checkout unavailable</button></p><p>The demo on this website does not activate a membership.</p></div>
<div><h2>What remains?</h2><p>Three things are needed before memberships can open:</p>${list(['A secure connection between this website and Form, checked and confirmed', 'Signing in and staying signed in, tested with real login details', 'A payment provider, tested for both buying and cancelling'])}<p>One membership will cover the app and the website. There will be one record of who you are and what is included.</p></div></div></section>`);

/** Returns {path, html} for routes the site already has. */
export function renderPages({variant, base, articles, useCases}) {
  const route = (path, title, html, active) => ({path: `variations/${variant.id}/${path}/index.html`, html: variationPage(variant, title, html, {active: active ?? ''})});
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
