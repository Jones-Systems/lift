import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { skins, textScale, type, type Look as Pair, type Skin, type Tone } from './theme.tokens';

type Look = { skin: Skin; textSize: 0 | 1 | 2; calm: boolean };
const Context = createContext<Look>({ skin: skins.paper.light, textSize: 0, calm: false });
export const LookProvider = Context.Provider;
export const useSkin = () => useContext(Context).skin;
/** True when the person or the device asks for less movement. */
export const useCalm = () => useContext(Context).calm;
export const useTextScale = () => textScale[useContext(Context).textSize];

/** Everything inside uses the light or the deep colours. */
export function Toned({ tone, children }: { tone: Tone; children: ReactNode }) {
  const look = useContext(Context);
  const skin: Skin = skins[look.skin.name as Pair][tone];
  const value = useMemo(() => ({ ...look, skin }), [look, skin]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Every word goes through here, so the text setting always works. */
export function Words({ as = 'body', color, soft, bold, center, lines, live, style, children }: {
  as?: keyof typeof type; color?: string; soft?: boolean; bold?: boolean; center?: boolean; lines?: number; live?: boolean;
  style?: StyleProp<TextStyle>; children: ReactNode;
}) {
  const skin = useSkin();
  const scale = useTextScale();
  const header = as === 'display' || as === 'title' || as === 'heading';
  const grow = header ? 1 + (scale - 1) * 0.6 : scale;
  return <Text accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
    numberOfLines={lines} style={[{
      color: color ?? (soft ? skin.soft : skin.ink),
      fontSize: type[as].size * grow, lineHeight: type[as].line * grow,
      fontFamily: header ? skin.display : bold ? skin.bold : as === 'label' ? skin.strong : skin.book,
      letterSpacing: header ? skin.displaySpace : 0,
      textAlign: center ? 'center' : undefined, flexShrink: 1,
    }, style]}>{children}</Text>;
}
