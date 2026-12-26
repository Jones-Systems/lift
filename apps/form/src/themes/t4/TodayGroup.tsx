// The group on one shared hill. Friends stand as high as the workouts they have done this week, and the summit flag is
// hoisted as far as the group has come together.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { DAYS, GROUP, plural, type Friend } from '../t3t4-core/model';
import { useSeen } from '../t3t4-core/reveal';
import { breeze, Hill, pinePath, Press, SignButton, Txt } from './kit';
import { Hiker, LOOKS } from './TodayHiker';
import { c, motion, size, sp } from './tokens';

const ART = 268;
const FIGURE = 60;
/** The three shoulders of the hill: where they are across, and how high. One workout is the first, three is the top. */
const LEDGES = [{ y: 218, spots: [0.13, 0.33, 0.02] }, { y: 168, spots: [0.53, 0.68, 0.43] }, { y: 118, spots: [0.78, 0.64, 0.92] }] as const;
/** The flagpole on the summit, from its foot to its tip. */
const POLE_FOOT = 118;
const POLE_TIP = 22;

export function TodayGroup() {
  const { state, act, reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const large = fontScale > 1.4;
  const { ref, seen } = useSeen(0.4);
  const [last, setLast] = useState<Friend | null>(null);
  const mine = state.history.filter((entry) => entry.kind === 'workout' && entry.ms >= DAYS[0].ms).length;
  const people: Friend[] = useMemo(() => [{ id: 'you', name: 'You', done: mine, goal: 3, line: '', you: true }, ...GROUP.friends], [mine]);
  const together = people.reduce((sum, friend) => sum + friend.done, 0);
  const hill = useMemo<P[]>(() => [[-12, 226], [width * 0.18, 218], [width * 0.38, 217], [width * 0.49, 170], [width * 0.63, 168], [width * 0.73, 121], [width * 0.86, 117], [width + 12, 124]], [width]);
  const hoist = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (seen) hoist.value = reduceMotion ? 1 : withDelay(300, withTiming(1, { duration: 1600, easing: breeze })); }, [seen, hoist, reduceMotion]);
  const rise = Math.min(1, together / GROUP.goal) * (POLE_FOOT - POLE_TIP - 24);
  const flag = useAnimatedStyle(() => ({ transform: [{ translateY: -rise * hoist.value }] }), [rise]);
  const taken = [0, 0, 0];
  const standing = people.map((friend) => { const ledge = Math.min(3, Math.max(1, friend.done)) - 1; const spot = LEDGES[ledge].spots[taken[ledge]++ % 3]; return { friend, x: spot * width, y: LEDGES[ledge].y }; });
  const wave = (friend: Friend) => { act({ type: 'wave', id: friend.id }); setLast(friend); };
  const said = last ? `${last.name} waves back! ${last.line}.` : 'Tap a friend to send a wave.';
  return (
    <Hill color={c.day} seed={17} crest={24} flush style={s.section}>
      <View ref={ref} style={{ height: ART }}>
        <Svg width={width} height={ART} style={StyleSheet.absoluteFill}>
          <Path d={`M0 190 C${width * 0.2} 130 ${width * 0.34} 160 ${width * 0.5} 120 C${width * 0.66} 84 ${width * 0.8} 70 ${width} 96 L${width} ${ART} L0 ${ART} Z`} fill={c.mist} />
          <Path d={`M${width * 0.95} ${POLE_FOOT + 4} L${width * 0.95} ${POLE_TIP}`} stroke={c.bark} strokeWidth={4} strokeLinecap="round" />
          <Path d={`${smooth(hill, false)} L${width} ${ART} L0 ${ART} Z`} fill={c.moss} />
          <Path d={pinePath(width * 0.45, 214, 30)} fill={c.forest} /><Path d={pinePath(width * 0.89, 128, 24)} fill={c.fern} />
          <Path d={smooth([[-10, 262], [width * 0.24, 236], [width * 0.44, 236], [width * 0.56, 190], [width * 0.74, 182], [width * 0.84, 134], [width * 0.95, 122]], false)} stroke={c.day} strokeWidth={5} strokeDasharray="1 11" strokeLinecap="round" fill="none" />
        </Svg>
        <Reanimated.View pointerEvents="none" style={[s.flag, { left: width * 0.95 - 34, top: POLE_FOOT - 24 }, flag]}><Svg width={34} height={24}><Path d="M34 1 L3 11 L34 22 Z" fill={c.clay} /></Svg></Reanimated.View>
        <View style={[s.head, { maxWidth: width * (large ? 0.86 : 0.5) }]}>
          <Txt role="heading" accessibilityRole="header">{GROUP.name}</Txt>
          <Txt role="number" accessibilityLabel={`${together} of ${GROUP.goal} workouts together this week`}>{`${together} of ${GROUP.goal}`}</Txt>
          {large ? null : <Txt role="note" color={c.soft}>workouts together{'\n'}this week</Txt>}
        </View>
        {standing.map(({ friend, x, y }) => <Climber key={friend.id} friend={friend} x={x} y={y} waved={state.waved.includes(friend.id)} plain={large} onWave={() => wave(friend)} />)}
      </View>
      <View style={s.foot}>
        <Txt role="strong" color={c.onForest} accessibilityLiveRegion="polite">{large && !last ? 'Workouts together this week' : said}</Txt>
        {large ? GROUP.friends.map((friend) => (
          <View key={friend.id} style={s.row}>
            <View><Txt role="strong" color={c.onForest}>{friend.name}</Txt><Txt role="note" color={c.onForestSoft}>{`${friend.done} of ${plural(friend.goal, 'workout')}. ${friend.line}.`}</Txt></View>
            <SignButton small point={false} label={state.waved.includes(friend.id) ? 'Wave again' : 'Wave'} onPress={() => wave(friend)} />
          </View>
        )) : null}
      </View>
    </Hill>
  );
}

