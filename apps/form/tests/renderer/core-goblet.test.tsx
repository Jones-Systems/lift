import React from 'react';
import { expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { AthleteEdition, studioAthlete } from '../../src/coreLab/athlete';
import { CALF_RAIL, calfPose } from '../../src/coreLab/athlete/calf';
import { GOBLET_FOREARM, gobletPose } from '../../src/coreLab/athlete/goblet';
import type { Direction, Theme } from '../../src/coreLab/contract';
import { dawn } from '../../src/coreLab/dawn';
import { makePlan, starter } from '../../src/coreLab/demoStore';
import { grove } from '../../src/coreLab/grove';
import { active, exercises, plan } from '../../src/coreLab/inspection/fixtures';
import { Hero } from '../../src/coreLab/live/today/Hero';
import { summarize, type LiveTodayProps } from '../../src/coreLab/live/today/summary';
import { pace } from '../../src/coreLab/pace';
import { Movement } from '../../src/coreLab/training/Movement';
import { sampleClip } from '../../src/features/shared/figure/clip';
import { clipForMovement, nodTargetFor } from '../../src/features/shared/figure/exercises';
import { clampAngles, contactAt, RIG_PARTS, solveRig, type Joint } from '../../src/features/shared/figure/rig';
import { IllustrationProvider, PaperFigure, type IllustrationRenderer } from '../../src/features/shared/illustration';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { MovementFigure } from '../../src/features/training/MovementFigure';

test('both palms stay on the upright upper plate through the V3 squat, including between keys', () => {
  const clip = clipForMovement('squat');
  const offset = (joint: Joint) => 3 * RIG_PARTS.findIndex(part => part.joint === joint);
  const near = offset('wristNear');
  const far = offset('wristFar');
  const shoulder = offset('shoulderNear');
  for (const phase of [0, 0.32, 0.48, 0.64, 0.85, 0.99]) {
    const angles = sampleClip(clip, phase);
    const original = solveRig(angles, clip.anchor, clip.at);
    const frame = solveRig(clampAngles(gobletPose(angles)), clip.anchor, clip.at);
    for (const part of RIG_PARTS) {
      if (/^(shoulder|elbow|wrist)/.test(part.joint)) continue;
      const start = offset(part.joint);
      expect(frame.slice(start, start + 3)).toEqual(original.slice(start, start + 3));
    }
    expect(frame[near + 2] + GOBLET_FOREARM).toBeCloseTo(0);
    expect(frame[far + 2] + GOBLET_FOREARM).toBeCloseTo(0);
    // The far wrist projects six units forward. The plate is centred seven
    // units behind it and the near palm cups that rim from below.
    const plateX = frame[far] + 6 - 7;
    expect(Math.abs(frame[near] + 7 - plateX)).toBeLessThan(1);
    expect(frame[near + 1] - frame[far + 1]).toBeCloseTo(3, 0);
    expect(plateX - frame[shoulder]).toBeCloseTo(28, 0);
    expect(frame[far + 1] - frame[shoulder + 1]).toBeCloseTo(3, 0);
  }
});

test('calf raises keep both palms on the rail while the original heels lower and rise', () => {
  const clip = clipForMovement('calf');
  const poses = [0, 0.34, 0.5, 0.7, 0.84, 0.92, 0.99].map(phase => sampleClip(clip, phase));
  poses.push(nodTargetFor(clip.keys[clip.stillIndex], true));
  for (const angles of poses) {
    const supported = calfPose(angles, clip);
    expect(clampAngles(supported)).toEqual(supported);
    const frame = solveRig(supported, clip.anchor, clip.at);
    const original = solveRig(angles, clip.anchor, clip.at);
    for (const contact of ['nearToe', 'farToe', 'nearHeel', 'farHeel', 'headTop'] as const) {
      expect(contactAt(frame, contact)).toEqual(contactAt(original, contact));
    }
    for (const contact of ['nearPalm', 'farPalm'] as const) {
      const [x, y] = contactAt(frame, contact);
      expect(x).toBeCloseTo(CALF_RAIL.palmX);
      expect(y).toBeCloseTo(CALF_RAIL.top);
    }
  }
});

function studio(theme: Theme, figure: React.ReactNode, reduceMotion = true) {
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      <AthleteEdition.Provider value={theme.id}>
        <IllustrationProvider renderers={[studioAthlete]}>{figure}</IllustrationProvider>
      </AthleteEdition.Provider>
    </MotionProvider>
  );
}

