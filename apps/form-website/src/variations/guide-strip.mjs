import {kit} from '../variation-kit.mjs';
import {BASE, buildSession} from '../../public/session-model.mjs';
import {ask, stage, caption} from '../../public/variant-guide-strip.mjs';

/**
 * The folding plan: a sentence to fill in, a concertina that is as long as the session, and one
 * person's notes in blue pen. Complete at 35 minutes without a script; one live scope with one.
 */
export const strip = (session = buildSession(BASE)) => `<div class="g-strip" ${kit.scope()}>
  <div class="gs-ask">${ask(session)}<div class="gs-ask-back">${kit.undo()}</div></div>
  ${stage(session)}
  <div class="gs-under">${caption(session)}<div class="gs-under-live">${kit.status('Change the time or equipment, or tap a panel to see the movement. Nothing is saved or sent.')}${kit.reset({label: 'Back to the plan as written'})}</div></div>
</div>`;
