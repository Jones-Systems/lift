// Open Mat (A) theme: typed access to the generated tokens plus the few derived values
// the package defines as formulas (text-scale caps, ordinal column, motion easing).
import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';
import { Easing } from 'react-native-reanimated';
import { t as tokens, variantTheme } from '../../features/shared/tokens';

export const t = tokens;
export const L = tokens.layout;
export const IS_WEB = Platform.OS === 'web';

export type TypeRole = keyof typeof tokens.type;
export type ColorRole = Exclude<keyof typeof tokens.color, 'art' | 'chrome'>;

/** Bricolage roles carry the display cap (accessibility.displayMaxMultiplier) at large text. */
export const DISPLAY_ROLES: readonly TypeRole[] = ['display', 'pageTitle', 'sectionTitle', 'exerciseTitle', 'stat'];
/** Roles whose digits must align (tabular figures). */
const TABULAR_ROLES: readonly TypeRole[] = ['stat', 'value'];
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

function textStyle(role: TypeRole): TextStyle {
  const spec = tokens.type[role];
  const variant = variantTheme?.type[role];
  return {
    fontFamily: spec.fontFamily,
    fontSize: spec.fontSize,
    lineHeight: spec.lineHeight,
    letterSpacing: spec.letterSpacing,
    ...(variant && {
      fontWeight: String(variant.fontWeight) as TextStyle['fontWeight'],
      ...(variant.uppercase && { textTransform: 'uppercase' as const }),
      ...(variant.italic && { fontStyle: 'italic' as const }),
    }),
    ...(TABULAR_ROLES.includes(role) ? tabular : null),
  };
}

export const typeStyles = Object.fromEntries(
  (Object.keys(tokens.type) as TypeRole[]).map((role) => [role, textStyle(role)]),
) as Record<TypeRole, TextStyle>;

/** maxFontSizeMultiplier per role: display roles cap at 1.5, tab labels never grow (system large-content viewer). */
export function maxMultiplier(role: TypeRole): number | undefined {
  if (role === 'tab') return tokens.accessibility.referenceTextScale;
  return DISPLAY_ROLES.includes(role) ? tokens.accessibility.displayMaxMultiplier : undefined;
}

export const easeOut = Easing.bezier(...tokens.motion.easeOut);

const TextScaleOverrideContext = createContext<number | null>(null);

/**
 * Gallery and tests only: renders the subtree as if the system text scale were `fontScale`. Product code never
 * mounts it. The innermost override wins, and `null` hands the subtree back to the system text scale. On web
 * RN-web never scales text, so this is the only way a gallery can show a large text size; `Txt` and `StepTitle`
 * read it through `useTypeStyle`, and anything that sets a raw `typeStyles` value itself does not follow it.
 */
export function TextScaleOverride({ fontScale, children }: { fontScale: number | null; children: ReactNode }) {
  return createElement(TextScaleOverrideContext.Provider, { value: fontScale }, children);
}

/**
 * Large-text layout (DESIGN "At text scale 2.0"): fields stack, chips move under the label,
 * metadata stacks, Plan uses a day list, Today uses the week link, Workout art is hidden.
 * Switches when the system text scale reaches accessibility.largeTextScale (see DGR A-RN-03).
 * A `TextScaleOverride` above this component replaces the system value.
 */
export function useTextScale() {
  const window = useWindowDimensions();
  const override = useContext(TextScaleOverrideContext);
  const fontScale = override ?? window.fontScale;
  const large = fontScale >= tokens.accessibility.largeTextScale;
  /** Effective multiplier for a role, mirroring RN's maxFontSizeMultiplier cap. */
  const scaleFor = (role: TypeRole) => {
    const cap = maxMultiplier(role);
    return cap ? Math.min(fontScale, cap) : fontScale;
  };
  return { fontScale, large, scaleFor };
}

export type TypeStyleResult = { style: TextStyle; noNativeScaling: boolean };

/** Without an override every role answers with the same object for the life of the app: no allocation, no churn. */
const plainTypeStyles = Object.fromEntries(
  (Object.keys(typeStyles) as TypeRole[]).map((role) => [role, Object.freeze({ style: typeStyles[role], noNativeScaling: false })]),
) as Record<TypeRole, TypeStyleResult>;

