import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { liftedKg } from '../demoStore';
import { usePace } from './app';
import { Button, Head, Page, Txt, useLarge } from './kit';
import { dayName, minutesOf, plural, shortDate, wholeWeight, type PacePlan } from './model';
import { p } from './pace.tokens';
import { Figures, Rise } from './recapFinish';
import { goodNews } from './recapNews';
import { SetList } from './recapSets';
import { r } from './recap.tokens';
import { FigureCredit } from './TurnFigure';

/** Lies over the page for its first moment, so the second tap of a double tap on "Save and finish" presses nothing here. */
function Settling() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), r.settle);
    return () => clearTimeout(timer);
  }, []);
  return over ? null : <View collapsable={false} style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden />;
}

/** The end of a workout, and the same page at rest when it is opened again later. */
export function Recap() {
  const { record, justFinished, unwell, history, profile, go, back, resumeRecord, share } = usePace();
  const { width: screen, height: tall } = useWindowDimensions();
  const width = Math.min(screen, 440) - p.space.l * 2;
  const large = useLarge();
  const news = useMemo(() => record ? goodNews(record, history, profile) : '', [record, history, profile]);
  if (!record) return null;

  const plan = record.plan as PacePlan;
  const { entries } = record;
  const whole = entries.length >= plan.total;
  const minutes = minutesOf(record.seconds);

  const seeQuietly = <Button kind="plain" label="See it in my history" onPress={() => go('history', record.id)} testID="recap-history" />;
  if (justFinished && unwell) return (
    <>
      <Page testID="recap-unwell" style={s.quiet} foot={(
        <View style={s.pair}>
          <Button compact grow label="Done" onPress={() => go('today')} testID="recap-done" />
          {!large && seeQuietly}
        </View>
      )}>
        <View style={s.words}>
          <Txt role="hero" header>Saved. Take care of yourself.</Txt>
          <Txt color={p.theme.muted}>{`${plan.name}, ${plural(entries.length, 'set')} in ${plural(minutes, 'minute')}.`}</Txt>
        </View>
        {large && seeQuietly}
      </Page>
      <Settling />
    </>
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

  const leave = justFinished && <Button compact kind="plain" label="Done" onPress={() => go('today')} testID="recap-done" />;
  return (
    <>
      {justFinished && <Rise quiet={!whole} />}
      <Page testID="recap" style={s.content} foot={(
        <View style={s.pair}>
          <Button compact grow kind={justFinished ? 'primary' : 'soft'} label="See it in my history" onPress={() => go('history', record.id)} testID="recap-history" />
          {!large && leave}
        </View>
      )}>
        {!justFinished && <Head title={plan.name} back={back} />}
        <View style={justFinished ? s.words : s.later}>
          {justFinished && <Txt role={large ? 'display' : 'hero'} header>{`Well done${name ? `, ${name}` : ''}`}</Txt>}
          <Txt color={p.theme.muted}>{justFinished ? done : day}</Txt>
        </View>
        <Figures numbers={numbers} width={width} tall={tall} fresh={justFinished && whole} />
        <View style={s.news}>
          <Txt role={whole ? 'title' : 'lead'} header={false}>{whole || !justFinished ? news : 'Every set counts, and these are yours to keep.'}</Txt>
          <View style={s.next}>
            {resumeRecord && !whole && <Button compact kind="soft" icon="plus" label="Do a little more" onPress={resumeRecord} testID="recap-resume" style={s.snug} />}
            <Button compact kind="soft" icon="users-round" label="Tell the crew" onPress={() => share(record.id)} testID="recap-share" style={s.snug} />
          </View>
        </View>
        <SetList moves={plan.moves} entries={entries} unit={profile.unit} fresh={justFinished && whole} />
        {large && leave}
        <FigureCredit />
      </Page>
      {justFinished && <Settling />}
    </>
  );
}

const s = StyleSheet.create({
  content: { gap: p.space.ml, paddingTop: p.space.l, paddingBottom: p.space.s },
  quiet: { flexGrow: 1, justifyContent: 'center', gap: p.space.xl },
  words: { gap: p.space.xs },
  later: { paddingLeft: p.size.touch + p.space.m, marginTop: -p.space.ml },
  news: { alignItems: 'flex-start', gap: p.space.m },
  pair: { flexDirection: 'row', gap: p.space.s, alignItems: 'center' },
  next: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  snug: { paddingHorizontal: p.space.m },
});
