import { StyleSheet, View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { DawnScroll, Rise } from '../motion';
import { useDawn } from '../state';
import { Button, d, Glow, Head, Txt, useGutter } from '../ui';
import { Scene } from '../../Scene';

/** Shown instead of a workout while training is paused. */
export function Resting({ title, back }: { title: string; back?(): void }) {
  const { go, reduced, resumeTraining } = useDawn();
  const gutter = useGutter();
  return (
    <DawnScroll contentContainerStyle={s.page}>
      <Glow />
      <Head title={title} back={back} />
      <Rise><Scene kind="progress" height={d.plan.ready} reduced={reduced} /></Rise>
      <View style={[s.words, { paddingHorizontal: gutter }]}>
        <Txt role="big" header>Take all the time you need.</Txt>
        <Txt role="lead" tone="muted">Your workouts are paused, so there is nothing to do today. When you resume, we’ll remember what you were going easy on.</Txt>
        <Button label="Resume training" onPress={() => { haptic('success'); resumeTraining(); }} style={s.button} />
        <View style={s.quiet}>
          <Button kind="plain" icon="settings-2" label="Settings" onPress={go.settings} />
          <Button kind="plain" icon="message-circle" label="Ask the coach" onPress={() => go.coach('unwell')} />
        </View>
      </View>
    </DawnScroll>
  );
}

const s = StyleSheet.create({
  page: { paddingBottom: d.gap.xxl },
  words: { gap: d.gap.md, paddingTop: d.gap.lg },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: d.gap.xl },
  button: { marginTop: d.gap.sm },
});
