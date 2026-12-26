import { kit } from '../variation-kit.mjs';

const start = {mode: 'strength', minutes: 20, equipment: 'dumbbells'};
const choices = [
  [start, 'A shorter session', 'Twenty minutes instead of thirty-five. See what stays.'],
  [{mode: 'strength', minutes: 35, equipment: 'bodyweight'}, 'No equipment today', 'The same session with nothing but floor space.'],
  [{mode: 'calm', minutes: 20, equipment: 'dumbbells'}, 'A calmer day', 'Trade strength for mobility and breath, and keep the week.']
];
// Three waypoints on one unhurried line: where you are, what changes, what carries on.
// The marker is you. It walks the line as the page is read; without scripts it waits at the start.
const line = 'M24 62C120 14 190 92 320 48S520 18 616 50';
const route = `<svg class="guided-route" viewBox="0 0 640 96" aria-hidden="true" focusable="false" data-route><path d="${line}" fill="none" stroke="#b7b9b2" stroke-width="2" stroke-dasharray="2 9" stroke-linecap="round"/><path data-route-walked d="${line}" pathLength="1" fill="none" stroke="#8a5300" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="0 2"/><circle data-route-stop cx="320" cy="48" r="7" fill="#f2f2ee" stroke="#545a61" stroke-width="2"/><circle data-route-stop cx="616" cy="50" r="7" fill="#f2f2ee" stroke="#545a61" stroke-width="2"/><g data-route-you transform="translate(24 62)"><circle class="guided-you-ring" r="16" fill="#e3a03a" fill-opacity=".2" stroke="#e3a03a" stroke-opacity=".5"/><circle r="9" fill="#e3a03a"/></g></svg>`;
// The same line runs on between the steps and ends in the next step's number.
const threads = ['M214 0C214 58 150 34 96 46S16 70 16 104', 'M150 0C150 40 58 26 34 52S16 82 16 104', 'M236 0C236 64 120 30 76 50S16 74 16 104', 'M120 0C120 46 74 30 42 54S16 84 16 104'];
const thread = index => `<svg class="guided-thread" viewBox="0 0 240 104" width="240" height="104" aria-hidden="true" focusable="false" data-thread><path d="${threads[index]}" fill="none" stroke="#b7b9b2" stroke-width="2" stroke-dasharray="2 9" stroke-linecap="round"/><path data-thread-walked d="${threads[index]}" pathLength="1" fill="none" stroke="#8a5300" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 2"/><circle data-thread-you r="7" fill="#e3a03a" cx="16" cy="104"/></svg>`;
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

