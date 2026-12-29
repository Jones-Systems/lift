import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Linking, Platform, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { Route } from '../contract';
import { useNav } from '../nav';
import { Icon } from '../paper/Icon';
import { glide, native, Tick } from '../paper/motion';
import { p } from '../paper/paper.tokens';
import { useSeen } from '../paper/seen';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { k, passages, titles, travelAlong } from './learn.tokens';

/** A headline with its real level, so the page reads as a page to a screen reader and a browser. */
export function Title({ level, size, color, style, children }: { level: 1 | 2 | 3; size: keyof typeof titles; color?: string; style?: StyleProp<TextStyle>; children: ReactNode }) {
  const skin = useSkin();
  const grow = 1 + (useTextScale() - 1) * 0.6;
  return <Text accessibilityRole="header" aria-level={level} style={[{ color: color ?? skin.ink, fontFamily: skin.display, letterSpacing: skin.displaySpace,
    fontSize: titles[size].size * grow, lineHeight: titles[size].line * grow }, style]}>{children}</Text>;
}

/** Words to read at length: the reading face, sized for it, following the same text setting as everything else. */
export function Prose({ children, size = 'text', soft, lit }: { children: string; size?: keyof typeof passages; soft?: boolean; /** Being read aloud now. */ lit?: boolean }) {
  const skin = useSkin();
  const scale = useTextScale();
  return <Words soft={soft && !lit} style={[{ fontFamily: skin.read, fontSize: passages[size].size * scale, lineHeight: passages[size].line * scale }, lit && [k.lit, { backgroundColor: skin.sunPale }]]}>{children}</Words>;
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
export function PageLink({ to, before, current, label, hint, style, children, testID }: LinkProps & { to: Route; /** Runs just before leaving. */ before?(): void; current?: boolean }) {
  const nav = useNav();
  const calm = useCalm();
  const press = useRef(new Animated.Value(0)).current;
  const move = (toValue: number) => {
    if (!calm) Animated.timing(press, { toValue, duration: toValue ? 90 : 220, easing: glide, useNativeDriver: native, isInteraction: false }).start();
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
    <Animated.View style={[p.tapInner, { transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.982] }) }] }]}>{children}</Animated.View>
  </Pressable>;
}
/** A page on someone else's site. */
export function SourceLink({ url, title, about }: { url: string; title: string; about?: string }) {
  const nav = useNav();
  const skin = useSkin();
  const web = Platform.OS === 'web' ? { href: url, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : {};
  return <Pressable {...web as object} accessibilityRole="link" accessibilityLabel={`${title}${about ? ', ' + about : ''}. Opens another site`}
    onPress={Platform.OS === 'web' ? undefined : () => void Linking.openURL(url).catch(() => nav.say('That page couldn’t open. Check your connection and try again.'))}>
    <View style={k.source}>
      <View style={k.sourceIcon}><Icon name="link" color={skin.action} size={20} /></View>
      <View style={k.shrink}><Words as="label" color={skin.action} style={k.underline}>{title}</Words>{about && <Words as="small" soft>{about}</Words>}</View>
    </View>
  </Pressable>;
}

/** How far through something someone is. The line grows from the start to its place when it first comes into view. */
export function Track({ at, on, off, style }: { at: number; on: string; off: string; style?: StyleProp<ViewStyle> }) {
  const calm = useCalm();
  const { ref, seen } = useSeen(calm);
  const value = useRef(new Animated.Value(calm ? at : 0)).current;
  useEffect(() => {
    if (calm) { value.setValue(at); return; }
    if (!seen) return;
    const grow = Animated.timing(value, { toValue: at, duration: 700, easing: glide, useNativeDriver: native, isInteraction: false });
    grow.start();
    return () => grow.stop();
  }, [at, seen, calm, value]);
  return <View ref={ref} style={[k.track, { backgroundColor: off }, style]}>
    <Animated.View style={[k.trackFill, { backgroundColor: on, transform: [{ scaleX: value }] }]} />
  </View>;
}
/** One length for each section, filling as the page moves. */
export function Segments({ value, count, on, off }: { value: Animated.Value; count: number; on: string; off: string }) {
  return <View style={k.segments}>{Array.from({ length: count }, (_, i) => <View key={i} style={[k.track, k.segment, { backgroundColor: off }]}>
    <Animated.View style={[k.trackFill, { backgroundColor: on, transform: [{ scaleX: value.interpolate({ inputRange: [i / count, (i + 1) / count], outputRange: [0, 1], extrapolate: 'clamp' }) }] }]} />
  </View>)}</View>;
}
/** Minutes, how far someone got, or that they have read it. Never a score. */
export function Meta({ minutes, at, done, color }: { minutes: number; at: number; done?: boolean; color?: string }) {
  const skin = useSkin();
  const ink = color ?? skin.soft;
  return <View style={k.meta}>
    {done ? <Tick color={ink} size={20} /> : at > 0 ? <Track at={at} on={color ?? skin.action} off={skin.line} style={k.metaLine} /> : null}
    <Words as="small" bold color={ink}>{done ? 'Read' : at > 0 ? `${left(minutes, at)} min left` : `${minutes} min read`}</Words>
  </View>;
}
export const left = (minutes: number, at: number) => Math.max(1, Math.round(minutes * (1 - at)));

/** Opens and closes to its own height, so what is underneath glides rather than jumps. */
export function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  const calm = useCalm();
  const [tall, setTall] = useState(0);
  const [shown, show] = useState(open);
  const [rest, setRest] = useState(open);
  const value = useRef(new Animated.Value(open ? 1 : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (open) show(true);
    if (calm) { value.setValue(open ? 1 : 0); show(open); setRest(open); return; }
    setRest(false);
    const move = Animated.timing(value, { toValue: open ? 1 : 0, duration: open ? 360 : 220, easing: glide, useNativeDriver: false, isInteraction: false });
    move.start(({ finished }) => { if (finished) { if (open) setRest(true); else show(false); } });
    return () => move.stop();
  }, [open, calm, value]);
  if (!shown && !open) return null;
  return <Animated.View style={[k.clip, !rest && tall > 0 && { height: value.interpolate({ inputRange: [0, 1], outputRange: [0, tall] }) }]}>
    <View onLayout={({ nativeEvent: { layout } }) => setTall(layout.height)}>{children}</View>
  </Animated.View>;
}
/** Comes along the row from the side that was chosen, the way the light above it moved. */
export function Along({ from, style, children }: { from: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const calm = useCalm();
  const way = useRef(new Animated.Value(calm || !from ? 0 : 1)).current;
  useEffect(() => {
    if (calm || !from) { way.setValue(0); return; }
    const move = Animated.timing(way, { toValue: 0, duration: 380, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [calm, from, way]);
  return <Animated.View style={[style, { transform: [{ translateX: way.interpolate({ inputRange: [0, 1], outputRange: [0, travelAlong * Math.sign(from)] }) }] }]}>{children}</Animated.View>;
}
