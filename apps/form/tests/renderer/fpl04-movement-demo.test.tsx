// FPL-04: movement demo UX. The renderer's pure playback gates (tempo, settle, nod throttle), step-through poses drawn
// by the real paper rig, MovementFigure's demo controls (pause and resume, half speed, Reduce Motion step-through, a
// footer that never changes height) and the figure gallery's comparison controls. The Reanimated mock resolves
// animations to their target, so assertions are render-time facts (props, styles at mount), never frames.
import React, { type ReactElement } from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { StyleSheet, View } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { GalleryPageView } from '../../src/gallery/registry';
import {
  figureCycleMs, figureKeyPoses, FIGURE_TEMPOS, IllustrationProvider, PaperFigure, type FigureRendererProps, type IllustrationRenderer,
} from '../../src/features/shared/illustration';
import { exerciseClips } from '../../src/features/shared/figure/exercises';
import {
  loopRate, NOD_IN, NOD_MIN_GAP_MS, NOD_OUT, nodPlays, SETTLE_MS, settlePlays, TEMPO_RANGE,
} from '../../src/features/shared/figure/PaperRigSvg';
import { clampAngles, RIG_PARTS, solveRig } from '../../src/features/shared/figure/rig';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { L } from '../../src/features/shared/tokens';
import { TC } from '../../src/features/training/copy';
import {
  DEMO_CONTROL_IDS, DEMO_COPY, DEMO_CYCLES, demoTimeLeft, MovementFigure, nextTempo,
} from '../../src/features/training/MovementFigure';

afterEach(() => { jest.useRealTimers(); });

const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, unknown>;
const withProviders = (ui: ReactElement, reduceMotion = false, renderers?: readonly IllustrationRenderer[]) => (
  <MotionProvider reduceMotion={reduceMotion}><IllustrationProvider renderers={renderers}>{ui}</IllustrationProvider></MotionProvider>
);
/** A recording illustration renderer: every figure request lands in `seen`, newest last. */
function recorder() {
  const seen: FigureRendererProps[] = [];
  const renderer: IllustrationRenderer = {
    id: 'recorder', supports: () => true,
    Figure: (props) => { seen.push(props); return <View testID={props.testID ?? 'recorded-figure'} />; },
  };
  return { renderers: [renderer] as const, seen, last: () => seen[seen.length - 1] };
}
const tick = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

describe('renderer playback gates', () => {
  test('a tempo is clamped to the loop range, and anything that is not a finite rate plays at the authored speed', () => {
    expect(TEMPO_RANGE).toEqual([0.25, 2]);
    expect([undefined, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY].map(loopRate)).toEqual([1, 1, 1, 1]);
    expect([1, 0.5, 0, -3, 0.1, 9].map(loopRate)).toEqual([1, 0.5, 0.25, 0.25, 0.25, 2]);
    for (const tempo of FIGURE_TEMPOS) expect(loopRate(tempo)).toBe(tempo);
  });

  test('only a demo or finish moment ending on screen, into the rest pose of the same clip, settles', () => {
    expect(settlePlays('demo', 'still', false, true, true)).toBe(true);
    expect(settlePlays('celebrate', 'still', false, true, true)).toBe(true);
    expect(settlePlays('still', 'still', false, true, true)).toBe(false);
    expect(settlePlays('still', 'demo', false, true, true)).toBe(false);
    expect(settlePlays('demo', 'celebrate', false, true, true)).toBe(false);
    expect(settlePlays('demo', 'still', true, true, true)).toBe(false);
    expect(settlePlays('demo', 'still', false, false, true)).toBe(false);
    expect(settlePlays('demo', 'still', false, true, false)).toBe(false);
    expect(SETTLE_MS).toBeGreaterThanOrEqual(240);
    expect(SETTLE_MS).toBeLessThanOrEqual(480);
  });

  test('rapid taps never stack a nod: one plays, the rest inside the gap are dropped, and the next one after it plays', () => {
    const taps = [0, 60, 120, 240, 480, 900, NOD_MIN_GAP_MS - 1, NOD_MIN_GAP_MS, NOD_MIN_GAP_MS + 50, 2 * NOD_MIN_GAP_MS];
    let lastAt = Number.NEGATIVE_INFINITY;
    let key = 0;
    const played: number[] = [];
    for (const at of taps) {
      if (nodPlays(key, key + 1, 'still', false, at - lastAt)) { played.push(at); lastAt = at; }
      key += 1;
    }
    expect(played).toEqual([0, NOD_MIN_GAP_MS, 2 * NOD_MIN_GAP_MS]);
  });

  test('a whole nod (in, then out) settles well inside the gap, so a new one never starts while one is moving', () => {
    // An underdamped spring's envelope falls to 1 % after ln(100) / (zeta * omega) = 2 m ln(100) / c seconds.
    const settleMs = ({ damping, mass, stiffness }: { damping: number; mass: number; stiffness: number }) => {
      expect(damping / (2 * Math.sqrt(stiffness * mass))).toBeLessThan(1.5);
      return ((2 * mass * Math.log(100)) / damping) * 1000;
    };
    expect(settleMs(NOD_IN) + settleMs(NOD_OUT)).toBeLessThan(NOD_MIN_GAP_MS * 0.6);
  });
});

