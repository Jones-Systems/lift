// 2. Standard. You say it, Coach changes it: the control itself is the answer, with Undo beside it.
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import type { IconName } from '../../shared/icons';
import { countOf, GROUPS, kept, label, LEAVE, NAME as SETTING, TODAY_NAME, type SettingKey, type Voice } from './data';
import { Arrive, Button, Done, Field, Glyph, Link, Page, Pick, st, Txt, UndoFor, useForm, useRemoval, useSafe, useScreen } from './kit';
import { Bullets, CheckAgain, Confirm, CopyMaker, GroupThings, Membership, PlaceMark, ProgressLines, RequestLine, SignedOut, SignOut, Stays, useCounts, useStage } from './parts';
import { understand, type Meaning } from './understand';
import { CoachSays, PlanLines } from './today';

const NAME = 'Say it to Coach';
type Turn = { id: number; you?: string; meaning?: Meaning; voice: Voice };
const OPENERS = ['Use kilos', 'Make the text larger', 'What do you keep about me?', 'Talk less'], LATER = ['Remind me after work', 'I’d like a copy', 'Sign me out', 'Delete my account'];
const SET_NOW: readonly [SettingKey, IconName][] = [['unit', 'dumbbell'], ['text', 'type'], ['remindAt', 'bell'], ['voice', 'message-circle']];
const FIRST: Record<string, string> = { changed: 'Use kilos', data: 'What do you keep about me?', unsure: 'I want to quit', copy: 'I’d like a copy' };

