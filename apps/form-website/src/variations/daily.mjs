import {escapeHtml,safeHref} from '../shell.mjs';
import {kit} from '../variation-kit.mjs';

// The page is one day. A single sun carries it: it rises behind the sample, crosses the
// chapter list as you read, can be moved to place a session, and sets at the close.
// Angles run from 0 at 6 am on the left horizon to 180 at 9 pm on the right.
const START = 27, SESSION = 7;
const half = 'M40 250A240 240 0 0 1 520 250';
const dayArc = `<svg class="daily-arc" viewBox="0 0 560 292" role="img" aria-labelledby="daily-arc-title" data-day-arc data-angle="${START}" data-session="${SESSION}"><title id="daily-arc-title">A day drawn as an arc from morning to evening, with a 35 minute session starting at a quarter past eight</title>
<path data-day-sky d="${half}Z" fill="#fbeed6"/>
<path d="${half}" fill="none" stroke="#15171a" stroke-opacity=".26" stroke-width="1.5" stroke-dasharray="2 8" stroke-linecap="round"/>
<path data-day-trail d="${half}" pathLength="180" fill="none" stroke="#8a5300" stroke-width="2.5" stroke-dasharray="${START} 400"/>
<path data-day-session d="${half}" pathLength="180" fill="none" stroke="#e3a03a" stroke-width="13" stroke-dasharray="${SESSION} 400" stroke-dashoffset="${-START}"/>
<path d="M20 250h520M40 244v12M280 244v12M520 244v12" stroke="#15171a" stroke-opacity=".35"/>
<g data-day-sun transform="rotate(${START} 280 250)"><circle class="daily-sun-touch" cx="40" cy="250" r="34" fill="transparent"/><circle class="daily-sun-ring" cx="40" cy="250" r="19" fill="#f2f2ee"/><circle cx="40" cy="250" r="12" fill="#e3a03a"/></g>
<g font-family="Atkinson, Arial, sans-serif" font-size="14" fill="#545a61"><text x="40" y="279" text-anchor="middle">6 am</text><text x="280" y="279" text-anchor="middle">1:30 pm</text><text x="520" y="279" text-anchor="middle">9 pm</text></g>
</svg>`;

// Two fictional weeks: [start angle, minutes, note], or null for a day off. A bigger sun is a longer session.
const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const fortnight = [[27, 35, 'That felt steady. I had a little more left.'], null, [96, 20, ''], null, [30, 35, ''], [66, 50, 'Took the longer one. Good company.'], null, [24, 35, ''], [141, 20, 'Busy day. Short still counted.'], null, [30, 35, ''], null, [90, 35, ''], [60, 50, 'Finished outside, in the sun.']];
const clock = angle => { const minutes = 360 + angle * 5, hour = Math.floor(minutes / 60); return `${(hour + 11) % 12 + 1}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`; };
const size = minutes => ({20: 3.4, 35: 4.8, 50: 6.4})[minutes];
const daysAddUp = `<figure class="daily-fortnight" data-fortnight><ol>${fortnight.map((day, index) => {
  const name = names[index % 7], when = day && `${name}, ${clock(day[0])}, ${day[1]} minutes`;
  return `<li style="--n:${index}"${day ? ` data-day="${when}" data-note="${day[2]}"` : ' class="is-off"'}><svg viewBox="0 0 60 38" aria-hidden="true" focusable="false"><path d="M6 32A24 24 0 0 1 54 32"${day ? ' fill="#fff8e8"' : ' fill="none"'} stroke="#15171a" stroke-opacity=".34" stroke-width=".7" stroke-dasharray=".8 2.4" stroke-linecap="round"/><path d="M1 32h58" stroke="#15171a" stroke-opacity=".34" stroke-width=".6"/>${day ? `<g class="daily-mini" style="--to:${day[0]}deg">${day[2] ? `<circle cx="6" cy="32" r="${size(day[1]) + 2.6}" fill="#e3a03a" fill-opacity=".28"/>` : ''}<circle cx="6" cy="32" r="${size(day[1])}" fill="#e3a03a"/></g>` : ''}</svg><span class="daily-day-name" aria-hidden="true">${name.slice(0, 3)}</span><span class="daily-sr-only">${day ? `${when}.${day[2] ? ` Note: ${day[2]}` : ''}` : `${name}, day off`}</span></li>`;
}).join('')}</ol><figcaption><p class="daily-day-note" data-day-note>Nine sessions, five days off, four notes.</p><p class="daily-small" data-day-help>Two fictional weeks. A bigger sun is a longer session, and a glow means a note was left.</p></figcaption></figure>`;