/**
 * The text style for a role. With no `TextScaleOverride` it is exactly `typeStyles[role]` (the same object), and
 * native Dynamic Type applies as always. Under an override, `fontSize` and `lineHeight` are multiplied by the same
 * capped scale `useTextScale().scaleFor(role)` reports, and native scaling is switched off so a device's own text
 * size cannot scale it a second time.
 */
export function useTypeStyle(role: TypeRole): TypeStyleResult {
  const override = useContext(TextScaleOverrideContext);
  return useMemo(() => {
    if (override === null) return plainTypeStyles[role];
    const cap = maxMultiplier(role);
    const scale = cap ? Math.min(override, cap) : override;
    const base = typeStyles[role];
    return {
      style: { ...base, fontSize: (base.fontSize ?? 0) * scale, lineHeight: (base.lineHeight ?? 0) * scale },
      noNativeScaling: true,
    };
  }, [override, role]);
}

const SYSTEM_SCALED = Object.freeze({});
const GALLERY_SCALED = Object.freeze({ allowFontScaling: false as const });

/**
 * The type for a TextInput set in a role, so a typed value follows a gallery's text size the way every `Txt` does:
 * `style` is the role's style and `scaling` the props that go with it. With no `TextScaleOverride` these are
 * `typeStyles[role]` itself and no props at all, and the system's own text size applies as always.
 */
export function useInputType(role: TypeRole): { style: TextStyle; scaling: { allowFontScaling?: false } } {
  const { style, noNativeScaling } = useTypeStyle(role);
  return { style, scaling: noNativeScaling ? GALLERY_SCALED : SYSTEM_SCALED };
}

export type Prefs = { reduceMotion: boolean; reduceTransparency: boolean; increaseContrast: boolean };

/** Reduce Motion, Reduce Transparency and Increase Contrast (iOS darker system colors), read from the OS and kept live. */
export function useAccessibilityPrefs(): Prefs {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [reduceTransparency, setReduceTransparency] = useState(false);
  const [increaseContrast, setIncreaseContrast] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduceMotion(value); });
    const subscriptions = [AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)];
    if (Platform.OS === 'ios') {
      void AccessibilityInfo.isReduceTransparencyEnabled().then((value) => { if (active) setReduceTransparency(value); });
      void AccessibilityInfo.isDarkerSystemColorsEnabled().then((value) => { if (active) setIncreaseContrast(value); });
      subscriptions.push(AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency));
      subscriptions.push(AccessibilityInfo.addEventListener('darkerSystemColorsChanged', setIncreaseContrast));
    }
    return () => {
      active = false;
      for (const subscription of subscriptions) subscription.remove();
    };
  }, []);
  return useMemo(() => ({ reduceMotion, reduceTransparency, increaseContrast }), [reduceMotion, reduceTransparency, increaseContrast]);
}

export const PrefsContext = createContext<Prefs>({ reduceMotion: false, reduceTransparency: false, increaseContrast: false });
export const usePrefs = () => useContext(PrefsContext);

const CONTRAST_OUTLINE: ViewStyle = { borderColor: tokens.color.ink, borderWidth: tokens.accessibility.contrastIncreasedBorderWeight };

/** Increased Contrast: essential outlines switch from controlBorder to ink at contrastIncreasedBorderWeight. */
export function useEssentialOutline(): ViewStyle | null {
  return usePrefs().increaseContrast ? CONTRAST_OUTLINE : null;
}

/** Resolves a generated-art token path such as "art.mat" or "controlBorder" to its color. */
export function colorAt(path: string): string {
  let node: unknown = tokens.color;
  for (const part of path.split('.')) node = (node as Record<string, unknown>)[part];
  return typeof node === 'string' ? node : tokens.color.ink;
}

/** Resolves a generated token path such as "opacity.chromeTrack". */
export function numberAt(path: string): number {
  let node: unknown = tokens;
  for (const part of path.split('.')) node = (node as Record<string, unknown>)[part];
  return typeof node === 'number' ? node : tokens.opacity.visible;
}
