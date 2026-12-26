import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { liftedKg } from '../demoStore';
import { usePace } from './app';
import { Button, Head, Page, Txt, useLarge, useTextScale } from './kit';
import { dayName, minutesOf, plural, shortDate, wholeWeight, type PacePlan } from './model';
import { Counter } from './motion';
import { p } from './pace.tokens';
import { r } from './recap.tokens';
import { CalmScene } from './recapCalm';
import { Finish } from './recapFinish';
import { goodNews } from './recapNews';
import { SetList } from './recapSets';
import { lanesOf } from './SetTrack';

/** The numbers of the workout, large and plain. Side by side, or one to a line with larger text. */
function Figures({ numbers, width }: { numbers: readonly [number, string][]; width: number }) {
  const large = useLarge();
  const texts = numbers.map(([value]) => value.toLocaleString('en-US'));
  const marks = texts.reduce((sum, text) => sum + text.length, 0);
  const size = Math.max(r.figure.least, Math.min(r.figure.size, (width - p.space.l * 2 - p.space.m * 2) / (marks * r.figure.cell)));
  return (
    <View style={large ? s.lines : s.figures}>
      {numbers.map(([, word], i) => (
        <View key={word} accessible accessibilityLabel={`${texts[i]} ${word}`} style={large ? s.line : s.figure}>
          <Counter value={texts[i]} size={large ? r.figure.least : size} align={large ? 'left' : 'center'} />
          <Txt role={large ? 'body' : 'detail'} color={p.theme.muted} center={!large}>{word}</Txt>
        </View>
      ))}
    </View>
  );
}

/** The end of a workout, and the same page at rest when it is opened again later. */
export function Recap() {
  const { record, justFinished, unwell, history, profile, go, back, resumeRecord, share } = usePace();
  const { width: screen, height: tall } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(screen, 440));
  const large = useLarge();
  const scale = useTextScale();
  const lanes = useMemo(() => record ? lanesOf(record) : [], [record]);
  const news = useMemo(() => record ? goodNews(record, history, profile) : '', [record, history, profile]);
  if (!record) return null;

  const plan = record.plan as PacePlan;
  const { entries } = record;
  const whole = entries.length >= plan.total;
  const minutes = minutesOf(record.seconds);
  const measure = (view: ReactNode) => <View style={s.scene} onLayout={event => setWidth(event.nativeEvent.layout.width)}>{view}</View>;
  // Larger words need the room more than the picture does.
  const fit = ({ share: part, least, most }: { share: number; least: number; most: number }) => Math.min(most, Math.max(least, tall * part)) / Math.min(1.3, scale);
  const calm = fit({ share: r.calm.share, least: r.calm.low, most: r.calm.high });

  const seeQuietly = <Button kind="plain" label="See it in my history" onPress={() => go('history', record.id)} testID="recap-history" />;
  if (justFinished && unwell) return (
    <Page testID="recap-unwell" style={s.quiet} foot={(
      <View style={s.foot}>
        <Button label="Done" onPress={() => go('today')} testID="recap-done" />
        {!large && seeQuietly}
      </View>
    )}>
      {measure(<CalmScene width={width} height={calm} athlete={false} />)}
      <View style={s.words}>
        <Txt role="display" header center>Saved. Take care of yourself.</Txt>
        <Txt center color={p.theme.muted}>{`${plan.name}, ${plural(entries.length, 'set')} in ${plural(minutes, 'minute')}.`}</Txt>
      </View>
      {large && seeQuietly}
    </Page>
  );

  const name = profile.name.trim();
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const lifted = wholeWeight(liftedKg(record), profile.unit);
  const kinds = new Set(entries.map(entry => entry.moveId)).size;
  const numbers: [number, string][] = [
    [minutes, minutes === 1 ? 'minute' : 'minutes'], [reps, reps === 1 ? 'rep' : 'reps'],
    lifted ? [lifted, `${profile.unit} lifted`] : [kinds, kinds === 1 ? 'exercise' : 'exercises'],
  ];
  const done = whole ? `${plan.name}, ${entries.length === 1 ? 'one set' : `all ${entries.length} sets`}` : `${plan.name}, ${plural(entries.length, 'set')}`;
  const day = `${dayName(record.savedAt, 'long')}, ${shortDate(record.savedAt)} · ${whole ? 'every set done' : `${entries.length} of ${plan.total} sets`}`;

  const tell = <Button compact grow={!large} kind="soft" icon="users-round" label="Tell the crew" onPress={() => share(record.id)} testID="recap-share" />;
  const more = (
    <View style={[s.pair, large && s.stacked]}>
      {tell}
      {justFinished && <Button compact kind="plain" label="Done" onPress={() => go('today')} testID="recap-done" />}
    </View>
  );
  return (
    <Page testID="recap" style={s.content} foot={(
      <View style={s.foot}>
        <Button kind={justFinished ? 'primary' : 'soft'} label="See it in my history" onPress={() => go('history', record.id)} testID="recap-history" />
        {!large && more}
      </View>
    )}>
      {!justFinished && <Head title={plan.name} back={back} />}
      <View style={justFinished ? s.words : s.under}>
        {justFinished && <Txt role={large ? 'display' : 'hero'} header center>{whole ? `You did it${name ? `, ${name}` : ''}` : `Well done${name ? `, ${name}` : ''}`}</Txt>}
        <Txt role="detail" color={p.theme.muted} center={justFinished}>{justFinished ? done : day}</Txt>
      </View>
      {measure(whole ? <Finish key={record.id} lanes={lanes} sets={entries.length} width={width} height={fit(r.lap)} fresh={justFinished} />
        : <CalmScene key={record.id} width={width} height={calm} share={entries.length / plan.total} walk={justFinished} />)}
      <Figures numbers={numbers} width={width} />
      <View style={s.news}>
        <Txt role="lead" center>{whole || !justFinished ? news : 'Every set counts, and these ones are yours.'}</Txt>
        {resumeRecord && !whole && <Button compact kind="soft" icon="plus" label="Do a little more" onPress={resumeRecord} testID="recap-resume" />}
      </View>
      <SetList moves={plan.moves} entries={entries} unit={profile.unit} />
      {large && more}
    </Page>
  );
}

const s = StyleSheet.create({
  content: { gap: p.space.m },
  quiet: { flexGrow: 1, justifyContent: 'center', gap: p.space.xl },
  words: { alignItems: 'center', gap: p.space.xxs },
  under: { paddingLeft: p.size.touch + p.space.m, marginTop: -p.space.s },
  scene: { marginHorizontal: -p.space.l },
  figures: { flexDirection: 'row', justifyContent: 'space-around', gap: p.space.m },
  figure: { alignItems: 'center' },
  lines: { gap: p.space.xs },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
  news: { alignItems: 'center', gap: p.space.m, paddingHorizontal: p.space.l },
  foot: { gap: p.space.xs },
  pair: { flexDirection: 'row', gap: p.space.s, alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
});
