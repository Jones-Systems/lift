// Fixture-only Body frames for owner viewing and renderer tests. `BodyGalleryPage.tsx` shows them as the
// `body-assessment` gallery page; the preview controls live there so this file keeps to the Body import allowlist.
// These render the real Measure and Results pages from a synthetic session built by the real reducer, with inert
// handlers. Nothing here reads a real account, calls a port or keeps a value; the entries are invented numbers.
import { BodyMeasurePage, BodyNav, BodyResultsPage, type BodyPageProps } from './BodyFlow';
import {
  bodyReducer, createBodySession, previousRoute,
  type BodyCommand, type BodySessionState, type MeasurementDraft,
} from './session';

/**
 * `body-measure-errors`: a rejected commit, one quiet error per answer and the pointer. `body-measure-edit`: an
 * existing entry open for editing, with the button naming the entry it updates. `body-measure-undo`: just after an
 * entry was removed, with its Undo offer. `body-results`: measurements first, a raised ratio card and a recessed gap.
 */
export const BODY_GALLERY_FRAMES = ['body-measure-errors', 'body-measure-edit', 'body-measure-undo', 'body-results'] as const;
export type BodyGalleryFrameId = (typeof BODY_GALLERY_FRAMES)[number];

function run(state: BodySessionState, ...commands: BodyCommand[]): BodySessionState {
  return commands.reduce((current, command) => bodyReducer(current, { ...command, generation: current.generation }), state);
}

const entered = (patch: Partial<MeasurementDraft>): BodyCommand[] => [{ type: 'edit_draft', patch }, { type: 'commit_draft' }];

/** A session-only session holding synthetic entries; `body-measure-errors` is left mid-entry with a rejected commit. */
export function bodyGalleryState(frame: BodyGalleryFrameId): BodySessionState {
  const base = run(createBodySession('gallery-synthetic'), { type: 'choose_processing', choice: 'session_only' });
  switch (frame) {
    case 'body-measure-errors':
      return run(
        base,
        ...entered({ construct: 'stature', valueText: '170', unit: 'cm', measuredBy: 'self' }),
        // An upper arm with no side, a length that isn't a number and no one named as the measurer.
        { type: 'edit_draft', patch: { construct: 'upperArm', valueText: '33..5' } },
        { type: 'commit_draft' },
        { type: 'navigate', route: 'measure' },
      );
    case 'body-measure-edit':
      return run(
        base,
        ...entered({ construct: 'armSpan', valueText: '178', unit: 'cm', measuredBy: 'self' }),
        ...entered({ construct: 'stature', valueText: '175.5', unit: 'cm', measuredBy: 'self', instrument: 'stadiometer' }),
        { type: 'navigate', route: 'measure' },
        { type: 'edit_measurement', id: 'stature:none' },
      );
    case 'body-measure-undo':
      return run(
        base,
        ...entered({ construct: 'armSpan', valueText: '178', unit: 'cm', measuredBy: 'self' }),
        ...entered({ construct: 'forearm', side: 'left', valueText: '26.5', unit: 'cm', measuredBy: 'helper', instrument: 'tape' }),
        { type: 'navigate', route: 'measure' },
        { type: 'edit_measurement', id: 'forearm:left' },
        { type: 'remove_measurement', id: 'forearm:left' },
      );
    case 'body-results':
      return run(
        base,
        ...entered({ construct: 'armSpan', valueText: '178', unit: 'cm', measuredBy: 'self' }),
        ...entered({ construct: 'stature', valueText: '175.5', unit: 'cm', measuredBy: 'self' }),
        // A forearm with no upper arm: the second ratio card is a gap that offers to add one.
        ...entered({ construct: 'forearm', side: 'left', valueText: '26.5', unit: 'cm', measuredBy: 'helper', instrument: 'tape' }),
        { type: 'navigate', route: 'results' },
      );
  }
}

const inert = () => undefined;

/** One frame at the current text size. `advanced` shows the Advanced detail lines. */
export function BodyGalleryFrame({ frame, advanced = false }: { frame: BodyGalleryFrameId; advanced?: boolean }) {
  const state = bodyGalleryState(frame);
  const pill = inert;
  const props: BodyPageProps = {
    state, send: inert, advanced, notice: null, close: inert, pill,
    nav: <BodyNav previous={previousRoute(state)} onBack={inert} onClose={inert} pill={pill} />,
  };
  return state.route === 'results' ? <BodyResultsPage {...props} /> : <BodyMeasurePage {...props} />;
}
