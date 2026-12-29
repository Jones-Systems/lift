import { StyleSheet } from 'react-native';
import { Rise } from '../motion';
import { Button, d, Txt, useGutter } from '../ui';

/** Before the first workout: says what will be here, and how to begin. */
export function Waiting({ start, title, words }: { start(): void; title: string; words: string }) {
  const gutter = useGutter();
  return (
    <Rise style={[s.wrap, { paddingHorizontal: gutter }]}>
      <Txt role="big" header>{title}</Txt>
      <Txt role="lead" tone="muted" style={s.words}>{words}</Txt>
      <Button label="See today’s workout" onPress={start} />
    </Rise>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', paddingVertical: d.gap.xxl },
  words: { paddingTop: d.gap.sm, paddingBottom: d.gap.xxl },
});