const bells = () => screen.queryAllByTestId(/-dumbbell$/, { includeHiddenElements: true });

test('calf support persists through Reduce Motion, demo and acknowledgment, then clears for a wall push-up', async () => {
  const figure = (state: 'demo' | 'celebrate', reduced: boolean) => studio(pace.theme, (
    <PaperFigure testID="raise" movement="calf" size={reduced ? 104 : 320} state={state} label="Calf raise demonstration" />
  ), reduced);
  const view = await render(figure('demo', true));
  for (const state of ['still', 'demo', 'celebrate'] as const) {
    if (state !== 'still') await view.rerender(figure(state, false));
    expect(screen.getByLabelText('Calf raise demonstration')).toBeTruthy();
    expect(screen.getByTestId('raise-studio-athlete-rail', { includeHiddenElements: true })).toBeTruthy();
    for (const [hand, depth] of [['handNear', 0], ['handFar', 6]] as const) {
      const card = screen.getByTestId(`raise-studio-athlete-${hand}`, { includeHiddenElements: true });
      const [x, y, angle] = StyleSheet.flatten(card.props.style).transform;
      expect(x.translateX + 10).toBeCloseTo(CALF_RAIL.palmX + depth);
      expect(y.translateY + 4).toBeCloseTo(CALF_RAIL.top);
      expect(parseFloat(angle.rotate)).toBeCloseTo(-90);
    }
  }
  await view.rerender(studio(pace.theme, <PaperFigure testID="push" movement="wallpush" size={120} />));
  expect(screen.queryByTestId(/-rail$/, { includeHiddenElements: true })).toBeNull();
  expect(screen.getByTestId('push-studio-athlete-wall', { includeHiddenElements: true })).toBeTruthy();
});

function live(theme: Theme, exerciseId: string, exerciseName: string, loadKg: number) {
  return studio(theme, (
    <MovementFigure theme={theme} exerciseId={exerciseId} exerciseName={exerciseName} loadKg={loadKg}
      size={200} presented offscreen={false} arrivalKey="set" yieldSeq={0} reactionSeq={null} />
  ));
}

test.each([dawn.theme, grove.theme, pace.theme])('$id shows one goblet weight and releases it at zero', async theme => {
  const view = await render(live(theme, 'goblet-squat', 'Goblet squat', 16));
  expect(bells()).toHaveLength(1);
  expect(screen.getByLabelText('Goblet squat demonstration')).toBeTruthy();
  await view.rerender(live(theme, 'goblet-squat', 'Goblet squat', 0));
  expect(bells()).toHaveLength(0);
});

test('demo load overrides the plan without changing ordinary squats or practice', async () => {
  const move = makePlan({ ...starter, goal: 'strength' }).moves[0];
  const demo = (loadKg: number) => studio(dawn.theme, (
    <Movement theme={dawn.theme} move={move} loadKg={loadKg} reduced visible short={false} sideControls={false} />
  ));
  const view = await render(demo(move.kg));
  expect(bells()).toHaveLength(1);
  expect(screen.getByLabelText('Goblet squat demonstration')).toBeTruthy();
  expect(screen.queryByText(/without a weight/)).toBeNull();
  await view.rerender(demo(0));
  expect(bells()).toHaveLength(0);
  await view.rerender(live(dawn.theme, 'squat', 'Squat', 16));
  expect(bells()).toHaveLength(0);
  await view.rerender(studio(dawn.theme, <PaperFigure testID="practice" movement="squat" size={120} />));
  expect(bells()).toHaveLength(0);
});