describe('paper rig step-through', () => {
  /** The pelvis card's translate is its pivot position in canvas units at size 240 (scale 1). */
  const pelvisAt = (testID: string) => {
    const card = screen.getByTestId(`${testID}-paper-rig-svg-pelvis`, { includeHiddenElements: true });
    const transform = flat(card.props.style).transform as { translateX?: number; translateY?: number }[];
    return [transform[0].translateX, transform[1].translateY];
  };
  const expected = (id: string, key: number) => {
    const clip = exerciseClips[id];
    const solved = solveRig(clampAngles(clip.keys[key]), clip.anchor, clip.at);
    return [solved[0], solved[1]];
  };

  test('a still figure holds the requested key pose, wrapping in both directions', async () => {
    const bridge = exerciseClips['glute-bridge'];
    const count = bridge.keys.length;
    for (const [pose, key] of [[0, 0], [2, 2], [count + 1, 1], [-1, count - 1]] as const) {
      await render(withProviders(<PaperFigure movement="bridge" size={240} pose={pose} testID="step" />));
      const [x, y] = pelvisAt('step');
      const [ex, ey] = expected('glute-bridge', key);
      expect([pose, x, y]).toEqual([pose, expect.closeTo(ex, 6), expect.closeTo(ey, 6)]);
      await screen.unmount();
    }
    expect(expected('glute-bridge', 0)).not.toEqual(expected('glute-bridge', 2));
  });

  test('without a pose, a still figure rests on its first key; under Reduce Motion it holds the key pose', async () => {
    const squat = exerciseClips.squat;
    await render(withProviders(<PaperFigure movement="squat" size={240} testID="rest" />));
    expect(pelvisAt('rest')).toEqual(expected('squat', squat.stillIndex).map((value) => expect.closeTo(value, 6)));
    await screen.unmount();
    await render(withProviders(<PaperFigure movement="squat" size={240} testID="key" />, true));
    expect(pelvisAt('key')).toEqual(expected('squat', squat.keyPoseIndex).map((value) => expect.closeTo(value, 6)));
  });

  test('a demo at half speed, frozen, or settling renders every card and does not throw', async () => {
    const ui = (state: 'demo' | 'still', frozen: boolean) => withProviders(
      <PaperFigure movement="push" state={state} size={120} tempo={0.5} frozen={frozen} testID="player" />);
    const view = await render(ui('demo', false));
    await view.rerender(ui('demo', true));
    await view.rerender(ui('still', false));
    for (const part of RIG_PARTS) expect(screen.getByTestId(`player-paper-rig-svg-${part.id}`, { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('MovementFigure demo controls', () => {
  const figure = (props: Partial<React.ComponentProps<typeof MovementFigure>> = {}) => (
    <MovementFigure exerciseId="goblet-squat" exerciseName="Goblet squat" size={200} presented offscreen={false}
      arrivalKey="o1" yieldSeq={0} reactionSeq={null} {...props} />
  );
  const demoMs = DEMO_CYCLES * figureCycleMs('squat');
  const footerHeight = () => flat(screen.getByTestId(DEMO_CONTROL_IDS.footer).props.style).minHeight;

  test('the pure helpers: tempo cycles 1× and 0.5×, and slow motion spends clip time at half the rate', () => {
    expect(FIGURE_TEMPOS).toEqual([1, 0.5]);
    expect(nextTempo(1)).toBe(0.5);
    expect(nextTempo(0.5)).toBe(1);
    expect(demoTimeLeft(3000, 1000, 1)).toBe(2000);
    expect(demoTimeLeft(3000, 1000, 0.5)).toBe(2500);
    expect(demoTimeLeft(3000, -50, 1)).toBe(3000);
    expect(demoTimeLeft(100, 1000, 1)).toBe(0);
  });

  test('the control footer is one plain-action row tall while playing, paused, finished, reduced and unmatched', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    const view = await render(withProviders(figure(), false, rec.renderers));
    expect(footerHeight()).toBe(L.plainAction.minHeight);
    expect(within(screen.getByTestId(DEMO_CONTROL_IDS.footer)).getByText(DEMO_COPY.pause)).toBeTruthy();
    await fireEvent.press(screen.getByText(DEMO_COPY.pause));
    expect(footerHeight()).toBe(L.plainAction.minHeight);
    await view.rerender(withProviders(figure({ yieldSeq: 1 }), false, rec.renderers));
    expect(screen.getByText(TC.demoReplay)).toBeTruthy();
    expect(footerHeight()).toBe(L.plainAction.minHeight);
    await view.unmount();
    await render(withProviders(figure(), true, rec.renderers));
    expect(footerHeight()).toBe(L.plainAction.minHeight);
    await screen.unmount();
    await render(withProviders(figure({ exerciseId: 'cable-fly', exerciseName: 'Cable fly' }), false, rec.renderers));
    expect(footerHeight()).toBe(L.plainAction.minHeight);
    expect(within(screen.getByTestId(DEMO_CONTROL_IDS.footer)).getByText(TC.demoNone)).toBeTruthy();
    expect(screen.queryByText(DEMO_COPY.pause)).toBeNull();
    expect(screen.queryByText(DEMO_COPY.tempo(1))).toBeNull();
  });

  test('Pause freezes the frame and the demo clock; Resume plays out exactly the reps that were left', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    await render(withProviders(figure(), false, rec.renderers));
    await tick(1000);
    await fireEvent.press(screen.getByText(DEMO_COPY.pause));
    expect(rec.last()).toMatchObject({ state: 'demo', frozen: true, paused: false });
    expect(screen.getByTestId(DEMO_CONTROL_IDS.resume)).toBeTruthy();
    await tick(60_000);
    expect(rec.last()).toMatchObject({ state: 'demo', frozen: true });
    await fireEvent.press(screen.getByText(DEMO_COPY.resume));
    expect(rec.last()).toMatchObject({ state: 'demo', frozen: false });
    await tick(demoMs - 1000 - 5);
    expect(rec.last().state).toBe('demo');
    await tick(10);
    expect(rec.last()).toMatchObject({ state: 'still', frozen: false });
    expect(screen.getByText(TC.demoReplay)).toBeTruthy();
  });

  test('tapping the figure pauses and resumes a demo, and replays a finished one', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    await render(withProviders(figure(), false, rec.renderers));
    const surface = () => screen.getByTestId('a-workout-figure-tap');
    await fireEvent.press(surface());
    expect(rec.last().frozen).toBe(true);
    await fireEvent.press(surface());
    expect(rec.last().frozen).toBe(false);
    await tick(demoMs + 10);
    expect(rec.last().state).toBe('still');
    await fireEvent.press(surface());
    expect(rec.last().state).toBe('demo');
  });

  test('half speed slows the loop and doubles the demo time left; the speed carries into a replay', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    await render(withProviders(figure(), false, rec.renderers));
    expect(rec.last().tempo).toBe(1);
    await tick(1000);
    const speed = screen.getByTestId(DEMO_CONTROL_IDS.tempo);
    expect(screen.getByLabelText(DEMO_COPY.tempoA11y(1, 0.5))).toBeTruthy();
    await fireEvent.press(speed);
    expect(rec.last()).toMatchObject({ state: 'demo', tempo: 0.5 });
    expect(screen.getByText(DEMO_COPY.tempo(0.5))).toBeTruthy();
    await tick(2 * (demoMs - 1000) - 5);
    expect(rec.last().state).toBe('demo');
    await tick(10);
    expect(rec.last().state).toBe('still');
    await fireEvent.press(screen.getByText(TC.demoReplay));
    expect(rec.last()).toMatchObject({ state: 'demo', tempo: 0.5 });
    await tick(2 * demoMs - 5);
    expect(rec.last().state).toBe('demo');
    await tick(10);
    expect(rec.last().state).toBe('still');
  });

  test('changing speed while paused keeps the demo paused on its frame', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    await render(withProviders(figure(), false, rec.renderers));
    await fireEvent.press(screen.getByText(DEMO_COPY.pause));
    await fireEvent.press(screen.getByTestId(DEMO_CONTROL_IDS.tempo));
    expect(rec.last()).toMatchObject({ state: 'demo', frozen: true, tempo: 0.5 });
    await tick(60_000);
    expect(rec.last()).toMatchObject({ state: 'demo', frozen: true });
  });

  test('covering a paused demo ends it at the still pose; it never resumes by itself', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    const view = await render(withProviders(figure(), false, rec.renderers));
    await fireEvent.press(screen.getByText(DEMO_COPY.pause));
    await view.rerender(withProviders(figure({ presented: false }), false, rec.renderers));
    expect(rec.last()).toMatchObject({ state: 'still', frozen: false, paused: true });
    await view.rerender(withProviders(figure({ presented: true }), false, rec.renderers));
    await tick(60_000);
    expect(rec.last()).toMatchObject({ state: 'still', paused: false });
  });

  test('Reduce Motion: nothing plays; Previous and Next step through every key pose and wrap', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    const { count, keyPose } = figureKeyPoses('squat');
    await render(withProviders(figure(), true, rec.renderers));
    expect(rec.last()).toMatchObject({ state: 'still', pose: undefined });
    expect(screen.getByText(DEMO_COPY.step(keyPose, count))).toBeTruthy();
    expect(screen.queryByText(DEMO_COPY.pause)).toBeNull();
    expect(screen.queryByTestId(DEMO_CONTROL_IDS.tempo)).toBeNull();
    expect(screen.queryByTestId(DEMO_CONTROL_IDS.replay)).toBeNull();
    const seen: (number | undefined)[] = [];
    for (let press = 0; press < count; press += 1) {
      await fireEvent.press(screen.getByLabelText(DEMO_COPY.nextA11y));
      seen.push(rec.last().pose);
    }
    expect(seen).toEqual(Array.from({ length: count }, (_, index) => (keyPose + 1 + index) % count));
    expect(screen.getByText(DEMO_COPY.step(keyPose, count))).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(DEMO_COPY.previousA11y));
    expect(rec.last().pose).toBe((keyPose - 1 + count) % count);
    await fireEvent.press(screen.getByTestId('a-workout-figure-tap'));
    expect(rec.last().pose).toBe(keyPose);
    await tick(60_000);
    expect(rec.seen.every((request) => request.state === 'still')).toBe(true);
  });

  test('a new movement under Reduce Motion starts again from its own key pose', async () => {
    const rec = recorder();
    const view = await render(withProviders(figure(), true, rec.renderers));
    await fireEvent.press(screen.getByLabelText(DEMO_COPY.nextA11y));
    expect(rec.last().pose).toBeDefined();
    await view.rerender(withProviders(figure({ exerciseId: 'romanian-deadlift', exerciseName: 'Romanian deadlift', arrivalKey: 'o2' }), true, rec.renderers));
    const { count, keyPose } = figureKeyPoses('hinge');
    expect(rec.last()).toMatchObject({ movement: 'hinge', state: 'still', pose: undefined });
    expect(screen.getByText(DEMO_COPY.step(keyPose, count))).toBeTruthy();
  });
});

