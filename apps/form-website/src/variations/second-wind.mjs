import {escapeHtml, safeHref} from '../shell.mjs';
import {kit} from '../variation-kit.mjs';

// A morning window: low sun, a eucalyptus stem, and weights waiting on the floor.
const scene = `<svg class="sw-scene" viewBox="0 0 520 560" role="img" aria-labelledby="sw-scene-title"><title id="sw-scene-title">Illustration of morning light through an arched window, falling across a pair of dumbbells and a eucalyptus stem</title>
<defs><linearGradient id="sw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf6e3"/><stop offset=".62" stop-color="#f6dfae"/><stop offset="1" stop-color="#eec581"/></linearGradient><clipPath id="sw-arch"><path d="M150 408V206a110 110 0 0 1 220 0v202z"/></clipPath></defs>
<rect width="520" height="560" rx="36" fill="#f3e6cf"/>
<path d="M0 430h520v94a36 36 0 0 1-36 36H36a36 36 0 0 1-36-36z" fill="#e8d3bf"/>
<path d="M150 408 34 560h238l98-152z" fill="#f6dfae" opacity=".75"/>
<g clip-path="url(#sw-arch)"><rect x="150" y="90" width="220" height="320" fill="url(#sw-sky)"/><g class="sw-sun"><circle cx="286" cy="300" r="84" fill="#e0a33b" opacity=".16"/><circle cx="286" cy="300" r="58" fill="#e0a33b"/></g><path d="M150 372c40-26 78-30 112-12s70 18 108-8v58H150z" fill="#a9bfb2"/><path d="M150 392c52-18 96-16 132-4s60 10 88-4v26H150z" fill="#5f7f73"/></g>
<path d="M150 408V206a110 110 0 0 1 220 0v202z" fill="none" stroke="#fffdf8" stroke-width="10"/><path d="M260 98v310M150 262h220" stroke="#fffdf8" stroke-width="6"/>
<path d="M136 408h248" stroke="#fffdf8" stroke-width="14" stroke-linecap="round"/>
<g stroke="#3f6256" stroke-width="3.5" fill="none" stroke-linecap="round"><path d="M440 452c-2-60 6-118 34-172"/><path d="M441 420c-18-16-30-38-34-64"/><path d="M446 372c14-12 30-18 48-18"/></g>
<g fill="#5f7f73"><ellipse cx="474" cy="282" rx="15" ry="19" transform="rotate(24 474 282)"/><ellipse cx="455" cy="318" rx="14" ry="18" transform="rotate(-38 455 318)"/><ellipse cx="490" cy="330" rx="14" ry="18" transform="rotate(48 490 330)"/><ellipse cx="406" cy="352" rx="14" ry="18" transform="rotate(-28 406 352)"/><ellipse cx="496" cy="352" rx="13" ry="17" transform="rotate(70 496 352)"/><ellipse cx="420" cy="392" rx="13" ry="17" transform="rotate(-52 420 392)"/></g>
<g fill="#7f9a8c"><ellipse cx="444" cy="352" rx="13" ry="17" transform="rotate(30 444 352)"/><ellipse cx="462" cy="388" rx="13" ry="17" transform="rotate(46 462 388)"/></g>
<path d="M416 452h50l-7 62a10 10 0 0 1-10 9h-16a10 10 0 0 1-10-9z" fill="#5b2a4e"/><path d="M413 452h56" stroke="#3f1c36" stroke-width="6" stroke-linecap="round"/>
<g><rect x="96" y="494" width="92" height="10" rx="5" fill="#3f1c36"/><rect x="78" y="474" width="26" height="50" rx="9" fill="#5b2a4e"/><rect x="180" y="474" width="26" height="50" rx="9" fill="#5b2a4e"/><rect x="62" y="482" width="18" height="34" rx="7" fill="#7a4069"/><rect x="204" y="482" width="18" height="34" rx="7" fill="#7a4069"/></g>
<ellipse cx="142" cy="530" rx="86" ry="6" fill="#3f1c36" opacity=".12"/><ellipse cx="441" cy="526" rx="34" ry="5" fill="#3f1c36" opacity=".12"/>
</svg>`;

