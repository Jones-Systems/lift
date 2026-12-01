import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from '@jest/globals';
import { auditUiCallbacks, workletFunctionNames } from './worklet-audit';

const root = join(__dirname, '../../src/features/shared');
const sources = ['entry', 'flow'].flatMap((folder) => (
  readdirSync(join(root, folder)).filter((name) => /\.tsx?$/.test(name)).map((name) => {
    const path = join(root, folder, name);
    return { name: `${folder}/${name}`, source: readFileSync(path, 'utf8') };
  })
));
const workletNames = new Set(sources.flatMap(({ source, name }) => workletFunctionNames(source, name)));
const audit = (source: string) => auditUiCallbacks(source, 'snippet.tsx', new Set(['rowFade']));

describe('the UI-thread audit itself', () => {
  test('flags a JS closure called to compute the argument of scheduleOnRN inside an animation callback', () => {
    const problems = audit(`
      const around = useCallback((index) => [index - 1, index + 1], []);
      offset.value = withTiming(to, config, (finished) => {
        if (finished) scheduleOnRN(setWin, around(index));
      });
    `);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/around\(\) is called on the UI thread to compute an argument of scheduleOnRN/);
  });

  test('flags a plain function called directly inside an animation callback', () => {
    const problems = audit(`
      opacity.value = withTiming(0, config, () => { finish(); });
      x.value = withSpring(0, config, (done) => { if (done) settle(1); });
    `);
    expect(problems.map((line) => line.split('  ')[1])).toEqual([
      'finish() is not a worklet but is called inside a UI-thread callback',
      'settle() is not a worklet but is called inside a UI-thread callback',
    ]);
  });

  test('accepts the bridge pattern: capture on the JS thread, pass plain values to scheduleOnRN', () => {
    expect(audit(`
      const settled = around(index);
      offset.value = withTiming(to, config, (finished) => { if (finished) scheduleOnRN(setWin, settled); });
      opacity.value = withTiming(0, config, () => { scheduleOnRN(finish); });
      const style = useAnimatedStyle(() => ({ opacity: rowFade(index - offset.value / rowHeight), c: Math.abs(offset.value) }));
    `)).toEqual([]);
  });

  test('a gesture handler is a worklet unless the gesture is pinned to the JS thread', () => {
    const body = (pin: string) => `
      const pan = Gesture.Pan()${pin}.onEnd((event) => { commit(event.translationY); });
    `;
    expect(audit(body(''))).toHaveLength(1);
    expect(audit(body('.runOnJS(true)'))).toEqual([]);
    expect(audit(`const pan = Gesture.Pan().onUpdate((event) => { offset.value = event.translationY; });`)).toEqual([]);
  });

  test('checks a function marked with the worklet directive and a reaction', () => {
    expect(audit(`function tally(n) { 'worklet'; return helper(n); }`)).toHaveLength(1);
    expect(audit(`useAnimatedReaction(() => Math.round(offset.value), (row) => { notify(row); });`)).toHaveLength(1);
    expect(audit(`useAnimatedReaction(() => Math.round(offset.value), (row) => { scheduleOnRN(notify, row); });`)).toEqual([]);
  });
});

describe('every UI-thread callback in the entry controls and flow parts', () => {
  test('calls only worklets, Reanimated, Math and scheduleOnRN with plain arguments', () => {
    expect(workletNames.has('rowFade')).toBe(true);
    const problems = sources.flatMap(({ name, source }) => auditUiCallbacks(source, name, workletNames));
    expect(problems).toEqual([]);
  });
});