export function renderVariant({ demo, articles }) {
  const session = kit.session(start);
  return `<div class="guided-page">
    <section class="guided-intro v-container" aria-labelledby="guided-heading">
      <p class="v-eyebrow">Personal strength &amp; movement · In development</p>
      <h1 id="guided-heading">Start where<br>you are.</h1>
      <p class="guided-deck">Some days, you have a little less time.<br class="guided-wide-break"> Some days, you just need a place to begin.</p>
      <p class="guided-intent">Form is taking shape around your real life. Explore a small example of what that could look like.</p>
      <a class="guided-text-link" href="/variations/guided/how-it-works/">Meet the idea behind Form <span aria-hidden="true">→</span></a>
      <div class="guided-route-wrap">${route}<ol class="guided-route-labels"><li>Where you are</li><li>What changes</li><li>What carries on</li></ol></div>
    </section>

    <div class="guided-flow" ${kit.scope(start)}>
    <section class="guided-picker v-container" aria-labelledby="guided-choice-heading">
      ${thread(0)}<div class="guided-section-label"><span class="guided-step" aria-hidden="true">01</span><p class="v-eyebrow">A place to begin</p></div>
      <h2 id="guided-choice-heading">What is today like?</h2>
      <p id="guided-choice-help" class="v-muted">Choose one. You can change it at any time.</p>
      <div class="guided-choices" role="group" aria-labelledby="guided-choice-heading" aria-describedby="guided-choice-help">
        ${choices.map(([state, title, text], index) => `<button class="guided-choice" type="button" ${kit.preset(state)} aria-pressed="${index === 0}" aria-controls="guided-result"><span class="guided-choice-number" aria-hidden="true">0${index + 1}</span><span class="guided-choice-copy"><strong>${title}</strong><span>${text}</span></span><span class="guided-choice-mark" aria-hidden="true"></span></button>`).join('')}
      </div>
      <p class="guided-picker-note">Fictional examples. No personal or health information needed.</p>
      <a class="guided-preview-link" href="#guided-result">See what changes <span aria-hidden="true">↓</span></a>
    </section>

    <section class="guided-example" id="guided-result" aria-labelledby="guided-example-heading">
      <div class="v-container guided-example-inner">
        ${thread(1)}<div class="guided-section-label"><span class="guided-step" aria-hidden="true">02</span><p class="v-eyebrow">Make it tangible</p></div>
        <h2 id="guided-example-heading">Here is what would change.</h2>
        <p class="guided-example-description">One fictional Wednesday, reshaped by your choice. Every change comes with its reason, and you can take it back.</p>
        <article class="guided-result" aria-label="Example session">${kit.heading({session, level: 3})}${kit.timeline({session, both: true})}${kit.ledger({session, level: 4})}<div class="guided-result-foot">${kit.undo({label: 'Undo that choice'})}${kit.status('Showing the 20 minute example. Nothing is saved.')}</div></article>
        <details class="guided-disclosure"><summary>See the session, piece by piece</summary><div>${kit.blocks({session})}<p>Fictional targets for illustration. This is not exercise instruction or a personal assessment.</p></div></details>
      </div>
    </section>
    </div>

    <section class="guided-workspace v-container" id="demo" aria-labelledby="guided-workspace-heading">
      ${thread(2)}<div class="guided-section-label"><span class="guided-step" aria-hidden="true">03</span><p class="v-eyebrow">Look around</p></div>
      <h2 id="guided-workspace-heading">The rest of Form, in one place.</h2>
      <p class="guided-section-deck">Today, Plan, Workout, Coach and Progress as a working example. Change a duration, mark a set, read a written answer.</p>
      <div class="guided-demo-wrap">${demo}</div>
    </section>

    <section class="guided-approach v-container" aria-labelledby="guided-approach-heading">
      ${thread(3)}<div class="guided-section-label"><span class="guided-step" aria-hidden="true">04</span><p class="v-eyebrow">The idea behind the experience</p></div>
      <h2 id="guided-approach-heading">More context.<br>A more useful next step.</h2>
      <p class="guided-section-deck">Form’s intended approach connects the plan, the session, and what you learn along the way.</p>
      <ol class="guided-process" data-process>
        <li><span class="guided-process-count" aria-hidden="true">1</span><div><h3>Begin with your day</h3><p>Your goals, available time, and equipment give the conversation a starting point.</p></div></li>
        <li><span class="guided-process-count" aria-hidden="true">2</span><div><h3>Understand the adjustment</h3><p>See what changes and why, with room to review and correct the context.</p></div></li>
        <li><span class="guided-process-count" aria-hidden="true">3</span><div><h3>Keep the thread</h3><p>Connect guided sessions and logging with progress you can look back on.</p></div></li>
      </ol>
      <div class="guided-onward"><a class="v-button" href="/variations/guided/how-it-works/">How Form is taking shape <span aria-hidden="true">→</span></a><a class="guided-text-link" href="/variations/guided/use-cases/">Explore other starting points</a></div>
    </section>

    <section class="guided-reading v-container" aria-labelledby="guided-reading-heading">
      <div class="guided-reading-heading"><div><p class="v-eyebrow">A little more perspective</p><h2 id="guided-reading-heading">Worth a read.</h2></div><a class="guided-text-link" href="/variations/guided/journal/">The Form journal <span aria-hidden="true">→</span></a></div>
      <div class="guided-articles">${articles.map(article => `<a class="guided-article" href="${escape(article.href)}"><h3>${escape(article.title)}</h3><p>${escape(article.description)}</p><span class="guided-article-arrow" aria-hidden="true">→</span></a>`).join('')}</div>
    </section>
  </div>`;
}
