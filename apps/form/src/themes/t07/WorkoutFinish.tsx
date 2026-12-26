// The end of a workout: a celebration in its colours, the totals rolling up, how it felt, and then a place to keep it.
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { weightLike, type Feeling } from '../core/history';
import { InViewScroll } from '../core/inview';
import { EXERCISES, numberText } from '../core/library';
import { elapsedMs, PERSON, sessionVolume, setsDone, workoutSets, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Glyph, Pill, Roll, springOf, Squash, Txt, useCalm, useShell, useShellLook } from './kit';
import { c, hueOf, radius, sp } from './tokens';
import { Burst } from './WorkoutBurst';
import { Ribbon, type Move } from './WorkoutRibbon';

/** How much of the person it took, as shares of a full measure. */
const FEELINGS: readonly { id: Feeling; name: string; level: number }[] = [
  { id: 'light', name: 'Easy', level: 0.28 }, { id: 'good', name: 'Good', level: 0.58 }, { id: 'tough', name: 'Tough', level: 0.88 },
];

export function WorkoutFinish({ app, session }: { app: FormApp; session: Session }) {
  const { act, now } = app;
  const { bottom } = useShell();
  const { width, height } = useWindowDimensions();
  const { large } = useThemeText();
  const across = Math.min(width, 402);
  const [feeling, setFeeling] = useState<Feeling | undefined>(undefined);
  const items = session.items.filter((item) => item.sets.some((set) => set.done));
  const colours = [...new Map(items.map((item) => [hueOf(item.exerciseId).name, hueOf(item.exerciseId)])).values()];
  // The dark hues stay near the middle, so the status bar's ink never crosses one.
  const pale = colours.filter((tone) => tone.on === c.ink);
  const ordered = [...pale.slice(0, -1), ...colours.filter((tone) => tone.on !== c.ink), ...pale.slice(-1)];
  // One colour alone would make no rings, so its own paler and stronger sides join in.
  const rings = ordered.length > 1 ? ordered : [{ ...colours[0], base: colours[0].wash, on: c.ink }, { ...colours[0], base: colours[0].tint, on: c.ink, name: 'tint' }, colours[0]];
  useShellLook({ status: rings[0].on, nav: false, blob: rings[0] });
  const done = setsDone(session);
  const all = workoutSets(session.items);
  const early = done < all;
  const minutes = Math.max(1, Math.round(elapsedMs(session, now) / 60000));
  const moves: Move[] = items.map((item) => {
    const logged = item.sets.filter((set) => set.done);
    // A hold has seconds, not repetitions, so its ribbon stays smooth.
    return { key: item.key, id: item.exerciseId, sets: logged.length, reps: EXERCISES[item.exerciseId].unit === 'reps' ? logged.reduce((sum, set) => sum + set.reps, 0) : 0 };
  });
  const cell = moves.length > 4 && width < 380 ? sp[52] : sp[56];
  const ways = (
    <View style={[s.ways, large && s.waysLarge]}>
      <Way small={width < 380} label="Back to today" onPress={() => act({ type: 'save', to: 'today', feeling })} />
      <Way small={width < 380} label="Go back to my workout" hint={early ? 'Carries on where you were' : 'Opens your last set again'} onPress={() => act({ type: 'reopen', now: Date.now() })} />
    </View>
  );
  return (
    <View style={s.root}>
      <InViewScroll style={s.fill} contentContainerStyle={s.page}>
        <Burst hues={rings} moves={moves} width={across} height={Math.round(height * (large ? 0.26 : height > 740 ? 0.34 : 0.27))} />
        <View style={s.body}>
          <View>
            <Txt role="title" header live>{early ? `Lovely work, ${PERSON}` : `Well done, ${PERSON}`}</Txt>
            <Txt role="body" color={c.soft}>{early ? `${done} of ${all} sets, and every one counts.` : `${session.title}, all ${all} sets.`}</Txt>
          </View>
          <Totals session={session} minutes={minutes} sets={done} stacked={large || width < 350} />
          <View style={s.feel} accessibilityRole="radiogroup" accessibilityLabel="How did it feel?">
            <Txt role="lead">How did it feel?</Txt>
            <View style={[s.levels, large && s.levelsLarge]}>
              {FEELINGS.map((one) => <Effort key={one.id} {...one} on={one.id === feeling} onPress={() => setFeeling(one.id)} />)}
            </View>
          </View>
          <View style={s.moves}>
            {moves.map(({ key, id, sets }, n) => {
              const count = `${sets} ${sets === 1 ? 'set' : 'sets'}`;
              return (
                <View key={key} style={s.move} accessible accessibilityLabel={`${EXERCISES[id].name}, ${count}`}>
                  <Ribbon moves={[moves[n]]} width={(cell * (sets + 1)) / (Math.max(...moves.map((one) => one.sets)) + 1)} height={sp[24]} />
                  <Txt role="smallStrong">{EXERCISES[id].short}</Txt>
                  <Txt role="small" color={c.soft}>{count}</Txt>
                </View>
              );
            })}
          </View>
        </View>
        {large ? ways : null}
      </InViewScroll>
      <View style={[s.foot, { paddingBottom: Math.max(sp[8], bottom - sp[80]) }]}>
        <Pill wide icon={large ? undefined : 'history'} label="See it in my history" onPress={() => act({ type: 'save', to: 'history', feeling })} testID="t07-save" />
        {large ? null : ways}
      </View>
    </View>
  );
}

