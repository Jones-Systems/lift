import {kit} from '../../variation-kit.mjs';
import {BASE, EQUIPMENT, MINUTES} from '../../../public/session-model.mjs';
import {TODAY, dayScreen, weekDays, weekNote} from '../../../public/still-line.mjs';

/**
 * The four parts of a quiet session. Each has a small mark that acts out its word when the
 * travelling light reaches it. Marks are drawn in their finished state, so they read without motion.
 */
/** A spine of beads threaded on the line itself. The stylesheet tilts it to follow the line at that point. */
const beads = [6, 8, 10, 12, 13, 12, 10.5, 8.5, 6.5];
const parts = [
  {id: 'arrive', name: 'Arrive', text: 'Sit or lie down. Let your breath slow first.',
    mark: '<svg viewBox="0 0 120 84"><path class="st-arrive-bowl" d="M3 34a68 68 0 0 0 114 0c-18 10-36 14-57 14S21 44 3 34z"/><path class="st-arrive-rim" d="M3 34a68 68 0 0 0 114 0"/><g class="st-arrive-bead"><circle cx="60" cy="45" r="19" fill="url(#st-line-gold)"/></g></svg>'},
  {id: 'soften', name: 'Soften', text: 'Spine, then hips, then shoulders. Small range, no forcing.',
    mark: `<svg viewBox="0 0 176 40">${beads.map((r, i) => `<circle class="st-soften-bead" style="--i:${i};--o:${(i - 4) / 4}" cx="${10 + i * 19.5}" cy="20" r="${r}" fill="url(#st-line-water)"/>`).join('')}</svg>`},
  {id: 'move', name: 'Move', text: 'Circles, reaches, a supported hold. Slow enough to talk.',
    mark: '<svg viewBox="0 0 180 180"><circle class="st-move-ring" cx="90" cy="90" r="66"/><circle class="st-move-ring st-move-ring-in" cx="90" cy="90" r="34"/><g class="st-move-orbit"><path class="st-move-trail" d="M24 90a66 66 0 0 1 66-66"/><circle cx="90" cy="24" r="17" fill="url(#st-line-sage)"/></g><g class="st-move-orbit st-move-orbit-in"><circle cx="90" cy="124" r="10" fill="url(#st-line-gold)"/></g></svg>'},
  {id: 'rest', name: 'Rest', text: 'Finish quiet. Leave a line about how it felt, for next time.',
    mark: '<svg viewBox="0 0 280 72"><ellipse class="st-rest-pool" style="--i:2" cx="140" cy="42" rx="136" ry="26"/><ellipse class="st-rest-pool" style="--i:1" cx="140" cy="42" rx="98" ry="18"/><ellipse class="st-rest-pool" style="--i:0" cx="140" cy="42" rx="62" ry="11"/><ellipse class="st-rest-drop" cx="140" cy="36" rx="34" ry="13" fill="url(#st-line-rose)"/></svg>'}
];

/* One breath, drawn twice: a wide wave for wide screens and a winding ribbon for phones.
   It rises through Arrive and Soften, crests at Move and takes its time coming down to Rest. */
const wide = 'M-420 340C-220 340 20 456 196 456C306 456 398 432 486 372C594 298 664 196 806 196C1000 196 1010 474 1206 474C1400 474 1620 420 1880 404';
const tall = 'M900 -14H430C300 -14 82 -10 82 108C82 218 306 200 306 316C306 432 96 416 96 532C96 676 352 632 352 730C352 790 280 812 180 812H-560';

const light = (id, stops) => `<radialGradient id="st-line-${id}" cx=".36" cy=".3" r=".78">${stops.map(([at, colour]) => `<stop offset="${at}" stop-color="${colour}"/>`).join('')}</radialGradient>`;
const pearl = path => `<g class="st-line-light" style="offset-path:path('${path}')"><circle r="34" fill="url(#st-line-halo)"/><circle r="12" fill="url(#st-line-pearl)"/></g>`;

