import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, render, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Dimensions } from 'react-native';
import {
  chrome, density, displayRoles, elevation, FormThemeProvider, maxMultiplierFor, pageLight, press, pressClassOf, pressScale, resolveTextSize,
  ring, systemColor, textSizeThreshold, typeCeiling, typeRamp, typeStylesFor, useFormTheme,
  type FormThemeProviderProps, type SystemTypeRole, type TextSize, type TextSizePreference, type TextSizeStore,
} from '../../src/features/shared/system';

// RN's Jest setup reports a system text scale of 2; each test pins what it needs.
const scaleTo = (fontScale: number) => {
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale }));
};
beforeEach(() => scaleTo(1));

const providerWith = (props: FormThemeProviderProps) => ({ children }: { children: ReactNode }) => (
  <FormThemeProvider {...props}>{children}</FormThemeProvider>
);
const roles = Object.keys(typeRamp.standard) as SystemTypeRole[];
const sizes: readonly TextSize[] = ['standard', 'large'];

/** WCAG contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const channel = (i: number) => {
      const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('resolveTextSize', () => {
  test('Automatic is Standard below 1.57 and Large from 1.57', () => {
    expect(textSizeThreshold).toEqual({ large: 1.57, largest: 2.39 });
    expect(resolveTextSize('automatic', 1)).toEqual({ textSize: 'standard', largest: false });
    expect(resolveTextSize('automatic', 1.569)).toEqual({ textSize: 'standard', largest: false });
    expect(resolveTextSize('automatic', 1.57)).toEqual({ textSize: 'large', largest: false });
    expect(resolveTextSize('automatic', 2.389)).toEqual({ textSize: 'large', largest: false });
  });

  test('the Largest sub-tier starts at 2.39 and only applies with Large in force', () => {
    expect(resolveTextSize('automatic', 2.39)).toEqual({ textSize: 'large', largest: true });
    expect(resolveTextSize('large', 3)).toEqual({ textSize: 'large', largest: true });
    expect(resolveTextSize('large', 1)).toEqual({ textSize: 'large', largest: false });
    expect(resolveTextSize('standard', 3)).toEqual({ textSize: 'standard', largest: false });
  });

  test('an explicit choice wins over the system scale, and a bad scale reads as 1', () => {
    expect(resolveTextSize('standard', 2).textSize).toBe('standard');
    expect(resolveTextSize('large', 1).textSize).toBe('large');
    expect(resolveTextSize('automatic', Number.NaN).textSize).toBe('standard');
    expect(resolveTextSize('automatic', Number.POSITIVE_INFINITY).textSize).toBe('standard');
  });
});

describe('FormThemeProvider', () => {
  test('Automatic follows the system text scale through the existing reading', async () => {
    scaleTo(1);
    const standard = await renderHook(() => useFormTheme(), { wrapper: providerWith({}) });
    expect(standard.result.current).toMatchObject({ preference: 'automatic', textSize: 'standard', large: false, largest: false });

    scaleTo(1.57);
    const large = await renderHook(() => useFormTheme(), { wrapper: providerWith({}) });
    expect(large.result.current).toMatchObject({ textSize: 'large', large: true, largest: false, fontScale: 1.57 });

    scaleTo(2.39);
    const largest = await renderHook(() => useFormTheme(), { wrapper: providerWith({}) });
    expect(largest.result.current).toMatchObject({ textSize: 'large', large: true, largest: true });
  });

  test('a pinned fontScale replaces the system reading', async () => {
    scaleTo(3);
    const { result } = await renderHook(() => useFormTheme(), { wrapper: providerWith({ fontScale: 1 }) });
    expect(result.current).toMatchObject({ fontScale: 1, textSize: 'standard', largest: false });
  });

  test('mode defaults to Basic and Advanced sets the flag without changing the size', async () => {
    const basic = await renderHook(() => useFormTheme(), { wrapper: providerWith({}) });
    expect(basic.result.current).toMatchObject({ mode: 'basic', advanced: false });
    const advanced = await renderHook(() => useFormTheme(), { wrapper: providerWith({ mode: 'advanced', initialPreference: 'large' }) });
    expect(advanced.result.current).toMatchObject({ mode: 'advanced', advanced: true, textSize: 'large' });
    expect(advanced.result.current.density).toBe(density.large);
  });

  test('each size brings its own density, radius, type styles and colour roles', async () => {
    const standard = await renderHook(() => useFormTheme(), { wrapper: providerWith({ initialPreference: 'standard' }) });
    const large = await renderHook(() => useFormTheme(), { wrapper: providerWith({ initialPreference: 'large' }) });
    expect(standard.result.current.density).toBe(density.standard);
    expect(large.result.current.density).toBe(density.large);
    expect(standard.result.current.type.body.fontSize).toBe(16);
    expect(large.result.current.type.body.fontSize).toBe(20);
    expect(standard.result.current.color).toBe(systemColor);
    expect(standard.result.current.maxMultiplier('wordmark')).toBe(1);
    expect(large.result.current.maxMultiplier('body')).toBe(maxMultiplierFor('body', 'large'));
  });

  test('without a provider the defaults apply and the setter does nothing', async () => {
    const { result } = await renderHook(() => useFormTheme());
    expect(result.current).toMatchObject({ mode: 'basic', preference: 'automatic', textSize: 'standard' });
    await act(() => result.current.setPreference('large'));
    expect(result.current.preference).toBe('automatic');
  });

  test('accessibility switches can be pinned and otherwise follow the system', async () => {
    const pinned = await renderHook(() => useFormTheme(), { wrapper: providerWith({ reduceTransparency: true, increaseContrast: true }) });
    expect(pinned.result.current).toMatchObject({ reduceTransparency: true, increaseContrast: true });
    const open = await renderHook(() => useFormTheme(), { wrapper: providerWith({}) });
    expect(open.result.current).toMatchObject({ reduceTransparency: false, increaseContrast: false });
  });
});

describe('theme re-renders', () => {
  const window = (width: number, fontScale: number) => ({
    window: { width, height: 874, scale: 3, fontScale },
    screen: { width, height: 874, scale: 3, fontScale },
  });
  const count = () => {
    const renders = { value: 0 };
    const Probe = () => { useFormTheme(); renders.value += 1; return null; };
    return { renders, Probe };
  };

  test('a window change that leaves the text scale alone re-renders nobody, with or without a provider', async () => {
    const { renders, Probe } = count();
    await render(<FormThemeProvider><Probe /></FormThemeProvider>);
    await render(<Probe />);
    const before = renders.value;
    await act(async () => { Dimensions.set(window(500, 1)); });
    await act(async () => { Dimensions.set(window(402, 1)); });
    expect(renders.value).toBe(before);
  });

  test('a change of text scale reaches a component with no provider, and a provider keeps its own pin', async () => {
    const free = await renderHook(() => useFormTheme());
    const pinned = await renderHook(() => useFormTheme(), { wrapper: providerWith({ fontScale: 1 }) });
    expect(free.result.current.textSize).toBe('standard');
    scaleTo(1.7);
    await act(async () => { Dimensions.set(window(402, 1.7)); });
    expect(free.result.current).toMatchObject({ textSize: 'large', fontScale: 1.7 });
    expect(pinned.result.current).toMatchObject({ textSize: 'standard', fontScale: 1 });
  });

  test('the key light is off and cards scale until a provider says otherwise', async () => {
    expect(pageLight.keyLight).toBe(false);
    expect(press.card).toBe('scale');
    const plain = await renderHook(() => useFormTheme(), { wrapper: providerWith({}) });
    expect(plain.result.current).toMatchObject({ keyLight: false, cardPress: 'scale' });
    const bare = await renderHook(() => useFormTheme());
    expect(bare.result.current).toMatchObject({ keyLight: false, cardPress: 'scale' });
    const chosen = await renderHook(() => useFormTheme(), { wrapper: providerWith({ keyLight: true, cardPress: 'settle' }) });
    expect(chosen.result.current).toMatchObject({ keyLight: true, cardPress: 'settle' });
  });
});

describe('text size preference', () => {
  test('is held in memory and changes the resolved size', async () => {
    const { result } = await renderHook(() => useFormTheme(), { wrapper: providerWith({ initialPreference: 'standard' }) });
    expect(result.current.textSize).toBe('standard');
    await act(() => result.current.setPreference('large'));
    expect(result.current).toMatchObject({ preference: 'large', textSize: 'large' });
    await act(() => result.current.setPreference('automatic'));
    expect(result.current).toMatchObject({ preference: 'automatic', textSize: 'standard' });
  });

  test('an unknown value is ignored', async () => {
    const { result } = await renderHook(() => useFormTheme(), { wrapper: providerWith({ initialPreference: 'standard' }) });
    await act(() => result.current.setPreference('huge' as unknown as TextSizePreference));
    expect(result.current.preference).toBe('standard');
  });

  test('persistence is an injected adapter: a synchronous value seeds it and every change is written', async () => {
    const write = jest.fn<TextSizeStore['write']>();
    const store: TextSizeStore = { read: () => 'large', write };
    const { result } = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store }) });
    expect(result.current).toMatchObject({ preference: 'large', textSize: 'large' });
    await act(() => result.current.setPreference('standard'));
    expect(write).toHaveBeenCalledWith('standard');
    expect(result.current.preference).toBe('standard');
  });

  test('an asynchronous value seeds it, but a choice made first is never overwritten', async () => {
    let resolveRead: (value: TextSizePreference) => void = () => undefined;
    const store: TextSizeStore = { read: () => new Promise<TextSizePreference>((resolve) => { resolveRead = resolve; }), write: () => undefined };
    const { result } = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store, initialPreference: 'automatic' }) });
    await act(() => result.current.setPreference('standard'));
    await act(async () => { resolveRead('large'); });
    expect(result.current.preference).toBe('standard');

    let later: (value: TextSizePreference) => void = () => undefined;
    const fresh: TextSizeStore = { read: () => new Promise<TextSizePreference>((resolve) => { later = resolve; }), write: () => undefined };
    const seeded = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store: fresh }) });
    await act(async () => { later('large'); });
    expect(seeded.result.current.preference).toBe('large');
  });

  test('a missing, invalid or failing store behaves as no store', async () => {
    const empty = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store: { read: () => null, write: () => undefined }, initialPreference: 'standard' }) });
    expect(empty.result.current.preference).toBe('standard');
    const invalid = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store: { read: () => 'huge' as TextSizePreference, write: () => undefined } }) });
    expect(invalid.result.current.preference).toBe('automatic');
    const failing: TextSizeStore = { read: () => { throw new Error('unreadable'); }, write: () => { throw new Error('read-only'); } };
    const broken = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store: failing }) });
    await act(() => broken.result.current.setPreference('large'));
    expect(broken.result.current.preference).toBe('large');
    const rejecting: TextSizeStore = { read: () => Promise.reject(new Error('gone')), write: () => Promise.reject(new Error('denied')) };
    const async = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store: rejecting }) });
    await act(async () => { async.result.current.setPreference('standard'); });
    expect(async.result.current.preference).toBe('standard');
  });
});

describe('preference store', () => {
  const thenable = <T,>(settle: (resolve: (value: T) => void, reject: (reason: unknown) => void) => void) => ({
    then: jest.fn((resolve?: (value: T) => void, reject?: (reason: unknown) => void) => {
      void Promise.resolve().then(() => settle(resolve ?? (() => undefined), reject ?? (() => undefined)));
    }),
  });

  test('is read once, however often the parent hands in a new object', async () => {
    const read = jest.fn<TextSizeStore['read']>(() => 'large');
    const write = jest.fn<TextSizeStore['write']>();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <FormThemeProvider store={{ read, write }}>{children}</FormThemeProvider>
    );
    const { result, rerender } = await renderHook(() => useFormTheme(), { wrapper });
    await rerender({});
    await rerender({});
    expect(read).toHaveBeenCalledTimes(1);
    expect(result.current.preference).toBe('large');
    await act(() => result.current.setPreference('standard'));
    expect(write).toHaveBeenCalledWith('standard');
    await rerender({});
    expect(result.current.preference).toBe('standard');
  });

  test('a read that returns a promise-like that is not a native Promise still seeds the preference', async () => {
    const pending = thenable<TextSizePreference>((resolve) => resolve('large'));
    const store: TextSizeStore = { read: () => pending as unknown as Promise<TextSizePreference>, write: () => undefined };
    const { result } = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store }) });
    await act(async () => { await Promise.resolve(); });
    expect(pending.then).toHaveBeenCalled();
    expect(result.current.preference).toBe('large');
  });

  test('a rejected write is handled, native Promise or not, and the choice holds for this launch', async () => {
    const failure = thenable<void>((_resolve, reject) => reject(new Error('denied')));
    const store: TextSizeStore = { read: () => null, write: () => failure as unknown as Promise<void> };
    const { result } = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store }) });
    await act(async () => { result.current.setPreference('large'); await Promise.resolve(); });
    expect(failure.then).toHaveBeenCalledWith(undefined, expect.any(Function));
    expect(result.current.preference).toBe('large');

    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    const rejecting: TextSizeStore = { read: () => null, write: () => Promise.reject(new Error('read-only')) };
    const native = await renderHook(() => useFormTheme(), { wrapper: providerWith({ store: rejecting }) });
    await act(async () => { native.result.current.setPreference('standard'); await new Promise((resolve) => setTimeout(resolve, 0)); });
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    expect(native.result.current.preference).toBe('standard');
  });
});

describe('density', () => {
  test('capsule pill is 56 at Standard and 64 at Large; targets are 44 and 56', () => {
    expect(density.standard).toMatchObject({ pillHeight: 56, hitMin: 44, controlHeight: 44 });
    expect(density.large).toMatchObject({ pillHeight: 64, hitMin: 56, controlHeight: 56 });
  });

  test('every touch size is at least the hit minimum for its size', () => {
    for (const size of sizes) {
      const d = density[size];
      for (const value of [d.pillHeight, d.controlHeight, d.stepper, d.avatar, d.navHeight, d.fieldHeight]) {
        expect(value).toBeGreaterThanOrEqual(d.hitMin);
      }
      expect(d.rowMin).toBeGreaterThanOrEqual(d.hitMin);
      expect(d.rowMinAdvanced).toBeGreaterThanOrEqual(d.hitMin);
      expect(d.tabBarHeight - 8).toBeGreaterThanOrEqual(d.hitMin);
      expect(d.chipHeight).toBeLessThanOrEqual(d.hitMin);
    }
  });

  test('Large grows gaps, rows and bars, and Advanced rows stay denser than Basic', () => {
    for (const key of ['gutter', 'sectionGap', 'stackGap', 'targetGap', 'cardPadding', 'rowMin', 'tabBarHeight', 'workoutStripHeight'] as const) {
      expect(density.large[key]).toBeGreaterThan(density.standard[key]);
    }
    for (const size of sizes) expect(density[size].rowMinAdvanced).toBeLessThan(density[size].rowMin);
  });
});

describe('type ramp', () => {
  test('both sizes define every role, and Large is never smaller than Standard', () => {
    expect(Object.keys(typeRamp.large).sort()).toEqual(Object.keys(typeRamp.standard).sort());
    for (const role of roles) {
      expect(typeRamp.large[role].fontSize).toBeGreaterThanOrEqual(typeRamp.standard[role].fontSize);
      expect(typeRamp.large[role].lineHeight).toBeGreaterThan(typeRamp.large[role].fontSize);
    }
  });

  test('the named sizes are the specified ones', () => {
    expect(typeRamp.standard.wordmark).toMatchObject({ fontSize: 24, lineHeight: 29, letterSpacing: -0.2 });
    expect(typeRamp.large.wordmark).toMatchObject({ fontSize: 26, lineHeight: 31, letterSpacing: -0.2 });
    expect(typeRamp.standard.body.fontSize).toBe(16);
    expect(typeRamp.large.body.fontSize).toBe(20);
    expect(typeRamp.standard.tab.fontSize).toBe(11);
    expect(typeRamp.large.tab.fontSize).toBe(13);
  });

  test('digits that must line up are tabular and use the display face', () => {
    for (const size of sizes) {
      const styles = typeStylesFor(size);
      for (const role of ['stat', 'value', 'numeral'] as const) {
        expect(styles[role].fontVariant).toEqual(['tabular-nums']);
        expect(styles[role].fontFamily).toBe(typeRamp[size][role].fontFamily);
      }
      expect(styles.body.fontVariant).toBeUndefined();
      expect(styles.body).not.toHaveProperty('fontWeight');
    }
    expect(typeStylesFor('standard')).toBe(typeStylesFor('standard'));
  });

  test('growth caps: wordmark and tabs never grow, display roles stop at 1.5x, the rest reach a 32 pt ceiling', () => {
    expect(typeCeiling).toBe(32);
    for (const size of sizes) {
      expect(maxMultiplierFor('wordmark', size)).toBe(1);
      expect(maxMultiplierFor('tab', size)).toBe(1);
      for (const role of displayRoles) expect(maxMultiplierFor(role, size)).toBe(1.5);
      for (const role of roles) {
        if (role === 'wordmark' || role === 'tab' || displayRoles.includes(role)) continue;
        const base = typeRamp[size][role].fontSize;
        const grown = base * maxMultiplierFor(role, size);
        // A role that already starts above the ceiling (Large `value`) simply does not grow.
        expect(grown).toBeLessThanOrEqual(Math.max(typeCeiling, base) + 0.2);
        expect(maxMultiplierFor(role, size)).toBeGreaterThanOrEqual(1);
        if (base >= typeCeiling) expect(maxMultiplierFor(role, size)).toBe(1);
      }
    }
  });
});

describe('colour roles', () => {
  test('are flat colours: no gradient anywhere', () => {
    for (const value of Object.values(systemColor)) expect(value).not.toMatch(/gradient/i);
    for (const value of [...Object.values(elevation), ring.focus, chrome.tabBarShadow, chrome.slipEdge]) expect(value).not.toMatch(/gradient/i);
  });

  test('text pairs meet contrast on their own surface', () => {
    const c = systemColor;
    expect(contrast(c.ink, c.canvas)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.ink, c.surface)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.secondary, c.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.secondary, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.onAction, c.action)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.onAction, c.actionPressed)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.action, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.action, c.selection)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.success, c.successSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.warning, c.warningSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.error, c.errorSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', c.errorPressed)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.disabledText, c.disabledSurface)).toBeGreaterThanOrEqual(3);
  });

  test('a control outline meets the 3:1 non-text contrast on paper and white', () => {
    expect(contrast(systemColor.controlBorder, systemColor.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(systemColor.controlBorder, systemColor.canvas)).toBeGreaterThanOrEqual(3);
  });
});

describe('elevation, ring and press tokens', () => {
  test('elevation steps are ink-tinted shadows, e0 to e3, each a distinct string', () => {
    const steps = [elevation.e0, elevation.e1, elevation.e2, elevation.e3];
    expect(new Set(steps).size).toBe(4);
    for (const step of steps) expect(typeof step).toBe('string');
    expect(elevation.action).toMatch(/rgba\(8, 79, 66/);
  });

  test('the focus ring is a page-coloured gap and an ink ring', () => {
    expect(ring.focus).toContain(systemColor.canvas);
    expect(ring.focus).toContain(systemColor.ink);
  });

  test('press motion: 90 ms in, scale 0.97 for buttons and 0.98 for cards, rows never scale', () => {
    expect(press.inMs).toBe(90);
    expect(press.release).toBe('snappy');
    expect(press.scale).toEqual({ button: 0.97, card: 0.98, row: 1 });
    expect(pressScale('button', false)).toBe(0.97);
    expect(pressScale('card', false)).toBe(0.98);
    expect(pressScale('row', false)).toBe(1);
  });

  test('under Reduce Motion nothing scales', () => {
    for (const kind of ['button', 'card', 'row'] as const) expect(pressScale(kind, true)).toBe(1);
  });

  test('the card press is an owner choice that stays switchable: scale until decided, settle sinks 1 pt with no scale', () => {
    expect(press.card).toBe('scale');
    expect(press.settleOffset).toBe(1);
    expect(pressScale('card', false, 'scale')).toBe(0.98);
    expect(pressScale('card', false, 'settle')).toBe(1);
    expect(pressScale('button', false, 'settle')).toBe(0.97);
  });

  test('press classes: buttons and cards are B, repeated controls are A', () => {
    expect(pressClassOf).toEqual({ button: 'B', card: 'B', row: 'A' });
  });
});