/** The weight lifted, with minutes and sets beside it. A workout of only bodyweight counts what the body did instead. */
function Totals({ session, minutes, sets, stacked }: { session: Session; minutes: number; sets: number; stacked: boolean }) {
  const kg = Math.round(sessionVolume(session));
  const logged = session.items.flatMap((item) => item.sets.filter((set) => set.done).map((set) => ({ seconds: EXERCISES[item.exerciseId].unit === 'seconds', reps: set.reps })));
  const sum = (seconds: boolean) => logged.reduce((total, set) => total + (set.seconds === seconds ? set.reps : 0), 0);
  const reps = sum(false);
  const main = kg > 0 ? { value: kg, unit: 'kg', line: `lifted, about the weight of ${weightLike(kg)}.` }
    : reps > 0 ? { value: reps, unit: 'reps', line: 'and all of them moving your own body.' }
      : { value: sum(true), unit: 'seconds', line: 'held strong, with nothing but your own body.' };
  return (
    <View style={[s.totals, stacked && s.totalsStacked]}>
      <View style={s.fill}>
        <View style={s.main} accessible accessibilityLabel={`${numberText(main.value)} ${main.unit}`}>
          <Roll role="number" text={numberText(main.value)} start /><Txt role="heading">{` ${main.unit}`}</Txt>
        </View>
        <Txt role="body">{main.line}</Txt>
      </View>
      <View style={[s.pair, stacked && s.pairStacked]}>
        <Total value={minutes} unit={minutes === 1 ? 'minute' : 'minutes'} /><Total value={sets} unit={sets === 1 ? 'set' : 'sets'} />
      </View>
    </View>
  );
}
function Total({ value, unit }: { value: number; unit: string }) {
  return (
    <View style={s.main} accessible accessibilityLabel={`${value} ${unit}`}>
      <Roll role="heading" text={String(value)} start /><Txt role="body">{` ${unit}`}</Txt>
    </View>
  );
}

/** How much the workout took, as a level in one calm ink: the same rising edge as the colour while resting. */
function Effort({ name, level, on, onPress }: { name: string; level: number; on: boolean; onPress: () => void }) {
  const calm = useCalm();
  const fill = useSharedValue(level);
  useEffect(() => {
    if (!on || calm) { fill.value = level; return; }
    fill.value = level * 0.3;
    fill.value = withSpring(level, springOf('swing'));
  }, [on, calm, level, fill]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: TALL * (1 - fill.value) }] }));
  return (
    <View style={s.fill}>
      <Squash role="radio" label={name} state={{ checked: on }} give={0.08} onPress={onPress} style={[s.level, on && s.levelOn]}>
        <Reanimated.View aria-hidden style={[s.liquid, { backgroundColor: on ? c.soft : c.mistDeep }, rise]} />
        {on ? <View><Glyph name="check" size={20} color={c.white} weight={3.4} /></View> : null}
        <Txt role="strong" color={on ? c.white : c.ink}>{name}</Txt>
      </Squash>
    </View>
  );
}

/** One of the two quiet ways on: words only, side by side. */
function Way({ label, hint, small, onPress }: { label: string; hint?: string; small: boolean; onPress: () => void }) {
  return <Squash label={label} hint={hint} onPress={onPress} style={s.way}><Txt role={small ? 'smallStrong' : 'strong'} align="center">{label}</Txt></Squash>;
}

const TALL = sp[60];
const s = StyleSheet.create({
  /** Its own white from the first frame, so the words never wait for a colour to clear. */
  root: { flex: 1, backgroundColor: c.paper },
  fill: { flex: 1 },
  page: { paddingBottom: sp[12] },
  body: { paddingHorizontal: sp[24], paddingTop: sp[14], gap: sp[14] },
  totals: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  totalsStacked: { flexDirection: 'column', alignItems: 'stretch' },
  main: { flexDirection: 'row', alignItems: 'baseline' },
  pair: { gap: sp[2] },
  pairStacked: { flexDirection: 'row', gap: sp[24] },
  feel: { gap: sp[8] },
  levels: { flexDirection: 'row', gap: sp[8] },
  levelsLarge: { flexDirection: 'column' },
  level: { minHeight: TALL, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[6], borderRadius: radius.chip, overflow: 'hidden', backgroundColor: c.mist },
  levelOn: { backgroundColor: c.ink },
  liquid: { ...StyleSheet.absoluteFill },
  moves: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[4], rowGap: sp[12] },
  move: { flex: 1, minWidth: sp[56], gap: sp[2] },
  foot: { paddingHorizontal: sp[24], paddingTop: sp[6], gap: sp[2] },
  ways: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  waysLarge: { flexDirection: 'column', flexWrap: 'nowrap' },
  way: { minHeight: sp[48], justifyContent: 'center', paddingHorizontal: sp[8] },
});