export const rhythmSection = () => `<section class="st-line" aria-labelledby="st-line-title">
      <div class="st-line-head v-container"><h2 id="st-line-title">How a quieter session goes</h2><p>Four parts, on one slow breath.</p></div>
      <div class="st-line-stage" data-line>
        <svg class="st-line-wide" viewBox="0 0 1440 610" aria-hidden="true" focusable="false">
          <defs>
            ${light('gold', [[0, '#fff'], [.3, '#fffaf0'], [.75, '#f3cd83'], [1, '#eaa566']])}
            ${light('water', [[0, '#fff'], [.3, '#f1f8f8'], [.8, '#acd0d6'], [1, '#7fb0b8']])}
            ${light('sage', [[0, '#fff'], [.3, '#eef6ef'], [.8, '#a8c6b0'], [1, '#7aa388']])}
            ${light('rose', [[0, '#fff'], [.3, '#fff5f1'], [.8, '#eebdb2'], [1, '#e09a8c']])}
            ${light('pearl', [[0, '#fff'], [.55, '#fffdf4'], [1, '#f7d79a']])}
            <radialGradient id="st-line-halo"><stop stop-color="#fff6dc"/><stop offset=".45" stop-color="#fbe3b0" stop-opacity=".75"/><stop offset="1" stop-color="#f9dcc4" stop-opacity="0"/></radialGradient>
            <linearGradient id="st-line-hill" x1="0" y1="196" x2="0" y2="610" gradientUnits="userSpaceOnUse"><stop stop-color="#fffdf4"/><stop offset=".55" stop-color="#fcfbf5"/><stop offset="1" stop-color="#eef3ee"/></linearGradient>
            <linearGradient id="st-line-far" x1="0" y1="120" x2="0" y2="560" gradientUnits="userSpaceOnUse"><stop stop-color="#cfe3e4"/><stop offset="1" stop-color="#e9f1ec" stop-opacity="0"/></linearGradient>
            <linearGradient id="st-line-warm" x1="0" y1="150" x2="0" y2="560" gradientUnits="userSpaceOnUse"><stop stop-color="#fbeccb"/><stop offset="1" stop-color="#fdf6e8" stop-opacity="0"/></linearGradient>
            <linearGradient id="st-line-trail" x1="0" x2="1440" gradientUnits="userSpaceOnUse"><stop stop-color="#e9b25c"/><stop offset=".33" stop-color="#7fb0b8"/><stop offset=".58" stop-color="#7aa388"/><stop offset=".9" stop-color="#df9c8d"/></linearGradient>
          </defs>
          <path fill="url(#st-line-far)" d="M-420 420C-100 420 60 150 330 210C560 262 640 420 900 400C1120 384 1220 210 1480 200C1660 194 1800 300 1880 300V610H-420z"/>
          <path fill="url(#st-line-warm)" d="M-420 470C-60 500 240 470 480 330C640 236 760 150 930 176C1130 206 1180 420 1420 430C1600 438 1760 380 1880 380V610H-420z"/>
          <path fill="url(#st-line-hill)" d="${wide}V610H-420z"/>
          <path class="st-line-track" d="${wide}"/><path class="st-line-trail" pathLength="1" stroke="url(#st-line-trail)" d="${wide}"/>${pearl(wide)}
        </svg>
        <svg class="st-line-tall" viewBox="0 0 390 870" aria-hidden="true" focusable="false">
          <defs><linearGradient id="st-line-trail-tall" x1="0" y1="0" x2="0" y2="870" gradientUnits="userSpaceOnUse"><stop stop-color="#e9b25c"/><stop offset=".36" stop-color="#7fb0b8"/><stop offset=".62" stop-color="#7aa388"/><stop offset=".92" stop-color="#df9c8d"/></linearGradient></defs>
          <path class="st-line-ribbon" d="${tall}"/><path class="st-line-ribbon st-line-ribbon-in" d="${tall}"/>
          <path class="st-line-track" d="${tall}"/><path class="st-line-trail" pathLength="1" stroke="url(#st-line-trail-tall)" d="${tall}"/>${pearl(tall)}
        </svg>
        <ol class="st-parts">${parts.map(part => `<li class="st-part st-part-${part.id}" data-part="${part.id}"><span class="st-part-mark" aria-hidden="true">${part.mark}</span><div class="st-part-words"><h3>${part.name}</h3><p>${part.text}</p></div></li>`).join('')}</ol>
      </div>
    </section>`;

