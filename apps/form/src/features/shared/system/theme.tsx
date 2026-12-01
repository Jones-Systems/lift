// Theme for the system components: a text size (Standard or Large) resolved from a preference, the Basic or
// Advanced mode, and the density and type tables for that size. `FormThemeProvider` is mounted once by a shell
// (a later slice); `useFormTheme()` also works without it, using the defaults (Automatic text size, Basic mode)
// so a component or a gallery page never fails for a missing provider.
//
// Automatic follows the system text scale (the window's `fontScale`, the same reading as `useTextScale()`): Large
// from 1.57, with a Largest flag from 2.39. Only a change of that number re-renders a component; a window change
// that leaves it alone does not. The preference lives in memory; persistence is an injected adapter (none by
// default).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Dimensions, type TextStyle } from 'react-native';
import { useAccessibilityPrefs, usePrefs } from '../../../variants/a/theme';
import {
  density, maxMultiplierFor, pageLight, press, radius, systemColor, tabularRoles, tabularStyle, textSizeThreshold, typeRamp,
  type CardPress, type Density, type SystemColor, type SystemRadius, type SystemTypeRole, type TextSize,
} from './tokens';

export type TextSizePreference = 'automatic' | 'standard' | 'large';
export type FormMode = 'basic' | 'advanced';

export const textSizePreferences: readonly TextSizePreference[] = ['automatic', 'standard', 'large'];

export function isTextSizePreference(value: unknown): value is TextSizePreference {
  return value === 'automatic' || value === 'standard' || value === 'large';
}

export type ResolvedTextSize = Readonly<{ textSize: TextSize; largest: boolean }>;

/**
 * Standard or Large for a preference at a system text scale. An explicit choice wins over the scale. Automatic
 * means Large from 1.57. `largest` is a property of the system scale (from 2.39) and applies to Large only: a
 * person who chose Standard keeps the Standard layout at any scale.
 */
export function resolveTextSize(preference: TextSizePreference, fontScale: number): ResolvedTextSize {
  const scale = Number.isFinite(fontScale) ? fontScale : 1;
  const textSize: TextSize = preference === 'automatic' ? (scale >= textSizeThreshold.large ? 'large' : 'standard') : preference;
  return { textSize, largest: textSize === 'large' && scale >= textSizeThreshold.largest };
}

/**
 * Where the text size preference is kept between launches. Read once, when the provider mounts (a store handed in
 * later is used for writes only); written on every change. Either call may return a promise or any promise-like.
 */
export type TextSizeStore = Readonly<{
  read: () => TextSizePreference | null | undefined | PromiseLike<TextSizePreference | null | undefined>;
  write: (preference: TextSizePreference) => void | PromiseLike<void>;
}>;

export type FormTheme = Readonly<{
  mode: FormMode;
  /** True in Advanced mode: denser rows and the full detail. */
  advanced: boolean;
  preference: TextSizePreference;
  setPreference: (preference: TextSizePreference) => void;
  textSize: TextSize;
  large: boolean;
  /** System text scale at 2.39 or more with Large in force: charts become lists, the week strip a list. */
  largest: boolean;
  fontScale: number;
  density: Density;
  radius: SystemRadius;
  color: SystemColor;
  /** Text style per role at this size (family, size, line height, tracking, tabular digits where they apply). */
  type: Record<SystemTypeRole, TextStyle>;
  /** `maxFontSizeMultiplier` for a role at this size. */
  maxMultiplier: (role: SystemTypeRole) => number;
  reduceTransparency: boolean;
  increaseContrast: boolean;
  /** Page backdrop: false is flat paper, true adds the quiet key light (`PageBackdrop`). An open owner choice, off by default. */
  keyLight: boolean;
  /** How pressable cards and the workout strip move when pressed. An open owner choice, `scale` by default. */
  cardPress: CardPress;
}>;

const styleCache = new Map<TextSize, Record<SystemTypeRole, TextStyle>>();

/** Text styles for a size. The tables never change, so each size is built once. */
export function typeStylesFor(size: TextSize): Record<SystemTypeRole, TextStyle> {
  const cached = styleCache.get(size);
  if (cached) return cached;
  const built = Object.fromEntries((Object.keys(typeRamp[size]) as SystemTypeRole[]).map((role) => {
    const { fontFamily, fontSize, lineHeight, letterSpacing } = typeRamp[size][role];
    // fontWeight is deliberately omitted: each family alias is a static instance.
    const style: TextStyle = { fontFamily, fontSize, lineHeight, letterSpacing, ...(tabularRoles.includes(role) ? tabularStyle : null) };
    return [role, style];
  })) as Record<SystemTypeRole, TextStyle>;
  styleCache.set(size, built);
  return built;
}

type ThemeInputs = {
  mode: FormMode;
  preference: TextSizePreference;
  setPreference: (preference: TextSizePreference) => void;
  fontScale: number;
  reduceTransparency: boolean;
  increaseContrast: boolean;
  keyLight: boolean;
  cardPress: CardPress;
};