const shapes = [
  ['Time', 'How long you have', 'The number of sets, and whether the finisher happens today or moves to another day.', 'Which movement patterns you train.'],
  ['Equipment', 'What is within reach', 'Which version of each movement you do: machine, dumbbell or bodyweight.', 'The order of the session and what it is for.'],
  ['The day itself', 'How you are arriving', 'Whether today is a strength day or a calmer mobility day.', 'The shape of your week. Strength moves, it does not disappear.']
];

const returns = [
  ['everyday-strength', 'After a long break', 'It has been months, or years. A shorter session, a change of equipment, a week that looks different: see how a plan could stay understandable.'],
  ['movement-after-weight-loss', 'After weight loss', 'A changed body can make old plans feel out of date. Explore a new routine and better questions. No weight or clinical results are promised.'],
  ['returning-to-movement', 'After illness or injury', 'Your clinician’s guidance comes first. Form does not replace care or judge readiness. It is being built to keep clearance notes and context clear.']
];

const tour = [
  ['today', 'Today', 'A sample day, and one place to begin.'],
  ['plan', 'Plan', 'A fictional week you can reshape.'],
  ['workout', 'Workout', 'The movements, with sets to mark.'],
  ['coach', 'Coach', 'Written answers about the example.'],
  ['progress', 'Progress', 'The sets you marked, shown plainly.']
];

