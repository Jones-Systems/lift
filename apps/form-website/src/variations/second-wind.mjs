import {hero} from './second-wind/hero.mjs';
import {line} from './second-wind/line.mjs';
import {body} from './second-wind/body.mjs';
import {rooms} from './second-wind/rooms.mjs';
import {week} from './second-wind/week.mjs';
import {ending} from './second-wind/ending.mjs';

// One day, one breeze: a morning room, washing on the line, people moving on the grass, open windows, an evening talk, and the next sunrise.
export function renderVariant({demo, articles = []}) {
  return `<div class="sw-page">
    ${hero()}

    ${line()}

    ${body()}

    ${rooms()}

    ${week({demo})}

    ${ending({articles})}
  </div>`;
}
