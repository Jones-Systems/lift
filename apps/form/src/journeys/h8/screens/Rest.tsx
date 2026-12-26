import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../../features/shared/motion';
import { clock, useApp, useNow, useTheme } from '../app';
import { moves } from '../data/sample';
import { nextOpen, slot, type Live } from '../data/state';
import { Figure } from '../parts/Figure';
import { gradient, shadow } from '../parts/paint';
import { Button, Page, Paper, T } from '../parts/ui';
import { base } from '../theme.tokens';
import { restPage as s, water, wk } from './workout.tokens';
import { Bar, Nothing, setText, useRoom, valueOf, Vine } from './workoutParts';
import { Marble } from './workoutMarble';

/** One breath: four seconds in, six out. */
const IN = 4000, OUT = 6000;

export function Rest() {
  const { state: { live } } = useApp();
  if (!live) return <Nothing title="Nothing to rest from yet" text="Look over today’s workout first, then begin when you are ready." />;
  return <Resting live={live} />;
}

function Resting({ live }: { live: Live }) {
  const { send, go, calm, current } = useApp();
  const { c, composed } = useTheme();
  const room = useRoom(), insets = useSafeAreaInsets();
  const rest = live.rest, now = useNow(250, !!rest);
  const left = rest ? Math.max(0, rest.startedAt + rest.seconds * 1000 - now) : 0, over = left <= 0;
  const next = nextOpen(live, live.at), planned = next && live.workout.moves[next.move];
  const last = live.last?.split('-').map(Number);
  // Life of the picture: full while there is plenty of rest left, still by the time it is over.
  const life = useSharedValue(over ? 0 : Math.min(1, 0.12 + left / 60000)), breath = useSharedValue(0);
  useEffect(() => { life.value = over ? 0 : Math.min(1, 0.12 + left / 60000); }, [left, over, life]);
  useEffect(() => {
    if (calm || !current) { breath.value = 0; return undefined; }
    const since = rest ? (Date.now() - rest.startedAt) % (IN + OUT) : 0;
    const wait = setTimeout(() => {
      breath.value = withRepeat(withTiming(1, { duration: IN + OUT, easing: t => { 'worklet'; const u = t * (IN + OUT); return u < IN ? 0.5 - 0.5 * Math.cos(Math.PI * u / IN) : 0.5 + 0.5 * Math.cos(Math.PI * (u - IN) / OUT); }, reduceMotion: ReduceMotion.Never }), -1, false);
    }, since ? IN + OUT - since : 0);
    return () => { clearTimeout(wait); cancelAnimation(breath); };
  }, [calm, current, rest, breath]);
  const told = useRef(over);
  useEffect(() => { if (over && !told.current && current) haptic('success'); told.current = over; }, [over, current]);

  const begin = () => { send({ type: 'rest-over' }); if (next) send({ type: 'look-at', ...next }); go('set'); };
  const change = () => { if (!last) return; send({ type: 'look-at', move: last[0], set: last[1] }); go('set', undefined, 'back'); };
  const phase = rest ? (now - rest.startedAt) % (IN + OUT) : 0;
  const cue = over ? 'Whenever you are ready' : phase < IN ? 'Breathe in' : 'And slowly out';
  const heading = !next ? 'Every set is done' : next.move === last?.[0] ? 'Next, set ' + (next.set + 1) + ' of ' + planned!.sets.length : 'Next movement';
  const field = { time: over ? null : clock(left), cue, life, breath, tight: room.tight };

  return <Page header={false} scroll={false} tone={composed ? 'rest' : 'page'} style={wk.bare}>
    <View style={s.strip}>
      <Bar live={live} onDeep={composed} />
      <Vine live={live} at={next} onDeep={composed} onPick={(move, set) => { send({ type: 'look-at', move, set }); go('set'); }} />
    </View>
    {composed ? <Endpaper {...field} /> : <Water {...field} />}
    <View style={[s.card, { paddingBottom: insets.bottom + s.foot.paddingBottom }]}>
      {composed ? <View style={[s.sheet, shadow('0 -8px 24px #1E130B40')]}><Paper /></View> : <View style={[s.sheetSoft, { backgroundColor: c.raised }, shadow('0 -8px 30px #193D3817')]} />}
      {next && planned ? <View style={s.next}>
        <View style={s.words}>
          <T role="note" tone="soft">{heading}</T>
          <T role={room.tight ? 'subheading' : 'heading'} accessibilityRole="header">{moves[planned.move].name}</T>
          <T tone="soft">{setText(planned.move, valueOf(live, next.move, next.set))}</T>
        </View>
        <Figure move={planned.move} size={room.tight ? s.figureTight : s.figure} />
      </View> : <T role="heading">{heading}</T>}
      <View style={s.pair}>
        {!over && <View style={wk.half}><Button kind="soft" icon="plus" label="15 seconds" hint="Adds to this rest" onPress={() => send({ type: 'rest-add', seconds: 15 })} style={s.soft} testID="rest-add" /></View>}
        {last && live.logged[slot(last[0], last[1])] && <View style={wk.half}><Button kind="soft" icon="undo" label={'Change set ' + (last[1] + 1)} onPress={change} style={s.soft} testID="change-last" /></View>}
      </View>
      <Button label={!next ? 'Finish the workout' : over ? 'Begin set ' + (next.set + 1) : 'I’m ready for set ' + (next.set + 1)} testID="next-set"
        onPress={next ? begin : () => { send({ type: 'finish' }); go('finish'); }} />
    </View>
  </Page>;
}

