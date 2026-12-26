import { StyleSheet, View } from 'react-native';
import { DawnScroll, Rise } from '../motion';
import { useDawn } from '../state';
import { Button, d, Glow, Head, Txt, useGutter } from '../ui';
import { Scene } from '../../Scene';

/** Shown instead of a workout while training is paused. */
export function Resting({ title, back }: { title: string; back?(): void }) {
  const { go, reduced } = useDawn();
  const gutter = useGutter();
  return (
    <DawnScroll contentContainerStyle={s.page}>
      <Glow />
      <Head title={title} back={back} />
      <Rise><Scene kind="progress" height={d.plan.ready} reduced={reduced} /></Rise>
      <View style={[s.words, { paddingHorizontal: gutter }]}>
        <Txt role="big" header>Take all the time you need.</Txt>
        <Txt role="lead" tone="muted">Your workouts are paused, so there is nothing to do today. When you feel ready, tell us in Settings and we’ll build you a gentle one.</Txt>
        <Button label="Open Settings" onPress={go.settings} style={s.button} />
        <Button kind="plain" label="Ask the coach" onPress={() => go.coach('unwell')} />
      </View>
    </DawnScroll>
  );
}

const s = StyleSheet.create({
  page: { paddingBottom: d.gap.xxl },
  words: { gap: d.gap.md, paddingTop: d.gap.lg },
  button: { marginTop: d.gap.sm },
});
