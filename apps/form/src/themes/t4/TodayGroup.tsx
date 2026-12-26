// The group on one shared hill. Each person stands as high as the workouts they have done this week, and the flag on the
// summit is raised as far as the group has come together.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { DAYS, GROUP, plural, type Friend } from '../t3t4-core/model';
import { useSeen } from '../t3t4-core/reveal';
import { breeze, Hill, pinePath, Press, SignButton, Txt } from './kit';
import { c, motion, size, sp } from './tokens';

const ART = 268;
const DISC = 54;
const SLOT = 84;
/** The three shoulders of the hill: how high, and where people stand across them. One workout is the first, three is the top. */
const LEDGES = [{ y: 222, spots: [0.13, 0.32] }, { y: 170, spots: [0.62, 0.46] }, { y: 119, spots: [0.79, 0.95] }] as const;
const POLE_FOOT = 118;
const POLE_TIP = 22;
const GROUND: Record<string, string> = { you: c.ochre, wren: c.lakePale, juniper: c.clayPale, sol: c.dawn };

export function TodayGroup() {
  const { state, act, reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const large = fontScale > 1.4;
  const { ref, seen } = useSeen(0.4);
  const [last, setLast] = useState<Friend | null>(null);
  const mine = state.history.filter((entry) => entry.kind === 'workout' && entry.ms >= DAYS[0].ms).length;
  const people: Friend[] = useMemo(() => [{ id: 'you', name: 'You', done: mine, goal: 3, line: '', you: true }, ...GROUP.friends], [mine]);
  const together = people.reduce((sum, friend) => sum + friend.done, 0);
  const hill = useMemo<P[]>(() => [[-12, 228], [width * 0.16, 221], [width * 0.33, 220], [width * 0.42, 172], [width * 0.67, 169], [width * 0.74, 121], [width * 0.86, 118], [width + 12, 124]], [width]);
  const hoist = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (seen) hoist.value = reduceMotion ? 1 : withDelay(300, withTiming(1, { duration: 1600, easing: breeze })); }, [seen, hoist, reduceMotion]);
  const rise = Math.min(1, together / GROUP.goal) * (POLE_FOOT - POLE_TIP - 24);
  const flag = useAnimatedStyle(() => ({ transform: [{ translateY: -rise * hoist.value }] }), [rise]);
  const taken = [0, 0, 0];
  const standing = people.map((friend) => { const ledge = Math.min(3, Math.max(1, friend.done)) - 1; const spot = LEDGES[ledge].spots[taken[ledge]++ % 2]; return { friend, x: spot * width, y: LEDGES[ledge].y }; });
  const send = (friend: Friend) => { act({ type: 'wave', id: friend.id }); setLast(friend); };
  const said = last ? `Sent to ${last.name}. ${last.line}.` : 'Tap a friend to send encouragement.';
  return (
    <Hill color={c.day} seed={17} crest={24} flush style={s.section}>
      <View ref={ref} style={{ height: ART }}>
        <Svg width={width} height={ART} style={StyleSheet.absoluteFill}>
          <Path d={`M0 190 C${width * 0.2} 130 ${width * 0.34} 160 ${width * 0.5} 120 C${width * 0.66} 84 ${width * 0.8} 70 ${width} 96 L${width} ${ART} L0 ${ART} Z`} fill={c.mist} />
          <Path d={`M${width * 0.95} ${POLE_FOOT + 4} L${width * 0.95} ${POLE_TIP}`} stroke={c.bark} strokeWidth={4} strokeLinecap="round" />
          <Path d={`${pinePath(width * 0.535, 180, 58)} ${pinePath(width * 0.995, 128, 46)}`} fill={c.fern} />
          <Path d={`${smooth(hill, false)} L${width} ${ART} L0 ${ART} Z`} fill={c.moss} />
          <Path d={smooth([[-10, 264], [width * 0.22, 240], [width * 0.4, 240], [width * 0.52, 194], [width * 0.76, 184], [width * 0.86, 136], [width * 0.95, 124]], false)} stroke={c.day} strokeWidth={5} strokeDasharray="1 11" strokeLinecap="round" fill="none" />
        </Svg>
        <Reanimated.View pointerEvents="none" style={[s.flag, { left: width * 0.95 - 34, top: POLE_FOOT - 24 }, flag]}><Svg width={34} height={24}><Path d="M34 1 L3 11 L34 22 Z" fill={c.clay} /></Svg></Reanimated.View>
        <View style={[s.head, { maxWidth: width * (large ? 0.86 : 0.54) }]}>
          <Txt role="heading" accessibilityRole="header">{GROUP.name}</Txt>
          <Txt role="number" accessibilityLabel={`${together} of ${GROUP.goal} workouts together this week`}>{`${together} of ${GROUP.goal}`}</Txt>
          {large ? null : <Txt>workouts{'\n'}this week</Txt>}
        </View>
        {standing.map(({ friend, x, y }) => <Person key={friend.id} friend={friend} x={x} y={y} sent={state.waved.includes(friend.id)} plain={large} onSend={() => send(friend)} />)}
      </View>
      <View style={s.foot}>
        <Txt role="strong" color={c.onForest} accessibilityLiveRegion="polite">{large && !last ? 'Workouts together this week' : said}</Txt>
        {large ? GROUP.friends.map((friend) => (
          <View key={friend.id} style={s.row}>
            <View><Txt role="strong" color={c.onForest}>{friend.name}</Txt><Txt color={c.onForest}>{`${friend.done} of ${plural(friend.goal, 'workout')}. ${friend.line}.`}</Txt></View>
            <SignButton small point={false} label={state.waved.includes(friend.id) ? `Sent to ${friend.name}` : 'Send encouragement'} hint={`To ${friend.name}`} onPress={() => send(friend)} />
          </View>
        )) : null}
      </View>
    </Hill>
  );
}

