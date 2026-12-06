// The Movements screen (Settings and Account "Movements"): every movement with a search box and the three honest filters,
// a row that opens the movement's demo and cues in a sheet, and Choose cues that goes on only once that sheet has gone.
// Rendered against a synthetic catalogue and a synthetic cue loader; nothing here reaches a network, a screen reader or a
// device, and the demo's motion is not judged. The last block drives the real shell to prove the Settings and Account rows.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { Cue, CuePreferences, Exercise, Plan } from '../../src/api/domain';
import { MovementLibraryScreen } from '../../src/features/movements/MovementLibraryScreen';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';
import { AccountScreen } from '../../src/features/account/AccountScreens';
import { accountWire, flush as flushShell, mountShellV3, planWire, reset } from './shell-v3-harness';

const cue = (id: string, text: string): Cue => ({ id, text, required: false });
const movement = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id, name, loadLabel: 'Barbell', retired: false, provenance: {}, requiredConstraints: [], cues: [], ...extra,
});
const CATALOG: Exercise[] = [
  movement('romanian-deadlift', 'Romanian deadlift', { requiredConstraints: [{ id: 'req', text: 'Keep your back flat.', required: true }] }),
  movement('goblet-squat', 'Goblet squat', { loadLabel: 'Dumbbell' }),
  movement('bench-press', 'Bench press'),
  movement('barbell-row', 'Barbell row'),
  movement('push-up', 'Push-up', { loadLabel: 'Bodyweight' }),
  movement('old-lift', 'Old lift', { retired: true }),
];
const stamp = '2026-12-01T00:00:00.000Z';
const PLAN: Plan = {
  id: 'pa', name: 'Full body A', minutes: 40, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp,
  items: [{ id: 'pa-0', exerciseId: 'goblet-squat', setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 }],
};
const PREFS = (exerciseId: string): CuePreferences => ({
  revision: 1, exerciseId, kept: ['c1', 'c2'], rejected: [], order: ['c2', 'c1'], replacementRequested: [], requiredConstraints: [],
  availableCues: [cue('c1', 'Brace before you lift.'), cue('c2', 'Push the floor away.')],
} as CuePreferences);

type Props = Partial<React.ComponentProps<typeof MovementLibraryScreen>>;
const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };

function tree(props: Props, fontScale: number) {
  return (
    <MotionProvider reduceMotion>
      <TextScaleOverride fontScale={fontScale}>
        <MovementLibraryScreen plans={[PLAN]} exercises={CATALOG} backLabel="Settings" appMode="advanced" loadCues={async (id) => PREFS(id)}
          onBack={jest.fn()} onChooseCues={jest.fn()} onUnauthenticated={jest.fn()} {...props} />
      </TextScaleOverride>
    </MotionProvider>
  );
}
async function mount(props: Props = {}, fontScale = 1) {
  const view = await render(tree(props, fontScale));
  await flush();
  return { ...view, again: async (next: Props = {}, scale = fontScale) => { await view.rerender(tree({ ...props, ...next }, scale)); await flush(); } };
}

const ROW = /^a-library-(romanian-deadlift|goblet-squat|bench-press|barbell-row|push-up|old-lift)$/;
const listed = () => screen.queryAllByTestId(ROW).map((node) => String(node.props.testID).slice('a-library-'.length));
const type = async (text: string) => { await fireEvent.changeText(screen.getByTestId('a-library-search-input'), text); await flush(); };
// The row's info button, if any, is hidden from assistive technology on purpose, so look past that.
const press = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID, { includeHiddenElements: true })); await flush(); };
const label = (id: string) => String(screen.getByTestId(`a-library-${id}`).props.accessibilityLabel);
type Host = NonNullable<typeof screen.root>;
/** Every host Modal in the tree that is on screen, found by walking the rendered tree. */
function visibleModals(): Host[] {
  const found: Host[] = [];
  const walk = (node: Host) => {
    if (node.type === 'Modal' && node.props.visible) found.push(node);
    for (const child of node.children) if (typeof child !== 'string') walk(child as Host);
  };
  if (screen.root) walk(screen.root);
  return found;
}
/** The open sheet's Modal, kept so its `onDismiss` can be called after the sheet has closed. */
const openModal = (): Host => {
  let node = screen.getByTestId('a-movement-sheet').parent as Host | null;
  while (node && node.type !== 'Modal') node = node.parent as Host | null;
  if (!node) throw new Error('No Modal around the movement sheet');
  return node;
};
const dismiss = async (modal: Host) => { await act(async () => { modal.props.onDismiss?.(); }); };