type Field = { time: string | null; cue: string; life: SharedValue<number>; breath: SharedValue<number>; tight: boolean };
/** The label on the endpaper, solid so the time always reads clearly. */
function Endpaper({ time, cue, life, breath, tight }: Field) {
  const { c } = useTheme();
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.022 * breath.value }] }));
  return <View style={s.field}>
    <Marble life={life} breath={breath} />
    <Reanimated.View style={[s.plate, tight && s.plateTight, { backgroundColor: c.raised }, shadow('0 2px 4px #1E130B59, 0 16px 36px #1E130B66'), swell]}>
      <View pointerEvents="none" style={[s.rim, { borderColor: c.accent }]} />
      {time ? <><T role="note" tone="accentInk">Rest</T>
        <T role="figureLarge" tabular style={tight ? s.timeTight : s.time} accessibilityLabel={time + ' of rest left'}>{time}</T></>
        : <><T role="note" tone="accentInk">Your rest is complete</T><T role="hero" accessibilityLiveRegion="polite">Ready</T></>}
      <T role="lead" tone="soft" center style={s.breath}>{cue}</T>
    </Reanimated.View>
  </View>;
}

/** Friendly rests by the water: the sun climbs as you recover. */
function Water({ time, cue, life, breath, tight }: Field) {
  const { calm, current } = useApp();
  const { c } = useTheme();
  const size = tight ? water.sunTight : water.sun, round = { width: size, height: size, borderRadius: size / 2 };
  const rise = useSharedValue(life.value);
  useEffect(() => { rise.value = calm ? life.value : withTiming(life.value, { duration: 900, reduceMotion: ReduceMotion.Never }); });
  const climb = useAnimatedStyle(() => ({ transform: [{ translateY: -22 + 44 * rise.value }] }));
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 1.06 + 0.2 * breath.value }], opacity: 0.34 - 0.12 * breath.value }));
  const outer = useAnimatedStyle(() => ({ transform: [{ scale: 1.12 + 0.42 * breath.value }], opacity: 0.2 - 0.1 * breath.value }));
  return <View style={s.field}>
    <View style={[s.picture, gradient(water.sky)]} />
    <Reanimated.View style={[base.center, climb]}>
      <Reanimated.View style={[water.ring, round, { backgroundColor: water.haze }, outer]} />
      <Reanimated.View style={[water.ring, round, { backgroundColor: water.haze }, halo]} />
      <View style={[round, base.center, gradient(water.light)]}>
        {time ? <T role="figureLarge" tabular style={tight ? s.timeTight : s.timeSun} accessibilityLabel={time + ' of rest left'}>{time}</T> : <T role="hero" accessibilityLiveRegion="polite">Ready</T>}
        <T role="note" center>{cue}</T>
      </View>
    </Reanimated.View>
    <View style={s.picture} pointerEvents="none">{water.waves.map((w, i) => <Wave key={i} {...w} still={calm || !current} />)}</View>
  </View>;
}
function Wave({ height, amp, wide, ms, color, still }: { height: number; amp: number; wide: number; ms: number; color: string; still: boolean }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (still) return undefined;
    x.value = 0; x.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(x);
  }, [still, ms, x]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -wide * x.value }] }));
  const count = Math.ceil(440 / wide) + 2, half = wide / 2;
  const d = `M0 ${amp}` + Array.from({ length: count * 2 }, (_, i) => `q${half / 2} ${i % 2 ? amp * 1.6 : -amp * 1.6} ${half} 0`).join('') + `V${height}H0Z`;
  return <Reanimated.View style={[water.wave, slide]}><Svg width={wide * count} height={height}><Path d={d} fill={color} /></Svg></Reanimated.View>;
}
