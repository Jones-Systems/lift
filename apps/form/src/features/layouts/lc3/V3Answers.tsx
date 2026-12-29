// 3. The question stays put at the top. Answers sit side by side under it, each shown by the 3D person. New here: keep an
// answer for your next workout, then tell the person who gave it how it went.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { ANSWERS, PEOPLE, QUESTION, type Answer } from './data';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Btn, Chip, Enter, Flow, Link, Mover, Pages, PrivacyButton, Said, Screen, Txt, useRoomy, useShort, Write } from './ui';

/** Keeping an answer, trying it and reporting back. Shared with the full-stage version. */
export function useKeep(a: Answer) {
  const { d, change } = useApi(), name = PEOPLE[a.by].name;
  return {
    name, kept: d.keep === a.id, told: d.told[a.id],
    keep: () => change('keep', 'In Friday’s workout now.', { keep: a.id }), drop: () => change('keep', 'Friday is back as it was.', { keep: null }),
    tell: (text: string) => change('keep', `Told ${name}: “${text}”`, { told: { ...d.told, [a.id]: text } }),
  };
}
export default function Answers() {
  const { d, width, height } = useApi(), list = ANSWERS.filter((a) => !d.hidden.includes(a.by)), [at, setAt] = useState(0), [mode, setMode] = useState<'read' | 'answer' | 'ask'>('read'), roomy = useRoomy(), short = useShort();
  const { change, note } = useApi(), noted = note?.at === 'keep' || note?.at === 'mine', a = list[Math.min(at, list.length - 1)] ?? ANSWERS[0];
  return (
    <Screen>
      <View style={s.question}>
        <View style={st.between}><Txt role="body" style={st.soft}>{d.asked ? 'Your question' : `Asked by Joan · ${list.length} answers`}</Txt><PrivacyButton tone={c.white} /></View>
        <Txt role="sectionTitle" accessibilityRole="header" style={st.mt4}>{d.asked ?? QUESTION}</Txt>
      </View>
      {mode !== 'read' ? (
        <ScrollView style={st.fill} contentContainerStyle={[st.gutter, st.pt16, st.pb16]} keyboardShouldPersistTaps="handled"><Enter style={st.g12}>
          <Txt role="bodyStrong">{mode === 'ask' ? 'Ask your own question' : 'What worked for you?'}</Txt>
          <Write lines={mode === 'ask' ? ['How do you get going in winter?', 'What do you do on a sore day?'] : ['I hold on to something solid.', 'I do fewer and go slower.']} placeholder={mode === 'ask' ? 'Your question' : 'Say what you changed'} send={mode === 'ask' ? 'Ask three people' : 'Send answer'} onCancel={() => setMode('read')}
            onSend={(text) => { if (mode === 'ask') change('mine', 'Asked. Three people like you will get it.', { asked: text }); else change('mine', 'Your answer is with Joan.', { mine: text }); setMode('read'); }} />
        </Enter></ScrollView>
      ) : d.asked ? (
        <View style={[st.fill, st.gutter, st.g12, st.pt16]}><Said at="mine" /><Txt role="body">Three people who share your knees or your mornings will see this. You’ll get at most three answers, so there’s nothing to scroll through.</Txt></View>
      ) : (
        <Flow>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.names} contentContainerStyle={s.namesIn} accessibilityRole="radiogroup" accessibilityLabel="Answers">{list.map((x, i) => <Chip key={x.id} label={x.changed} on={i === at} onPress={() => setAt(i)} testID={`lc3-answer-${i}`} />)}</ScrollView>
          <Mover move={a.move} ground="paper" top={noted ? z.big : 0} style={{ height: height * (roomy || short ? z.stageLow : z.stageMid) }}><KeepSaid /></Mover>
          {roomy ? <View style={[st.gutter, st.g4]}><Txt role="bodyStrong">{`${PEOPLE[a.by].name}, ${PEOPLE[a.by].age}`}</Txt><Txt role="body">{a.text}</Txt><Txt role="body" style={st.soft}>{a.dose}</Txt></View> : <Pages count={list.length} at={at} onAt={setAt} width={width} testID="lc3-answers">{(i) => { const x = list[i], p = PEOPLE[x.by]; return (
            <ScrollView contentContainerStyle={[st.gutter, st.g4, st.pb8]} showsVerticalScrollIndicator={false}><Txt role="bodyStrong">{`${p.name}, ${p.age}`}</Txt><Txt role="body">{x.text}</Txt><Txt role="body" style={st.soft}>{x.dose}</Txt></ScrollView>
          ); }}</Pages>}
          <KeepFoot a={a} onAnswer={() => setMode('answer')} onAsk={() => setMode('ask')} />
        </Flow>
      )}
      {d.asked && mode === 'read' ? <View style={[st.gutter, st.pb8]}><Btn kind="quiet" label="Back to Joan’s question" onPress={() => change('mine', 'Your question is withdrawn.', { asked: null })} testID="lc3-unask" /></View> : null}
    </Screen>
  );
}
/** The note stands above the person's head, so nothing below it moves. */
export function KeepSaid({ tone }: { tone?: string }) { return <View style={s.noted}><Said at="keep" tone={tone} /><Said at="mine" tone={tone} /></View>; }
export function KeepFoot({ a, onAnswer, onAsk, tone = c.mist }: { a: Answer; onAnswer?: () => void; onAsk?: () => void; tone?: string }) {
  const { kept, told, keep, drop, tell, name } = useKeep(a), [trying, setTrying] = useState(false);
  return (
    <View style={[st.gutter, st.g8, st.pb8]}>
      {!kept ? <Btn label="Try this on Friday" onPress={() => { setTrying(false); keep(); }} testID="lc3-keep" /> : told ? <View style={[s.told, st.middle]}><Txt role="body">It stays in your plan until you change it.</Txt></View> : trying ? (
        <View style={st.g8}><Txt role="bodyStrong">{`How did it go? Only ${name} will see.`}</Txt><View style={st.wrap}>{['It suited me', 'Not for me', 'Unsure'].map((x, i) => <Chip key={x} role="button" tone={tone} label={x} onPress={() => tell(x)} testID={`lc3-tell-${i}`} />)}</View></View>
      ) : <Btn label={`I tried it. Tell ${name}`} onPress={() => setTrying(true)} testID="lc3-tried" />}
      <View style={[st.between, st.loose, s.links]}>{kept && !told ? <Link label="Take it out of Friday" onPress={drop} testID="lc3-drop" /> : onAnswer ? <Link label="Answer Joan" onPress={onAnswer} testID="lc3-write" /> : <View />}{onAsk ? <Link label="Ask your own" onPress={onAsk} testID="lc3-ask" /> : null}</View>
    </View>
  );
}
const g = t.space;
const s = StyleSheet.create({
  question: { backgroundColor: c.mist, marginTop: -z.most, paddingTop: z.most + g.s4, paddingHorizontal: z.gutter, paddingBottom: g.s16, borderBottomLeftRadius: z.sheet, borderBottomRightRadius: z.sheet },
  links: { minHeight: z.target }, noted: { paddingHorizontal: g.s16, paddingTop: g.s8 }, told: { minHeight: z.big }, names: { flexGrow: 0, flexShrink: 0 }, namesIn: { paddingHorizontal: z.gutter, paddingTop: g.s12, gap: g.s8 },
});
