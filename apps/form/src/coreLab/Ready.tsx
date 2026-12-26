import { tokens as v3 } from '../features/shared/editions.tokens';
import { useEffect, useId, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useReduceMotion } from '../features/shared/motionProvider';
import type { Move, Plan, Profile, ScreenProps, Theme } from './contract';
import { Action, Back, DockEdge, Type, useScrollEdge } from './kit';
import { MoveIcon } from './MoveIcon';
import { count, joined, loadOf } from './moveText';
import { useStudioFontScale } from './typeScale';
import { usePressGuard } from './usePressGuard';

// The path leaves the scenery above the list, so it is drawn a little taller and wider than the figures' column.
const LEAD = 40, REACH = 200;

/** The way through the workout. It rolls out of the scenery while the exercises plant themselves along it. */
function Trail({ theme, height, stops, art }: { theme: Theme; height: number; stops: number; art: number }) {
  const calm = useReduceMotion();
  const length = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    length.value = calm ? 1 : withTiming(1, { duration: 260 + 110 * stops, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(length);
  }, [calm, length, stops]);
  const rolling = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, length.value) }] }));
  const step = height / stops, middle = art / 2;
  const bends = Array.from({ length: stops }, (_, i) => {
    const y = LEAD + step * (i + 1) - (i + 1 < stops ? 7 : art * 0.2), sway = i % 2 ? art * 0.42 : -art * 0.42;
    return `S${middle + sway} ${y - step * 0.5} ${middle} ${y}`;
  });
  const way = `M${REACH - 50} 18${bends.join('')}`;
  // It fades in from the scenery, so it seems to come out of the leaves.
  const id = 'way' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [sand, edge] = theme.id === 'grove' ? [v3.groveArt.blossom, v3.groveArt.path] : [theme.soft, theme.line];
  return (
    <Animated.View pointerEvents="none" style={[s.trail, { height: height + LEAD }, rolling]}>
      <Svg width={REACH} height={height + LEAD}>
        <Defs>
          {[sand, edge].map((color, i) => (
            <LinearGradient key={color} id={id + i} gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2={LEAD + 12}>
              <Stop offset="0" stopColor={color} stopOpacity="0" />
              <Stop offset="1" stopColor={color} stopOpacity="1" />
            </LinearGradient>
          ))}
        </Defs>
        <Path d={way} fill="none" stroke={`url(#${id}1)`} strokeWidth={art * 0.34} strokeLinecap="round" />
        <Path d={way} fill="none" stroke={`url(#${id}0)`} strokeWidth={art * 0.34 - 3} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

function Exercise({ move, order, unit, theme, large, art }: {
  move: Move; order: number; unit: Profile['unit']; theme: Theme; large: boolean; art: number;
}) {
  const load = loadOf(move, unit);
  return (
    <View style={[s.stop, { minHeight: art + 2 }]} accessible
      accessibilityLabel={`${move.name}, ${count(move.sets, 'set')} of ${count(move.reps, 'rep')}, ${load}`}>
      <MoveIcon move={move} size={art} order={order} />
      <View style={[s.words, large && s.stacked]}>
        <View style={!large && s.fill}>
          <Type theme={theme} role="strong">{move.name}</Type>
          <Type theme={theme} role="caption" color={theme.muted}>{`${joined(count(move.sets, 'set'))} ${joined(`× ${count(move.reps, 'rep')}`)}`}</Type>
        </View>
        <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{load}</Type>
      </View>
    </View>
  );
}

/** Says which workout this is and what is in it. Nothing starts until "Start workout" is pressed here. */
export function Ready({ design, reduced, back, profile, plan, edited, start, edit }: ScreenProps & {
  profile: Profile; plan: Plan; edited?: boolean; start(): void; edit?(): void;
}) {
  const { theme, Scene } = design;
  const window = useWindowDimensions();
  const [view, setView] = useState({ width: window.width, height: window.height });
  const edge = useScrollEdge();
  const scale = useStudioFontScale(), large = scale > (view.width < 365 ? 1.15 : 1.3);
  // Counted from the moment the page opens, so the end of a double tap on the last page's Start does not press this one.
  const guard = usePressGuard();
  useState(() => guard.take());
  const once = (go: () => void) => () => { if (guard.take()) go(); };
  const tight = view.height < 640 || large;
  // Larger figures on a tall phone, as long as the whole workout still shows above Start.
  const art = tight ? 60 : view.height > 100 * plan.moves.length + 400 ? 88 : 64;
  const [length, setLength] = useState(plan.moves.length * (art + 2));
  const gutter = view.width < 365 || large ? 16 : 24;
  // The scenery takes the room that a workout of three or four leaves, so the list and Start share one screen.
  const room = view.height - (edit ? 126 : 80) - 134 - length;
  const scenery = large ? 84 : Math.round(Math.max(84, Math.min(view.width * 0.62, room)));
  const facts = [`${plan.minutes} min`, count(plan.moves.length, 'exercise'), count(plan.total, 'set')];
  return (
    <View style={s.page} testID="studio-ready" onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height && (layout.width !== view.width || layout.height !== view.height)) {
        setView({ width: layout.width, height: layout.height });
      }
    }}>
      <ScrollView style={s.page} contentContainerStyle={s.content} {...edge.scrollProps}>
        <View style={{ paddingHorizontal: gutter }}>
          <Back theme={theme} onPress={back} />
          <Type theme={theme} role="display" style={[s.center, (tight || view.width < 380) && s.smaller]}>{plan.name}</Type>
          <Type theme={theme} color={theme.muted} style={s.center}>
            {facts.map(joined).join('   ')}
          </Type>
          {edited && <Type theme={theme} role="caption" color={theme.muted} style={s.center}>Your edited version</Type>}
        </View>
        <Scene kind="ready" height={scenery} reduced={reduced} />
        <View style={[s.list, { marginHorizontal: gutter }]} onLayout={({ nativeEvent: { layout } }) => {
          if (layout.height && Math.abs(layout.height - length) > 1) setLength(layout.height);
        }}>
          <Trail theme={theme} height={length} stops={plan.moves.length} art={art} />
          {plan.moves.map((move, order) => (
            <Exercise key={move.id} move={move} order={order} unit={profile.unit} theme={theme} large={large} art={art} />
          ))}
        </View>
      </ScrollView>
      <View style={[s.dock, { paddingHorizontal: gutter }]}>
        <DockEdge theme={theme} beneath={edge.beneath} />
        <Action theme={theme} label="Start workout" onPress={once(start)} testID="ready-start" />
        {edit && <Action theme={theme} kind="quiet" label="Edit workout" onPress={once(edit)} testID="ready-edit" />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1, paddingBottom: v3.space.s12 },
  center: { textAlign: 'center' },
  smaller: { fontSize: v3.typeSize.pt31, lineHeight: v3.leading.pt35, letterSpacing: v3.tracking.tight80 },
  list: { marginTop: v3.space.s2 },
  trail: { position: 'absolute', left: 0, top: -LEAD, width: REACH, transformOrigin: 'top' },
  stop: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14 },
  words: { flex: 1, flexDirection: 'row', alignItems: 'center', columnGap: v3.space.s8 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  fill: { flex: 1 },
  dock: { paddingTop: v3.space.s8, paddingBottom: v3.space.s8, gap: v3.space.s2 },
});
