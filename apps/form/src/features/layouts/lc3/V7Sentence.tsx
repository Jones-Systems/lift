// 7. One sentence, built with your thumb. Everything you can do here is a word you can change, and above it you read exactly
// what the other person will read. New here: it waits ten minutes before it goes out, so you can take it back.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { t, useInputType } from '../../../variants/a/theme';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Btn, Enter, Icon, Link, PrivacyButton, Chip, Flow, Screen, Lead, Txt, useRoomy, useShort } from './ui';

type Verb = 'ask' | 'tell' | 'thank' | 'invite';
type Slot = 'verb' | 'who' | 'what';
const VERBS: Record<Verb, { word: string; join: string; topics: readonly { word: string; text: string }[] }> = {
  ask: { word: 'ask', join: 'about', topics: [{ word: 'stiff knees', text: 'My knees are stiff in the morning. What do you start with?' }, { word: 'getting off the floor', text: 'How do you get up from the floor without rushing?' }, { word: 'starting again', text: 'I’m starting again after a break. What was your first week like?' }] },
  tell: { word: 'tell', join: 'about', topics: [{ word: 'what suits my knees', text: 'What suits my knees: stepping back into a lunge, and only halfway down.' }, { word: 'my first week back', text: 'My first week back was two short sessions. That was enough.' }, { word: 'training at home', text: 'I train next to the kitchen counter. It’s all I need.' }] },
  thank: { word: 'thank', join: 'for', topics: [{ word: 'the company', text: 'Thank you for the company this week.' }, { word: 'a good answer', text: 'Your answer helped me. I tried it on Tuesday.' }, { word: 'a kind word', text: 'Your note came at the right moment. Thank you.' }] },
  invite: { word: 'invite', join: 'to', topics: [{ word: 'a morning walk', text: 'A walk on Saturday at 9? Easy pace, half an hour.' }, { word: '15 minutes together', text: '15 minutes side by side on Thursday at 8:30? No camera.' }, { word: 'a quiet check-in', text: 'Shall we send each other one line every Sunday?' }] },
};
const WHO = ['Morning Crew', 'Marian', 'Devi', 'three people like me'] as const;
const READS: Record<(typeof WHO)[number], string> = { 'Morning Crew': 'Joan, Tom, Devi and Ray read this', Marian: 'Only Marian reads this', Devi: 'Only Devi reads this', 'three people like me': 'Three people read this, with your first name' };
export default function Sentence() {
  const { d } = useApi(), [verb, setVerb] = useState<Verb>('ask'), [who, setWho] = useState<(typeof WHO)[number]>('Morning Crew'), [topic, setTopic] = useState(0), [slot, setSlot] = useState<Slot>('verb'), [own, setOwn] = useState<string | null>(null), [phase, setPhase] = useState<'make' | 'wait' | 'gone'>('make'), type = useInputType('body'), small = useShort(), roomy = useRoomy(), short = small || roomy;
  const v = VERBS[verb], what = v.topics[topic], text = own ?? what.text, people = WHO.filter((x) => (x !== 'Morning Crew' || d.inGroup) && !(x === 'Marian' && d.hidden.includes('marian')) && !(x === 'Devi' && d.hidden.includes('devi'))), reader = people.includes(who) ? who : people[0];
  const options: readonly { word: string; on: boolean; pick: () => void }[] = slot === 'verb' ? (Object.keys(VERBS) as Verb[]).map((x) => ({ word: VERBS[x].word, on: x === verb, pick: () => { setVerb(x); setTopic(0); setOwn(null); setSlot('who'); } }))
    : slot === 'who' ? people.map((x) => ({ word: x, on: x === reader, pick: () => { setWho(x); setSlot('what'); } })) : v.topics.map((x, i) => ({ word: x.word, on: i === topic, pick: () => { setTopic(i); setOwn(null); } }));
  const lead = short ? 'sectionTitle' : 'pageTitle';
  const word = (which: Slot, label: string) => <Pressable testID={`lc3-slot-${which}`} accessibilityRole="button" accessibilityLabel={`${label}. Change`} accessibilityState={{ selected: slot === which }} onPress={() => setSlot(which)} disabled={phase !== 'make'} style={({ pressed }) => [s.word, slot === which && phase === 'make' && s.wordOn, pressed && st.pressed]}><Txt role={lead} style={st.green}>{label}</Txt></Pressable>;
  return (
    <Screen>
      <View style={[st.gutter, st.between]}><Txt role="body" style={[st.soft, st.shrink]}>{READS[reader]}</Txt><PrivacyButton /></View>
      <Flow>
      <ScrollView style={roomy ? null : st.fill} contentContainerStyle={[st.gutter, st.pt16, st.g20, s.grow, phase === 'make' ? null : s.low]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.bubble}>{phase === 'make' ? <TextInput testID="lc3-box" accessibilityLabel="What they will read. Change it if you like" multiline value={text} onChangeText={setOwn} {...type.scaling} style={[type.style, s.edit]} /> : <Lead>{text}</Lead>}<Txt role="body" style={st.soft}>Alex, 64</Txt></View>
        {phase === 'make' ? <View style={s.sentence} accessibilityRole="header"><Txt role={lead}>I’d like to</Txt>{word('verb', v.word)}{word('who', reader)}<Txt role={lead}>{v.join}</Txt>{word('what', own ? 'this, in my words' : what.word)}</View> : null}
      </ScrollView>
      <View style={s.desk}>
        {phase === 'make' ? (
          <Enter key={slot} from="right">{short ? <View style={[st.wrap, s.listShort]}>{options.map((o, i) => <Chip key={o.word} testID={`lc3-option-${i}`} label={o.word[0].toUpperCase() + o.word.slice(1)} tone={c.white} on={o.on} onPress={o.pick} />)}</View> : <ScrollView style={s.list} showsVerticalScrollIndicator={false} accessibilityRole="radiogroup">{options.map((o, i) => <Pressable key={o.word} testID={`lc3-option-${i}`} accessibilityRole="radio" accessibilityState={{ checked: o.on }} onPress={o.pick} style={({ pressed }) => [s.option, pressed && st.pressed]}><Txt role={o.on ? 'button' : 'body'} style={[st.fill, o.on && st.green]}>{o.word[0].toUpperCase() + o.word.slice(1)}</Txt>{o.on ? <Icon name="check" size={z.icon} color={c.green} /> : null}</Pressable>)}</ScrollView>}</Enter>
        ) : <Enter key={phase} style={[st.g8, short ? null : s.list]}><Txt role="pageTitle" accessibilityRole="header">{phase === 'wait' ? 'Goes out in ten minutes' : 'It’s on its way'}</Txt><Txt role="body">{phase === 'wait' ? 'Until then nobody has seen it. Close the app if you like.' : 'You’ll hear from us once, when there’s an answer.'}</Txt>{phase === 'wait' ? <Link label="Send it now" onPress={() => setPhase('gone')} testID="lc3-now" /> : null}</Enter>}
        {phase === 'make' ? <Btn label={verb === 'ask' ? 'Ask' : verb === 'invite' ? 'Invite' : 'Send'} disabled={!text.trim()} onPress={() => setPhase('wait')} testID="lc3-send" /> : phase === 'wait' ? <Btn kind="white" label="Take it back" onPress={() => setPhase('make')} testID="lc3-take-back" /> : <Btn kind="white" label="Say something else" onPress={() => { setPhase('make'); setOwn(null); setSlot('verb'); }} testID="lc3-more" />}
      </View>
      </Flow>
    </Screen>
  );
}
const g = t.space;
const s = StyleSheet.create({
  low: { justifyContent: 'center' }, grow: { flexGrow: 1, justifyContent: 'space-between', paddingBottom: g.s20 }, bubble: { backgroundColor: c.white, borderRadius: z.card, borderBottomRightRadius: z.hair, padding: g.s20, gap: g.s4, borderWidth: z.hair, borderColor: c.mist }, edit: { color: c.ink, minHeight: z.field, borderWidth: 0, padding: 0 },
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: g.s8 }, word: { minHeight: z.target, justifyContent: 'center', borderBottomWidth: z.underline, borderBottomColor: c.clear }, wordOn: { borderBottomColor: c.green },
  desk: { backgroundColor: c.mist, borderTopLeftRadius: z.sheet, borderTopRightRadius: z.sheet, paddingHorizontal: z.gutter, paddingTop: g.s12, paddingBottom: g.s12, gap: g.s8 }, list: { height: z.list }, listShort: { minHeight: z.listShort }, option: { minHeight: z.target, flexDirection: 'row', alignItems: 'center' },
});
