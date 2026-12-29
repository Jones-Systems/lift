import React, { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../features/shared/motion';
import type { ScreenName } from './contract';
import { useNav } from './nav';
import { Icon, type Glyph } from './paper/Icon';
import { glide, native, Tap } from './paper/motion';
import { useCalm, useSkin, useTextScale, Words } from './theme';
import { type } from './theme.tokens';
import { x } from './shell.tokens';

/** What earns a place in the bar: the things people do every day. Everything else opens from More. */
export const tabs: { screen: ScreenName; label: string; icon: Glyph }[] = [
  { screen: 'today', label: 'Today', icon: 'today' },
  { screen: 'workout', label: 'Workout', icon: 'workout' },
  { screen: 'progress', label: 'Progress', icon: 'progress' },
];

/** Three dots that close up into a cross while More is open. */
function Dots({ open, color }: { open: boolean; color: string }) {
  const calm = useCalm();
  const value = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { value.setValue(open ? 1 : 0); return; }
    const move = Animated.timing(value, { toValue: open ? 1 : 0, duration: 280, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [open, calm, value]);
  return <View style={x.dots}>{[-1, 0, 1].map(side => <Animated.View key={side} style={[x.dot, { backgroundColor: color, transform: [
    { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', side === 0 ? '0deg' : side * 45 + 'deg'] }) },
    { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [side * 9, 0] }) },
    { scaleX: value.interpolate({ inputRange: [0, 1], outputRange: [1, side === 0 ? 0.4 : 3.3] }) },
    { scaleY: value.interpolate({ inputRange: [0, 1], outputRange: [1, 0.36] }) }] }]} />)}</View>;
}

export function Bar() {
  const nav = useNav();
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  const more = nav.overlay?.kind === 'more';
  const within = !tabs.some(tab => tab.screen === nav.route.screen);
  // The light is the same warm tone on both grounds, so what sits on it is always the dark ink.
  const lit = skin.tone === 'deep' ? skin.onAction : skin.ink;
  const at = more || within ? tabs.length : tabs.findIndex(tab => tab.screen === nav.route.screen);
  // Four words share a narrow row, so they stop growing a little before the rest of the text does.
  const grow = Math.min(useTextScale(), 1.12);
  const size = { fontSize: type.small.size * grow, lineHeight: type.small.line * grow };
  const calm = useCalm();
  const [width, setWidth] = useState(0);
  const each = width / (tabs.length + 1);
  // One light moves along the bar to the current place.
  const light = useRef(new Animated.Value(at)).current;
  useEffect(() => {
    if (calm) { light.setValue(at); return; }
    const move = Animated.timing(light, { toValue: at, duration: 360, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [at, calm, light]);
  return <View style={[x.bar, { backgroundColor: skin.surface, shadowColor: skin.shade }]}>
    <View style={[x.barRow, { paddingBottom: Math.max(bottom, 8) }]} accessibilityRole="tablist" onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width - x.barRow.paddingLeft - x.barRow.paddingRight - x.coach.width - x.coach.marginLeft)}>
      {width > 0 && <Animated.View pointerEvents="none" style={[x.barLight, { width: each, transform: [{ translateX: light.interpolate({ inputRange: [0, 1], outputRange: [0, each] }) }] }]}>
        <View style={[x.barLightFill, { backgroundColor: skin.sun }]} /></Animated.View>}
      {tabs.map(({ screen, label, icon }) => {
        const on = nav.route.screen === screen && !more;
        return <Tap key={screen} label={label} role="tab" state={{ selected: on }} style={x.tab} onPress={() => {
          if (!on) haptic('selection');
          nav.go({ screen });
        }}>
          <View style={x.tabInner}>
            <View style={x.tabMark}><Icon name={icon} color={on ? lit : skin.soft} size={24} /></View>
            <Words as="small" bold={on} color={on ? skin.ink : skin.soft} lines={1} style={size}>{label}</Words>
          </View>
        </Tap>;
      })}
      <Tap label={more ? 'Close menu' : 'More'} role="button" state={{ expanded: more, selected: within }} style={x.tab}
        onPress={() => { haptic('selection'); if (more) nav.close(); else nav.open({ kind: 'more' }); }} testID="more">
        <View style={x.tabInner}>
          <View style={x.tabMark}><Dots open={more} color={more || within ? lit : skin.soft} /></View>
          <Words as="small" bold={more || within} color={more || within ? skin.ink : skin.soft} lines={1} style={size}>More</Words>
        </View>
      </Tap>
      {/* Within reach on every page, and never on top of what someone is reading. */}
      <Tap label="Ask the coach" style={x.coach} onPress={() => nav.open({ kind: 'coach' })}>
        <View style={[x.coachFace, { backgroundColor: skin.action }]}><Icon name="coach" color={skin.onAction} size={25} /></View>
      </Tap>
    </View>
  </View>;
}
