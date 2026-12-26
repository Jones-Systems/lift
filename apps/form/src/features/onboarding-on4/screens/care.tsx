import { StyleSheet, View } from 'react-native';
import { AREAS, careWords, ready, toggle } from '../model';
import { UrgentHelp } from '../help';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { round, sp, white } from '../tokens';
import { Button, Pill, Txt, useSheet, useUi, Why } from '../ui';

export function CareScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  return (
    <Page heroH={heroHeight('care', ui)} scrollY={scrollY} footer={<NextBar label={answers.care.length ? 'Next' : 'All good, nothing to add'} onNext={() => next({ careSkipped: false, worsening: answers.care.length ? answers.worsening : null })} skip="I’d rather not say" onSkip={() => next({ care: [], careSkipped: true, worsening: null })} />}>
      <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>Anything to be gentle with?</Txt>
        <Why label="Why we ask about sore spots" title="Why we ask"><Txt>We swap movements that load a sore spot for kinder ones. This isn’t a diagnosis. It’s your choice to share it.</Txt></Why></View>
      <View style={s.row}>{AREAS.map((x) => <Pill key={x.id} label={x.title} on={answers.care.includes(x.id)} onPress={() => set({ care: toggle(answers.care, x.id), careSkipped: false, worsening: null })} testID={`on4-area-${x.id}`} />)}</View>
    </Page>
  );
}
const CHECKS = [{ id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' }] as const;
export function CareCheckScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  return (
    <Page heroH={heroHeight('care-check', ui)} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('care-check', answers)} />}>
      <Txt role="title" accessibilityRole="header">Is any of it new, severe or getting worse?</Txt>
      <Txt role="lead">{`About your ${careWords(answers.care)}. If it is, we’ll suggest getting it checked first.`}</Txt>
      <View style={s.list} accessibilityRole="radiogroup">{CHECKS.map((x) => <Pill key={x.id} role="radio" label={x.title} on={answers.worsening === x.id} onPress={() => set({ worsening: x.id })} testID={`on4-check-${x.id}`} />)}</View>
    </Page>
  );
}
export function CarePauseScreen({ answers, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const sheet = useSheet();
  return (
    <Page heroH={heroHeight('care-pause', ui)} scrollY={scrollY} footer={<NextBar label="Carry on without it" onNext={() => next()} />}>
      <Txt role="title" accessibilityRole="header">Let’s get that checked first.</Txt>
      <View style={s.card}><Txt>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${careWords(answers.care) || 'sore area'}.`}</Txt>
        <Txt role="strong">We’ve left those out of your plan. You can change this any time.</Txt></View>
      <Button kind="soft" label="When to get urgent care" onPress={() => sheet({ title: 'Get help now', body: <UrgentHelp /> })} testID="on4-urgent-care" />
    </Page>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, head: { flexDirection: 'row', alignItems: 'center' }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, list: { gap: sp.s10 }, card: { backgroundColor: white, borderRadius: round.l, padding: sp.s20, gap: sp.s12 } });
