import { StyleSheet, View } from 'react-native';
import { KITS, toggle, type Place } from '../model';
import { makePlan } from '../plan';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { sp } from '../tokens';
import { Pill, Txt, useUi } from '../ui';

const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'A bit of both' }];
export function KitScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const plan = makePlan(answers);
  return (
    <Page heroH={heroHeight('kit', ui)} scrollY={scrollY} footer={<NextBar onNext={() => next()} />}>
      <Txt role="title" accessibilityRole="header">Where, and with what?</Txt>
      <View style={s.row} accessibilityRole="radiogroup">{PLACES.map((p) => <Pill key={p.id} role="radio" label={p.title} on={p.id === answers.place} onPress={() => set({ place: p.id })} testID={`on4-place-${p.id}`} style={s.grow} />)}</View>
      <View style={s.row}>{KITS.map((k) => <Pill key={k.id} label={k.title} on={answers.kit.includes(k.id)} onPress={() => set({ kit: toggle(answers.kit, k.id) })} testID={`on4-kit-${k.id}`} />)}</View>
      <Txt role="lead" accessibilityLiveRegion="polite" testID="on4-kit-plan">{`So far: ${plan.moves.map((m) => m.name).join(', ')}.`}</Txt>
    </Page>
  );
}
const s = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, grow: { flexGrow: 1 } });
