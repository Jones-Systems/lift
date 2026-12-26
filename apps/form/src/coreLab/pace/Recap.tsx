import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { liftedKg } from '../demoStore';
import { usePace } from './app';
import { Button, Head, Page, Txt, useLarge, useTextScale } from './kit';
import { dayName, minutesOf, plural, shortDate, wholeWeight, type PacePlan } from './model';
import { Counter, run, stride, useStill } from './motion';
import { p } from './pace.tokens';
import { r } from './recap.tokens';
import { Finish } from './recapFinish';
import { goodNews } from './recapNews';
import { Laps } from './recapSets';
import { lanesOf } from './SetTrack';

/** A finish number on its own round of paper. Figures wait on zero until their turn, then roll over. */
function Medal({ value, word, index, wait, unit }: { value: number; word: string; index: number; wait: boolean; unit: number }) {
  const still = useStill();
  const [rolled, setRolled] = useState(!wait || still);
  const bump = useSharedValue(0);
  useEffect(() => {
    if (rolled) return;
    const at = r.time.first + index * r.time.next;
    const timer = setTimeout(() => setRolled(true), at);
    bump.value = withDelay(at, withSequence(withTiming(1, run(120)), withSpring(0, stride)));
    return () => clearTimeout(timer);
  }, [bump, index, rolled]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -10 * bump.value }, { scale: 1 + bump.value * 0.06 }] }));
  const text = value.toLocaleString('en-US');
  const size = r.disc.sizes[index] * unit;
  return (
    <Animated.View accessible accessibilityLabel={`${text} ${word}`}
      style={[s.medal, { width: size, height: size, borderRadius: size / 2, backgroundColor: r.color.discs[index], marginTop: r.disc.rise[index] }, motion]}>
      <Counter value={rolled ? text : text.replace(/\d/g, '0')} size={text.length > 5 ? p.type.title[0] : r.disc.figure} align="center" />
      <Txt role="small" center style={s.word}>{word}</Txt>
    </Animated.View>
  );
}

/** The finish line after a workout, and the same page at rest when it is opened again later. */
export function Recap() {
  const { record, justFinished, history, profile, go, back, resumeRecord, share } = usePace();
  const { width: screen, height: tall } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(screen, 440));
  const large = useLarge();
  const scale = useTextScale();
  const plan = record?.plan as PacePlan | undefined;
  const sets = useMemo(() => record ? lanesOf(record) : [], [record]);
  const news = useMemo(() => record ? goodNews(record, history, profile) : '', [record, history, profile]);
  if (!record || !plan) return null;

  const { entries } = record;
  const whole = entries.length >= plan.total;
  const name = profile.name.trim();
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const lifted = wholeWeight(liftedKg(record), profile.unit);
  const height = Math.min(r.lap.most, Math.max(r.lap.least, tall * r.lap.share)) * (width > 400 ? Math.min(1.1, width / 390) : 1);
  const minutes = minutesOf(record.seconds);
  const kinds = new Set(entries.map(entry => entry.moveId)).size;
  const numbers: [number, string][] = [
    [minutes, minutes === 1 ? 'minute' : 'minutes'], [reps, reps === 1 ? 'rep' : 'reps'],
    lifted ? [lifted, `${profile.unit} lifted`] : [kinds, kinds === 1 ? 'exercise' : 'exercises'],
  ];
  const across = r.disc.sizes.reduce((sum, size) => sum + size, 0) + r.disc.lap * 2;
  const unit = Math.min(1.15, (width - p.space.l * 2) / across) * (large ? Math.min(1.35, scale) : 1);
  const day = `${dayName(record.savedAt, 'long')}, ${shortDate(record.savedAt)}`;
  const done = whole ? `${plan.name}, ${entries.length === 1 ? 'one set' : `all ${entries.length} sets`}` : `${plan.name}, ${plural(entries.length, 'set')}`;

  const foot = justFinished ? (
    <View style={s.foot}>
      <Button label="See it in my history" onPress={() => go('history', record.id)} testID="recap-history" />
      <View style={[s.pair, large && s.stacked]}>
        <Button compact grow={!large} kind="soft" icon="users-round" label="Tell the crew" onPress={() => share(record.id)} testID="recap-share" />
        <Button compact kind="plain" label="Done" onPress={() => go('today')} testID="recap-done" />
      </View>
    </View>
  ) : (
    <View style={[s.pair, large && s.stacked]}>
      <Button compact kind="soft" label="See it in my history" text="My history" onPress={() => go('history', record.id)} testID="recap-history" />
      <Button compact grow={!large} kind="soft" icon="users-round" label="Tell the crew" onPress={() => share(record.id)} testID="recap-share" />
    </View>
  );
  return (
    <Page foot={foot} testID="recap" style={s.content}>
      {!justFinished && <Head title={plan.name} back={back} />}
      <View style={justFinished ? s.title : s.under} onLayout={event => setWidth(event.nativeEvent.layout.width + p.space.l * 2)}>
        {justFinished && <Txt role="hero" header center>{whole ? `You did it${name ? `, ${name}` : ''}!` : `Well done${name ? `, ${name}` : ''}`}</Txt>}
        <Txt role="detail" color={p.theme.muted} center={justFinished}>{justFinished ? done : `${day} · ${whole ? 'every set done' : `${entries.length} of ${plan.total} sets`}`}</Txt>
      </View>
      <View style={[s.scene, { width, height }]}>
        <Finish key={record.id} sets={sets} planned={plan.total} width={width} height={height} mood={justFinished ? 'finish' : 'calm'} />
      </View>
      <View style={s.news}>
        <Txt role="lead" center>{whole || !justFinished ? news : 'Every set counts, and these ones are yours.'}</Txt>
        {resumeRecord && !whole && (
          <Button compact kind="sun" icon="footprints" label="Do a little more" onPress={resumeRecord} testID="recap-resume" />
        )}
      </View>
      <View style={[s.medals, large && s.wrap]}>
        {numbers.map(([value, word], i) => <Medal key={i} index={i} value={value} word={word} wait={justFinished} unit={unit} />)}
      </View>
      <View style={s.laps}>
        {plan.moves.map((move, i) => {
          const mine = entries.filter(entry => entry.moveId === move.id);
          return mine.length > 0 && <Laps key={move.id} move={move} index={i} entries={mine} unit={profile.unit} startOpen={!justFinished && i === 0} />;
        })}
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  content: { gap: p.space.s },
  title: { alignItems: 'center' },
  under: { paddingLeft: p.size.touch + p.space.m, marginTop: -p.space.s },
  scene: { marginHorizontal: -p.space.l },
  news: { alignItems: 'center', gap: p.space.s, paddingHorizontal: p.space.xl },
  medals: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start' },
  wrap: { flexWrap: 'wrap' },
  medal: { alignItems: 'center', justifyContent: 'center', marginHorizontal: r.disc.lap / 2 },
  word: { marginTop: -p.space.xxs },
  laps: { gap: p.space.s, paddingTop: p.space.s },
  foot: { gap: p.space.xs },
  pair: { flexDirection: 'row', gap: p.space.s, alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
});
