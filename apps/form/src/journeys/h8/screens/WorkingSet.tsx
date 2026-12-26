import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock, useApp, useNow, useTheme } from '../app';
import { dayMonth, loadText, moves } from '../data/sample';
import { ornamentOf, slot, type Live } from '../data/state';
import { Figure } from '../parts/Figure';
import { Icon } from '../parts/Icon';
import { Ornament } from '../parts/Ornament';
import { gradient, shadow } from '../parts/paint';
import { Button, Page, Paper, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { setPage as s, sunSet as f, wk } from './workout.tokens';
import { Bar, lastTime, Nothing, Rolling, useRoom, useTones, Vine } from './workoutParts';
import { useWorkingSet } from './workoutSet';

export function WorkingSet() {
  const { state: { live } } = useApp();
  const { composed } = useTheme();
  if (!live) return <Nothing title="No workout is open" text="Look over today’s workout first, then begin when you are ready." />;
  return composed ? <Composed live={live} /> : <Friendly live={live} />;
}

/** The way back to a rest that is still running, after stepping away to look at a set. */
function StillResting({ live }: { live: Live }) {
  const { go } = useApp();
  const { c } = useTheme();
  const now = useNow(1000, !!live.rest);
  const left = live.rest ? live.rest.startedAt + live.rest.seconds * 1000 - now : 0;
  if (left <= 0) return null;
  return <Tap label={'Back to your rest, ' + Math.round(left / 1000) + ' seconds left'} onPress={() => go('rest', undefined, 'back')} style={[s.chip, { backgroundColor: c.sunk }]}>
    <Icon name="clock" color={c.ink} size={20} /><T role="note" tabular>Resting {clock(left)}</T></Tap>;
}

function Composed({ live }: { live: Live }) {
  const { state: { settings }, go, calm } = useApp();
  const { c } = useTheme();
  const room = useRoom();
  const insets = useSafeAreaInsets();
  const set = useWorkingSet(live);
  const compact = room.tight;
  const [stage, measure] = useState(compact ? 150 : 250);
  const m = moves[set.move], value = set.value;
  const advanced = settings.detail === 'advanced';
  const before = advanced ? lastTime(set.move, set.at.set) : null;
  const size = Math.max(120, Math.min(room.width - 60, stage - 6));

  return <Page header={false} scroll={false} style={wk.bare}>
    <Bar live={live} />
    <Vine live={live} at={set.at} onPick={set.pick} />
    <ScrollView style={base.fill} contentContainerStyle={s.upper} showsVerticalScrollIndicator={false}>
      <View style={s.head}>
        <T role={compact ? 'heading' : 'title'} accessibilityRole="header">{m.name}</T>
        <T role={compact ? 'body' : 'lead'} tone="soft">{m.cue}</T>
      </View>
      <View style={s.stage} onLayout={e => measure(e.nativeEvent.layout.height - s.stage.paddingBottom)}>
        <View pointerEvents="none" style={[s.glow, gradient(`radial-gradient(46% 52% at 50% 56%, ${c.raised} 0%, ${c.raised}00 100%)`)]} />
        <Tap label={'How to do the ' + m.name.toLowerCase()} onPress={() => go('movement', { move: set.move }, 'rise')}><Figure move={set.move} size={size} /></Tap>
        <View style={s.how}><StillResting live={live} /></View>
      </View>
    </ScrollView>
    <View style={[compact ? s.panelTight : s.panel, { paddingBottom: insets.bottom + s.foot.paddingBottom }]}>
      <View style={[s.cloth, shadow('0 -10px 26px #2B1D1326')]}><Paper tone="deep" /></View>
      {!compact && <Seal live={live} landed={set.landed} calm={calm} />}
      <View style={compact ? null : s.title}>
        <T role="heading" tone="onDeep" accessibilityLiveRegion="polite">{set.allDone && !set.landed ? 'Every set is done' : 'Set ' + (set.at.set + 1) + ' of ' + set.planned.sets.length}</T>
        {before && <T role="note" tone="onDeepSoft">{dayMonth(before.date)}: {before.set.reps} × {loadText(set.move, before.set.load)}</T>}
      </View>
      <View style={s.dials}>
        <Dial value={value.reps} unit={value.reps === 1 ? 'rep' : 'reps'} name="repetitions" step={1} onChange={reps => set.change({ reps: Math.max(1, reps) })} />
        {m.bodyweight && !value.load ? <View style={s.dial}><View style={s.noWeight}><T role="heading" tone="onDeep">Bodyweight</T></View>
          <T role="note" tone="onDeepSoft">Nothing to set. You are the weight.</T></View>
          : <Dial value={m.pair ? value.load / 2 : value.load} unit={m.pair ? 'lb each' : 'lb'} name={m.pair ? 'pounds in each hand' : 'pounds'} step={5}
            onChange={n => set.change({ load: Math.max(5, n) * (m.pair ? 2 : 1) })} />}
      </View>
      {advanced && <Effort value={value.effort} onChange={effort => set.change({ effort })} />}
      <View style={s.main}><Button kind="onDeep" label={set.main.label} icon={set.landed ? 'check' : undefined} onPress={set.main.press} feel="success" testID="log" /></View>
      {set.undo && <Tap onPress={set.undo} style={s.under} label="Undo this set"><T role="label" tone="onDeep">Undo this set</T></Tap>}
    </View>
  </Page>;
}

/** The ornament as a seal across the edge of the cloth: it swells as the new leaf inks in. */
function Seal({ live, landed, calm }: { live: Live; landed: boolean; calm: boolean }) {
  const { c, motion } = useTheme();
  const tones = useTones(), swell = useSharedValue(0);
  useEffect(() => {
    if (!landed || calm) return;
    swell.value = withSequence(withTiming(1, { duration: motion.settle * 0.7, easing: Easing.bezier(0.2, 0.8, 0.2, 1), reduceMotion: ReduceMotion.Never }),
      withDelay(180, withTiming(0, { duration: motion.settle, reduceMotion: ReduceMotion.Never })));
  }, [landed, calm, motion.settle, swell]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.2 * swell.value }, { rotate: -5 * swell.value + 'deg' }] }));
  const of = ornamentOf(live), done = of.done.reduce((a, b) => a + b, 0), all = of.plan.reduce((a, b) => a + b, 0);
  return <Reanimated.View style={[s.seal, { backgroundColor: c.raised }, shadow('0 1px 0 #FFFFFF inset, 0 3px 6px #1E130B40, 0 10px 22px #1E130B40'), style]}>
    <Ornament of={of} size={s.sealSize} tones={tones} fresh={landed ? live.last : null} label={done + ' of ' + all + ' sets done in this workout'} />
  </Reanimated.View>;
}