test('zero load removes the working hand weight on a row and both weights on a press', async () => {
  const row = (kg: number) => live(grove.theme, 'supported-row', 'Supported row', kg);
  const press = (kg: number) => live(grove.theme, 'overhead-press', 'Overhead press', kg);
  const view = await render(row(5));
  expect(bells()).toHaveLength(1);
  await view.rerender(row(0));
  expect(bells()).toHaveLength(0);
  await view.rerender(press(5));
  expect(bells()).toHaveLength(2);
  await view.rerender(press(0));
  expect(bells()).toHaveLength(0);
});

// Decorative scenes omit test IDs. Tag their real renderer at the illustration seam. Pace draws its own pictures of the
// 3D person instead, and each picture's ID says what the person holds.
const tagged: IllustrationRenderer = {
  ...studioAthlete,
  Figure: props => <studioAthlete.Figure {...props} testID="preview" />,
};

function today(design: Direction, card: LiveTodayProps['card'], catalog: LiveTodayProps['exercises'] = exercises) {
  const summary = summarize({ card, exercises: catalog, loadUnit: 'kg' });
  return studio(design.theme, (
    <IllustrationProvider renderers={[tagged]}><Hero design={design} summary={summary} /></IllustrationProvider>
  ));
}

test.each([pace, dawn, grove])('$theme.id previews the planned and active goblet by exercise ID without a catalog name', async design => {
  const day = { date: '2026-01-14', planId: plan.id, planName: plan.name, status: 'planned' } as const;
  const view = await render(today(design, { kind: 'scheduled', day, plan, next: null }, {}));
  const held = design === pace ? 'scene-pace-person-dumbbell' : 'preview-handFar-dumbbell';
  expect(bells().map(bell => bell.props.testID)).toEqual([held]);
  await view.rerender(today(design, { kind: 'active', session: active }, {}));
  expect(bells().map(bell => bell.props.testID)).toEqual([held]);
});

test('Pace starts at the first unfinished occurrence and uses its own load when navigating the session', async () => {
  const [first, second] = active.occurrences;
  const occurrences = [
    { ...first, target: { ...first.target, setTarget: 2 } },
    { ...second, target: { ...second.target, targetKg: 0 } },
  ];
  await render(today(pace, { kind: 'active', session: { ...active, occurrences } }));
  expect(screen.getByText('Dumbbell row')).toBeTruthy();
  expect(bells()).toHaveLength(0);
  await fireEvent.press(screen.getByLabelText('Previous exercise'));
  expect(screen.getByText('Goblet squat')).toBeTruthy();
  expect(bells().map(bell => bell.props.testID)).toEqual(['scene-pace-person-dumbbell']);
});

test('Pace changes the grip with the selected target and describes the support to screen readers', async () => {
  const item = plan.items[0];
  const items = [
    item,
    { ...item, id: 'unloaded', targetKg: 0 },
    { ...item, id: 'press', exerciseId: 'overhead-press', targetKg: 0 },
    { ...item, id: 'calf', exerciseId: 'calf-raise', targetKg: 0 },
  ];
  await render(today(pace, { kind: 'fallback', plan: { ...plan, items }, error: null }, {
    ...exercises, 'overhead-press': { name: 'Overhead press' }, 'calf-raise': { name: 'Calf raise' },
  }));
  const next = () => fireEvent.press(screen.getByLabelText('Next exercise'));
  expect(screen.getByText('3 sets of 6–12 reps at 16 kg')).toBeTruthy();
  expect(bells()).toHaveLength(1);
  await next();
  expect(screen.getByText('Goblet squat')).toBeTruthy();
  expect(bells()).toHaveLength(0);
  await next();
  expect(screen.getByText('Overhead press')).toBeTruthy();
  expect(bells()).toHaveLength(0);
  await next();
  expect(screen.getByLabelText(/Calf raise.*Both hands rest lightly on a fixed rail/)).toBeTruthy();
  expect(screen.getByTestId('scene-pace-person-rail', { includeHiddenElements: true })).toBeTruthy();
  await next();
  expect(bells()).toHaveLength(1);
  expect(screen.queryByTestId('scene-pace-person-rail', { includeHiddenElements: true })).toBeNull();
});
