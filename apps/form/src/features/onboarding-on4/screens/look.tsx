import { StyleSheet, View } from 'react-native';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { round, sp, white } from '../tokens';
import { Tap, Txt, useUi } from '../ui';
import type { Look } from '../model';

const LOOKS: readonly { id: Look; title: string; detail: string }[] = [
  { id: 'standard', title: 'Lively', detail: 'Bright colours, regular words' },
  { id: 'easy', title: 'Easier to see', detail: 'Bigger words, stronger edges, calm background' },
];
export function LookScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  return (
    <Page heroH={heroHeight('look', ui)} scrollY={scrollY} footer={<NextBar label="See my plan" onNext={() => next()} />}>
      <Txt role="title" accessibilityRole="header">Which is nicer to read?</Txt>
      <View style={s.list} accessibilityRole="radiogroup">{LOOKS.map((x) => { const on = answers.look === x.id; return (
        <Tap key={x.id} role="radio" on={on} label={`${x.title}. ${x.detail}`} onPress={() => set({ look: x.id })} testID={`on4-look-${x.id}`} style={[s.look, { backgroundColor: on ? ui.ink : white }]}><Txt role="heading" tone={on ? 'white' : 'ink'}>{x.title}</Txt><Txt tone={on ? 'white' : 'soft'}>{x.detail}</Txt></Tap>); })}</View>
      <Txt role="lead">You can change this any time with the Aa button.</Txt>
    </Page>
  );
}
const s = StyleSheet.create({ list: { gap: sp.s12 }, look: { borderRadius: round.l, padding: sp.s24, gap: sp.s4 } });
