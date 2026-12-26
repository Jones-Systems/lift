import { kit } from '../variation-kit.mjs';
import { startSection } from './guided/start.mjs';
import { walkSection } from './guided/walk.mjs';
import { bodySection } from './guided/body.mjs';
import { wayForward } from './guided/way.mjs';

// The page opens on the usual day with nothing chosen. Picking a day reshapes the same session.
export const usual = {mode: 'strength', minutes: 35, equipment: 'dumbbells'};
export const days = [
  {id: 'short', state: {mode: 'strength', minutes: 20, equipment: 'dumbbells'}, title: 'A shorter session', text: 'Twenty minutes instead of thirty-five.'},
  {id: 'free', state: {mode: 'strength', minutes: 35, equipment: 'bodyweight'}, title: 'No equipment today', text: 'Same session, with what you have at home.'},
  {id: 'calm', state: {mode: 'calm', minutes: 20, equipment: 'dumbbells'}, title: 'A calmer day', text: 'Trade strength for mobility and breath.'}
];

export function renderVariant({ demo, articles }) {
  const session = kit.session(usual);
  return `<div class="guided-page" data-day="usual">
<div class="guided-flow" ${kit.scope(usual)}>${startSection({session, days})}${walkSection({session})}</div>
${bodySection()}
${wayForward({demo, articles})}
</div>${['start', 'walk', 'body', 'way'].map(name => `<script type="module" src="/assets/variant-guided-${name}.mjs"></script>`).join('')}`;
}
