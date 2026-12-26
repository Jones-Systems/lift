import {kit} from '../variation-kit.mjs';
import {hero, closing} from './still/breath.mjs';
import {rhythmSection, week} from './still/line.mjs';
import {bodySection} from './still/body.mjs';
import {conversation} from './still/session.mjs';
import {workspace, journal} from './still/reading.mjs';

/** One light travels down the page: a breath at dawn, today's session, the week, the reading, then dusk. */
export function renderVariant({demo, articles = []}) {
  return `<div class="st-page">
    ${hero()}
    <div class="st-scope" ${kit.scope()}>
      ${conversation()}
      ${week()}
    </div>
    ${rhythmSection()}
    ${bodySection()}
    ${workspace({demo})}
    ${journal({articles})}
    ${closing()}
  </div>`;
}
