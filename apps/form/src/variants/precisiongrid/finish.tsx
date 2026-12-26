// The finish. Every set you did leaves its place on the track and gathers round you, one dot for each, and the weight
// you lifted opens around them. Then the whole flower ripples, like a drop in still water. Tap it and it ripples again.
import { memo, useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { grouped, plural } from '../session/catalog';
import { finishFacts, type State } from '../session/model';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import { FINISH as F } from './finish.tokens';
import type { ScreenProps } from './index';
import { Align, useCount } from './motion';
import { C, G, R } from './tokens';
import { Button, Txt } from './ui';
import { trackLayout, useTrackRoom } from './workout-track';
import { W } from './workout.tokens';

const FLIGHT = F.fly + F.afterSets + (F.mostKiloDots + 40) * F.flyStep;

export function Finish({ state, act }: ScreenProps) {
  const facts = finishFacts(state);
  const { bottom, compact, fontScale } = useStage();
  const { gutter } = useTrackRoom();
  if (!facts) return null;
  const big = fontScale > W.bigText;
  const each = kilosPerDot(facts.kg);
  return (
    <View style={s.fill}>
      <ScrollView style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <Flower state={state} sets={facts.sets} kilos={Math.round(facts.kg / each)} field={compact || big ? F.fieldSmall : F.field} />
        <View style={{ paddingHorizontal: gutter }}>
          <Align y={G.m6}><Txt as="title" accessibilityRole="header">{facts.line}</Txt></Align>
          <Totals kg={facts.kg} minutes={facts.minutes} sets={facts.sets} />
          <Txt as="body" color={C.quiet}>{`${facts.week}. ${facts.kg > 0 ? `A red dot for every set, a dark one for every ${each} kg.` : 'A red dot for every set.'}`}</Txt>
        </View>
      </ScrollView>
      <View style={[s.footer, { paddingHorizontal: gutter, paddingBottom: bottom + (compact ? G.m2 : G.m3) }]}>
        <Button testID="t06-history" label="See it in your history" onPress={() => act({ type: 'leave-finish', to: 'history' })} style={s.go} />
        <Button tone="quiet" label="Done" onPress={() => act({ type: 'leave-finish', to: 'today' })} />
      </View>
    </View>
  );
}

const kilosPerDot = (kg: number) => F.kilos.find((step) => kg / step <= F.mostKiloDots) ?? F.kilos[F.kilos.length - 1];

function Totals({ kg, minutes, sets }: { kg: number; minutes: number; sets: number }) {
  const lifted = useCount(kg);
  const time = useCount(minutes);
  const count = useCount(sets);
  const lead = kg > 0;
  return (
    <View style={s.totals} accessible accessibilityLabel={`${lead ? `${grouped(kg)} kg lifted, ` : ''}${plural(minutes, 'minute')}, ${plural(sets, 'set')}`}>
      <View style={s.pair}>
        <Txt as="numeral">{lead ? grouped(lifted) : Math.round(time)}</Txt>
        <Txt as="lead">{lead ? 'kg lifted' : 'minutes'}</Txt>
      </View>
      <Txt as="lead">{lead ? `${Math.round(time)} minutes, ${plural(Math.round(count), 'set')}` : plural(Math.round(count), 'set')}</Txt>
    </View>
  );
}

type Seed = { x: number; y: number; fromX: number; fromY: number; size: number; color: string; wait: number };

function Flower({ state, sets, kilos, field }: { state: State; sets: number; kilos: number; field: number }) {
  const { width, compact, reduceMotion } = useStage();
  const { gutter, room } = useTrackRoom();
  const flight = useSharedValue(reduceMotion ? 1 : 0);
  const wave = useSharedValue(1);
  const dropX = useSharedValue(0);
  const dropY = useSharedValue(0);
  const middle = { x: width / 2, y: field / 2 };
  const seeds = useMemo<Seed[]>(() => {
    const logged = state.session?.logged ?? [];
    const track = trackLayout(state.plan.moves, state.session?.spot.move ?? 0, room, compact);
    const count = sets + kilos;
    const reach = Math.min(width, field) / 2 - F.edge;
    // The flower opens around the figure: the first dots stand clear of it, the last ones reach the edge of the page.
    const near = reach * F.inner;
    const spread = Math.min(F.spread, Math.sqrt((reach ** 2 - near ** 2) / Math.max(1, kilos)));
    const first = (near / spread) ** 2;
    return Array.from({ length: count }, (_, index) => {
      const isSet = index < sets;
      // Sets stand evenly round the figure, first one at the top; weight fills the space beyond them.
      const away = isSet ? reach * F.ring : Math.sqrt(index - sets + first) * spread;
      const angle = ((isSet ? (index / sets) * 360 - 90 : index * F.turn) * Math.PI) / 180;
      const from = isSet ? logged[index] : null;
      const part = (index - sets) / Math.max(1, kilos);
      return {
        x: Math.cos(angle) * away, y: Math.sin(angle) * away,
        // A set starts from its own dot on the track, which was just above; weight opens out of the middle.
        fromX: from ? gutter + (track.dots[from.move]?.[from.set] ?? 0) - middle.x : 0, fromY: from ? W.bar + W.track.height / 2 - middle.y : 0,
        size: (isSet ? F.setDot : F.kiloDot - (F.kiloDot - F.kiloLeast) * part) * spread, color: isSet ? C.red : C.ink,
        wait: (isSet ? 0 : F.afterSets) + index * F.flyStep,
      };
    });
  }, [state.session, state.plan.moves, sets, kilos, width, field, room, compact, gutter, middle.x, middle.y]);
  const reach = Math.min(width, field) / 2;
  const ripple = () => withTiming(F.rippleOver, { duration: F.ripple, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
  useEffect(() => {
    if (reduceMotion) { flight.value = 1; return; }
    flight.value = 0;
    flight.value = withTiming(1, { duration: FLIGHT, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    wave.value = 0;
    wave.value = withDelay(F.rippleFirst, withRepeat(withTiming(F.rippleOver, { duration: F.rippleEvery, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }), F.ripples, false, undefined, ReduceMotion.Never));
  }, [flight, wave, reduceMotion]);
  return (
    <Pressable accessible={false} tabIndex={-1} style={{ width, height: field }} onPress={(event) => {
      if (reduceMotion) return;
      dropX.value = (event.nativeEvent.locationX ?? middle.x) - middle.x;
      dropY.value = (event.nativeEvent.locationY ?? middle.y) - middle.y;
      wave.value = 0;
      wave.value = ripple();
    }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={{ position: 'absolute', left: middle.x, top: middle.y }}>
          {seeds.map((seed, index) => <Bloom key={index} seed={seed} flight={flight} wave={wave} dropX={dropX} dropY={dropY} reach={reach} />)}
        </View>
        <View style={[s.you, { top: middle.y - (field * F.figure) / 2 + field * F.figureDrop }]}>
          <Mover exerciseId={state.plan.moves[0].exercise} mode="cheer" floor={false} width={field * F.figure} height={field * F.figure} label="A figure with both arms in the air" />
        </View>
      </View>
    </Pressable>
  );
}

const Bloom = memo(function Bloom({ seed, flight, wave, dropX, dropY, reach }: { seed: Seed; flight: SharedValue<number>; wave: SharedValue<number>; dropX: SharedValue<number>; dropY: SharedValue<number>; reach: number }) {
  const motion = useAnimatedStyle(() => {
    const part = Math.min(1, Math.max(0, (flight.value * FLIGHT - seed.wait) / F.fly));
    const left = 1 - part;
    // Arrives a little past its place and settles back onto it.
    const there = 1 - left * left * left * (1 + F.back) + left * left * F.back;
    const x = seed.fromX + (seed.x - seed.fromX) * there;
    const y = seed.fromY + (seed.y - seed.fromY) * there;
    const dx = x - dropX.value;
    const dy = y - dropY.value;
    const away = Math.sqrt(dx * dx + dy * dy);
    const crest = Math.max(0, 1 - Math.abs(away / reach - wave.value) / F.rippleWide) * (wave.value > 0 && wave.value < F.rippleOver ? 1 : 0);
    const push = away > 1 ? (crest * F.ripplePush) / away : 0;
    return { transform: [{ translateX: x + dx * push - seed.size / 2 }, { translateY: y + dy * push - seed.size / 2 }, { scale: Math.min(1, (seed.fromX || seed.fromY ? 0.6 : 0) + part * 3) * (1 + crest * F.rippleLift) }] };
  });
  return <Reanimated.View style={[{ position: 'absolute', width: seed.size, height: seed.size, borderRadius: seed.size, backgroundColor: seed.color }, motion]} />;
});

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'space-between' },
  you: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  totals: { paddingVertical: G.m2 },
  pair: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: G.m3 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: G.m3, paddingTop: G.m3 },
  go: { flexGrow: 1, borderRadius: R.full },
});
