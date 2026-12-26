import { kit } from '../../variation-kit.mjs';
import { dayLine, rows, stones, stops, told } from '../../../public/variant-guided-walk.mjs';

const items = lines => lines.map(line => `<li>${line}</li>`).join('');
// The land under "What stays": a hill on the left that runs down to level ground on the right.
// One drawing for wide screens, one for narrow ones; both stretch with the words on them.
const land = `<svg class="guided-w-land" viewBox="0 0 1440 500" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="guided-w-land-wide" d="M0 96C120 30 270 0 420 0 640 0 700 150 820 300 890 388 980 424 1090 424 1230 424 1330 392 1440 372V500H0Z"/><path class="guided-w-land-narrow" d="M0 40C240 8 480 0 720 0 1000 0 1250 12 1440 52V500H0Z"/></svg>`;

const hill = '<svg viewBox="0 0 100 60" preserveAspectRatio="none" focusable="false"><path d="M0 60C18 58 18 0 50 0S82 58 100 60Z"/></svg>';
const icon = d => `<svg viewBox="0 0 24 24" focusable="false"><path d="${d}"/></svg>`;
const tabs = [['Today', 'M4 18h16M7 14a5 5 0 0 1 10 0M12 5V3M5 8 4 7m15 1 1-1'], ['Plan', 'M5 6h14v13H5zM5 10h14M9 4v4m6-4v4'], ['Workout', 'M4 9v6m3-8v10m10-10v10m3-8v6M7 12h10'], ['Coach', 'M5 6h14v10h-7l-4 3v-3H5z'], ['Progress', 'M5 19v-5m5 5V9m5 10v-7m5 7V5']];
/** The app's Today screen, drawn: the week as land, then today's session. What it says is also in the words beside it. */
const app = session => `<figure class="guided-w-app" data-walk-part="app">
  <div class="guided-w-phone" aria-hidden="true">
    <div class="guided-w-phone-head"><b>Today</b><span data-view="day">${session.day}</span></div>
    <p>Your training week</p>
    <div class="guided-w-week">
      <span class="guided-w-peak" style="--at:0">${hill}<em>Strength</em></span><span class="guided-w-peak" style="--at:4">${hill}<em>Strength</em></span>
      <span class="guided-w-peak guided-w-peak-calm" style="--at:2">${hill}<em>Mobility</em></span>
      <span class="guided-w-peak guided-w-peak-strength" style="--at:2"><i data-walk-part="strength">${hill}<em>Strength</em></i></span>
      <strong><span data-view="total">${session.minutes}</span> min</strong>
      <span class="guided-w-peak guided-w-peak-carry" style="--at:2"><i data-walk-part="carry"><b>Carry</b></i></span>
      ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(day => `<small>${day}</small>`).join('')}
    </div>
    <div class="guided-w-next"><p><span>Your next workout</span><span>Shorter plan applied</span></p><strong data-view="title">${session.title}</strong></div>
    <ol data-walk-part="rows">${rows(session)}</ol>
    <div class="guided-w-tabs">${tabs.map(([name, d]) => `<span>${icon(d)}${name}</span>`).join('')}</div>
  </div>
  <figcaption>Form’s Today screen, with a made-up week.</figcaption>
  ${kit.status('Nothing here is saved or sent.')}
</figure>`;

export const walkSection = ({ session }) => { const words = told(session); return `<section class="guided-walk" id="guided-walk" aria-labelledby="guided-w-moves-heading">
<div class="guided-w-moves guided-wrap">
  ${land}
  <div class="guided-w-moves-head"><h2 id="guided-w-moves-heading"><span>What stays,</span> <span>what moves.</span></h2><p class="guided-lede" data-walk-day>${dayLine(session)}</p></div>
  <div class="guided-w-mix" role="group" aria-label="Make it your own"><h3>Make it your own</h3>${kit.undo()}${kit.minutes({ state: session })}${kit.equipment()}</div>
  ${app(session)}
  <div class="guided-w-stays" data-walk-part="kept"><h3>Stays</h3><ul data-view="kept">${items(words.kept)}</ul></div>
  <div class="guided-w-shifts" data-walk-part="trimmed"><h3>${words.label}</h3><ul data-view="trimmed">${items(words.trimmed)}</ul></div>
  <div class="guided-w-says" data-walk-part="why"><h3>Form says why</h3><ul data-view="why">${items(words.why)}</ul></div>
</div>
<div class="guided-w-trail" data-walk>
  <div class="guided-wrap">
    <div class="guided-w-trail-head"><h2>Take it for a walk.</h2><p class="guided-lede">Every part of the session, in order. <span class="guided-w-live">Tap a stone as you finish it, and its hill grows.</span></p></div>
    <div class="guided-w-field" data-walk-field>
      <svg class="guided-w-path" aria-hidden="true" focusable="false" data-walk-path><path class="guided-w-path-bed" d=""/><path class="guided-w-path-line" d="" pathLength="1"/></svg>
      <ol class="guided-w-stops" data-walk-stops>${stops(session)}</ol>
      <div class="guided-w-finish" data-walk-finish>
        <svg class="guided-w-finish-hill" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 300V232C260 214 420 0 720 0S1180 214 1440 232V300Z"/></svg>
        <svg class="guided-w-flag" viewBox="0 0 80 120" aria-hidden="true" focusable="false"><path class="guided-w-flag-pole" d="M14 116V8"/><g class="guided-w-flag-cloth"><path d="M16 12C34 4 46 22 70 12 64 22 64 34 70 46 46 56 34 38 16 46Z"/></g></svg>
        <p class="guided-w-total" role="status" data-walk-total><strong>0 of ${stones(session)} done.</strong> <span>Nothing you tap here is saved or sent.</span></p>
        <button type="button" class="guided-w-clear" data-walk-clear aria-disabled="true">Clear the stones</button>
        <p class="guided-small">Fictional targets for illustration. This is not exercise instruction or a personal assessment.</p>
      </div>
      <span class="guided-w-ball" aria-hidden="true" data-walk-ball hidden><i></i></span>
    </div>
  </div>
</div>
</section>`; };
