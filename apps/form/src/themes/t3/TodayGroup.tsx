// The group as one shared bouquet: a stem for each person, taller with every workout. A kind word lifts their stem once.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth } from '../t3t4-core/draw';
import { GROUP, plural, type Friend } from '../t3t4-core/model';
import { useSeen } from '../t3t4-core/reveal';
import { OpenFlower } from './HistoryArt';
import { Button, Icon, Paper, Press, Txt } from './kit';
import { madeThisWeek } from './TodayDay';
import { c, motion, size, sp } from './tokens';

/** Each person's flower and their place in the bunch, as a share of its width. You always stand in the middle. */
const PLACE: Record<string, { flower: number; x: number }> = { juniper: { flower: 1, x: 0.13 }, wren: { flower: 0, x: 0.375 }, you: { flower: 3, x: 0.625 }, sol: { flower: 4, x: 0.87 } };
const ART = 236;
const HEAD = 74;

export function TodayGroup() {
  const { state, act } = useDemo();
  const { width, fontScale } = useRoom();
  const { ref, seen } = useSeen(0.35);
  const big = fontScale > 1.4;
  const mine = madeThisWeek(state);
  const you: Friend = { id: 'you', name: 'You', done: Math.min(mine, 3), goal: 3, line: mine >= 3 ? 'Your week is complete' : 'Your next workout adds to your flower', you: true };
  const people = [...GROUP.friends, you].sort((a, b) => PLACE[a.id].x - PLACE[b.id].x);
  const [who, setWho] = useState(() => GROUP.friends.find((one) => !state.waved.includes(one.id))?.id ?? 'you');
  const chosen = people.find((one) => one.id === who) ?? you;
  const sent = state.waved.includes(chosen.id);
  const together = people.reduce((sum, one) => sum + one.done, 0);
  const inner = width - size.gutter * 2 + sp[14] * 2 - sp[10] * 2;
  const mouth = { x: inner / 2, y: ART - 66 };
  const place = (one: Friend) => ({ x: PLACE[one.id].x * inner, y: HEAD / 2 + 2 + (1 - one.done / one.goal) * 76 });
  return (
    <View style={s.block}>
      <Paper color={c.butterPale} seed={31} r={44} wander={7} style={s.ground}>
        <View style={s.head}>
          <Txt role="title" accessibilityRole="header">{GROUP.name}</Txt>
          <Txt role="body"><Txt role="strong">{together} of {GROUP.goal}</Txt> workouts together this week</Txt>
        </View>
        <View ref={ref} style={{ height: ART }}>
          {people.map((one, i) => {
            const { x, y } = place(one);
            return (
              <Rise key={one.id} seen={seen} order={i} sent={state.waved.includes(one.id)}>
                <Svg width={inner} height={ART}>
                  <Path d={smooth([[mouth.x + (i - 1.5) * 9, mouth.y + 14], [mouth.x + (x - mouth.x) * 0.5, mouth.y - (mouth.y - y) * 0.34], [x, y]], false)} stroke={i % 2 ? c.leaf : c.olive} strokeWidth={4.5} strokeLinecap="round" fill="none" />
                  <Path d="M0 0 C6 -14 22 -18 34 -12 C26 2 12 8 0 0 Z" fill={i % 2 ? c.olive : c.leaf} transform={`translate(${mouth.x + (x - mouth.x) * 0.44} ${mouth.y - (mouth.y - y) * 0.28}) rotate(${x < mouth.x ? 196 : -16}) scale(0.8)`} />
                </Svg>
              </Rise>
            );
          })}
          <View pointerEvents="none" style={[s.vase, { left: mouth.x - VASE.w / 2 }]}>
            <Svg width={VASE.w} height={VASE.h} viewBox="0 0 104 78">
              <Path d="M14 6 C36 1 70 1 90 6 C88 18 98 28 100 44 C102 62 90 74 52 75 C14 74 2 62 4 44 C6 28 16 18 14 6 Z" fill={c.blue} />
              <Path d="M18 40 q17 -10 34 0 t34 0" stroke={c.paper} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.85} />
            </Svg>
          </View>
          {people.map((one, i) => {
            const { x, y } = place(one);
            const on = one.id === who;
            return (
              <Press key={one.id} selected={on} label={`${one.name}, ${one.done} of ${plural(one.goal, 'workout')}`} hint="Shows more about them" onPress={() => setWho(one.id)} tip={0} style={[s.person, { left: x - inner / 8, width: inner / 4, top: y - HEAD / 2 }]}>
                <Rise seen={seen} order={i} sent={state.waved.includes(one.id)} plain>
                  <OpenFlower index={PLACE[one.id].flower} size={HEAD} petals={one.goal * 2} open={one.done * 2} />
                  <Paper color={on ? c.terracotta : c.paper} seed={i + 41} r={14} wander={1} lift={!on} style={[s.name, big && s.nameBig]}><Txt role={big ? 'tab' : 'noteStrong'} color={on ? c.onDark : c.ink} numberOfLines={1}>{one.name}</Txt></Paper>
                </Rise>
              </Press>
            );
          })}
        </View>
        <Paper color={c.paper} seed={36} r={26} lift={false} style={[s.about, big && s.stacked]}>
          <View style={big ? undefined : s.grow} accessibilityLiveRegion="polite">
            <Txt role="strong">{chosen.name}, {chosen.done} of {chosen.goal}</Txt>
            <Txt role="note" color={c.ink}>{chosen.line}</Txt>
          </View>
          {chosen.you ? null : sent
            ? <View style={s.sent} accessibilityLiveRegion="polite"><Icon name="check" size={22} color={c.leaf} /><Txt role="noteStrong" color={c.leafDeep}>Sent to {chosen.name}</Txt></View>
            : <Button small label="Say well done" onPress={() => act({ type: 'wave', id: chosen.id })} hint={`Sends it to ${chosen.name}`} />}
        </Paper>
      </Paper>
    </View>
  );
}
const VASE = { w: 104, h: 78 } as const;

