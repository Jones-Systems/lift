// Keeping it is optional. What is kept is shown, not listed: the stripe wound into a rosette with the first minute in
// the middle. A reminder brings out a sun or a moon behind it.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Reminder } from '../model';
import { heroHeight, Page, type ScreenProps } from '../page';
import { SAVE_NOTE, SAVE_TITLE, saveBadge } from '../shapes/later';
import { easy, round, shadow, sp, white } from '../tokens';
import { Button, Tap, Txt, useUi, Why } from '../ui';
import { Badge } from './laterBadge';
import { late } from './later.tokens';

const NUDGES: readonly { id: Reminder; title: string }[] = [{ id: 'none', title: 'No thanks' }, { id: 'morning', title: 'Mornings' }, { id: 'evening', title: 'Evenings' }];
export function SaveScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const [said, setSaid] = useState<string | null>(null);
  const b = saveBadge(ui);
  const days = answers.days.length;
  const did = answers.minute === 'done' || answers.minute === 'some';
  const side = ui.short && !ui.large, brief = side || ui.large;
  return (
    <Page heroH={heroHeight('save', ui)} scrollY={scrollY}
      hero={<View style={[s.hero, { height: b.hero }]}><Badge answers={answers} size={b.badge} label={`${did ? 'Your first minute, done' : 'Your plan'}, and ${days} ${days === 1 ? 'day' : 'days'} a week, on a rosette made from your stripe`} /></View>}
      footer={<View style={s.list}>
        <View style={side ? s.pair : s.list}>
          <View style={side && s.fill}><Button label={brief ? 'Use Apple' : 'Continue with Apple'} onPress={() => setSaid('Sign in with Apple would open here.')} testID="on4-apple" style={side && s.slim} /></View>
          <View style={side && s.fill}><Button kind="soft" label={brief ? 'Use email' : 'Continue with email'} onPress={() => setSaid('Email sign-up would open here.')} testID="on4-email" style={side && s.slim} /></View>
        </View>
        <Button kind="quiet" label={brief ? 'Not now, carry on' : 'Not now, see my first workout'} onPress={() => next()} testID="on4-later" />
      </View>}>
      <View>
        <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>{SAVE_TITLE}</Txt><Why label="Why an account" title="Why an account?"><Txt>Saving creates your account so your plan and history follow you. Until then, your answers stay on this phone.</Txt></Why></View>
        {said ? <Txt role="strong" tone="good" accessibilityLiveRegion="polite" testID="on4-said">{`${said} Preview only: nothing is created.`}</Txt>
          : <Txt>{SAVE_NOTE}</Txt>}
      </View>
      <View style={s.nudge}>
        <Txt role="strong">A quiet nudge on your days?</Txt>
        <View style={[s.segments, ui.large ? s.stacked : null, { borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }]} accessibilityRole="radiogroup">
          {NUDGES.map((x) => { const on = x.id === answers.reminder; return <View key={x.id} style={ui.large ? undefined : s.fill}><Tap role="radio" on={on} label={x.title} onPress={() => set({ reminder: x.id })} testID={`on4-nudge-${x.id}`} style={[s.segment, on && { backgroundColor: ui.action }]}><Txt role="strong" tone={on ? 'white' : 'ink'} align="center">{x.title}</Txt></Tap></View>; })}
        </View>
      </View>
    </Page>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, slim: { paddingHorizontal: sp.s8 }, hero: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: sp.s4 }, head: { flexDirection: 'row', alignItems: 'center' }, list: { gap: sp.s8 }, pair: { flexDirection: 'row', gap: sp.s8 }, nudge: { gap: sp.s8 },
  segments: { flexDirection: 'row', backgroundColor: white, borderRadius: round.l, padding: sp.s4, boxShadow: shadow.low }, stacked: { flexDirection: 'column' },
  segment: { minHeight: late.target, borderRadius: round.l - sp.s4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s4, paddingVertical: sp.s8 },
});
