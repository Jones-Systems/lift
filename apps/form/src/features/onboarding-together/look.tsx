// The look context (standard or easier to see), text scaling, and the one Text component of this design.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Text, useWindowDimensions, type TextProps, type TextStyle } from 'react-native';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewReducedMotion, usePreviewTextScale } from '../shared/previewEnvironment';
import { displayCap, displayRoles, easyScale, geo, looks, type, type LookColors, type LookName, type TypeName } from './tokens';

export type Look = Readonly<{
  name: LookName;
  easy: boolean;
  c: LookColors;
  /** True when motion must be a short fade only. */
  still: boolean;
  /** Large text (system or gallery): rows stack and the picture gives up height. */
  large: boolean;
  /** Multiplier applied by this design; the system's own scaling is on top unless the gallery forces it. */
  scale: (role: TypeName) => number;
  width: number;
  height: number;
  short: boolean;
  narrow: boolean;
}>;

const LookContext = createContext<Look | null>(null);

export function LookProvider({ name, children }: { name: LookName; children: ReactNode }) {
  const { width: windowWidth, height, fontScale } = useWindowDimensions();
  const forced = usePreviewTextScale();
  const system = useReduceMotion();
  const preview = usePreviewReducedMotion();
  // The web build frames the app at phone width inside a wider window.
  const width = Math.min(windowWidth, geo.maxWidth);
  const value = useMemo<Look>(() => {
    const easy = name === 'easy';
    return {
      name, easy, c: looks[name], still: system || preview, large: (forced ?? fontScale) >= 1.35,
      scale: (role) => (easy ? easyScale : 1) * (forced === null ? 1 : displayRoles.includes(role) ? Math.min(forced, displayCap) : forced),
      width, height, short: height < geo.shortBelow, narrow: width < geo.narrowBelow,
    };
  }, [name, system, preview, forced, fontScale, width, height]);
  return <LookContext.Provider value={value}>{children}</LookContext.Provider>;
}

export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook needs a LookProvider');
  return look;
}

export type TxtProps = Omit<TextProps, 'role'> & { t?: TypeName; tone?: keyof LookColors; center?: boolean };

export function Txt({ t = 'body', tone = 'ink', center, style, ...rest }: TxtProps) {
  const { c, scale } = useLook();
  const forced = usePreviewTextScale();
  const spec = type[t];
  const k = scale(t);
  const base: TextStyle = {
    fontFamily: spec.fontFamily, fontSize: spec.fontSize * k, lineHeight: spec.lineHeight * k, letterSpacing: spec.letterSpacing,
    color: c[tone], textAlign: center ? 'center' : undefined,
  };
  return (
    <Text allowFontScaling={forced === null} maxFontSizeMultiplier={displayRoles.includes(t) ? displayCap : undefined} {...rest} style={[base, style]} />
  );
}
