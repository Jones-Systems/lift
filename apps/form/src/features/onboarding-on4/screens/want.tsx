import { StyleSheet, View } from 'react-native';
import { GOALS, MAX_GOALS, ready, toggleGoal } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { round, sp, stripe, white, size } from '../tokens';
import { Pop, Tap, Txt, useUi, Why } from '../ui';
import { Icon } from '../../shared/icons';

export function WantScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  return (
    <Page heroH={heroHeight('want', ui)} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('want', answers)} />}>
      <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>What’s it all for?</Txt>
        <Why label="Why we ask" title="Why we ask"><Txt>{`Your first pick decides which movements come first. Choose up to ${MAX_GOALS}. Each one adds its colour to your stripe.`}</Txt></Why></View>
      <View style={s.list}>
        {GOALS.map((g, i) => {
          const at = answers.goals.indexOf(g.id);
          const on = at >= 0;
          return (
            <Pop key={g.id} index={i}><Tap role="checkbox" on={on} label={`${g.title}. ${g.detail}`} onPress={() => set({ goals: toggleGoal(answers.goals, g.id) })} testID={`on4-goal-${g.id}`}
              style={[s.goal, { marginLeft: ui.large ? 0 : (i % 2) * sp.s28, marginRight: ui.large ? 0 : ((i + 1) % 2) * sp.s28, backgroundColor: on ? ui.ink : white }]}>
              <View style={[s.swatch, { backgroundColor: stripe[g.tint] }]}>{on ? <Icon name="check" size={22} color={white} /> : null}</View>
              <View style={s.fill}><Txt role="strong" tone={on ? 'white' : 'ink'}>{g.title}</Txt><Txt role="meta" tone={on ? 'white' : 'soft'}>{on && at === 0 && answers.goals.length > 1 ? 'First in your plan' : g.detail}</Txt></View>
            </Tap></Pop>
          );
        })}
      </View>
    </Page>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, head: { flexDirection: 'row', alignItems: 'center' }, list: { gap: sp.s8 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, borderRadius: round.pill, minHeight: size.option + sp.s4, paddingLeft: sp.s10, paddingRight: sp.s24, paddingVertical: sp.s8 },
  swatch: { width: sp.s40, height: sp.s40, borderRadius: sp.s20, alignItems: 'center', justifyContent: 'center' },
});
