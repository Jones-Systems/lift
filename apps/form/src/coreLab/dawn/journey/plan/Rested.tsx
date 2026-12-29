import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import type { Session } from '../../../contract';
import { DawnScroll, Rise, useReveal } from '../motion';
import { useDawn } from '../state';
import { Button, d, Head, Txt, useGutter, useLarge } from '../ui';

type Before = { saved: Session | null; /** What is saved can still be gone on with. */ partial?: Session };

/** The way back into exercise for someone who stopped to rest. It asks first, and is never the main button. */
export function Again({ saved, partial }: Before) {
  const { go } = useDawn();
  const large = useLarge();
  const reveal = useReveal();
  const box = useRef<View>(null);
  const [asking, ask] = useState(false);
  const again = partial ? 'Resume workout' : saved ? 'Start another workout' : 'Start workout';
  if (!asking) return <Button kind="plain" label={again} onPress={() => ask(true)} />;
  return (
    <View ref={box} collapsable={false} onLayout={() => reveal(box.current)}><Rise style={s.asked}>
      <View accessibilityLiveRegion="polite" style={s.question}>
        <Txt role="title">Feeling better?</Txt>
        <Txt tone="muted">If anything still hurts or feels wrong, please rest and get medical advice first.</Txt>
      </View>
      <View style={[s.pair, large && s.stack]}>
        <Button kind="soft" label="Not yet" onPress={() => ask(false)} wide={!large} />
        <Button kind="soft" label={`Yes, ${again.toLowerCase()}`} text={large ? undefined : partial ? 'Yes, resume' : 'Yes, start'} onPress={() => { haptic('medium'); go.start(partial); }} wide={!large} testID="dawn-begin" />
      </View>
    </Rise></View>
  );
}

/** Shown instead of a workout after someone stopped to rest. */
export function Rested({ title, saved, partial }: Before & { title: string }) {
  const { go } = useDawn();
  const gutter = useGutter();
  const large = useLarge();
  const sets = saved?.entries.length ?? 0;
  return (
    <DawnScroll contentContainerStyle={s.page} testID="dawn-rested">
      <Head title={title} />
      <Rise style={[s.words, { paddingHorizontal: gutter }]}>
        <Txt role={large ? 'big' : 'huge'} header>Rest well</Txt>
        <Txt role="lead" tone="muted" style={s.lead}>
          {sets ? `${sets === 1 ? 'Your set is' : `Your ${sets} sets are`} saved. Take your time.` : 'Nothing was logged, and your workout is kept for another day.'}
        </Txt>
        <View style={s.ways}>
          {saved ? <Button label="View recap" onPress={() => go.finish(saved.id)} /> : <Button label="Back to Today" onPress={go.today} />}
          <Button kind="soft" icon="message-circle" label="Ask the coach" onPress={() => go.coach('unwell')} />
          <Again saved={saved} partial={partial} />
        </View>
      </Rise>
    </DawnScroll>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingBottom: d.gap.xxl },
  words: { paddingTop: d.gap.wide },
  ways: { gap: d.gap.sm },
  lead: { paddingTop: d.gap.md, paddingBottom: d.gap.xxl },
  asked: { paddingTop: d.gap.lg, paddingBottom: d.gap.md },
  question: { gap: d.gap.xs, paddingBottom: d.gap.md },
  pair: { flexDirection: 'row', gap: d.gap.sm },
  stack: { flexDirection: 'column' },
});
