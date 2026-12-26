import { kit } from '../../variation-kit.mjs';
import { dayLine, stones, stops } from '../../../public/variant-guided-walk.mjs';

const items = lines => lines.map(line => `<li>${line}</li>`).join('');
// The land under "What stays": a hill on the left that runs down to level ground on the right.
// One drawing for wide screens, one for narrow ones; both stretch with the words on them.
const land = `<svg class="guided-w-land" viewBox="0 0 1440 500" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="guided-w-land-wide" d="M0 96C120 30 270 0 420 0 640 0 700 150 820 300 890 388 980 424 1090 424 1230 424 1330 392 1440 372V500H0Z"/><path class="guided-w-land-narrow" d="M0 40C240 8 480 0 720 0 1000 0 1250 12 1440 52V500H0Z"/></svg>`;

export const walkSection = ({ session }) => `<section class="guided-walk" id="guided-walk" aria-labelledby="guided-w-moves-heading">
<div class="guided-w-moves guided-wrap">
  <div class="guided-w-moves-head">
    <div><h2 id="guided-w-moves-heading">What stays, what moves.</h2><p class="guided-lede" data-walk-day>${dayLine(session)}</p></div>
    <div class="guided-w-mix" role="group" aria-label="Make it your own">
      <h3>Make it your own</h3>
      ${kit.minutes({ state: session })}${kit.equipment()}
      <div class="guided-w-mix-foot">${kit.undo({ label: 'Undo that choice' })}${kit.status('Change the time or equipment. Nothing is saved or sent.')}</div>
    </div>
  </div>
  <div class="guided-w-scene">
    ${land}
    <div class="guided-w-stays" data-walk-part="kept"><h3>Stays</h3><ul data-view="kept">${items(session.kept)}</ul></div>
    <div class="guided-w-shifts" data-walk-part="trimmed"><h3 data-view="trimmed-label">${session.changed ? session.label : 'Moves'}</h3><ul data-view="trimmed">${items(session.trimmed)}</ul></div>
    <div class="guided-w-says" data-walk-part="why"><h3>Form says why</h3><ul data-view="why">${items(session.why)}</ul></div>
  </div>
</div>
<div class="guided-w-trail" data-walk>
  <div class="guided-wrap">
    <div class="guided-w-trail-head"><h2>Take it for a walk.</h2><p class="guided-lede"><strong><span data-view="title">${session.title}</span>, <span data-view="total">${session.minutes}</span> minutes.</strong> Every part in order, with a stone for each set. <span class="guided-w-live">Tap a stone as you finish a set, and its hill grows.</span></p></div>
    <div class="guided-w-field" data-walk-field>
      <svg class="guided-w-path" aria-hidden="true" focusable="false" data-walk-path><path class="guided-w-path-bed" d=""/><path class="guided-w-path-line" d="" pathLength="1"/></svg>
      <ol class="guided-w-stops" data-walk-stops>${stops(session)}</ol>
      <div class="guided-w-finish" data-walk-finish>
        <svg class="guided-w-finish-hill" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 300V232C260 214 420 0 720 0S1180 214 1440 232V300Z"/></svg>
        <svg class="guided-w-flag" viewBox="0 0 80 120" aria-hidden="true" focusable="false"><path class="guided-w-flag-pole" d="M14 116V8"/><g class="guided-w-flag-cloth"><path d="M16 12C34 4 46 22 70 12 64 22 64 34 70 46 46 56 34 38 16 46Z"/></g></svg>
        <p class="guided-w-total" role="status" data-walk-total><strong>0 of ${stones(session)} done.</strong> <span>Nothing you tap here is saved or sent.</span></p>
        <p class="guided-small">Fictional targets for illustration. This is not exercise instruction or a personal assessment.</p>
      </div>
      <span class="guided-w-ball" aria-hidden="true" data-walk-ball hidden><i></i></span>
    </div>
  </div>
</div>
</section>`;
