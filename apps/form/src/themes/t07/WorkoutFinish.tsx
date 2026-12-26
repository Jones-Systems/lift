// The end of a workout: a celebration in its colours, the totals rolling up, how it felt, and then a place to keep it.
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { weightLike, type Feeling } from '../core/history';
import { InViewScroll } from '../core/inview';
import { EXERCISES, numberText } from '../core/library';
import { elapsedMs, PERSON, sessionVolume, setsDone, workoutSets, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Bounce, Glyph, MoveBall, Pill, Roll, springOf, Squash, Txt, useCalm, useShell, useShellLook } from './kit';
import { c, hue as hues, hueOf, radius, sp, type Hue } from './tokens';
import { Burst } from './WorkoutBurst';

const FEELINGS: readonly { id: Feeling; name: string; tone: Hue; level: number }[] = [
  { id: 'light', name: 'Easy', tone: hues.sky, level: 0.3 }, { id: 'good', name: 'Good', tone: hues.green, level: 0.58 }, { id: 'tough', name: 'Tough', tone: hues.tangerine, level: 0.86 },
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
  const back = <Pill wide small tone="clear" label="Back to today" onPress={() => act({ type: 'save', to: 'today', feeling })} />;
  return (
    <View style={s.root}>
      <InViewScroll style={s.fill} contentContainerStyle={s.page}>
        <Burst hues={rings} width={across} height={Math.round(height * (large ? 0.26 : height > 740 ? 0.35 : 0.3))} />
        <View style={s.body}>
          <View>
            <Txt role="title" header live>{early ? `Lovely work, ${PERSON}` : `Well done, ${PERSON}`}</Txt>
            <Txt role="body" color={c.soft}>{early ? `${done} of ${all} sets, and every one counts.` : `${session.title}, all ${all} sets.`}</Txt>
          </View>
          <Totals session={session} minutes={minutes} sets={done} stacked={large || width < 350} />
          <View style={[s.feel, large && s.feelLarge]} accessibilityRole="radiogroup" accessibilityLabel="How did it feel?">
            <Txt role="lead" style={s.shrink}>How did it feel?</Txt>
            <View style={s.faces}>
              {FEELINGS.map((one) => <Effort key={one.id} {...one} on={one.id === feeling} onPress={() => setFeeling(one.id)} />)}
            </View>
          </View>
          <View style={s.moves}>
            {items.map((item, n) => {
              const count = item.sets.filter((set) => set.done).length;
              const { name, short } = EXERCISES[item.exerciseId];
              return (
                <View key={item.key} style={s.move} accessible accessibilityLabel={`${name}, ${count} ${count === 1 ? 'set' : 'sets'}`}>
                  <Bounce order={n + 6}><MoveBall id={item.exerciseId} size={sp[56]} /></Bounce>
                  <Txt role="smallStrong" align="center">{short}</Txt>
                  <Txt role="small" color={c.soft} align="center">{`${count} ${count === 1 ? 'set' : 'sets'}`}</Txt>
                </View>
              );
            })}
          </View>
        </View>
        {large ? back : null}
      </InViewScroll>
      <View style={[s.foot, { paddingBottom: Math.max(sp[8], bottom - sp[80]) }]}>
        <Pill wide icon={large ? undefined : 'history'} label="See it in my history" onPress={() => act({ type: 'save', to: 'history', feeling })} testID="t07-save" />
        {large ? null : back}
      </View>
    </View>
  );
}

/** The weight lifted, with minutes and sets as two balls. A workout of only bodyweight counts what the body did instead. */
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
      <View style={s.pair}>
        <Total value={minutes} unit="min" order={3} spoken={`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`} />
        <Total value={sets} unit={sets === 1 ? 'set' : 'sets'} order={4} spoken={`${sets} ${sets === 1 ? 'set' : 'sets'}`} />
      </View>
    </View>
  );
}
function Total({ value, unit, order, spoken }: { value: number; unit: string; order: number; spoken: string }) {
  const { large } = useThemeText();
  return (
    <Bounce order={order}>
      <View style={[s.total, large && s.totalLarge]} accessible accessibilityLabel={spoken}>
        <Roll role="heading" text={String(value)} color={c.white} start /><Txt role="small" color={c.white}>{unit}</Txt>
      </View>
    </Bounce>
  );
}

/** How much the workout took, as colour filling a glass: the same liquid that drains while resting. */
function Effort({ name, tone, level, on, onPress }: { name: string; tone: Hue; level: number; on: boolean; onPress: () => void }) {
  const calm = useCalm();
  const fill = useSharedValue(level);
  useEffect(() => {
    if (!on || calm) { fill.value = level; return; }
    fill.value = 0;
    fill.value = withSpring(level, springOf('swing'));
  }, [on, calm, level, fill]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: GLASS * (1 - fill.value) }] }));
  return (
    <Squash role="radio" label={name} state={{ checked: on }} give={0.12} onPress={onPress} style={s.face}>
      <View style={[s.glass, { backgroundColor: tone.wash, borderColor: on ? c.ink : tone.wash }]} aria-hidden>
        <Reanimated.View style={[s.liquid, { backgroundColor: tone.base }, rise]} />
        {on ? <Glyph name="check" size={24} color={c.ink} weight={3.6} /> : null}
      </View>
      <Txt role={on ? 'smallStrong' : 'small'} align="center">{name}</Txt>
    </Squash>
  );
}

const GLASS = sp[56];
const s = StyleSheet.create({
  /** Its own white from the first frame, so the words never wait for a colour to clear. */
  root: { flex: 1, backgroundColor: c.paper },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  page: { paddingBottom: sp[12] },
  body: { paddingHorizontal: sp[24], paddingTop: sp[14], gap: sp[14] },
  totals: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  totalsStacked: { flexDirection: 'column', alignItems: 'stretch' },
  main: { flexDirection: 'row', alignItems: 'baseline' },
  pair: { flexDirection: 'row', gap: sp[6] },
  total: { minWidth: sp[64], minHeight: sp[64], padding: sp[6], borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ink },
  totalLarge: { minWidth: sp[104], minHeight: sp[104] },
  feel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[8] },
  feelLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  faces: { flexDirection: 'row', gap: sp[8] },
  face: { minWidth: sp[64], alignItems: 'center', gap: sp[2] },
  glass: { width: sp[60], height: sp[60], borderRadius: sp[30], borderWidth: sp[3], overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  liquid: { ...StyleSheet.absoluteFill },
  moves: { flexDirection: 'row', flexWrap: 'wrap', rowGap: sp[10] },
  move: { flexGrow: 1, minWidth: sp[64], alignItems: 'center' },
  foot: { paddingHorizontal: sp[24], paddingTop: sp[6], gap: sp[2] },
});
