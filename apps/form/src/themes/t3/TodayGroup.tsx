// The group as one garden bed. Each friend is a flower that stands taller with every workout; a wave makes it wave back.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { GROUP, isSaved, type Friend } from '../t3t4-core/model';
import { useSeen } from '../t3t4-core/reveal';
import { Flower } from './HistoryArt';
import { Lay, Paper, Press, Txt } from './kit';
import { c, gouache, motion, size, sp } from './tokens';

/** Which flower each person is, by place in the bed. The last one is always you. */
const KIND = [0, 1, 4, 3] as const;

export function TodayGroup() {
  const { state } = useDemo();
  const { fontScale } = useRoom();
  const big = fontScale > 1.4;
  const you: Friend = { id: 'you', name: 'You', done: isSaved(state) ? 2 : 1, goal: 3, line: isSaved(state) ? 'Moved today' : 'One more today?', you: true };
  const people = [...GROUP.friends, you];
  const together = people.reduce((sum, one) => sum + one.done, 0);
  const waved = GROUP.friends.filter((one) => state.waved.includes(one.id)).map((one) => one.name);
  const beads = people.flatMap((one, i) => Array.from({ length: one.done }, () => KIND[i] as number));
  return (
    <View style={s.block}>
      <Paper color={c.butter} seed={31} r={44} wander={7} style={s.ground}>
        <View style={s.head}>
          <Txt role="title" accessibilityRole="header">{GROUP.name}</Txt>
          <Txt role="body"><Txt role="strong">{together} of {GROUP.goal}</Txt> workouts together this week</Txt>
        </View>
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`${together} of ${GROUP.goal} workouts together`} accessibilityValue={{ min: 0, max: GROUP.goal, now: together }} style={s.beads}>
          {Array.from({ length: GROUP.goal }, (_, i) => <Bead key={i} order={i} kind={beads[i]} />)}
        </View>
        <View style={[s.bed, big && s.wrap]}>
          {people.map((one, i) => <Grower key={one.id} friend={one} kind={KIND[i]} order={i} half={big} />)}
        </View>
        <Txt role="aside" center accessibilityLiveRegion="polite" style={s.said}>{waved.length ? `You waved at ${waved.join(' and ')}. How kind.` : 'Say hello. A wave goes a long way.'}</Txt>
      </Paper>
    </View>
  );
}

function Bead({ kind, order }: { kind?: number; order: number }) {
  return (
    <Lay order={order} from={-sp[12]} turn={20} style={s.bead}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100"><Flower index={kind ?? 0} x={50} y={50} size={kind === undefined ? 70 : 100} petals={5} open={kind === undefined ? 0 : 5} turn={order * 31} /></Svg>
    </Lay>
  );
}

