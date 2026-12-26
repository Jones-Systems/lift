import React, { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Linking, Platform, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Route } from '../contract';
import { useNav } from '../nav';
import { Icon } from '../paper/Icon';
import { native } from '../paper/motion';
import { p } from '../paper/paper.tokens';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { k, sheets, titles, daisy } from './learn.tokens';

/** A headline with its real level, so the page reads as a page to a screen reader and a browser. */
export function Title({ level, size, color, style, children }: { level: 1 | 2 | 3; size: keyof typeof titles; color?: string; style?: StyleProp<TextStyle>; children: ReactNode }) {
  const skin = useSkin();
  const grow = 1 + (useTextScale() - 1) * 0.6;
  return <Text accessibilityRole="header" aria-level={level} style={[{ color: color ?? skin.ink, fontFamily: skin.display, letterSpacing: skin.displaySpace,
    fontSize: titles[size].size * grow, lineHeight: titles[size].line * grow }, style]}>{children}</Text>;
}

/** Where a page of this design lives in a browser, keeping the colours and settings of the current one. */
function address(route: Route) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  const query = new URLSearchParams(window.location.search);
  query.set('screen', route.screen);
  if (route.id) query.set('id', route.id); else query.delete('id');
  query.delete('note');
  return '?' + query.toString();
}
type LinkProps = { label: string; style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string; hint?: string };
/** Something that takes you to a page. In a browser it is a true link: it can be opened in a new tab. */
export function PaperLink({ to, before, current, label, hint, style, children, testID }: LinkProps & { to: Route; /** Runs just before leaving. */ before?(): void; current?: boolean }) {
  const nav = useNav();
  const calm = useCalm();
  const press = useRef(new Animated.Value(0)).current;
  const move = (toValue: number) => {
    if (!calm) Animated.spring(press, { toValue, stiffness: 420, damping: toValue ? 30 : 13, mass: 0.7, useNativeDriver: native, isInteraction: false }).start();
  };
  const web = Platform.OS === 'web' ? { href: address(to), 'aria-current': current ? 'page' : undefined } : {};
  return <Pressable {...web as object} accessibilityRole="link" accessibilityLabel={label} accessibilityHint={hint} testID={testID} style={style}
    onPressIn={() => move(1)} onPressOut={() => move(0)}
    onPress={event => {
      const mouse = event?.nativeEvent as unknown as { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean } | undefined;
      if (mouse?.metaKey || mouse?.ctrlKey || mouse?.shiftKey) return;
      event?.preventDefault?.();
      before?.();
      nav.go(to);
    }}>
    <Animated.View style={[p.tapInner, { transform: [
      { scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) },
      { rotate: press.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-0.8deg'] }) }] }]}>{children}</Animated.View>
  </Pressable>;
}
/** A page on someone else's site. */
export function SourceLink({ url, title, about, ink }: { url: string; title: string; about?: string; ink?: string }) {
  const nav = useNav();
  const skin = useSkin();
  const color = ink ?? skin.action;
  const web = Platform.OS === 'web' ? { href: url, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : {};
  return <Pressable {...web as object} accessibilityRole="link" accessibilityLabel={`${title}${about ? ', ' + about : ''}. Opens another site`}
    onPress={Platform.OS === 'web' ? undefined : () => void Linking.openURL(url).catch(() => nav.say('That page couldn’t open. Check your connection and try again.'))}>
    <View style={k.source}>
      <View style={k.sourceIcon}><Icon name="link" color={color} size={20} /></View>
      <View style={k.shrink}><Words as="label" color={color} style={k.underline}>{title}</Words>{about && <Words as="small" color={ink} soft={!ink}>{about}</Words>}</View>
    </View>
  </Pressable>;
}

/** Sheets that stretch to hold words. Drawn on a 400 x 100 table, so the cut edges stay long and easy. */
export function Sheet({ shape, color, style }: { shape: keyof typeof sheets; color: string; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[k.fill, style]}>
    <Svg width="100%" height="100%" viewBox="0 0 400 100" preserveAspectRatio="none"><Path d={sheets[shape]} fill={color} /></Svg>
  </View>;
}

/** The small flower that marks something read. */
export function Daisy({ size, petals, middle, tick }: { size: number; petals: string; middle: string; tick?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 48 48">
    <Path d={daisy.petals} fill={petals} /><Path d={daisy.middle} fill={middle} />
    {tick && <Path d={daisy.tick} stroke={tick} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
  </Svg>;
}

/** A leaf that grows from its stem when `grown` turns true. */
export function Leaf({ grown, up, color, bud, from = grown }: { grown: boolean; up: boolean; color: string; bud: string; /** What it looks like on arrival, before any growing. */ from?: boolean }) {
  const calm = useCalm();
  const grow = useRef(new Animated.Value(from ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { grow.setValue(grown ? 1 : 0); return; }
    const move = Animated.spring(grow, { toValue: grown ? 1 : 0, stiffness: 130, damping: 9, mass: 0.8, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [grown, calm, grow]);
  return <View style={k.leaf}>
    <View style={k.fill}><Svg width="100%" height="100%" viewBox="0 0 24 40"><Path d="M12 20h.01" stroke={bud} strokeWidth={7} strokeLinecap="round" /></Svg></View>
    <Animated.View style={[k.fill, { transform: [{ rotate: grow.interpolate({ inputRange: [0, 1], outputRange: [up ? '60deg' : '-60deg', '0deg'] }) }, { scale: grow }] }]}>
      <Svg width="100%" height="100%" viewBox="0 0 24 40"><Path d={up ? daisy.leafUp : daisy.leafDown} fill={color} /></Svg>
    </Animated.View>
  </View>;
}
/** One leaf for every section read. */
export function Vine({ count, read, stem, leaf, bud }: { count: number; read: number; stem: string; leaf: string; bud: string }) {
  const first = useRef(read).current;
  return <View style={k.vine}>
    <View style={k.fill}><Svg width="100%" height="100%" viewBox="0 0 200 40" preserveAspectRatio="none"><Path d="M2 24C26 14 44 24 68 20S112 14 134 21S176 25 198 18" stroke={stem} strokeWidth={3} fill="none" strokeLinecap="round" /></Svg></View>
    {Array.from({ length: count }, (_, i) => <Leaf key={i} up={i % 2 === 0} grown={i < read} from={i < first} color={leaf} bud={bud} />)}
  </View>;
}
