// 4. Three shelves, by who can read what is on them. One is open at a time, and your own note moves between them.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { ANSWERS, AUDIENCE, CHEERS, GROUP, PEOPLE, QUESTION, type Audience } from './data';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Btn, Chip, Enter, Icon, Link, PrivacyButton, Said, Screen, Txt, Write } from './ui';

const TONE: Record<Audience, string> = { all: c.mist, crew: c.sage, me: c.white };
export default function Shelves() {
  const { d, state } = useApi(), [open, setOpen] = useState<Audience>(state === 'shared' ? 'crew' : 'me');
  const line: Record<Audience, string> = {
    all: d.mine && d.mineFor === 'all' ? 'Your note, and a question from Joan' : 'A question from Joan',
    crew: !d.inGroup ? 'You left. The door is open.' : d.mine && d.mineFor === 'crew' ? 'Your note, and Devi’s day' : `${GROUP.moved} of ${GROUP.of} moved this week`,
    me: d.mine && d.mineFor === 'me' ? 'One note' : d.keep ? 'One answer you kept' : 'Your own notes',
  };
  return (
    <Screen tabTone={c.white}>
      <View style={[st.gutter, st.between, st.pb16]}><Txt role="sectionTitle" accessibilityRole="header" style={st.shrink}>Who’s it for?</Txt><PrivacyButton /></View>
      {(['all', 'crew', 'me'] as const).map((a, i) => (
        <View key={a} style={[s.shelf, { backgroundColor: TONE[a] }, i > 0 && s.over, open === a && st.fill, a === 'me' && st.lift]}>
          <Pressable testID={`lc3-shelf-${a}`} accessibilityRole="button" accessibilityState={{ expanded: open === a }} accessibilityLabel={`${AUDIENCE[a].name}. ${line[a]}`} onPress={() => setOpen(a)} style={({ pressed }) => [s.head, pressed && st.pressed]}>
            <View style={st.fill}><Txt role="button">{AUDIENCE[a].name}</Txt><Txt role="body" style={st.soft}>{open === a ? AUDIENCE[a].detail : line[a]}</Txt></View>
            {open === a ? null : <Icon name="chevron-down" size={z.icon} color={c.soft} />}
          </Pressable>
          {open === a ? <ScrollView style={st.fill} contentContainerStyle={s.inside} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><Enter style={st.g16}>
            <MyNote on={a} move={setOpen} />{a === 'all' ? <Everyone /> : a === 'crew' ? <CrewShelf /> : null}
          </Enter></ScrollView> : <View style={s.closed} />}
        </View>
      ))}
    </Screen>
  );
}
/** Your one note. It starts as yours alone; a shelf further up lets more people read it. */
function MyNote({ on, move }: { on: Audience; move: (a: Audience) => void }) {
  const { d, change, quiet } = useApi(), [editing, setEditing] = useState(false), white = on === 'me' ? c.mist : c.white;
  const to = (a: Audience) => { const from = d.mineFor; change('note', a === 'me' ? 'Only you can read it again.' : `${AUDIENCE[a].name} can read it now.`, { mineFor: a }, () => move(from)); move(a); };
  if (d.mineFor !== on && (d.mine || on !== 'me')) return on === 'me' && d.mine ? <><Said at="note" tone={white} /><Txt role="body">{`Your note is with ${d.mineFor === 'crew' ? GROUP.name : 'everyone in Form'}.`}</Txt><Btn kind="quiet" label="Bring it back here" onPress={() => to('me')} testID="lc3-bring" /></> : null;
  if (!d.mine || editing) return <View style={st.g12}><Txt role="body">Something that worked for you this week? Write it down for yourself first.</Txt><Write tone={white} lines={['Going downstairs sideways on sore days.', 'Ten minutes right after breakfast.']} placeholder="What worked for you" send="Keep it private" onCancel={editing ? () => setEditing(false) : undefined} onSend={(text) => { quiet({ mineFor: 'me' }); change('note', 'Kept. Only you can read it.', { mine: text, mineFor: 'me' }); setEditing(false); }} /></View>;
  return (
    <View style={st.g12}>
      <Txt role="body" style={{ fontSize: z.lead, lineHeight: z.leadHigh }}>{`“${d.mine}”`}</Txt>
      <Said at="note" tone={white} />
      {on === 'me' ? <><Btn label="Let Morning Crew read it" disabled={!d.inGroup} onPress={() => to('crew')} testID="lc3-to-crew" /><View style={st.between}><Link label="Change the words" onPress={() => setEditing(true)} testID="lc3-edit" /><Link label="Everyone in Form" onPress={() => to('all')} testID="lc3-to-all" /></View></>
        : <View style={st.between}><Link label="Take it back" onPress={() => to('me')} testID="lc3-to-me" />{on === 'crew' ? <Link label="Let everyone read it" onPress={() => to('all')} testID="lc3-to-all" /> : <Link label="Only Morning Crew" onPress={() => to('crew')} testID="lc3-to-crew" />}</View>}
    </View>
  );
}
function Everyone() {
  const { d, change } = useApi(), [show, setShow] = useState<string | null>(null);
  return (
    <View style={st.g8}>
      <Txt role="body" style={st.soft}>Joan asks</Txt><Txt role="button">{QUESTION}</Txt>
      {ANSWERS.filter((a) => !d.hidden.includes(a.by)).map((a) => { const open = show === a.id; return (
        <View key={a.id}>
          <Pressable testID={`lc3-open-${a.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setShow(open ? null : a.id)} style={({ pressed }) => [s.answer, pressed && st.pressed]}><Txt role="body" style={st.fill}><Txt role="bodyStrong">{PEOPLE[a.by].name}</Txt>{`  ${a.changed}`}</Txt><Icon name={open ? 'chevron-up' : 'chevron-down'} size={z.iconSmall} color={c.soft} /></Pressable>
          {open ? <Enter style={[st.g8, st.pb8]}><Txt role="body">{a.text}</Txt>{d.keep === a.id ? <Said at="keep" tone={c.white} /> : <Btn kind="white" label="Keep it on my shelf" onPress={() => change('keep', 'On your shelf, only for you.', { keep: a.id })} testID="lc3-keep" />}</Enter> : null}
        </View>
      ); })}
    </View>
  );
}
function CrewShelf() {
  const { d, change } = useApi(), said = d.cheer.devi;
  if (!d.inGroup) return <View style={st.g12}><Txt role="body">You left the group. It keeps your place until Sunday.</Txt><Btn kind="white" label="Come back" onPress={() => change('leave', 'You’re back.', { inGroup: true })} testID="lc3-return" /></View>;
  return (
    <View style={st.g12}>
      <View><Txt role="bodyStrong">Devi, today</Txt><Txt role="body">“Not my best day, but I did twenty minutes.”</Txt></View>
      {said ? <Txt role="body" style={st.soft}>{`You wrote: “${said}”`}</Txt> : <View style={st.wrap}>{CHEERS.slice(0, 2).map((x, i) => <Chip key={x} role="button" tone={c.white} label={x} onPress={() => change('cheer', 'Only Devi sees this.', { cheer: { ...d.cheer, devi: x } })} testID={`lc3-cheer-${i}`} />)}</View>}
      <Said at="cheer" tone={c.white} />
      <View style={st.between}><View style={st.shrink}><Txt role="bodyStrong">Thursday, 8:30</Txt><Txt role="body">15 minutes with Joan and Tom</Txt></View><Chip role="checkbox" label={d.joined ? 'You’re in' : 'Join'} tone={c.white} on={d.joined} onPress={() => change('join', d.joined ? 'You’re out for Thursday.' : 'You’re in for Thursday.', { joined: !d.joined })} testID="lc3-join" /></View>
      <Said at="join" tone={c.white} />
    </View>
  );
}
const g = t.space;
const s = StyleSheet.create({
  shelf: { borderTopLeftRadius: z.sheet, borderTopRightRadius: z.sheet }, over: { marginTop: -z.sheet }, closed: { height: z.sheet + g.s4 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: z.big, paddingHorizontal: z.gutter, paddingTop: g.s16, paddingBottom: g.s8, gap: g.s12 }, inside: { paddingHorizontal: z.gutter, paddingBottom: z.sheet + g.s16, paddingTop: g.s8 }, answer: { flexDirection: 'row', alignItems: 'center', gap: g.s8, minHeight: z.target },
});