function buildTheme(input: ThemeInputs): FormTheme {
  const { textSize, largest } = resolveTextSize(input.preference, input.fontScale);
  return {
    mode: input.mode,
    advanced: input.mode === 'advanced',
    preference: input.preference,
    setPreference: input.setPreference,
    textSize,
    large: textSize === 'large',
    largest,
    fontScale: input.fontScale,
    density: density[textSize],
    radius: radius[textSize],
    color: systemColor,
    type: typeStylesFor(textSize),
    maxMultiplier: (role) => maxMultiplierFor(role, textSize),
    reduceTransparency: input.reduceTransparency,
    increaseContrast: input.increaseContrast,
    keyLight: input.keyLight,
    cardPress: input.cardPress,
  };
}

const ThemeContext = createContext<FormTheme | null>(null);
const noop = () => undefined;

function isThenable<T>(value: unknown): value is PromiseLike<T> {
  return typeof (value as { then?: unknown } | null | undefined)?.then === 'function';
}

/* The system text scale, as a number: a window change that leaves it alone bails out of the render. */
const readFontScale = () => Dimensions.get('window').fontScale;
const readNoScale = () => 1;
const subscribeFontScale = (onChange: () => void) => {
  const subscription = Dimensions.addEventListener('change', onChange);
  return () => subscription.remove();
};
const subscribeNothing = () => noop;

/** `active` false (a provider is in charge) subscribes to nothing. */
function useSystemFontScale(active: boolean): number {
  const read = active ? readFontScale : readNoScale;
  return useSyncExternalStore(active ? subscribeFontScale : subscribeNothing, read, read);
}

export type FormThemeProviderProps = {
  children?: ReactNode;
  /** The shell's Basic or Advanced mode (its `appMode`). Defaults to Basic. */
  mode?: FormMode;
  /** Where the text size preference starts. Defaults to Automatic. */
  initialPreference?: TextSizePreference;
  /** Persistence for the preference. Omit for none: the choice then lasts until the app restarts. */
  store?: TextSizeStore;
  /** Pins the system text scale (tests and the gallery). Omit in product code: it then follows the system. */
  fontScale?: number;
  /** Pin Reduce Transparency or Increase Contrast (tests and the gallery). Omit to follow the system. */
  reduceTransparency?: boolean;
  increaseContrast?: boolean;
  /** Page backdrop: flat paper (false) or with the quiet key light (true). Defaults to `pageLight.keyLight`, which is off. */
  keyLight?: boolean;
  /** How pressable cards move when pressed. Defaults to `press.card`, which is `scale`. */
  cardPress?: CardPress;
};

export function FormThemeProvider({
  children, mode = 'basic', initialPreference = 'automatic', store, fontScale, reduceTransparency, increaseContrast,
  keyLight = pageLight.keyLight, cardPress = press.card,
}: FormThemeProviderProps) {
  const systemScale = useSystemFontScale(fontScale === undefined);
  const prefs = useAccessibilityPrefs();
  const [preference, setPreferenceState] = useState<TextSizePreference>(initialPreference);
  // A stored value only seeds the preference; a choice made before it arrives is never overwritten.
  const chosen = useRef(false);
  const storeRef = useRef(store);
  storeRef.current = store;

  // Read once. A store handed in as a fresh object every render is not read again, and a choice made before an
  // asynchronous read returns is never overwritten.
  useEffect(() => {
    const current = storeRef.current;
    if (!current) return undefined;
    let active = true;
    const apply = (value: TextSizePreference | null | undefined) => {
      if (active && !chosen.current && isTextSizePreference(value)) setPreferenceState(value);
    };
    try {
      const stored = current.read();
      if (isThenable<TextSizePreference | null | undefined>(stored)) stored.then(apply, noop);
      else apply(stored);
    } catch {
      // An unreadable store behaves as no store.
    }
    return () => { active = false; };
  }, []);

  const setPreference = useCallback((next: TextSizePreference) => {
    if (!isTextSizePreference(next)) return;
    chosen.current = true;
    setPreferenceState(next);
    try {
      const written = storeRef.current?.write(next);
      // A rejected write is swallowed: the choice still holds for this launch.
      if (isThenable<void>(written)) written.then(undefined, noop);
    } catch {
      // The choice still holds for this launch.
    }
  }, []);

  const scale = fontScale ?? systemScale;
  const blur = reduceTransparency ?? prefs.reduceTransparency;
  const contrast = increaseContrast ?? prefs.increaseContrast;
  const value = useMemo(
    () => buildTheme({
      mode, preference, setPreference, fontScale: scale, reduceTransparency: blur, increaseContrast: contrast, keyLight, cardPress,
    }),
    [mode, preference, setPreference, scale, blur, contrast, keyLight, cardPress],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * The theme in force: text size, mode, density, type and colour roles. Without a provider it uses the defaults
 * and the accessibility preferences a parent already shares (one OS subscription lives in the provider). Under a
 * provider it subscribes to nothing; without one it follows the system text scale and re-renders only when that
 * number changes.
 */
export function useFormTheme(): FormTheme {
  const context = useContext(ThemeContext);
  const fontScale = useSystemFontScale(context === null);
  const prefs = usePrefs();
  return useMemo(
    () => context ?? buildTheme({
      mode: 'basic', preference: 'automatic', setPreference: noop, fontScale,
      reduceTransparency: prefs.reduceTransparency, increaseContrast: prefs.increaseContrast,
      keyLight: pageLight.keyLight, cardPress: press.card,
    }),
    [context, fontScale, prefs.reduceTransparency, prefs.increaseContrast],
  );
}
