// The look: the word size and the light, chosen on the first two pages and followed by everything after them. The page
// takes whichever is larger, the size someone picked here or their phone's own text setting.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Text, useWindowDimensions, type TextProps, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale } from '../../variants/a/theme';
import { useReduceMotion } from '../shared/motionProvider';
import { face, lights, M, typeBase, typeLeading, typeMax, typeSize, type LightId, type LightPalette, type SizeStep, type TextRole } from './tokens';

export type LookChoice = Readonly<{ size: SizeStep; light: LightId; moving: boolean }>;
export type Look = LookChoice & Readonly<{
  c: LightPalette;
  px: (role: TextRole) => number;
  type: (role: TextRole) => TextStyle;
  /** True when words are big enough that things should stack in one column. */
  roomy: boolean;
  /** True on narrow or short phones. */
  small: boolean;
  width: number;
  height: number;
  /** True when pictures must hold still (chosen here or by the phone). */
  still: boolean;
}>;

const LookContext = createContext<Look | null>(null);

export function resolveLook(choice: LookChoice, env: { width: number; height: number; systemScale: number; reduceMotion: boolean }): Look {
  const c = lights[choice.light];
  const width = Math.min(env.width, M.maxWidth);
  const px = (role: TextRole) => {
    const cap = role === 'title' ? Math.min(typeMax.title, width / M.titleFit) : typeMax[role];
    return Math.round(Math.min(cap, Math.max(typeSize[role][choice.size], typeBase[role] * env.systemScale)));
  };
  return {
    ...choice, c, px, width, height: env.height,
    type: (role) => ({
      fontFamily: role === 'title' || role === 'head' ? face.title : role === 'number' ? face.number : role === 'strong' ? face.strong : face.body,
      fontSize: px(role), lineHeight: Math.round(px(role) * typeLeading[role]), letterSpacing: role === 'title' || role === 'number' ? px(role) * -0.015 : 0,
    }),
    roomy: px('body') >= 23, small: env.width < 390 || env.height < 700, still: env.reduceMotion || !choice.moving,
  };
}


export function LookProvider({ choice, children }: { choice: LookChoice; children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const { fontScale } = useTextScale();
  const reduceMotion = useReduceMotion();
  // App.tsx shows the web build in a phone-sized frame; measure that frame, not the browser window.
  const look = useMemo(() => resolveLook(choice, { width: Math.min(width, M.frameWidth), height: Math.min(height, M.frameHeight), systemScale: fontScale, reduceMotion }), [choice, width, height, fontScale, reduceMotion]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

/** Room for the phone's own bars: what the app gives, or the phone's. */
const InsetsContext = createContext<{ top: number; bottom: number } | undefined>(undefined);
export const InsetsProvider = InsetsContext.Provider;
export function useInsets(): { top: number; bottom: number } { const phone = useSafeAreaInsets(); return useContext(InsetsContext) ?? phone; }

/** A small piece of the page shown in a light of its own, for choosing between them. */
export function LookIn({ light, children }: { light: LightId; children: ReactNode }) {
  const outer = useLook();
  const look = useMemo<Look>(() => ({ ...outer, light, c: lights[light] }), [light, outer]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook needs a LookProvider');
  return look;
}

/** All words go through here, so one choice resizes every one of them. */
export function Say({ role = 'body', color, soft, align, style, ...props }: Omit<TextProps, 'role'> & { role?: TextRole; color?: string; soft?: boolean; align?: 'center' | 'left' }) {
  const look = useLook();
  return <Text allowFontScaling={false} {...props} style={[look.type(role), { color: color ?? (soft ? look.c.soft : look.c.ink) }, align ? { textAlign: align } : null, style]} />;
}