// Any console warning or error is a failure (an act warning included).
const consoleCalls: unknown[][] = [];
beforeEach(() => {
  consoleCalls.length = 0;
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
});
afterEach(() => { jest.restoreAllMocks(); expect(consoleCalls).toEqual([]); });

describe('the list', () => {
  test('is called Movements, lists every active movement with the ones in your plans first, and hides retired ones', async () => {
    await mount();
    expect(screen.getByTestId('a-library-title').props.children).toBe('Movements');
    expect(screen.getByTestId('screen-cues-index')).toBeTruthy();
    expect(listed()).toEqual(['goblet-squat', 'barbell-row', 'bench-press', 'push-up', 'romanian-deadlift']);
  });

  test('each row names the movement, its load, where it is used and whether it has a demo', async () => {
    await mount();
    expect(label('goblet-squat')).toBe('Goblet squat, Dumbbell, In your plans, Demo');
    expect(label('push-up')).toBe('Push-up, Bodyweight, Demo');
    expect(label('bench-press')).toBe('Bench press, Barbell');
    expect(screen.getByTestId('a-library-bench-press').props.accessibilityHint).toBe('Shows its demo and cues.');
  });

  test('Back names the screen it came from and goes back', async () => {
    const onBack = jest.fn();
    await mount({ onBack, backLabel: 'Account' });
    expect(String(screen.getByTestId('a-back').props.accessibilityLabel)).toBe('Back to Account');
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('search', () => {
  test('narrows the list as words begin, ignoring case and accents', async () => {
    await mount();
    await type('ROW');
    expect(listed()).toEqual(['barbell-row']);
    await type('rom dead');
    expect(listed()).toEqual(['romanian-deadlift']);
    await type('');
    expect(listed()).toHaveLength(5);
  });

  test('a search with no match says so and Clear search brings the list back', async () => {
    await mount();
    await type('zzz');
    expect(listed()).toEqual([]);
    expect(within(screen.getByTestId('a-library-empty')).getByText('No movements match “zzz”.')).toBeTruthy();
    await press('a-library-clear');
    expect(listed()).toHaveLength(5);
    expect(screen.getByTestId('a-library-search-input').props.value).toBe('');
  });
});

describe('filters', () => {
  test('All, In your plans and Has a demo each narrow the list, and they combine with the search', async () => {
    await mount();
    expect(screen.getByTestId('a-library-filter-all').props.accessibilityState.checked).toBe(true);
    expect(within(screen.getByTestId('a-library-filter')).getByText('In your plans')).toBeTruthy();
    await press('a-library-filter-plan');
    expect(listed()).toEqual(['goblet-squat']);
    await press('a-library-filter-demo');
    expect(listed()).toEqual(['goblet-squat', 'push-up', 'romanian-deadlift']);
    await type('push');
    expect(listed()).toEqual(['push-up']);
    await press('a-library-filter-all');
    expect(listed()).toEqual(['push-up']);
  });

  test('a plan filter with nothing in it says so and offers All', async () => {
    await mount({ plans: [] });
    await press('a-library-filter-plan');
    expect(within(screen.getByTestId('a-library-empty')).getByText('No movements in your plans yet.')).toBeTruthy();
    await press('a-library-show-all');
    expect(listed()).toHaveLength(5);
    expect(screen.getByTestId('a-library-filter-all').props.accessibilityState.checked).toBe(true);
  });

  test('a demo filter with no demo in the catalogue says so', async () => {
    await mount({ exercises: [movement('bench-press', 'Bench press'), movement('barbell-row', 'Barbell row')] });
    await press('a-library-filter-demo');
    expect(within(screen.getByTestId('a-library-empty')).getByText('None of these has a demo yet.')).toBeTruthy();
  });

  test('at standard text the filters are one segmented control; at large text they are separate choices', async () => {
    const standard = await mount({}, 1);
    expect(screen.getByTestId('a-library-filter').props.accessibilityRole).toBe('radiogroup');
    await standard.again({}, 2);
    expect(screen.queryByTestId('a-library-filter')).toBeNull();
    expect(screen.getByTestId('a-library-filter-demo').props.accessibilityRole).toBe('checkbox');
    await press('a-library-filter-demo');
    expect(listed()).toEqual(['goblet-squat', 'push-up', 'romanian-deadlift']);
  });
});

describe('when there is nothing to list', () => {
  test('an empty catalogue says so', async () => {
    await mount({ exercises: [] });
    expect(within(screen.getByTestId('a-library-empty')).getByText('No movements are available yet.')).toBeTruthy();
  });

  test('a catalogue that could not be read says why and offers to retry', async () => {
    const onRetryCatalog = jest.fn();
    await mount({ exercises: [], catalogError: 'Couldn’t load your plans.', onRetryCatalog });
    expect(within(screen.getByTestId('a-library-catalog-error')).getByText('Couldn’t load your plans.')).toBeTruthy();
    await press('a-library-catalog-error-retry');
    expect(onRetryCatalog).toHaveBeenCalledTimes(1);
  });
});

describe('a movement opens its demo and cues in a sheet', () => {
  test('a row opens the sheet with the movement’s name, demo and cues, and Close closes it', async () => {
    await mount();
    expect(visibleModals()).toHaveLength(0);
    await press('a-library-romanian-deadlift');
    expect(visibleModals()).toHaveLength(1);
    const sheet = screen.getByTestId('a-movement-sheet');
    expect(within(sheet).getByText('Romanian deadlift')).toBeTruthy();
    expect(screen.getByTestId('a-movement-figure')).toBeTruthy();
    expect(within(screen.getByTestId('a-movement-required')).getByText('Keep your back flat.')).toBeTruthy();
    await waitFor(() => { expect(within(screen.getByTestId('a-movement-cues')).getByText('1. Push the floor away.')).toBeTruthy(); });
    await press('a-movement-close');
    expect(visibleModals()).toHaveLength(0);
  });

  test('a movement without a demo says so in the sheet', async () => {
    await mount();
    await press('a-library-bench-press');
    expect(screen.getByText('No demo for this movement yet.')).toBeTruthy();
  });

  test('a movement in your plans says so in the sheet', async () => {
    await mount();
    await press('a-library-goblet-squat');
    expect(within(screen.getByTestId('a-movement-sheet')).getByText('In your plans')).toBeTruthy();
    await press('a-movement-close');
    await press('a-library-bench-press');
    expect(within(screen.getByTestId('a-movement-sheet')).queryByText('In your plans')).toBeNull();
  });

  test('Choose cues closes the sheet first and goes on only once it has finished leaving', async () => {
    const onChooseCues = jest.fn();
    await mount({ onChooseCues });
    await press('a-library-push-up');
    const modal = openModal();
    await press('a-movement-choose-cues');
    expect(visibleModals()).toHaveLength(0);
    expect(onChooseCues).not.toHaveBeenCalled();
    await dismiss(modal);
    expect(onChooseCues).toHaveBeenCalledTimes(1);
    expect(onChooseCues).toHaveBeenCalledWith('push-up');
    await dismiss(modal);
    expect(onChooseCues).toHaveBeenCalledTimes(1);
  });

  test('where the platform never reports the sheet gone, Choose cues still goes on shortly after', async () => {
    const onChooseCues = jest.fn();
    await mount({ onChooseCues });
    await press('a-library-bench-press');
    await press('a-movement-choose-cues');
    expect(onChooseCues).not.toHaveBeenCalled();
    await waitFor(() => { expect(onChooseCues).toHaveBeenCalledTimes(1); }, { timeout: 2000 });
    expect(onChooseCues).toHaveBeenCalledWith('bench-press');
  });

  test('closing the sheet without choosing never goes on to the cues', async () => {
    const onChooseCues = jest.fn();
    await mount({ onChooseCues });
    await press('a-library-push-up');
    const modal = openModal();
    await press('a-movement-close');
    await dismiss(modal);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 800)); });
    expect(onChooseCues).not.toHaveBeenCalled();
  });

  test('only one sheet is ever open, and opening another movement replaces the first', async () => {
    await mount();
    await press('a-library-push-up');
    expect(visibleModals()).toHaveLength(1);
    await press('a-movement-close');
    await press('a-library-barbell-row');
    expect(visibleModals()).toHaveLength(1);
    expect(within(screen.getByTestId('a-movement-sheet')).getByText('Barbell row')).toBeTruthy();
  });

  test('the sheet never opens by itself', async () => {
    await mount();
    expect(screen.queryByTestId('a-movement-sheet')).toBeNull();
  });
});