/** One of three parts of the ring round a disc, for each workout of the week's three. */
function part(i: number): string {
  const [from, to] = [-90 + i * 120 + 10, -90 + i * 120 + 110].map((deg) => (deg * Math.PI) / 180);
  const at = (a: number) => `${27 + Math.cos(a) * 24.5} ${27 + Math.sin(a) * 24.5}`;
  return `M${at(from)} A24.5 24.5 0 0 1 ${at(to)}`;
}
/** Initials on a disc, ringed by the week's workouts. Encouragement lands as a warm light that spreads over their ground. */
function Person({ friend, x, y, sent, plain, onSend }: { friend: Friend; x: number; y: number; sent: boolean; plain: boolean; onSend: () => void }) {
  const { reduceMotion } = useDemo();
  const [times, setTimes] = useState(0);
  const light = useSharedValue(sent ? 1 : 0);
  useEffect(() => {
    if (!times) return;
    light.value = reduceMotion ? 1 : 0;
    if (!reduceMotion) light.value = withTiming(1, { duration: motion.trail, easing: breeze });
  }, [times, light, reduceMotion]);
  const glow = useAnimatedStyle(() => ({ opacity: Math.min(1, light.value * 2), transform: [{ scale: 0.35 + light.value * 0.65 }] }));
  const body = (
    <View style={s.person}>
      {plain ? null : <Txt role="strong" numberOfLines={1} style={s.name}>{friend.name}</Txt>}
      <View style={s.disc}>
        <Reanimated.View style={[s.light, glow]}><Svg width={DISC * 1.9} height={DISC * 1.9}><Defs><RadialGradient id={`t4warm${friend.id}`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0.35" stopColor={c.sun} stopOpacity={0.85} /><Stop offset="1" stopColor={c.sun} stopOpacity={0} /></RadialGradient></Defs><Circle cx={DISC * 0.95} cy={DISC * 0.95} r={DISC * 0.95} fill={`url(#t4warm${friend.id})`} /></Svg></Reanimated.View>
        <Svg width={DISC} height={DISC} style={StyleSheet.absoluteFill}>
          <Circle cx={27} cy={27} r={27} fill={c.day} /><Circle cx={27} cy={27} r={19.5} fill={GROUND[friend.id]} />
          {[0, 1, 2].map((i) => <Path key={i} d={part(i)} stroke={i < friend.done ? c.forest : c.sage} strokeWidth={5} fill="none" />)}
        </Svg>
        <Txt role="tab" style={s.initial}>{friend.you ? 'A' : friend.name[0]}</Txt>
      </View>
    </View>
  );
  const place = [s.stand, { left: x - SLOT / 2, top: y - DISC + 6 - (plain ? 0 : 26) }];
  const facts = `${friend.done} of ${plural(friend.goal, 'workout')} this week`;
  if (friend.you || plain) return <View accessible accessibilityLabel={`${friend.name}, ${facts}`} style={place}>{body}</View>;
  return <Press label={`Send encouragement to ${friend.name}. ${facts}. ${friend.line}`} onPress={() => { setTimes((n) => n + 1); onSend(); }} style={place}>{body}</Press>;
}

const s = StyleSheet.create({
  section: { marginTop: -sp[32], paddingTop: sp[28] },
  head: { paddingLeft: size.gutter }, flag: { position: 'absolute' },
  stand: { position: 'absolute', width: SLOT }, person: { alignItems: 'center' }, name: { paddingBottom: sp[2], zIndex: 1 },
  disc: { width: DISC, height: DISC, alignItems: 'center', justifyContent: 'center' }, light: { position: 'absolute', left: -DISC * 0.45, top: -DISC * 0.45 }, initial: { fontSize: sp[20], lineHeight: sp[24] },
  foot: { backgroundColor: c.forest, paddingHorizontal: size.gutter, paddingTop: sp[16], paddingBottom: sp[40], gap: sp[16] }, row: { gap: sp[8], alignItems: 'flex-start' },
});
