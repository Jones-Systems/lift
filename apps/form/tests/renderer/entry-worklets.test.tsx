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

  describe('a callback passed by name', () => {
    const message = (problems: string[]) => problems.map((line) => line.split('  ')[1]);

    test('is audited when it is declared in the same file', () => {
      expect(message(audit(`
        const onDone = (finished) => { if (finished) settle(1); };
        offset.value = withTiming(to, config, onDone);
      `))).toEqual(['settle() is not a worklet but is called inside a UI-thread callback']);
      expect(message(audit(`
        function onDone(finished) { if (finished) settle(1); }
        offset.value = withTiming(to, config, onDone);
        const style = useAnimatedStyle(styleFor);
        function styleFor() { return { opacity: lookup(1) }; }
      `))).toEqual([
        'settle() is not a worklet but is called inside a UI-thread callback',
        'lookup() is not a worklet but is called inside a UI-thread callback',
      ]);
      expect(audit(`
        const onDone = (finished) => { if (finished) scheduleOnRN(show, settled); };
        offset.value = withTiming(to, config, onDone);
      `)).toEqual([]);
    });

    test('fails when it cannot be seen: imported, a hook\'s result, a property, a parameter or an expression', () => {
      for (const body of [
        `import { onDone } from './elsewhere'; offset.value = withTiming(to, config, onDone);`,
        `const onDone = useCallback((finished) => { settle(finished); }, []); offset.value = withTiming(to, config, onDone);`,
        `offset.value = withTiming(to, config, handlers.done);`,
        `function run(done) { offset.value = withSpring(to, config, done); }`,
        `offset.value = withDecay(config, pick ? first : second);`,
      ]) {
        const problems = audit(body);
        expect(problems).toHaveLength(1);
        expect(problems[0]).toMatch(/cannot be checked/);
      }
      expect(audit(`const pan = Gesture.Pan().onEnd(handleEnd);`)[0]).toMatch(/handleEnd.*cannot be checked/);
      expect(audit(`const pan = Gesture.Pan().runOnJS(true).onEnd(handleEnd);`)).toEqual([]);
    });

    test('is not mistaken for an argument that is not a callback', () => {
      expect(audit(`
        offset.value = withTiming(to, config);
        offset.value = withTiming(to);
        offset.value = withSpring(to, spring);
        offset.value = withDecay(decay);
        offset.value = withTiming(to, config, undefined);
        const style = useAnimatedStyle(() => ({ opacity: Math.abs(offset.value) }), [offset]);
        useAnimatedReaction(() => Math.abs(offset.value), (row) => { scheduleOnRN(notify, row); }, deps);
      `)).toEqual([]);
    });
  });

  describe('the other APIs that run a function on the UI thread', () => {
    test('withRepeat\'s completion callback', () => {
      expect(audit(`offset.value = withRepeat(withTiming(1), 3, true, (finished) => { done(finished); });`)).toHaveLength(1);
      expect(audit(`offset.value = withRepeat(withTiming(1), 3, true, (finished) => { scheduleOnRN(done, finished); });`)).toEqual([]);
      expect(audit(`offset.value = withRepeat(withTiming(1), 3, true);`)).toEqual([]);
    });

    test('useFrameCallback and useAnimatedScrollHandler, as a function or an object of handlers', () => {
      expect(audit(`useFrameCallback((frame) => { tick(frame); });`)).toHaveLength(1);
      expect(audit(`useFrameCallback((frame) => { offset.value = Math.abs(frame.timeSincePreviousFrame); });`)).toEqual([]);
      expect(audit(`const onScroll = useAnimatedScrollHandler((event) => { note(event); });`)).toHaveLength(1);
      expect(audit(`const onScroll = useAnimatedScrollHandler({ onScroll: (event) => { note(event); }, onEndDrag(event) { rest(event); } });`)).toHaveLength(2);
      expect(audit(`const onScroll = useAnimatedScrollHandler({ onScroll: (event) => { y.value = event.contentOffset.y; } });`)).toEqual([]);
      expect(audit(`const onScroll = useAnimatedScrollHandler({ onScroll: handleScroll });`)[0]).toMatch(/handleScroll.*cannot be checked/);
    });

    test('runOnUI and scheduleOnUI take a worklet', () => {
      expect(audit(`runOnUI(() => { run(); })();`)).toHaveLength(1);
      expect(audit(`scheduleOnUI(() => { run(); });`)).toHaveLength(1);
      expect(audit(`runOnUI(() => { offset.value = 0; })();`)).toEqual([]);
      expect(audit(`scheduleOnUI(() => { offset.value = Math.abs(1); });`)).toEqual([]);
      expect(audit(`scheduleOnUI(restart);`)[0]).toMatch(/restart.*cannot be checked/);
    });

    test('a call that computes an argument of a curried bridge is flagged too', () => {
      const problems = audit(`useAnimatedReaction(() => offset.value, (row) => { runOnJS(show)(lookup(row)); });`);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(/lookup\(\) is called on the UI thread to compute an argument of runOnJS\(\)/);
      expect(audit(`useAnimatedReaction(() => offset.value, (row) => { runOnJS(show)(row); });`)).toEqual([]);
    });

    test('calls through a namespace import are recognised', () => {
      expect(audit(`import * as R from 'react-native-reanimated'; offset.value = R.withTiming(to, config, (finished) => { settle(finished); });`)).toHaveLength(1);
      expect(audit(`import Animated from 'react-native-reanimated'; const style = Animated.useAnimatedStyle(() => ({ color: Animated.interpolateColor(offset.value, [0, 1], ['a', 'b']) }));`)).toEqual([]);
    });
  });
});

describe('every UI-thread callback in the entry controls and flow parts', () => {
  test('calls only worklets, Reanimated, Math and scheduleOnRN with plain arguments', () => {
    expect(workletNames.has('rowFade')).toBe(true);
    const problems = sources.flatMap(({ name, source }) => auditUiCallbacks(source, name, workletNames));
    expect(problems).toEqual([]);
  });
});
