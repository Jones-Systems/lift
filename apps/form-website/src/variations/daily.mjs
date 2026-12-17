import {escapeHtml,safeHref} from '../shell.mjs';
import {kit} from '../variation-kit.mjs';

// The day as one arc, with a 35-minute session sitting where it fits.
const dayArc = `<svg class="daily-arc" viewBox="0 0 560 300" role="img" aria-labelledby="daily-arc-title"><title id="daily-arc-title">A day drawn as an arc from morning to evening, with a 35 minute session marked before nine</title>
<path d="M40 250A240 240 0 0 1 520 250" fill="none" stroke="#15171a" stroke-opacity=".22" stroke-width="1.5" stroke-dasharray="2 8" stroke-linecap="round"/>
<path d="M40 250A240 240 0 0 1 111 80" fill="none" stroke="#8a5300" stroke-width="2.5" stroke-linecap="round"/>
<path d="M111 80A240 240 0 0 1 146 53" fill="none" stroke="#e3a03a" stroke-width="12" stroke-linecap="round"/>
<circle cx="111" cy="80" r="17" fill="#f2f2ee"/><circle cx="111" cy="80" r="10" fill="#e3a03a"/>
<path d="M20 250h520" stroke="#15171a" stroke-opacity=".35"/>
<g font-family="Atkinson, Arial, sans-serif" font-size="13" fill="#545a61"><text x="40" y="276" text-anchor="middle">6 am</text><text x="280" y="276" text-anchor="middle">Midday</text><text x="520" y="276" text-anchor="middle">9 pm</text></g>
<g font-family="Schibsted, Arial, sans-serif" fill="#15171a"><text x="178" y="62" font-size="17" font-weight="700">35 minutes</text><text x="178" y="84" font-size="14" fill="#545a61" font-family="Atkinson, Arial, sans-serif">before the day gets going</text></g>
<path d="M280 244v12M40 244v12M520 244v12" stroke="#15171a" stroke-opacity=".35"/>
</svg>`;

