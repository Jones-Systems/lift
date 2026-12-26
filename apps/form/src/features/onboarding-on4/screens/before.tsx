import { StyleSheet, View } from 'react-native';
import { ready, STARTS } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { round, sp, white } from '../tokens';
import { Pop, Tap, Txt, useUi } from '../ui';

export function BeforeScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const chosen = STARTS.find((x) => x.id === answers.start);
  return (
    <Page heroH={heroHeight('before', ui)} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('before', answers)} />}>
      <Txt role="title" accessibilityRole="header">How much strength work have you done?</Txt>
      <View style={[s.row, ui.large && s.stack]} accessibilityRole="radiogroup">
        {STARTS.map((x, i) => {
          const on = x.id === answers.start;
          return <Pop key={x.id} index={i} style={ui.large ? undefined : s.fill}><Tap role="radio" on={on} label={`${x.title}. ${x.detail}`} onPress={() => set({ start: x.id })} testID={`on4-start-${x.id}`} style={[s.step, { backgroundColor: on ? ui.ink : white, paddingTop: ui.large ? sp.s12 : sp.s20 + (2 - i) * sp.s4 }]}>
            <Txt role="strong" align="center" tone={on ? 'white' : 'ink'}>{x.title}</Txt><Txt role="meta" align="center" tone={on ? 'white' : 'soft'}>{x.detail}</Txt></Tap></Pop>;
        })}
      </View>
      {chosen ? <Txt role="lead" accessibilityLiveRegion="polite">{chosen.reply}</Txt> : null}
    </Page>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, row: { flexDirection: 'row', gap: sp.s8, alignItems: 'stretch' }, stack: { flexDirection: 'column' }, step: { borderRadius: round.l, padding: sp.s12, paddingBottom: sp.s20, gap: sp.s4, minHeight: sp.s88 } });