describe('figure gallery comparison controls', () => {
  const caption = () => String(screen.getByTestId('figure-controls-caption').props.children);

  test('speed, freeze, still pose and every key pose can be compared side by side', async () => {
    await render(<GalleryPageView id="figure" onOpen={() => undefined} />);
    expect(screen.getByTestId('figure-card-controls')).toBeTruthy();
    expect(caption()).toBe('System motion · Playing · 1× · Rest pose');
    await fireEvent.press(screen.getByText('0.5×'));
    expect(caption()).toContain('0.5×');
    await fireEvent.press(screen.getByText('Freeze frame'));
    expect(caption()).toContain('Frozen');
    // Rest and key pose compare still figures: the choice waits until the demos hold still.
    await fireEvent.press(screen.getByText('Key pose'));
    expect(caption()).toContain('Rest pose');
    await fireEvent.press(screen.getByText('Hold still poses'));
    await fireEvent.press(screen.getByText('Key pose'));
    expect(caption()).toBe('System motion · Still · 0.5× · Key pose');
    expect(screen.queryByTestId('figure-strip-squat')).toBeNull();
    await fireEvent.press(screen.getByText('Show every key pose'));
    for (const clip of Object.values(exerciseClips)) {
      clip.keys.forEach((_, index) => {
        expect(screen.getByTestId(`figure-strip-${clip.id}-${index}`, { includeHiddenElements: true })).toBeTruthy();
      });
    }
    // The page's own Compare row, not the shared preview frame's Motion chip, which carries the same label.
    await fireEvent.press(within(screen.getByTestId('figure-card-controls')).getByText('Reduced'));
    expect(caption()).toContain('Reduced');
    expect(screen.getByTestId('figure-card-nod')).toBeTruthy();
    expect(screen.getByTestId('figure-nod-play')).toBeTruthy();
  });
});