describe('Settings and Account call it Movements', () => {
  afterEach(() => { reset(); });

  const labelOf = (testID: string) => within(screen.getByTestId(testID));

  test('Settings: the row reads Movements, Demos and cues; it opens the screen with Back to Settings, and a movement opens its sheet', async () => {
    const h = await mountShellV3({ plans: [[planWire('pa', 'Full body A')]] });
    await screen.findByTestId('screen-today');
    await act(async () => { h.ctx().openSettings('Today'); });
    await screen.findByTestId('screen-settings');
    expect(labelOf('a-row-cues').getByText('Movements')).toBeTruthy();
    expect(labelOf('a-row-cues').getByText('Demos and cues')).toBeTruthy();
    expect(labelOf('a-row-cues').queryByText('Cues')).toBeNull();
    await fireEvent.press(screen.getByTestId('a-row-cues'));
    await flushShell();
    await screen.findByTestId('screen-cues-index');
    expect(screen.getByTestId('a-library-title').props.children).toBe('Movements');
    expect(String(screen.getByTestId('a-back').props.accessibilityLabel)).toBe('Back to Settings');
    expect(screen.getByTestId('a-library-squat')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-library-squat'));
    await flushShell();
    expect(screen.getByTestId('a-movement-sheet')).toBeTruthy();
  });

  test('Account: the row reads Movements, Demos and cues, and asks for the movements screen', async () => {
    const onRow = jest.fn();
    await render(
      <MotionProvider reduceMotion>
        <AccountScreen account={accountWire('acct-1', 'completed') as never} settings={null} capabilities={null} entitlements={null} planCount={1}
          hasBodySeam={false} backLabel="Settings" onBack={jest.fn()} onRow={onRow} savePreferences={jest.fn() as never}
          saveProfile={jest.fn() as never} signOut={jest.fn() as never} />
      </MotionProvider>,
    );
    await flush();
    expect(labelOf('a-row-cues').getByText('Movements')).toBeTruthy();
    expect(labelOf('a-row-cues').getByText('Demos and cues')).toBeTruthy();
    expect(labelOf('a-row-cues').queryByText('Cues')).toBeNull();
    await fireEvent.press(screen.getByTestId('a-row-cues'));
    expect(onRow).toHaveBeenCalledWith('cues');
  });
});