const TALL = 150;
const HEAD = 78;
function Grower({ friend, kind, order, half }: { friend: Friend; kind: number; order: number; half: boolean }) {
  const { state, act, reduceMotion } = useDemo();
  const { ref, seen } = useSeen(0.3);
  const waved = state.waved.includes(friend.id);
  const up = useSharedValue(reduceMotion ? 1 : 0);
  const sway = useSharedValue(0);
  const burst = useSharedValue(0);
  useEffect(() => { if (reduceMotion) up.value = 1; else if (seen) up.value = withDelay(order * 110, withSpring(1, motion.lay)); }, [seen, reduceMotion, order, up]);
  const wave = () => {
    act({ type: 'wave', id: friend.id });
    if (reduceMotion) return;
    sway.value = withSequence(...[16, -13, 12, -9, 5, 0].map((to) => withTiming(to, { duration: 190 })));
    burst.value = 0; burst.value = withTiming(1, { duration: 900 });
  };
  const height = HEAD + (TALL - HEAD) * (friend.done / friend.goal);
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.8 }, { rotate: `${sway.value + (1 - up.value) * 12}deg` }] }), [height]);
  const pop = useAnimatedStyle(() => ({ opacity: burst.value === 0 || burst.value === 1 ? 0 : 1 - burst.value, transform: [{ translateY: 14 - burst.value * 34 }, { scale: 0.5 + burst.value * 0.6 }, { rotate: `${burst.value * 16 - 8}deg` }] }));
  return (
    <View style={[s.person, half && s.half]}>
      <View ref={ref} pointerEvents="none" style={s.air}>
        {/* The box is twice the flower's height so that it turns about the foot of its stem. */}
        <Reanimated.View style={[{ width: HEAD, height: height * 2, bottom: -height }, s.grower, grow]}>
          <Svg width={HEAD} height={height} viewBox={`0 0 ${HEAD} ${height}`}>
            <Path d={`M${HEAD / 2} ${height} C${HEAD / 2 - 6} ${height * 0.8} ${HEAD / 2 + 5} ${height * 0.6} ${HEAD / 2} ${HEAD / 2}`} stroke={c.leaf} strokeWidth={5} fill="none" />
            <Path d={`M${HEAD / 2} ${height - 12} c4 -16 18 -20 28 -16 c-4 14 -16 20 -28 16 Z`} fill={c.olive} />
            <Flower index={kind} x={HEAD / 2} y={HEAD / 2} size={HEAD - 2} petals={friend.goal * 2} open={friend.done * 2} />
          </Svg>
        </Reanimated.View>
        <Reanimated.View style={[s.burst, pop]}><Svg width={HEAD} height={HEAD} viewBox="0 0 100 100">{[-34, 0, 34].map((turn) => <Path key={turn} d="M50 44 C28 30 30 10 42 10 C47 10 50 15 50 18 C50 15 53 10 58 10 C70 10 72 30 50 44 Z" fill={turn ? c.coral : c.terracotta} transform={`rotate(${turn} 50 104)`} />)}</Svg></Reanimated.View>
      </View>
      <Paper color={c.terracottaDeep} seed={order + 41} r={14} wander={2} lift={false} style={s.name}><Txt role="noteStrong" color={c.onDark} numberOfLines={1}>{friend.name}</Txt></Paper>
      <Txt role="note" center style={s.line}>{friend.line}</Txt>
      {friend.you ? <Txt role="noteStrong" center color={gouache[3].ink} style={s.yours}>{friend.done} of {friend.goal}</Txt> : (
        <Press onPress={wave} label={waved ? `Wave at ${friend.name} again` : `Wave at ${friend.name}`} tip={14}>
          <Paper pebble color={waved ? c.terracotta : c.paper} seed={order + 5} style={s.hand}><View><Hand color={waved ? c.onDark : c.terracotta} /></View></Paper>
        </Press>
      )}
    </View>
  );
}
function Hand({ color }: { color: string }) {
  return (
    <Svg width={32} height={32} viewBox="0 0 40 40">
      <Path d="M13 24 L9.5 12 M18 21 L16.5 7 M23 21 L24.5 8 M28 24 L31.5 13 M12 27 L5 22" stroke={color} strokeWidth={5} strokeLinecap="round" />
      <Path d="M11 24 C14 18 27 18 30 24 C31 32 27 37 20 37 C14 37 11 32 11 24 Z" fill={color} />
    </Svg>
  );
}

const s = StyleSheet.create({
  block: { marginTop: sp[24], marginHorizontal: -sp[14] },
  ground: { paddingHorizontal: sp[14], paddingTop: sp[24], paddingBottom: sp[24] },
  head: { paddingHorizontal: sp[10], gap: sp[2] },
  beads: { flexDirection: 'row', gap: sp[4], marginTop: sp[12], paddingHorizontal: sp[6] },
  bead: { flex: 1, aspectRatio: 1 },
  bed: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap', rowGap: sp[20] },
  person: { flex: 1, alignItems: 'center' },
  half: { flexBasis: '50%' },
  air: { height: TALL + sp[24], alignSelf: 'stretch', marginHorizontal: -sp[24], alignItems: 'center', overflow: 'hidden' },
  grower: { position: 'absolute' },
  burst: { position: 'absolute', top: 0 },
  name: { paddingHorizontal: sp[12], paddingVertical: sp[4], alignSelf: 'stretch', marginHorizontal: sp[2], alignItems: 'center' },
  line: { marginTop: sp[8], marginBottom: sp[8], flexGrow: 1 },
  yours: { minHeight: size.touch, paddingTop: sp[12] },
  hand: { width: sp[56], height: size.touch + sp[4], alignItems: 'center', justifyContent: 'center' },
  said: { marginTop: sp[14], paddingHorizontal: sp[12] },
});