/** A stem slides up into the vase when the group is first seen, and lifts once when someone says well done. */
function Rise({ seen, order, sent, plain, children }: { seen: boolean; order: number; sent: boolean; plain?: boolean; children: React.ReactNode }) {
  const { reduceMotion } = useDemo();
  const up = useSharedValue(reduceMotion ? 1 : 0);
  const lift = useSharedValue(0);
  const [before] = useState(sent);
  useEffect(() => { if (reduceMotion) up.value = 1; else if (seen) up.value = withDelay(order * 90, withSpring(1, motion.lay)); }, [seen, reduceMotion, order, up]);
  useEffect(() => { if (sent && !before && !reduceMotion) lift.value = withSequence(withTiming(1, { duration: 260 }), withSpring(0, motion.lay)); }, [sent, before, reduceMotion, lift]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 34 - lift.value * 18 }] }));
  return <Reanimated.View pointerEvents={plain ? undefined : 'none'} style={[plain ? s.bloom : StyleSheet.absoluteFill, moved]}>{children}</Reanimated.View>;
}

const s = StyleSheet.create({
  block: { marginTop: sp[24], marginHorizontal: -sp[14] },
  ground: { paddingHorizontal: sp[10], paddingTop: sp[24], paddingBottom: sp[16], gap: sp[10] },
  head: { paddingHorizontal: sp[14], gap: sp[2] },
  vase: { position: 'absolute', bottom: 0 },
  person: { position: 'absolute' },
  bloom: { alignItems: 'center' },
  name: { marginTop: -sp[6], paddingHorizontal: sp[12], paddingVertical: sp[4] },
  nameBig: { paddingHorizontal: sp[8] },
  about: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingLeft: sp[18], paddingRight: sp[10], paddingVertical: sp[10], minHeight: size.button + sp[14] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  grow: { flex: 1 },
  sent: { flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingRight: sp[8], minHeight: size.touch },
});