function Dial({ value, unit, name, step, onChange }: { value: number; unit: string; name: string; step: number; onChange: (n: number) => void }) {
  const { c } = useTheme();
  const key = (icon: 'minus' | 'plus', to: number) => <View style={wk.half}><Tap label={(icon === 'plus' ? 'More ' : 'Fewer ') + name} onPress={() => onChange(to)} testID={icon + '-' + step}
    style={[s.key, { backgroundColor: s.keyFill }, shadow(s.keyEdge)]}><Icon name={icon} color={c.onDeep} size={24} /></Tap></View>;
  return <View style={s.dial}>
    <View style={s.read} accessible accessibilityLabel={value + ' ' + name}><Rolling value={value} color={c.onDeep} /><T tone="onDeepSoft">{unit}</T></View>
    <View style={s.keys}>{key('minus', value - step)}{key('plus', value + step)}</View>
  </View>;
}

/** Advanced only: repetitions left in reserve. */
function Effort({ value, onChange }: { value?: number; onChange: (n: number) => void }) {
  const { c, composed } = useTheme();
  const on = composed ? c.raised : c.action, off = composed ? s.keyFill : c.sunk;
  return <View style={s.extra}>
    <T role="note" tone={composed ? 'onDeepSoft' : 'soft'}>Reps you had left in reserve</T>
    <View style={s.effort} role="radiogroup" aria-label="Reps left in reserve">{[0, 1, 2, 3, 4].map(n => <View key={n} style={wk.half}>
      <Tap role="radio" checked={value === n} label={n === 4 ? 'Four or more' : String(n)} onPress={() => onChange(n)} style={[s.effortMark, { backgroundColor: value === n ? on : off }]}>
        <T role="label" color={value === n ? (composed ? c.ink : c.onAction) : composed ? c.onDeep : c.ink}>{n === 4 ? '4+' : n}</T></Tap></View>)}</View>
  </View>;
}