export function renderVariant({demo, articles = []}) {
  const stories = articles.map(item => ({href: escapeHtml(safeHref(item.href)), title: escapeHtml(item.title), description: escapeHtml(item.description)}));
  return `<div class="sw-page">
    <section class="sw-hero v-container" aria-labelledby="sw-title">
      <div class="sw-hero-copy">
        <p class="sw-kicker">Form, for coming back to strength</p>
        <h1 id="sw-title">Strength has&nbsp;a <em>second wind.</em></h1>
        <p class="sw-lede">Maybe you lifted years ago. Maybe you always meant to start. Form is being built to meet you where you are today, and to show its working whenever the plan has to change.</p>
        <div class="sw-actions"><a class="v-button" href="#adapt">Watch a plan adapt</a><a class="sw-link" href="/variations/second-wind/how-it-works/">How Form works</a></div>
        <p class="sw-fine">In development. Everything on this page is a fictional example.</p>
      </div>
      <figure class="sw-hero-art">${scene}<figcaption><span class="sw-note-time">Wednesday, 7:10</span><span class="sw-note-text">“I only have twenty minutes.”</span><span class="sw-note-answer">Three lifts kept. Carry moved to Friday.</span></figcaption></figure>
    </section>

    <section class="sw-adapt" id="adapt" aria-labelledby="sw-adapt-title" ${kit.scope()}>
      <div class="v-container">
        <header class="sw-section-head"><p class="sw-kicker">Try it</p><h2 id="sw-adapt-title">When the day gets shorter, the plan shows its working.</h2><p>Today’s example session is 35 minutes. Tell it you have 20, and see exactly what was kept, what was trimmed and why. If you change your mind, undo it.</p></header>
        <div class="sw-controls">
          <div class="sw-controls-main">${kit.shortcut()}<p class="sw-said"><span class="sw-said-bubble">“I only have 20 minutes today.”</span></p>${kit.undo({label: 'Undo the last change'})}</div>
          <div class="sw-controls-fine">${kit.minutes({legend: 'Time today'})}${kit.equipment({legend: 'Equipment'})}</div>
        </div>
        ${kit.status('Today’s example is 35 minutes with dumbbells. Nothing you change is saved.')}
        <div class="sw-bench">
          <article class="sw-session" aria-label="Example session">
            ${kit.heading({level: 3})}
            ${kit.timeline()}
            ${kit.blocks()}
            <p class="sw-fine">An illustration with fictional targets. Not exercise instruction or a personal plan.</p>
          </article>
          <div class="sw-ledger-wrap">${kit.ledger({level: 3})}<div class="sw-ledger-foot">${kit.reset({label: 'Back to 35 minutes'})}</div></div>
        </div>
      </div>
    </section>

    <section class="sw-shapes v-container" aria-labelledby="sw-shapes-title">
      <header class="sw-section-head"><p class="sw-kicker">Nothing hidden</p><h2 id="sw-shapes-title">Three things shape a session. You can see all of them.</h2></header>
      <div class="sw-shape-table" role="table" aria-label="What shapes a session">
        <div class="sw-shape-row sw-shape-labels" role="row"><span role="columnheader">You tell Form</span><span role="columnheader">Form adjusts</span><span role="columnheader">Form keeps</span></div>
        ${shapes.map(([name, hint, adjusts, keeps]) => `<div class="sw-shape-row" role="row"><div role="cell"><h3>${name}</h3><p>${hint}</p></div><p role="cell"><span class="sw-cell-label">Form adjusts</span>${adjusts}</p><p role="cell"><span class="sw-cell-label">Form keeps</span>${keeps}</p></div>`).join('')}
      </div>
      <p class="sw-fine">This describes the intended experience. Personalized recommendations are not available in this preview.</p>
    </section>

    <section class="sw-returns" aria-labelledby="sw-returns-title"><div class="v-container">
      <header class="sw-section-head"><p class="sw-kicker">Starting points</p><h2 id="sw-returns-title">Wherever you are coming back from.</h2></header>
      <div class="sw-return-list">${returns.map(([id, name, text], index) => `<a class="sw-return" href="/variations/second-wind/use-cases/${id}/"><span class="sw-return-number">${index + 1}</span><h3>${name}</h3><p>${text}</p><span class="sw-return-more">Read this starting point</span></a>`).join('')}</div>
    </div></section>

    <section class="sw-coach" aria-labelledby="sw-coach-title"><div class="v-container">
      <div class="sw-pull"><p class="sw-kicker">A conversation, in writing</p><blockquote><p>“My week changed. Can my plan change too?”</p></blockquote><p class="sw-coach-answer">Yes. Say what changed, and you will see what stayed, what moved and the reason for each.</p><p class="sw-fine">An illustrative exchange. No live coach or AI is connected on this page.</p></div>
      <div class="sw-tour">
        <div class="sw-tour-copy"><h2 id="sw-coach-title">Look around the rest of Form.</h2><p>Five rooms of the app, as a working example. Choose one to open it.</p><ol class="sw-tour-list">${tour.map(([id, name, line], index) => `<li><button type="button" data-demo-jump="${id}"${index === 0 ? ' aria-current="true"' : ''}><span class="sw-tour-number">${index + 1}</span><strong>${name}</strong><span>${line}</span></button></li>`).join('')}</ol></div>
        <div class="sw-coach-demo" id="demo">${demo}</div>
      </div>
    </div></section>

    <section class="sw-journal v-container" aria-labelledby="sw-journal-title">
      <header class="sw-section-head sw-section-head-row"><div><p class="sw-kicker">The Form journal</p><h2 id="sw-journal-title">Reading for the way back.</h2></div><a class="sw-link" href="/variations/second-wind/journal/">All articles</a></header>
      <div class="sw-articles">${stories.map(story => `<a class="sw-article" href="${story.href}"><h3>${story.title}</h3><p>${story.description}</p><span class="sw-return-more">Read the article</span></a>`).join('')}</div>
    </section>

    <section class="sw-closing" aria-labelledby="sw-closing-title"><div class="v-container"><h2 id="sw-closing-title">Begin again, at your own pace.</h2><p>No account is needed to look around. Real memberships are not open yet.</p><a class="v-button" href="#adapt">Try the 20-minute day</a></div></section>
  </div>`;
}