export default function V2({ state }: { state: string }) {
  const { s, act, look } = useForm(), safe = useSafe(), [at, setAt] = useState<'today' | 'chat' | 'leave' | 'after'>(state === 'leave' || state === 'after' ? state : state === 'start' ? 'today' : 'chat');
  const hello: Turn = { id: 0, voice: s.settings.voice }, [turns, setTurns] = useState<Turn[]>(() => (FIRST[state] ? [hello, { id: 1, you: FIRST[state], meaning: understand(FIRST[state], s.settings), voice: s.settings.voice }] : [hello]));
  const [typed, setTyped] = useState(''), list = useRef<ScrollView>(null); useScreen(at === 'today' ? `${NAME}: today` : at === 'chat' ? `${NAME}: ${turns.length > 1 ? 'answered' : 'start'}` : at === 'leave' ? `${NAME}: delete account` : `${NAME}: deletion under way`);
  const say = (words: string) => {
    if (!words.trim()) return;
    const meaning = understand(words, s.settings);
    if (meaning.kind === 'set') act({ do: 'set', key: meaning.key, to: meaning.to });
    setTurns((t) => [...t, { id: t.length, you: words.trim(), meaning, voice: meaning.kind === 'set' && meaning.key === 'voice' ? (meaning.to as Voice) : s.settings.voice }]); setTyped('');
  };
  const ask = (key: SettingKey) => setTurns((t) => [...t, { id: t.length, you: `${SETTING[key]}, please`, meaning: { kind: 'ask', key }, voice: s.settings.voice }]);
  const nowLine = (id: string, icon: IconName, name: string, value: string, onPress: () => void) => <Pressable key={id} testID={`now-${id}`} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [st.row, { minHeight: 52, gap: 14, opacity: pressed ? 0.6 : 1 }]}><Glyph name={icon} size={21} tone={look.deep} /><Txt style={{ flex: 1 }}>{name}</Txt><Txt as="strong" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</Txt></Pressable>;
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('chat')} onGone={() => { setTurns([hello]); setAt('after'); }} />;
  if (at === 'today') return <Page foot={<View style={{ gap: 10 }}><View style={st.wrap}>{['Use kilos', 'What do you keep about me?'].map((c) => <Pressable key={c} testID={`today-${c.split(' ')[0].toLowerCase()}`} accessibilityRole="button" onPress={() => { say(c); setAt('chat'); }} style={({ pressed }) => [st.choice, { borderRadius: 24, backgroundColor: pressed ? look.quietDown : look.quiet }]}><Txt as="smallStrong" style={{ flexShrink: 1 }}>{c}</Txt></Pressable>)}</View>
    <Pressable testID="open-chat" accessibilityRole="button" accessibilityLabel="Tell Coach what to change" onPress={() => setAt('chat')} style={({ pressed }) => [st.row, { minHeight: 54, borderRadius: 18, borderWidth: 1.5, borderColor: '#7c8c8d', paddingHorizontal: 16, backgroundColor: pressed ? look.quiet : look.lifted }]}><Txt tone={look.soft} style={{ flex: 1 }}>Tell Coach what to change</Txt><Glyph name="message-circle" size={20} tone={look.deep} /></Pressable></View>}>
    <View style={{ gap: 20, paddingTop: 12 }}><View><Txt as="small" tone={look.soft}>{TODAY_NAME}</Txt><Txt as="title">Lower body</Txt></View><CoachSays /><PlanLines /></View></Page>;
  const chips = turns.length % 2 ? OPENERS : LATER;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView ref={list} style={st.fill} contentContainerStyle={{ paddingTop: safe.top + 6, paddingHorizontal: look.edge, paddingBottom: 18, gap: 20 }} onContentSizeChange={() => { if (turns.length > 1) list.current?.scrollToEnd({ animated: true }); }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}><Link testID="chat-back" icon="arrow-left" label="Today" onPress={() => setAt('today')} tone={look.ink} style={{ marginLeft: -10 }} /><Txt as="title">What would you like to change?</Txt></View>
        <Txt tone={look.soft}>Settings, reminders, how I talk, and anything I keep about you. Say it your way.</Txt>
        {turns.length === 1 ? <View><Txt as="smallStrong" tone={look.soft} style={{ marginBottom: 4 }}>Set now. Tap one, or say what you’d like</Txt>
          {SET_NOW.map(([key, icon]) => nowLine(key, icon, SETTING[key], key === 'remindAt' && !s.settings.reminders ? 'Off' : label(key, s.settings[key] as never), () => (key === 'remindAt' && !s.settings.reminders ? say('Remind me') : ask(key))))}
          {nowLine('kept', 'shield-check', 'Kept about you', countOf(kept(s, 'workouts').length, 'workouts') + ' and more', () => say('What do you keep about me?'))}</View> : null}
        {turns.slice(1).map((t) => <View key={t.id} style={{ gap: 12 }}>
          <View style={{ alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: look.quiet, borderRadius: look.corner, paddingHorizontal: 16, paddingVertical: 11 }}><Txt>{t.you}</Txt></View>
          <Arrive style={{ gap: 12 }}><Answer turn={t} say={say} onLeave={() => setAt('leave')} /></Arrive>
        </View>)}
      </ScrollView>
      <View style={{ paddingBottom: safe.bottom, paddingTop: 6, gap: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: look.edge }}>{chips.map((c) => <Pressable key={c} testID={`say-${c.split(' ')[0].toLowerCase()}`} accessibilityRole="button" onPress={() => say(c)} style={({ pressed }) => [st.choice, { borderRadius: 24, backgroundColor: pressed ? look.quietDown : look.quiet }]}><Txt as="smallStrong">{c}</Txt></Pressable>)}</ScrollView>
        <View style={[st.row, { paddingHorizontal: look.edge }]}><View style={{ flex: 1 }}><Field testID="say" name="Tell Coach what to change" hint="Tell Coach" value={typed} onChange={setTyped} onSubmit={() => say(typed)} /></View>
          <Pressable testID="send" accessibilityRole="button" accessibilityLabel="Send" onPress={() => say(typed)} style={({ pressed }) => ({ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? look.deepDown : look.deep })}><Glyph name="arrow-right" tone={look.onDeep} /></Pressable></View>
      </View>
    </KeyboardAvoidingView>
  );
}
const REPLY: Record<SettingKey, [plain: string, why: string]> = {
  unit: ['Changed everywhere.', 'Changed everywhere. Your past workouts are only shown differently, not rewritten.'], text: ['How’s this?', 'This is the new size, on every screen. Say “larger” again if you need more.'],
  reminders: ['Reminders are off.', 'Reminders are off. Your plan stays the same, and I won’t nudge you.'], remindAt: ['Moved.', 'I’ll remind you then on Tuesday, Thursday and Saturday.'],
  voice: ['Got it.', 'From now on I’ll give a reason with each change, like this.'], rest: ['Changed.', 'That’s how you’ll know rest is over, starting with your next set.'], cover: ['Covered.', 'Covered until you tap them.'], coachHealth: ['Changed.', 'I’ll plan without your Health readings.'],
};
function Answer({ turn, say, onLeave }: { turn: Turn; say: (t: string) => void; onLeave: () => void }) {
  const { s, look } = useForm(), counts = useCounts(), [open, setOpen] = useState<string | null>(null), r = useRemoval(), m = turn.meaning;
  if (!m) return null;
  if (m.kind === 'set') return <><Txt>{REPLY[m.key][turn.voice === 'why' ? 1 : 0]}</Txt><Pick setting={m.key} /><UndoFor keys={[m.key]} /></>;
  if (m.kind === 'ask') return <><Txt>{m.key === 'remindAt' ? 'What time suits you?' : `${SETTING[m.key]}: which would you like?`}</Txt><Pick setting={m.key} /><UndoFor keys={[m.key]} /></>;
  if (m.kind === 'groups') return <><Txt>Five kinds of things. Tap one to look inside or remove it.</Txt>
    {counts.map(({ group, n }) => <View key={group}><Pressable testID={`group-${group}`} accessibilityRole="button" accessibilityState={{ expanded: open === group }} onPress={() => setOpen(open === group ? null : group)} style={({ pressed }) => [st.between, { minHeight: 56, opacity: pressed ? 0.6 : 1 }]}><View style={{ flex: 1 }}><Txt as="strong">{n ? `${GROUPS[group].name}, ${n}` : `${GROUPS[group].name}, none`}</Txt><Txt as="small" tone={look.soft}>{GROUPS[group].where}</Txt></View><Glyph name={open === group ? 'chevron-up' : 'chevron-down'} size={20} tone={look.soft} /></Pressable>{open === group ? <Arrive><GroupThings group={group} first={3} /></Arrive> : null}</View>)}</>;
  if (m.kind === 'group') return <><Txt>{`${countOf(kept(s, m.group).length, m.group)}. ${GROUPS[m.group].use}`}</Txt><PlaceMark group={m.group} /><GroupThings group={m.group} first={3} /></>;
  if (m.kind === 'remove') { const items = kept(s, m.group);
    if (r.last) return <><Done text={r.last.text} onUndo={r.back} /><Txt>{GROUPS[m.group].gone}</Txt></>;
    return items.length ? <><Txt>{`That’s ${countOf(items.length, m.group)}, ${GROUPS[m.group].where.replace(/^(Only|In)/, (w) => w.toLowerCase())}. Remove them all, or pick?`}</Txt><View style={st.wrap}><Button testID="say-remove" kind="alert" label={`Remove all ${items.length}`} onPress={() => r.remove(items, `${countOf(items.length, m.group)} removed`)} /><Button kind="quiet" label="Let me pick" onPress={() => say(`Show me my ${GROUPS[m.group].name.toLowerCase()}`)} /></View></> : <Txt>{`I don’t have any ${GROUPS[m.group].many}. ${GROUPS[m.group].gone}`}</Txt>; }
  if (m.kind === 'copy') return <><Txt>You get two files: a diary you can read, and a spreadsheet. Both are made for people, and you can open them without Form.</Txt><CopyMaker failFirst /></>;
  if (m.kind === 'out') return <SignOut />;
  if (m.kind === 'unsure') return <><Txt>That could mean two different things. Which one?</Txt><Button testID="mean-out" kind="quiet" label="Sign out, keep my account" onPress={() => say('Sign me out')} /><Button testID="mean-leave" kind="quiet" label="Delete my account for good" onPress={() => say('Delete my account')} /></>;
  if (m.kind === 'leave') return <><Txt>You can do that right here. I won’t ask why. The next page says what goes and what stays, and nothing happens until you confirm there.</Txt><Button testID="to-leave" label="Continue" onPress={onLeave} /><Link label="I’d like a copy first" onPress={() => say('I’d like a copy')} style={{ marginLeft: -10 }} /></>;
  return <><Txt>I can’t change that by message. I can do units, text size, reminders, how I talk, the end-of-rest sound, and anything about your data.</Txt><View style={st.wrap}><Button kind="quiet" label="What do you keep about me?" onPress={() => say('What do you keep about me?')} /></View></>;
}