function Friendly({ live }: { live: Live }) {
  const { state: { settings }, go, calm } = useApp();
  const { c } = useTheme();
  const room = useRoom(), insets = useSafeAreaInsets();
  const set = useWorkingSet(live), tones = useTones();
  const [stage, measure] = useState(room.tight ? 160 : 250);
  const m = moves[set.move], value = set.value;
  const advanced = settings.detail === 'advanced', before = advanced ? lastTime(set.move, set.at.set) : null;
  const sun = Math.max(130, Math.min(room.width - 80, stage - 8));
  const hop = useSharedValue(0), ripple = useSharedValue(0);
  useEffect(() => {
    if (!set.landed || calm) return;
    hop.value = withSequence(withSpring(1, { stiffness: 420, damping: 9, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 220, damping: 12, reduceMotion: ReduceMotion.Never }));
    ripple.value = 0; ripple.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [set.landed, calm, hop, ripple]);
  const bob = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * hop.value }] }));
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.55 * ripple.value }], opacity: ripple.value === 0 ? 0 : 0.8 * (1 - ripple.value) }));
  const round = { width: sun, height: sun, borderRadius: sun / 2 };
  return <Page header={false} scroll={false} style={wk.bare}>
    <Bar live={live} />
    <Vine live={live} at={set.at} onPick={set.pick} />
    <ScrollView style={base.fill} contentContainerStyle={s.upper} showsVerticalScrollIndicator={false}>
      <View style={f.stage} onLayout={e => measure(e.nativeEvent.layout.height)}>
        <Reanimated.View style={[f.ring, round, { borderColor: c.accent }, ring]} />
        <Reanimated.View style={bob}>
          <Tap label={'How to do the ' + m.name.toLowerCase()} onPress={() => go('movement', { move: set.move }, 'rise')} style={[round, base.center, gradient(f.light)]}>
            <Figure move={set.move} size={sun * 0.86} edge={c.accentWash} /></Tap>
        </Reanimated.View>
        <View style={s.how}><StillResting live={live} /></View>
      </View>
      <View style={f.words}>
        <T role="title" center accessibilityRole="header">{m.name}</T>
        <T center tone="soft">{m.cue}</T>
      </View>
    </ScrollView>
    <View style={[f.card, { backgroundColor: c.raised, paddingBottom: insets.bottom + s.foot.paddingBottom }, shadow('0 -8px 30px #193D3817')]}>
      <View style={f.head}>
        <View style={base.shrink}><T role="heading">{set.allDone && !set.landed ? 'All done!' : 'Set ' + (set.at.set + 1) + ' of ' + set.planned.sets.length}</T>
          {before && <T role="note" tone="soft">{dayMonth(before.date)}: {before.set.reps} × {loadText(set.move, before.set.load)}</T>}</View>
        <Ornament of={ornamentOf(live)} size={f.flower} tones={tones} fresh={set.landed ? slot(set.at.move, set.at.set) : null} label="Your workout, one leaf for each set" />
      </View>
      <Counter value={value.reps} unit="reps" name="repetitions" step={1} onChange={reps => set.change({ reps: Math.max(1, reps) })} />
      {m.bodyweight && !value.load ? <View style={[f.counter, base.center, { backgroundColor: c.accentWash }]}><T role="label">Bodyweight</T></View>
        : <Counter value={m.pair ? value.load / 2 : value.load} unit={m.pair ? 'lb each' : 'lb'} name={m.pair ? 'pounds in each hand' : 'pounds'} step={5}
          onChange={n => set.change({ load: Math.max(5, n) * (m.pair ? 2 : 1) })} />}
      {advanced && <Effort value={value.effort} onChange={effort => set.change({ effort })} />}
      <Button label={set.main.label} icon={set.landed ? 'check' : undefined} onPress={set.main.press} feel="success" testID="log" />
      {set.undo && <Tap onPress={set.undo} style={s.under} label="Undo this set"><T role="label" tone="accentInk">Undo this set</T></Tap>}
    </View>
  </Page>;
}

function Counter({ value, unit, name, step, onChange }: { value: number; unit: string; name: string; step: number; onChange: (n: number) => void }) {
  const { c } = useTheme();
  const key = (icon: 'minus' | 'plus', to: number) => <Tap label={(icon === 'plus' ? 'More ' : 'Fewer ') + name} onPress={() => onChange(to)} testID={icon + '-' + step}
    style={[f.press, { backgroundColor: c.raised }, shadow('0 2px 6px #193D3824')]}><Icon name={icon} color={c.action} size={25} weight={2.3} /></Tap>;
  return <View style={[f.counter, { backgroundColor: c.sunk }]}>{key('minus', value - step)}
    <View style={f.read} accessible accessibilityLabel={value + ' ' + name}><Rolling role="figure" value={value} /><T tone="soft">{unit}</T></View>{key('plus', value + step)}</View>;
}
