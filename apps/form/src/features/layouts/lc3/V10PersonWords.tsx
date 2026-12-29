// 10. Layout 1 as lettering: a person's own words fill a white sheet with the next one just showing at its edge. Writing to
// them turns the whole screen one calm green-grey, and it clears again when the note has gone.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { FINDS, PEOPLE, SHARED, YOU } from './data';
import { Talk, WriteHello } from './hello';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Btn, Enter, Link, PrivacyButton, Said, Screen, Txt, useShort } from './ui';

export default function PersonWords() {
  const { d, change } = useApi(), people = FINDS.filter((id) => !d.hidden.includes(id) && !d.passed.includes(id)), [at, setAt] = useState(0), [writing, setWriting] = useState(false), short = useShort();
  const i = people.length ? at % people.length : 0, id = people[i], p = id ? PEOPLE[id] : null, next = people.length > 1 ? PEOPLE[people[(i + 1) % people.length]] : null;
  if (writing && id && p) return (
    <Screen tone={c.sage} tabs={false}><ScrollView style={st.fill} contentContainerStyle={[st.gutter, st.pt16, st.pb16]} keyboardShouldPersistTaps="handled"><Enter style={st.g20}>
      <Txt role="display" accessibilityRole="header">{`Dear ${p.name}`}</Txt><WriteHello id={id} tone={c.paper} onDone={() => setWriting(false)} onCancel={() => setWriting(false)} />
    </Enter></ScrollView></Screen>
  );
  return (
    <Screen tone={c.mist}>
      <View style={[st.gutter, st.between, st.pb8]}><Txt role="body" style={[st.soft, st.shrink]}>{people.length ? 'Three people, until Monday' : 'Nobody left this week'}</Txt><PrivacyButton tone={c.paper} /></View>
      {id && p ? (
        <View style={s.deck}>
          {next ? <View style={s.behind} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" /> : null}
          <Enter key={id} from="right" style={[s.sheet, st.lift]}>
            <ScrollView style={st.fill} contentContainerStyle={[s.words, d.hello[id] ? s.talk : null]} showsVerticalScrollIndicator={false}>
              {d.hello[id] ? <Txt role="button">{`You and ${p.name}`}</Txt> : <Txt role={short ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{p.says}</Txt>}
              {d.hello[id] ? <Talk id={id} onAgain={() => setWriting(true)} /> : <View><Txt role="button">{`${p.name}, ${p.age}`}</Txt><Txt role="body" style={st.soft}>{p.traits.filter((x) => YOU.includes(x)).map((x) => SHARED[x]).join(' · ')}</Txt></View>}
            </ScrollView>
            {d.hello[id] ? null : <Btn label={`Write to ${p.name}`} onPress={() => setWriting(true)} testID="lc3-hello" />}
          </Enter>
        </View>
      ) : <View style={[st.fill, st.gutter, st.g16, st.pt24]}><Txt role="pageTitle" accessibilityRole="header">That’s fine too</Txt><Txt role="body">Three new people come on Monday. Your training doesn’t depend on it.</Txt><Btn kind="white" label="Show the three again" onPress={() => change('pass', 'They’re back.', { passed: [] })} testID="lc3-restart" /></View>}
      <View style={[st.gutter, st.g4]}><Said at="pass" tone={c.white} />{id && p ? <View style={[st.between, st.loose]}><Link label={d.hello[id] ? 'Leave it there' : 'Not for me'} onPress={() => change('pass', `${p.name} is set aside.`, { passed: [...d.passed, id] })} testID="lc3-pass" />{next ? <Link label={`Next: ${next.name}`} icon="chevron-right" onPress={() => setAt(i + 1)} testID="lc3-forward" /> : null}</View> : null}</View>
    </Screen>
  );
}
const g = t.space;
const s = StyleSheet.create({
  deck: { flex: 1, paddingLeft: g.s16, paddingRight: z.peek }, behind: { position: 'absolute', top: g.s16, bottom: g.s16, right: g.s12, width: z.vast, backgroundColor: c.deep, borderRadius: z.sheet },
  sheet: { flex: 1, backgroundColor: c.white, borderRadius: z.sheet, padding: g.s20, gap: g.s12 }, words: { flexGrow: 1, justifyContent: 'space-between', gap: g.s20 }, talk: { justifyContent: 'flex-start' },
});