/* Out of the chat for this: a page of facts, with the confirmation on the same page. Coach doesn't speak here. */
function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { act, look } = useForm(), [more, setMore] = useState(false);
  return <Page back="Coach" onBack={onBack}><View style={{ gap: 20 }}>
    <View style={{ gap: 8 }}><Txt as="title">Delete your account</Txt><Txt>{LEAVE.final}</Txt></View>
    <Bullets lines={LEAVE.goes} /><Membership />
    <View><Link testID="what-stays" label={more ? 'Hide what stays' : 'What stays, and why it can take a while'} onPress={() => setMore(!more)} icon={more ? 'chevron-up' : 'chevron-down'} style={{ marginLeft: -10 }} />{more ? <Arrive style={{ gap: 12, paddingTop: 6 }}><Stays /><Txt>{LEAVE.time}</Txt></Arrive> : <Txt as="small" tone={look.soft}>Three small records, and older backups.</Txt>}</View>
    <View style={{ gap: 10, backgroundColor: look.quiet, borderRadius: look.corner, padding: 18 }}><Txt as="head">Confirm it’s you</Txt><Confirm method="text" onDone={() => { act({ do: 'delete' }); onGone(); }} /></View>
    <Button kind="quiet" label="Keep my account" onPress={onBack} />
  </View></Page>;
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body, stage } = useStage(), { look } = useForm(), [open, setOpen] = useState(false);
  return <Page foot={<CheckAgain label="Is it finished?" />}><View style={{ flexGrow: 1, justifyContent: 'center', gap: 16, paddingVertical: 30 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt><Txt tone={look.soft}>{stage === 2 ? 'Our conversations were deleted with the rest, so this page speaks for itself.' : 'Our conversations are part of what’s being deleted, so this page speaks for itself.'}</Txt><Link label={open ? 'Hide each part' : 'See each part'} icon={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} style={{ marginLeft: -10 }} />{open ? <Arrive><ProgressLines /></Arrive> : null}<Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