export function renderVariant({ demo, articles }) {
  articles=articles.map(item=>({...item,href:escapeHtml(safeHref(item.href)),title:escapeHtml(item.title),description:escapeHtml(item.description)}));
  return `<div class="variant-daily">
    <section class="daily-hero v-container" aria-labelledby="daily-title">
      <div class="daily-intro">
        <p class="v-eyebrow">Form / Daily practice</p>
        <h1 id="daily-title">A little more<br>in tune.<br><span>Every day.</span></h1>
        <p class="daily-lead">Strength and movement, with room for real life.</p>
        <p class="daily-description">A personal training app in development, bringing your plan, workouts and reflections into one considered daily practice.</p>
        <div class="daily-actions"><a class="v-button" href="#demo">Explore the sample <span aria-hidden="true">→</span></a><a class="daily-text-link" href="/variations/daily/how-it-works/">Meet Form <span aria-hidden="true">→</span></a></div>
        <p class="daily-small">An interactive preview. A sense of what’s taking shape.</p>
      </div>
      <div class="daily-demo-stage" id="demo">
        <div class="daily-stage-label"><span class="daily-dot" aria-hidden="true"></span> A day with Form <span>Synthetic sample</span></div>
        ${demo}
        <p class="daily-stage-note">Start with today. Find your next step.</p>
      </div>
    </section>
    <nav class="daily-chapters v-container" aria-label="Explore the daily practice"><span>One connected practice</span><ol><li><a href="#daily-today">01 Today</a></li><li><a href="#daily-plan">02 Plan</a></li><li><a href="#daily-workout">03 Workout</a></li><li><a href="#daily-coach">04 Coach</a></li><li><a href="#daily-progress">05 Progress</a></li></ol></nav>
    <section class="daily-today v-container" id="daily-today" aria-labelledby="daily-today-title">
      <div class="daily-today-body"><div class="daily-today-copy"><p class="v-eyebrow">01 / Today</p><h2 id="daily-today-title">Begin where<br>you are.</h2><p class="daily-section-lead">Some days you have an hour.<br>Some days you have twenty minutes.</p><p>Form is being built around that reality: your time, your equipment and how you’re feeling. A place to bring the day into focus before you begin.</p><a class="daily-text-link" href="/variations/daily/use-cases/">Find your kind of day <span aria-hidden="true">→</span></a></div><figure class="daily-arc-figure">${dayArc}<figcaption class="daily-small">An illustration of one fictional day.</figcaption></figure></div>
    </section>
    <section class="daily-band" id="daily-plan" aria-labelledby="daily-plan-title" ${kit.scope()}><div class="v-container">
      <div class="daily-plan-top">
        <div class="daily-section-copy"><p class="v-eyebrow">02 / Plan</p><h2 id="daily-plan-title">A direction.<br>Room to adjust.</h2><p>A useful plan gives the week a shape. Change the time or the equipment for Wednesday’s example and see what stays, what goes and why.</p></div>
        <div class="daily-plan-controls">${kit.minutes()}${kit.equipment()}<div class="daily-plan-actions">${kit.undo()}${kit.reset({label: 'Back to 35 minutes'})}</div></div>
      </div>
      <div class="daily-plan-sheet"><div class="daily-sheet-top">${kit.heading({level: 3})}</div>${kit.timeline()}${kit.ledger({level: 4})}${kit.status()}<p class="daily-small">A sample rhythm, not a prescription. <a href="/variations/daily/how-it-works/">Explore the approach</a></p></div>
    </div></section>
    <section class="v-container daily-split daily-workout" id="daily-workout" aria-labelledby="daily-workout-title">
      <div class="daily-section-copy"><p class="v-eyebrow">03 / Workout</p><h2 id="daily-workout-title">Be here.<br>One set at a time.</h2><p>The next movement, the next set, a moment to reflect. A quieter workout experience is taking shape, with clear logging and room to tell the whole story.</p><a class="daily-text-link" href="#demo">Try the workout sample <span aria-hidden="true">→</span></a></div>
      <div class="daily-workout-sheet"><div class="daily-sheet-top"><span>In the workout</span><span class="daily-small">Illustrative log</span></div><h3>Goblet squat</h3><p class="daily-small">A simple record of the work.</p><table><caption class="daily-sr-only">Synthetic example of a workout log, not exercise advice</caption><thead><tr><th scope="col">Set</th><th scope="col">Reps</th><th scope="col">Load</th><th scope="col">Status</th></tr></thead><tbody><tr><th scope="row">01</th><td>8</td><td>12 kg</td><td>Logged</td></tr><tr><th scope="row">02</th><td>8</td><td>12 kg</td><td>Logged</td></tr><tr><th scope="row">03</th><td>—</td><td>—</td><td>Next</td></tr></tbody></table><div class="daily-log-note"><span aria-hidden="true">↳</span><p>“That felt steady. I had a little more left.”<small>Example reflection</small></p></div></div>
    </section>
    <section class="daily-coach-band" id="daily-coach" aria-labelledby="daily-coach-title" ${kit.scope()}><div class="v-container daily-split"><div class="daily-conversation"><p class="v-eyebrow">A conversation worth having</p>${kit.chat({opening: 'Wednesday is full-body strength, about 35 minutes. Has anything changed today?'})}<span class="daily-small">Tap a reply. Written examples only, with no live coach on this page.</span></div><div class="daily-section-copy"><p class="v-eyebrow">04 / Coach</p><h2 id="daily-coach-title">Bring the<br>whole picture.</h2><blockquote class="daily-quote">“My week changed. Can my plan change too?”</blockquote><p>The Coach experience is intended to make space for conversation: what you’re working toward, what has changed and what you’d like to understand.</p><p>Clear explanations and the ability to correct your context are part of the direction.</p><a class="daily-text-link" href="/variations/daily/how-it-works/">Read how Form is taking shape <span aria-hidden="true">→</span></a></div></div></section>
    <section class="v-container daily-progress" id="daily-progress" aria-labelledby="daily-progress-title"><div><p class="v-eyebrow">05 / Progress</p><h2 id="daily-progress-title">The days add up.<br><span>So does the context.</span></h2></div><div class="daily-progress-body"><p>Numbers tell part of the story. The notes you leave, the changes you make and the way a session felt belong beside them.</p><p>Form aims to help you look back with that fuller picture, so your next step can be a considered one.</p><a class="daily-text-link" href="/variations/daily/journal/">Make room for reflection <span aria-hidden="true">→</span></a></div></section>
    <section class="daily-journal v-container" aria-labelledby="daily-journal-title"><div class="daily-journal-heading"><div><p class="v-eyebrow">The Form journal</p><h2 id="daily-journal-title">A little perspective.</h2></div><a class="daily-text-link" href="/variations/daily/journal/">Visit the journal <span aria-hidden="true">→</span></a></div><div class="daily-articles">${articles.slice(0, 3).map((article, index) => `<a class="daily-article" href="${article.href}"><span class="daily-article-index">0${index + 1} / Read &amp; reflect</span><h3>${article.title}</h3><p>${article.description}</p><span class="daily-article-arrow" aria-hidden="true">→</span></a>`).join('')}</div></section>
    <section class="daily-closing v-container" aria-labelledby="daily-closing-title"><p class="v-eyebrow">A practice, at your pace</p><h2 id="daily-closing-title">See what a day<br>with Form could feel like.</h2><a class="v-button" href="#demo">Explore the sample <span aria-hidden="true">→</span></a><p class="daily-small">Form is in development. This preview uses synthetic examples.</p></section>
  </div>`;
}