// Four screens of the app in the order a session meets them. The sun passes over and each one lights up.
const screens = [
  ['today', 'Before', 'Today’s workout is ready, with the time it takes.', 'The Today screen: full-body strength, 20 minutes, three movements and seven sets, with a Start workout button.'],
  ['workout', 'During', 'One movement and one set in front of you.', 'The workout screen: a picture of the movement, the set you are on and a button to log it.'],
  ['finish', 'After', 'What you did is saved, in plain numbers.', 'The finish screen: workout saved, with sets, reps, weight lifted and active time.'],
  ['progress', 'Later', 'The week as a picture you can read at a glance.', 'The Progress screen: this week’s weight lifted, shown as a beam of light for each day trained.'],
];
const appRow = `<section class="daily-app v-container" aria-labelledby="daily-app-title"><div class="daily-app-head"><h2 id="daily-app-title">The same day,<br>in the app.</h2><p>One session from open to finish, then the week it belongs to. These are draft screens with example data, and they will keep changing.</p></div><div class="daily-app-sky" data-app-row><svg class="daily-app-arc" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10Q50 -10 100 10"/></svg><i class="daily-sun" aria-hidden="true"></i><ol role="list" aria-label="Four screens of the app">${screens.map(([name, when, text, alt]) => `<li><div class="daily-phone"><img src="/assets/daily-app-${name}.webp" width="536" height="1165" loading="lazy" decoding="async" alt="${alt}"></div><p><b>${when}</b> ${text}</p></li>`).join('')}</ol></div></section>`;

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
      <div class="daily-dawn" data-dawn><div class="daily-sky" aria-hidden="true"><i class="daily-sky-arc"></i><i class="daily-sky-line"></i><span class="daily-orbit"><i class="daily-sun"></i></span></div><div class="daily-demo-stage" id="demo">
        <div class="daily-stage-label"><span class="daily-dot" aria-hidden="true"></span> A day with Form <span>Synthetic sample</span></div>
        ${demo}
        <p class="daily-stage-note">Start with today. Find your next step.</p>
      </div></div>
    </section>
    <nav class="daily-chapters v-container" aria-label="Explore the daily practice" data-chapters><ol><li><a href="#daily-today"><b>01</b>Today</a></li><li><a href="#daily-plan"><b>02</b>Plan</a></li><li><a href="#daily-workout"><b>03</b>Workout</a></li><li><a href="#daily-coach"><b>04</b>Coach</a></li><li><a href="#daily-progress"><b>05</b>Progress</a></li></ol></nav>
    <section class="daily-today v-container" id="daily-today" aria-labelledby="daily-today-title">
      <div class="daily-today-body"><div class="daily-today-copy"><p class="v-eyebrow">01 / Today</p><h2 id="daily-today-title">Begin where<br>you are.</h2><p class="daily-section-lead">Some days you have an hour.<br>Some days you have twenty minutes.</p><p>Form is being built around that reality: your time, your equipment and how you’re feeling. A place to bring the day into focus before you begin.</p><a class="daily-text-link" href="/variations/daily/use-cases/">Find your kind of day <span aria-hidden="true">→</span></a></div><figure class="daily-arc-figure" data-day-figure><div class="daily-arc-stage">${dayArc}<p class="daily-readout"><strong data-day-time>8:15 am</strong><span>35 minutes <span data-day-phrase>before the day gets going</span></span></p></div><figcaption class="daily-small" data-day-hint>An illustration of one fictional day.</figcaption></figure></div>
    </section>
    ${appRow}
    <section class="daily-band" id="daily-plan" aria-labelledby="daily-plan-title" ${kit.scope()}><div class="v-container">
      <div class="daily-plan-top">
        <div class="daily-section-copy"><p class="v-eyebrow">02 / Plan</p><h2 id="daily-plan-title">A direction.<br>Room to adjust.</h2><p>A useful plan gives the week a shape. Change the time or the equipment for Wednesday’s example and see what stays, what goes and why.</p></div>
        <div class="daily-plan-controls">${kit.minutes()}${kit.equipment()}<div class="daily-plan-actions">${kit.undo()}${kit.reset({label: 'Back to 35 minutes'})}</div></div>
      </div>
      <div class="daily-plan-sheet"><div class="daily-sheet-top">${kit.heading({level: 3})}</div>${kit.timeline()}${kit.ledger({level: 4})}${kit.status()}<p class="daily-small">A sample rhythm, not a prescription. <a href="/variations/daily/how-it-works/">Explore the approach</a></p></div>
    </div></section>
    <section class="v-container daily-split daily-workout" id="daily-workout" aria-labelledby="daily-workout-title">
      <div class="daily-section-copy"><p class="v-eyebrow">03 / Workout</p><h2 id="daily-workout-title">Be here.<br>One set at a time.</h2><p>The next movement, the next set, a moment to reflect. A quieter workout experience is taking shape, with clear logging and room to tell the whole story.</p><a class="daily-text-link" href="#demo">Try the workout sample <span aria-hidden="true">→</span></a></div>
      <div class="daily-workout-sheet" data-log><div class="daily-sheet-top"><h3>Goblet squat</h3><span class="daily-small">Illustrative log</span></div><div class="daily-log-table"><table><caption class="daily-sr-only">Synthetic example of a workout log, not exercise advice</caption><thead><tr><th scope="col">Set</th><th scope="col">Reps</th><th scope="col">Load</th><th scope="col">Status</th></tr></thead><tbody data-sets><tr><th scope="row">01</th><td>8</td><td>12 kg</td><td><span class="daily-logged">Logged<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8" pathLength="1"/></svg></span></td></tr><tr><th scope="row">02</th><td>8</td><td>12 kg</td><td><span class="daily-logged">Logged<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8" pathLength="1"/></svg></span></td></tr><tr><th scope="row">03</th><td>—</td><td>—</td><td data-next-set>Next</td></tr></tbody></table><i class="daily-sun daily-set-sun" aria-hidden="true"></i></div><div class="daily-log-note"><p>“That felt steady. I had a little more left.”<small>Example reflection</small></p></div></div>
    </section>
    <section class="daily-coach-band" id="daily-coach" aria-labelledby="daily-coach-title" ${kit.scope()}><div class="v-container daily-split"><div class="daily-conversation"><p class="v-eyebrow">A conversation worth having</p>${kit.chat({opening: 'Wednesday is full-body strength, about 35 minutes. Has anything changed today?'})}<span class="daily-small">Tap a reply. Written examples only, with no live coach on this page.</span></div><div class="daily-section-copy"><p class="v-eyebrow">04 / Coach</p><h2 id="daily-coach-title">Bring the<br>whole picture.</h2><blockquote class="daily-quote">“My week changed. Can my plan change too?”</blockquote><p>The Coach experience is intended to make space for conversation: what you’re working toward, what has changed and what you’d like to understand.</p><p>Clear explanations and the ability to correct your context are part of the direction.</p><a class="daily-text-link" href="/variations/daily/how-it-works/">Read how Form is taking shape <span aria-hidden="true">→</span></a></div></div></section>
    <section class="v-container daily-progress" id="daily-progress" aria-labelledby="daily-progress-title"><div><p class="v-eyebrow">05 / Progress</p><h2 id="daily-progress-title">The days add up.<br><span>So does the context.</span></h2></div>${daysAddUp}<div class="daily-progress-body"><p>Numbers tell part of the story. The notes you leave, the changes you make and the way a session felt belong beside them.</p><p>Form aims to help you look back with that fuller picture, so your next step can be a considered one.</p><a class="daily-text-link" href="/variations/daily/journal/">Make room for reflection <span aria-hidden="true">→</span></a></div></section>
    <section class="daily-journal v-container" aria-labelledby="daily-journal-title"><div class="daily-journal-heading"><div><p class="v-eyebrow">The Form journal</p><h2 id="daily-journal-title">A little perspective.</h2></div><a class="daily-text-link" href="/variations/daily/journal/">Visit the journal <span aria-hidden="true">→</span></a></div><div class="daily-articles">${articles.slice(0, 3).map((article, index) => `<a class="daily-article" href="${article.href}"><span class="daily-article-index">0${index + 1} / Read &amp; reflect</span><h3>${article.title}</h3><p>${article.description}</p><span class="daily-article-arrow" aria-hidden="true">→</span></a>`).join('')}</div></section>
    <section class="daily-closing v-container" aria-labelledby="daily-closing-title" data-dusk><div class="daily-dusk" aria-hidden="true"><i class="daily-sky-arc"></i><i class="daily-sky-line"></i><span class="daily-orbit"><i class="daily-sun"></i></span></div><p class="v-eyebrow">A practice, at your pace</p><h2 id="daily-closing-title">See what a day <br>with Form could feel like.</h2><a class="v-button" href="#demo">Explore the sample <span aria-hidden="true">→</span></a><p class="daily-small">Form is in development. This preview uses synthetic examples.</p></section>
  </div>`;
}
