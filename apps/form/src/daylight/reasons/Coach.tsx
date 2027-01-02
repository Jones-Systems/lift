// Coach, over the lower half of any page and in its tone. Talk, type or pick. What it changes shows above it, with Undo.
import { withHelp, yesNo } from '../shared/care';
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { aboutStart } from '../../whole/areas/people/about';
import { replyAbout } from '../../whole/areas/body/heard';
import { sayDay } from '../../whole/core/dates';
import { nameOf, pause } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Button, Field, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Both, Pill, Pills, Sets } from './parts';
import { answer, openers, type Answer } from './talk';
import { at, gutter } from './tokens';
import type { Reason } from './why';

type Said = { you: boolean; text: string; options?: string[]; a?: Answer };
export function Coach({ reason, onRise }: { reason: Reason | null; /** On a small screen, an answer about something that hurts needs the room. */ onRise: (tall: boolean) => void }) {
  const { s, set, change, undo, go, coach, mine } = useForm(), { start } = useWorkout(), [about, keepAbout] = mine('coach', aboutStart), under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1), here = { name: under?.name ?? 'today', p: under?.p ?? {} }, styles = useStyles(), { bottom } = useSpot(), { roomy, short } = useLook(), [lines, setLines] = useState<Said[]>([]), [words, setWords] = useState(''), [talking, setTalking] = useState(false), scroll = useRef<ScrollView>(null), /* Where the newest question starts, so a long answer is read from its first line. */ asked = useRef(0), last = lines.at(-1), options = last ? last.options : openers(s, reason, here), /* A way to get help stands in red at the foot, in view at every size. */ urgent = last?.a?.links?.filter((x) => x.stop) ?? [], tight = short || roomy, helping = tight && urgent.length > 0, asks = short && helping ? yesNo(options ?? []) : null;
  useEffect(() => { onRise(helping); }, [helping, onRise]);
  const say = (words: string) => {
    const said = words.trim(); if (!said) return; let a = withHelp(said, answer(s, replyAbout(said, last?.a?.asks), reason, here, about.notes)); setWords('');
    if (a.undo) { if (s.notice?.before) undo(); else a = { text: 'There is nothing to put back.' }; }
    if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] });
    if (a.keep) set(a.keep);
    setLines((was) => [...was, { you: true, text: said }, { you: false, text: a.text, options: a.options, a }]);
    if (a.change) change(...a.change); const to = a.go ?? (a.change ? a.show : undefined); if (to) { go(to[0], to[1]); coach(true); }
  };
  const follow = (link: NonNullable<Answer['links']>[number]) => { if (link.start) { coach(false); start(link.start); return; } if (link.pause) set((f) => pause(f, Date.now())); go(...link.to); };
  return <View testID="coach" style={styles.all}>
    <View style={styles.head}><Txt role={roomy ? 'button' : 'sectionTitle'} accessibilityRole="header" style={styles.grow}>{last ? 'Coach' : s.live ? 'What should change?' : reason ? `About ${reason.about}` : 'What can I change for you?'}</Txt><IconButton icon="x" bare label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
    {talking ? <Talking onDone={(text) => { setTalking(false); if (text) say(text); }} bottom={bottom} /> : <>
      <ScrollView ref={scroll} style={styles.grow} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.lines} onContentSizeChange={() => { if (lines.length) scroll.current?.scrollTo({ y: asked.current, animated: true }); }}>
        {lines.map((x, i) => (x.you ? <View key={i} onLayout={(e) => { if (i < lines.length - 2) return; asked.current = Math.max(0, e.nativeEvent.layout.y - space.s12) + (helping ? e.nativeEvent.layout.height + space.s16 : 0); scroll.current?.scrollTo({ y: asked.current, animated: true }); }} style={styles.you}><Txt tone="onAction">{x.text}</Txt></View> : <Reply key={i} a={x.a ?? { text: x.text }} last={i === lines.length - 1} onLink={follow} ground={!!reason} />))}
        {options?.length && !asks ? <Pills>{options.map((x) => <Pill ground={!!reason} key={x} label={x} onPress={() => say(x)} />)}</Pills> : null}</ScrollView>
      {urgent.length ? <View style={styles.urgent}>{urgent.map((x) => <Button key={x.label} kind="stop" label={short && roomy ? 'Get help' : x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} />)}</View> : null}
      <View style={[styles.foot, { paddingBottom: bottom + space.s4 }]}>{asks ? asks.map((x) => <Button key={x.word} fill kind="quiet" label={x.word} spoken={x.say} testID={`coach-${x.word.toLowerCase()}`} onPress={() => say(x.say)} style={styles.input} />) : <View style={styles.grow}><Field hideLabel label="Tell Coach" placeholder={roomy ? 'Type' : 'Type, or tap to talk'} value={words} onChangeText={setWords} onSubmitEditing={() => say(words)} testID="coach-input" style={[at.input, styles.input]} /></View>}
        {words.trim() ? <IconButton icon="send" tone="action" label="Send" testID="coach-send" onPress={() => say(words)} /> : <IconButton icon="mic" tone="action" label="Talk" testID="coach-mic" onPress={() => setTalking(true)} />}</View></>}
  </View>;
}
/** The words, then any steps, any log set by set, and the ways on. */
function Reply({ a, last, onLink, ground }: { a: Answer; last: boolean; onLink: (link: NonNullable<Answer['links']>[number]) => void; ground: boolean }) {
  const styles = useStyles(), ways = (a.links ?? []).filter((x) => !x.stop); return <View style={styles.reply}>
    <Txt role={a.stop === 'now' ? 'bodyStrong' : 'body'} accessibilityLiveRegion="polite">{a.text}</Txt>
    {a.lines?.map((x) => <Txt key={x}>{x}</Txt>)}
    {a.logs?.map((log) => <View key={`${log.name}${log.date}`}><Txt role="bodyStrong">{log.name}</Txt><Txt role="caption" tone="soft">{sayDay(log.date)}</Txt>{log.moves.map((m, i) => <View key={`${m.id}${i}`} style={styles.logged}>{nameOf(m.id) === log.name ? null : <Txt>{nameOf(m.id)}</Txt>}<Sets id={m.id} sets={m.sets} /></View>)}</View>)}
    {last && ways.length ? <Pills>{ways.map((x) => <Pill ground={ground} key={x.label} label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => onLink(x)} />)}</Pills> : null}</View>;
}
/** Its own clear view: a line that moves with the voice, whether we can hear it, and the words as they arrive. Sample words; nothing is recorded. */
function Talking({ onDone, bottom }: { onDone: (text: string | null) => void; bottom: number }) {
  const styles = useStyles(), { calm } = useLook(), all = 'Make today shorter'.split(' '), [n, setN] = useState(0), [text, setText] = useState<string | null>(null), [bars] = useState(() => Array.from({ length: 26 }, () => new Animated.Value(0.15))), full = n >= all.length, heard = text ?? all.slice(0, n).join(' ');
  useEffect(() => { const timer = setInterval(() => setN((x) => Math.min(all.length, x + 1)), 550); return () => clearInterval(timer); }, [all.length]);
  useEffect(() => { if (calm || full) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.12 + Math.abs(Math.sin(Date.now() / 160 + i * 1.3)) * 0.88, duration: 110, useNativeDriver: false }).start()), 110); return () => clearInterval(timer); }, [bars, calm, full]);
  return <View style={[styles.talk, { paddingBottom: bottom + space.s8 }]}>
    <View style={styles.wave} aria-hidden>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [at.waveBar.width, at.wave.height] }) }]} />)}</View>
    <Txt role="bodyStrong" accessibilityLiveRegion="polite">{full ? 'Got it. Tap the words to change them.' : n ? 'We can hear you.' : 'Listening. Say what you need.'}</Txt>
    {full ? <Field hideLabel label="What you said" value={heard} onChangeText={setText} testID="coach-words" style={at.input} /> : <Txt role="sectionTitle">{heard || ' '}</Txt>}
    <Txt role="caption" tone="soft">Sample words in this preview. Nothing is recorded.</Txt>
    <Both><Button fill testID="coach-heard" label="Send" disabled={!full || !heard.trim()} onPress={() => onDone(heard)} /><Button fill kind="quiet" label="Type instead" testID="coach-type" onPress={() => onDone(null)} /></Both></View>;
}
const useStyles = makeStyles(({ c }) => ({
  all: { flex: 1 }, reply: { gap: space.s8 }, logged: { paddingTop: space.s8 }, grow: { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', alignItems: 'center', paddingLeft: gutter, paddingRight: space.s12, paddingTop: space.s16, minHeight: size.target }, lines: { paddingHorizontal: gutter, paddingVertical: space.s12, gap: space.s16 }, you: { ...at.said, alignSelf: 'flex-end', backgroundColor: c.action, borderRadius: size.card, paddingHorizontal: space.s16, paddingVertical: space.s12 },
  urgent: { gap: space.s8, paddingHorizontal: gutter, paddingTop: space.s8 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter, paddingTop: space.s8 }, input: { backgroundColor: c.panel, borderWidth: at.line, borderColor: c.line }, talk: { flex: 1, paddingHorizontal: gutter, paddingTop: space.s12, gap: space.s12, justifyContent: 'space-between' }, wave: { height: at.wave.height, gap: at.wave.gap, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, waveBar: { ...at.waveBar, backgroundColor: c.action },
}));