const base = kit.session(BASE);
const days = weekDays(base);
const sentence = session => weekNote(session).map(line => `<span>${line}</span>`).join(' ');
/* The longest lines any example can produce hold the space, so the page never shifts when the words change. */
const notes = Object.entries(MINUTES).flatMap(([mode, list]) => list.flatMap(minutes => Object.keys(EQUIPMENT).map(equipment => weekNote(kit.session({mode, minutes, equipment})))));
const longest = [0, 1].map(line => notes.map(note => note[line]).reduce((a, b) => b.length > a.length ? b : a));
const holds = `<p class="st-week-hold" aria-hidden="true">${longest.map(line => `<span>${line}</span>`).join(' ')}</p>`;
const moon = (name, at) => `<span class="st-moon st-moon-${name}" style="--i:${at + 3}"><span class="st-moon-body"><i class="st-moon-disc"><i class="st-moon-tint"></i><i class="st-moon-spots"></i><i class="st-moon-shade"></i></i></span></span>`;

/**
 * An example week as seven moons on a curved horizon, with one app screen that shows the chosen day. A moon's area
 * is its minutes. Renders inside the session scope: CSS places every light from the scope's own attributes, and the
 * screen is written out for today, so the section is right without a script.
 */
export const week = () => `<section class="st-week" aria-labelledby="st-week-title" data-week>
      <h2 id="st-week-title">Quiet is part of the plan.</h2>
      <div class="st-week-arc" style="--pick:${TODAY - 3}">
        <svg class="st-week-sky" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs>
            <radialGradient id="st-week-noon" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(50 12) scale(40 140)"><stop stop-color="#fbd9a6"/><stop offset=".45" stop-color="#fde9cb" stop-opacity=".85"/><stop offset="1" stop-color="#fcfbf5" stop-opacity="0"/></radialGradient>
            <radialGradient id="st-week-calm" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(38 14) scale(40 140)"><stop stop-color="#bfe0e4"/><stop offset=".5" stop-color="#dcedee" stop-opacity=".85"/><stop offset="1" stop-color="#fcfbf5" stop-opacity="0"/></radialGradient>
          </defs>
          <path class="st-week-air" d="M0 -300H100V100Q50 -100 0 100z"/><path class="st-week-sun" fill="url(#st-week-noon)" d="M0 -300H100V100Q50 -100 0 100z"/><path class="st-week-cool" fill="url(#st-week-calm)" d="M0 -300H100V100Q50 -100 0 100z"/><path class="st-week-horizon" d="M0 100Q50 -100 100 100"/>
        </svg>
        <div class="st-moons" aria-hidden="true">${days.map((_, index) => `<i class="st-week-seat" style="--st-at:${index - 3};--i:${index}"></i>`).join('')}${moon('mon', -3)}${moon('fri', 1)}${moon('calm', -1)}${moon('strength', -1)}${moon('carry', -1)}<i class="st-week-pick"></i></div>
        <p class="st-week-today" aria-hidden="true"><strong data-view="total">${base.minutes}</strong> min</p>
        <div class="st-week-days" role="tablist" aria-label="Example week">${days.map((day, index) => `<button type="button" class="st-week-day" role="tab" id="st-week-tab-${index}" aria-controls="st-week-screen" aria-selected="${index === TODAY}" tabindex="${index === TODAY ? 0 : -1}" style="--st-at:${index - 3}" data-kind="${day.kind}"><span class="st-week-day-name" aria-hidden="true">${day.name.slice(0, 3)}</span><span class="st-week-day-what" aria-hidden="true">${day.what}</span><span class="st-sr">${day.name}: ${day.say}</span></button>`).join('')}</div>
      </div>
      <div class="st-week-phone"><div class="st-week-screen" id="st-week-screen" role="tabpanel" aria-labelledby="st-week-tab-${TODAY}" data-kind="${days[TODAY].kind}" data-week-screen>${dayScreen(days[TODAY])}</div></div>
      <div class="st-week-try">
        <div class="st-week-controls">${kit.mode({legend: 'Make Wednesday'})}${kit.minutes({legend: 'For about'})}</div>
        <div class="st-week-note"><p data-week-note>${sentence(base)}</p>${holds}</div>
        <p class="st-fine">A made-up example week. Nothing you tap is saved.</p>
      </div>
      <div class="st-week-why"><p>A calmer day is not a missed day. In the experience Form is working toward, the session keeps its place in the week, and the reason travels with it.</p><a class="st-link" href="/variations/still/how-it-works/">How Form is intended to work</a></div>
    </section>`;
