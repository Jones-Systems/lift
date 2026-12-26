import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { usePace } from './app';
import { laneOf, p, Txt, useLarge } from './kit';
import { longMinutes, weekStart } from './model';
import { Lane, run, stride, Tap, useStill } from './motion';
import { r } from './ready.tokens';

type Snack = { name: string; short: string; minutes: number; tone: number; movement: FigureMovement; skip: readonly Profile['avoid'][] };
const ideas: Snack[] = [
  { name: 'Kitchen counter push-ups', short: 'Counter\npush-ups', minutes: 4, tone: 4, movement: 'wallpush', skip: ['shoulders'] },
  { name: 'Stair calf raises', short: 'Stair\ncalf raises', minutes: 3, tone: 3, movement: 'calf', skip: [] },
  { name: 'Sit-to-stands', short: 'Chair\nsit-to-stands', minutes: 5, tone: 0, movement: 'squat', skip: ['knees'] },
  { name: 'Bridges by the sofa', short: 'Bridges\nby the sofa', minutes: 4, tone: 1, movement: 'bridge', skip: ['back'] },
];

const across = r.snack.size;
const radius = (across - r.snack.ring) / 2;
const loop = `M${across / 2} ${r.snack.ring / 2}a${radius} ${radius} 0 1 1 -0.01 0`;

/** A tiny lap. Logging it runs the ring once round and turns the minutes into a tick. */
function Lap({ snack, added, add }: { snack: Snack; added: boolean; add(): void }) {
  const still = useStill();
  const tone = laneOf(snack.tone);
  const hop = useSharedValue(0);
  const tick = useSharedValue(added ? 1 : 0);
  useEffect(() => {
    if (!added) { tick.value = 0; return; }
    tick.value = still ? 1 : withSpring(1, stride);
    if (!still) hop.value = withSequence(withTiming(1, run(150)), withSpring(0, stride));
  }, [added, hop, still, tick]);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -12 * hop.value }] }));
  const mark = useAnimatedStyle(() => ({ transform: [{ scale: 0.3 + 0.7 * tick.value }, { rotate: `${(1 - tick.value) * -40}deg` }] }));
  return (
    <Tap label={added ? `${snack.name}, added` : `Add ${snack.name}, ${snack.minutes} minutes`} hint={added ? 'Takes it out again' : 'Tap once you have done it'}
      onPress={add} testID={`ready-snack-${snack.movement}`} style={s.snack}>
      <Animated.View style={[s.lap, lift]}>
        <View style={StyleSheet.absoluteFill}>
          <Svg width={across} height={across}>
            <Circle cx={across / 2} cy={across / 2} r={radius} fill={tone.bed} />
            <Lane d={loop} length={Math.PI * 2 * radius} width={r.snack.ring} color={tone.fill} share={added ? 1 : 0} duration={900} />
          </Svg>
        </View>
        <PaperFigure decorative movement={snack.movement} size={across * 0.78} style={{ marginTop: snack.movement === 'bridge' ? -across * 0.16 : 0 }} />
        {added && <Animated.View style={[s.tick, { backgroundColor: tone.deep }, mark]}><Icon name="check" size={p.size.iconS} color={p.color.chalk} /></Animated.View>}
      </Animated.View>
      <Txt role="detail" center>{snack.short}</Txt>
      <Txt role="strong" color={added ? tone.deep : p.theme.accent} center>{added ? 'Added, undo' : `+ ${snack.minutes} min`}</Txt>
    </Tap>
  );
}

/** Short movement ideas for a busy day. They are only added when the person says they did one. */
export function Snacks() {
  const { addSnack, removeSnack, history, now, profile } = usePace();
  const [added, setAdded] = useState<Readonly<Record<string, string | undefined>>>({});
  const large = useLarge();
  const offers = ideas.filter(idea => !idea.skip.includes(profile.avoid)).slice(0, 3);
  const week = Math.round(history.filter(item => item.savedAt >= weekStart(now)).reduce((sum, item) => sum + item.seconds, 0) / 60);
  const add = ({ name, minutes }: Snack) => {
    const id = added[name];
    if (id) removeSnack(id);
    setAdded({ ...added, [name]: id ? undefined : addSnack(name, minutes) });
  };
  const any = Object.values(added).some(Boolean);
  return (
    <View style={s.block}>
      <View>
        <Txt role="title">Only a few minutes?</Txt>
        <Txt role="detail" color={p.theme.muted} live>
          {any ? `Added to your minutes: ${longMinutes(week)} this week.` : 'Move for a moment. Did one? Tap to add it.'}
        </Txt>
      </View>
      <ScrollView horizontal={large} scrollEnabled={large} showsHorizontalScrollIndicator={false} style={[s.hopRoom, large && s.bleed]} contentContainerStyle={[s.row, large && s.wide]}>
        {offers.map(snack => <Lap key={snack.name} snack={snack} added={!!added[snack.name]} add={() => add(snack)} />)}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: p.space.m },
  // Room above for the hop.
  hopRoom: { marginTop: -p.space.ml },
  row: { paddingTop: p.space.ml, flexDirection: 'row', flexGrow: 1, gap: p.space.s, alignItems: 'flex-start' },
  wide: { gap: p.space.ml, paddingRight: p.space.l },
  bleed: { marginRight: -p.space.l },
  snack: { flex: 1, minWidth: across + p.space.s, maxWidth: across * 2, alignItems: 'center', gap: p.space.xs },
  lap: { width: across, height: across, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', right: 0, bottom: 0, borderRadius: p.radius.pill, padding: p.space.xs },
});
