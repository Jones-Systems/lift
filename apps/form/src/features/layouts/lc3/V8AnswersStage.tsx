// 8. Layout 3 as a full stage: one soft green-grey light fills the screen, the person is large, and the answer is the lettering.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { ANSWERS, PEOPLE, QUESTION } from './data';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Enter, Flow, Mover, PrivacyButton, Round, Screen, Txt, useRoomy, useShort } from './ui';
import { KeepFoot, KeepSaid } from './V3Answers';

export default function AnswersStage() {
  const { d, height, note } = useApi(), list = ANSWERS.filter((a) => !d.hidden.includes(a.by)), [at, setAt] = useState(0), [side, setSide] = useState<'left' | 'right'>('right'), roomy = useRoomy(), short = useShort();
  const i = Math.min(at, list.length - 1), a = list[i] ?? ANSWERS[0], p = PEOPLE[a.by], go = (to: number) => { setSide(to > i ? 'right' : 'left'); setAt((to + list.length) % list.length); };
  return (
    <Screen tone={c.sage} tabTone={c.sage}>
      <View style={[st.gutter, st.between]}><Txt role="body" style={st.fill}>{QUESTION}</Txt><PrivacyButton tone={c.paper} /></View>
      <Flow>
      <Mover move={a.move} ground="sage" button={!short && !roomy} top={note?.at === 'keep' ? z.big : 0} style={roomy ? { height: height * z.stageLow } : st.fill}>
        <KeepSaid tone={c.paper} />
        <View style={s.sides} pointerEvents="box-none"><Round icon="chevron-left" label="The answer before" tone={c.glass} onPress={() => go(i - 1)} testID="lc3-prev" /><Round icon="chevron-right" label="The next answer" tone={c.glass} onPress={() => go(i + 1)} testID="lc3-forward" /></View>
      </Mover>
      <ScrollView style={roomy ? null : s.words} contentContainerStyle={st.gutter} showsVerticalScrollIndicator={false}><Enter key={a.id} from={side} style={st.g4}>
        <Txt role="display" accessibilityRole="header">{a.changed}</Txt>
        <Txt role="body">{a.text}</Txt>
        <Txt role="body" style={st.soft}>{`${p.name}, ${p.age} · ${a.dose}`}</Txt>
      </Enter></ScrollView>
      <View style={st.pt16}><KeepFoot a={a} tone={c.paper} /></View>
      </Flow>
    </Screen>
  );
}
const g = t.space;
const s = StyleSheet.create({ sides: { position: 'absolute', left: g.s12, right: g.s12, top: z.half, flexDirection: 'row', justifyContent: 'space-between' }, words: { flexGrow: 0, flexShrink: 0, height: z.words } });
