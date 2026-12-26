// The look: words, light and stillness chosen on the first two screens and carried through everything after them.
// The page follows whichever is larger, the size someone picked here or their phone's own text setting.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Text, useWindowDimensions, type TextProps, type TextStyle } from 'react-native';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { clearDisc, face, lights, measure, typeBase, typeLeading, typeMax, typeSize, type LightId, type LightPalette, type PageTone, type SizeStep, type TextRole } from './tokens';

export type LookChoice = Readonly<{ size: SizeStep; light: LightId; moving: boolean }>;

export type Look = LookChoice & Readonly<{
  c: LightPalette;
  /** Font size in points for a role, after the person's choice and the phone's setting. */
  px: (role: TextRole) => number;
  type: (role: TextRole) => TextStyle;
  /** True when words are big enough that things should stack in one column. */
  roomy: boolean;
  /** True on narrow or short phones. */
  small: boolean;
  /** Text zoom relative to the standard step, for sizing tiles and icons that sit beside words. */
  zoom: number;
  width: number;
  height: number;
  /** True when pictures and page changes must hold still (chosen here or by the phone). */
  still: boolean;
  disc: (tone: PageTone, next: PageTone) => string;
}>;

const LookContext = createContext<Look | null>(null);

export function resolveLook(choice: LookChoice, env: { width: number; height: number; systemScale: number; reduceMotion: boolean }): Look {
  const c = lights[choice.light];
  const width = Math.min(env.width, measure.maxWidth);
  const px = (role: TextRole) => {
    const picked = typeSize[role][choice.size];
    const system = typeBase[role] * env.systemScale;
    const cap = role === 'title' ? Math.min(typeMax.title, width / 7.6) : typeMax[role];
    return Math.round(Math.min(cap, Math.max(picked, system)));
  };
  const body = px('body');
  return {
    ...choice, c, px, width, height: env.height,
    type: (role) => ({
      fontFamily: role === 'title' ? face.title : role === 'number' ? face.number : role === 'strong' ? face.strong : face.body,
      fontSize: px(role), lineHeight: Math.round(px(role) * typeLeading[role]),
      letterSpacing: role === 'title' ? px(role) * -0.018 : role === 'number' ? px(role) * -0.03 : 0,
    }),
    roomy: body >= 24, small: env.width < 370 || env.height < 700, zoom: body / typeSize.body[0],
    still: env.reduceMotion || !choice.moving,
    disc: (_tone, next) => (choice.light === 'clear' ? clearDisc[next] : c.page[next]),
  };
}

export function LookProvider({ choice, children }: { choice: LookChoice; children: ReactNode }) {
  const { width, height, fontScale } = useWindowDimensions();
  const preview = usePreviewTextScale();
  const reduceMotion = useReduceMotion();
  // App.tsx shows the web build in a phone-sized frame; measure that frame, not the browser window.
  const look = useMemo(() => resolveLook(choice, { width: Math.min(width, 402), height: Math.min(height, 874), systemScale: preview ?? fontScale ?? 1, reduceMotion }),
    [choice, width, height, preview, fontScale, reduceMotion]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

/** A small piece of the page drawn in a light, or a stillness, of its own, for choosing between them. */
export function LookIn({ light: own, still, children }: { light?: LightId; still?: boolean; children: ReactNode }) {
  const outer = useLook();
  const light = own ?? outer.light;
  const look = useMemo<Look>(() => ({ ...outer, still: still ?? outer.still, light, c: lights[light], disc: (_tone, next) => (light === 'clear' ? clearDisc[next] : lights[light].page[next]) }), [light, outer, still]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook needs a LookProvider');
  return look;
}

/** All words go through here, so one choice resizes every one of them. */
export function Say({ role = 'body', color, align, style, ...props }: Omit<TextProps, 'role'> & { role?: TextRole; color?: string; align?: 'center' | 'left' }) {
  const look = useLook();
  return <Text allowFontScaling={false} {...props} style={[look.type(role), { color: color ?? look.c.ink }, align ? { textAlign: align } : null, style]} />;
}
