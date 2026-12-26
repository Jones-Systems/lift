import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { heroHeight, Page, type ScreenProps } from '../page';
import type { Reminder } from '../model';
import { sp } from '../tokens';
import { Button, Pill, Txt, useUi, Why } from '../ui';

const NUDGES: readonly { id: Reminder; title: string }[] = [{ id: 'none', title: 'No thanks' }, { id: 'morning', title: 'Mornings' }, { id: 'evening', title: 'Evenings' }];
export function SaveScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const [said, setSaid] = useState<string | null>(null);
  return (
    <Page heroH={heroHeight('save', ui)} scrollY={scrollY} footer={<View style={s.list}><Button label="Continue with Apple" onPress={() => setSaid('Sign in with Apple would open here.')} testID="on4-apple" /><Button kind="soft" label="Continue with email" onPress={() => setSaid('Email sign-up would open here.')} testID="on4-email" /><Button kind="quiet" label="Not now, show me my first workout" onPress={() => next()} testID="on4-later" /></View>}>
      <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>Want to keep it?</Txt><Why label="Why an account" title="Why an account?"><Txt>Saving creates your account so your plan and history follow you. Until then, your answers stay on this phone.</Txt></Why></View>
      <Txt role="lead">Save your plan and your first minute, or carry on without an account.</Txt>
      <Txt role="heading">A quiet nudge on your days?</Txt>
      <View style={s.row} accessibilityRole="radiogroup">{NUDGES.map((x) => <Pill key={x.id} role="radio" label={x.title} on={x.id === answers.reminder} onPress={() => set({ reminder: x.id })} testID={`on4-nudge-${x.id}`} />)}</View>
      {said ? <Txt role="strong" tone="good" accessibilityLiveRegion="polite">{`${said} Preview only: nothing is created.`}</Txt> : null}
    </Page>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, head: { flexDirection: 'row', alignItems: 'center' }, list: { gap: sp.s8 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 } });
