// 1. One person fills the screen. You meet three people, one after another, and decide with your thumb.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { FINDS, PEOPLE, SHARED, YOU, type PersonId } from './data';
import { Talk, useHello, WriteHello } from './hello';
import { useApi } from './state';
import { st, z } from './tokens';
import { Btn, Chip, Enter, Link, Mover, Pages, PrivacyButton, Round, Said, Screen, Txt, useRoomy, useShort } from './ui';

export default function OnePerson() {
  const { d, width, change } = useApi(), people = FINDS.filter((id) => !d.hidden.includes(id)), [at, setAt] = useState(0), [writing, setWriting] = useState(false);
  const last = at >= people.length, id = people[Math.min(at, people.length - 1)];
  const go = (i: number) => { setAt(i); setWriting(false); };
  return (
    <Screen>
      <View style={[st.gutter, st.between]}><Txt role="body" style={st.soft}>{last ? 'All three' : `${at + 1} of ${people.length} people like you`}</Txt><PrivacyButton /></View>
      {last || !id ? <End onBack={() => go(0)} /> : writing ? (
        <ScrollView style={st.fill} contentContainerStyle={[st.gutter, st.g16, st.pt16, st.pb16]} keyboardShouldPersistTaps="handled"><Enter style={st.g16}><Txt role="pageTitle" accessibilityRole="header">{`Say hello to ${PEOPLE[id].name}`}</Txt><WriteHello id={id} onDone={() => setWriting(false)} onCancel={() => setWriting(false)} /></Enter></ScrollView>
      ) : (
        <>
          <Pages count={people.length} at={at} onAt={go} width={width} testID="lc3-people">{(i) => <Person id={people[i]} live={i === at} onAgain={() => setWriting(true)} />}</Pages>
          <Foot id={id} at={at} go={go} write={() => setWriting(true)} pass={() => { change('pass', `${PEOPLE[id].name} won’t be shown again.`, { passed: [...d.passed, id] }, () => go(at)); go(at + 1); }} />
        </>
      )}
    </Screen>
  );
}
function Person({ id, live, onAgain }: { id: PersonId; live: boolean; onAgain: () => void }) {
  const p = PEOPLE[id], { sent } = useHello(id), { height } = useApi(), roomy = useRoomy(), short = useShort(), tall = !short && !roomy, [show, setShow] = useState(false);
  return (
    <ScrollView contentContainerStyle={[st.pb16, st.g16]} showsVerticalScrollIndicator={false}>
      <View style={[st.gutter, st.pt8]}>
        <Txt role="display" accessibilityRole="header">{`${p.name}, ${p.age}`}</Txt>
        <Txt role="body" style={[st.mt4, st.soft]}>{p.traits.filter((x) => YOU.includes(x)).map((x) => SHARED[x]).join(' · ')}</Txt>
      </View>
      {sent ? <View style={st.gutter}><Talk id={id} onAgain={onAgain} /></View> : show && live ? (
        <Mover move={p.move} ground="paper" style={{ height: height * z.stageShort }} />
      ) : <View style={st.gutter}><Txt role="body" style={{ fontSize: z.lead, lineHeight: z.leadHigh }}>{`“${p.says}”`}</Txt></View>}
      {sent ? null : tall ? (live ? <Mover move={p.move} ground="paper" style={{ height: height * z.stagePerson }} /> : <View style={{ height: height * z.stagePerson }} />) : <View style={st.gutter}><Link label={show ? `Back to ${p.name}’s words` : `See the movement ${p.name} means`} icon={show ? 'chevron-left' : 'chevron-right'} onPress={() => setShow(!show)} testID={`lc3-show-${id}`} />
      </View>}
    </ScrollView>
  );
}
function Foot({ id, at, go, write, pass }: { id: PersonId; at: number; go: (i: number) => void; write: () => void; pass: () => void }) {
  const { sent } = useHello(id);
  return (
    <View style={[st.gutter, st.g8, st.pb8]}>
      <Said at="pass" />
      {sent ? <Btn label="Meet the next person" onPress={() => go(at + 1)} testID="lc3-next" /> : <Btn label={`Say hello to ${PEOPLE[id].name}`} onPress={write} testID="lc3-hello" />}
      <View style={st.between}><Round icon="chevron-left" label="The person before" disabled={at === 0} onPress={() => go(at - 1)} testID="lc3-prev" /><Link label={sent ? 'That’s enough for today' : 'Not for me'} onPress={sent ? () => go(99) : pass} testID="lc3-pass" /><Round icon="chevron-right" label="The next person" onPress={() => go(at + 1)} testID="lc3-forward" /></View>
    </View>
  );
}
function End({ onBack }: { onBack: () => void }) {
  const { d } = useApi(), wrote = FINDS.filter((id) => d.hello[id]).length, [more, setMore] = useState<string | null>(null);
  return (
    <ScrollView contentContainerStyle={[st.gutter, st.g16, st.pt24, st.pb16]}><Enter style={st.g16}>
      <Txt role="display" accessibilityRole="header">{wrote ? 'One good contact is plenty' : 'No rush at all'}</Txt>
      <Txt role="body">{wrote ? `You wrote to ${wrote === 1 ? 'one person' : `${wrote} people`}. Three new people come on Monday, never more.` : 'These three stay here until Monday. Then three new people take their place.'}</Txt>
      <Said at="pass" />
      <Btn kind="quiet" label="Look at the three again" onPress={onBack} testID="lc3-restart" />
      <Txt role="bodyStrong" style={st.mt16}>Next time, someone who also…</Txt>
      <View style={st.wrap}>{['trains in the evening', 'is starting again', 'lives nearby'].map((x) => <Chip key={x} label={x} on={more === x} onPress={() => setMore(more === x ? null : x)} />)}</View>
      {more ? <Txt role="body" style={[st.soft, { marginTop: t.space.s4 }]}>We’ll look for that on Monday.</Txt> : null}
    </Enter></ScrollView>
  );
}
