import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../features/shared/motion';
import type { ScreenName } from './contract';
import { useNav } from './nav';
import { Cutout } from './paper/Cutout';
import { Icon, type Glyph } from './paper/Icon';
import { native, Tap } from './paper/motion';
import { Torn } from './paper/Torn';
import { useCalm, useSkin, Words } from './theme';
import { x } from './shell.tokens';

/** What earns a place in the bar: the things people do every day. Everything else opens from More. */
export const tabs: { screen: ScreenName; label: string; icon: Glyph }[] = [
  { screen: 'today', label: 'Today', icon: 'today' },
  { screen: 'workout', label: 'Workout', icon: 'workout' },
  { screen: 'progress', label: 'Progress', icon: 'progress' },
];

/** The paper behind the current tab swings into place. */
function Mark({ on, children }: { on: boolean; children: React.ReactNode }) {
  const skin = useSkin();
  const calm = useCalm();
  const swing = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (calm || !on) { swing.setValue(on ? 1 : 0); return; }
    const settle = Animated.spring(swing, { toValue: 1, stiffness: 260, damping: 11, mass: 0.7, useNativeDriver: native, isInteraction: false });
    settle.start();
    return () => settle.stop();
  }, [on, calm, swing]);
  return <View style={x.tabMark}>
    {on && <Animated.View style={[x.layer, { overflow: 'visible', transform: [
      { rotate: swing.interpolate({ inputRange: [0, 1], outputRange: ['-24deg', '0deg'] }) },
      { scale: swing.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
      <Cutout flat shape="strip" color={skin.sun} style={x.tabPaper} />
    </Animated.View>}
    {children}
  </View>;
}

/** Three paper dots that turn into a cross while More is open. */
function Dots({ open, color }: { open: boolean; color: string }) {
  const calm = useCalm();
  const value = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { value.setValue(open ? 1 : 0); return; }
    const move = Animated.spring(value, { toValue: open ? 1 : 0, stiffness: 240, damping: 16, mass: 0.7, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [open, calm, value]);
  return <View style={x.dots}>{[-1, 0, 1].map(side => <Animated.View key={side} style={[x.dot, { backgroundColor: color, transform: [
    { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', side === 0 ? '0deg' : side * 45 + 'deg'] }) },
    { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [side * 9, 0] }) },
    { scaleX: value.interpolate({ inputRange: [0, 1], outputRange: [1, side === 0 ? 0.5 : 3.2] }) },
    { scaleY: value.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) }] }]} />)}</View>;
}

export function Bar() {
  const nav = useNav();
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  const more = nav.overlay?.kind === 'more';
  const within = !tabs.some(tab => tab.screen === nav.route.screen);
  return <View style={x.bar}>
    <Torn edge="crest" color={skin.shade} style={x.barShade} />
    <Torn edge="crest" color={skin.page} style={x.barPaper} />
    <View style={[x.barRow, { paddingBottom: Math.max(bottom, 8) }]} accessibilityRole="tablist">
      {tabs.map(({ screen, label, icon }) => {
        const on = nav.route.screen === screen && !more;
        return <Tap key={screen} label={label} role="tab" state={{ selected: on }} style={x.tab} onPress={() => {
          if (!on) haptic('selection');
          nav.go({ screen });
        }}>
          <View style={x.tabInner}>
            <Mark on={on}><Icon name={icon} color={on ? skin.ink : skin.soft} size={25} /></Mark>
            <Words as="small" bold={on} color={on ? skin.ink : skin.soft}>{label}</Words>
          </View>
        </Tap>;
      })}
      <Tap label={more ? 'Close menu' : 'More'} role="button" state={{ expanded: more, selected: within }} style={x.tab}
        onPress={() => { haptic('selection'); if (more) nav.close(); else nav.open({ kind: 'more' }); }} testID="more">
        <View style={x.tabInner}>
          <Mark on={more || within}><Dots open={more} color={more || within ? skin.ink : skin.soft} /></Mark>
          <Words as="small" bold={more || within} color={more || within ? skin.ink : skin.soft}>More</Words>
        </View>
      </Tap>
    </View>
  </View>;
}