function Climber({ friend, x, y, waved, plain, onWave }: { friend: Friend; x: number; y: number; waved: boolean; plain: boolean; onWave: () => void }) {
  const { reduceMotion } = useDemo();
  const [waves, setWaves] = useState(0);
  const hello = useSharedValue(waved ? 1 : 0);
  useEffect(() => { if (waved) hello.value = reduceMotion ? 1 : withDelay(260, withTiming(1, { duration: motion.step, easing: breeze })); }, [waved, hello, reduceMotion]);
  const bubble = useAnimatedStyle(() => ({ opacity: hello.value, transform: [{ translateY: (1 - hello.value) * 12 }] }));
  const faces = !friend.you && x > 200;
  const body = (
    <View style={s.climber}>
      {plain ? null : <Txt role="noteStrong" numberOfLines={1}>{friend.name}</Txt>}
      <Hiker height={FIGURE} look={LOOKS[friend.id]} waves={waves} flip={faces} />
      {plain || friend.you ? null : <Reanimated.View pointerEvents="none" style={[s.hello, faces ? s.helloLeft : s.helloRight, bubble]}><Txt role="tab">Hi!</Txt></Reanimated.View>}
    </View>
  );
  const place = [s.stand, { left: x - 38, top: y - FIGURE - (plain ? 0 : 20) }];
  if (friend.you || plain) return <View accessible accessibilityLabel={`${friend.name}, ${friend.done} of ${plural(friend.goal, 'workout')}`} style={place}>{body}</View>;
  return <Press label={`Wave to ${friend.name}. ${friend.done} of ${plural(friend.goal, 'workout')} done. ${friend.line}`} onPress={() => { setWaves((n) => n + 1); onWave(); }} style={place}>{body}</Press>;
}

const s = StyleSheet.create({
  section: { marginTop: -sp[32], paddingTop: sp[28] },
  head: { paddingLeft: size.gutter }, flag: { position: 'absolute' },
  stand: { position: 'absolute', width: sp[72] + sp[4] }, climber: { alignItems: 'center' },
  helloLeft: { left: -sp[18] }, helloRight: { right: -sp[18] }, hello: { position: 'absolute', top: sp[10], backgroundColor: c.glow, borderRadius: size.round, paddingHorizontal: sp[8], paddingVertical: sp[4] },
  foot: { backgroundColor: c.forest, paddingHorizontal: size.gutter, paddingTop: sp[16], paddingBottom: sp[40], gap: sp[16] }, row: { gap: sp[8], alignItems: 'flex-start' },
});
