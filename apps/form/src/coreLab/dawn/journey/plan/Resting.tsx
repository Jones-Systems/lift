import { StyleSheet, View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { DawnScroll, Rise } from '../motion';
import { useDawn } from '../state';
import { Button, d, Head, Txt, useGutter } from '../ui';

/** Shown instead of a workout while training is paused. */
export function Resting({ title, back }: { title: string; back?(): void }) {
  const { go, resumeTraining } = useDawn();
  const gutter = useGutter();
  return (
    <DawnScroll contentContainerStyle={s.page}>
      <Head title={title} back={back} />
      <Rise style={[s.words, { paddingHorizontal: gutter }]}>
        <Txt role="huge" header>Take the time you need.</Txt>
        <Txt role="lead" tone="muted" style={s.lead}>Your workouts are paused and nothing is planned for today. When you come back, we’ll remember what you were going easy on.</Txt>
        <Button label="Resume training" onPress={() => { haptic('success'); resumeTraining(); }} />
        <Button kind="soft" label="Ask the coach" onPress={() => go.coach('unwell')} style={s.next} />
        <Button kind="plain" label="Settings" onPress={go.settings} style={s.next} />
      </Rise>
    </DawnScroll>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingBottom: d.gap.xxl },
  words: { flexGrow: 1, justifyContent: 'center' },
  lead: { paddingTop: d.gap.md, paddingBottom: d.gap.xxl },
  next: { marginTop: d.gap.sm },
});
