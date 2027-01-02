// Coach, over the lower half of any page and in its tone. Talk, type or pick. What it changes shows above it, with Undo.
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Button, Field, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Both, Pill, Pills } from './parts';
import { answer, openers } from './talk';
import { at, gutter } from './tokens';
import type { Reason } from './why';

type Said = { you: boolean; text: string; options?: string[] };
export function Coach({ reason }: { reason: Reason | null }) {
  const { s, change, go, coach } = useForm(), styles = useStyles(), { bottom } = useSpot(), { roomy } = useLook(), [lines, setLines] = useState<Said[]>([]), [words, setWords] = useState(''), [talking, setTalking] = useState(false), scroll = useRef<ScrollView>(null), last = lines.at(-1), options = last ? last.options : openers(s, reason);
  const say = (text: string) => { const said = text.trim(); if (!said) return; const a = answer(s, said, reason); setLines((was) => [...was, { you: true, text: said }, { you: false, text: a.text, options: a.options }]); setWords(''); if (a.change) change(...a.change); if (a.go) { go(a.go[0], a.go[1]); coach(true); } };
  return <View testID="coach" style={styles.all}>
    <View style={styles.head}><Txt role={roomy ? 'button' : 'sectionTitle'} accessibilityRole="header" style={styles.grow}>{last ? 'Coach' : s.live ? 'What should change?' : reason ? `About ${reason.about}` : 'What can I change for you?'}</Txt><IconButton icon="x" bare label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
    {talking ? <Talking onDone={(text) => { setTalking(false); if (text) say(text); }} bottom={bottom} /> : <>
      <ScrollView ref={scroll} style={styles.grow} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.lines} onContentSizeChange={() => { if (lines.length) scroll.current?.scrollToEnd({ animated: true }); }}>
        {lines.map((x, i) => (x.you ? <View key={i} style={styles.you}><Txt tone="onAction">{x.text}</Txt></View> : <Txt key={i} accessibilityLiveRegion="polite">{x.text}</Txt>))}
        {options?.length ? <Pills>{options.map((x) => <Pill ground={!!reason} key={x} label={x} onPress={() => say(x)} />)}</Pills> : null}</ScrollView>
      <View style={[styles.foot, { paddingBottom: bottom + space.s4 }]}><View style={styles.grow}><Field hideLabel label="Tell Coach" placeholder={roomy ? 'Type' : 'Type, or tap to talk'} value={words} onChangeText={setWords} onSubmitEditing={() => say(words)} testID="coach-input" style={[at.input, styles.input]} /></View>
        {words.trim() ? <IconButton icon="send" tone="action" label="Send" testID="coach-send" onPress={() => say(words)} /> : <IconButton icon="mic" tone="action" label="Talk" testID="coach-mic" onPress={() => setTalking(true)} />}</View></>}
  </View>;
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
  all: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', alignItems: 'center', paddingLeft: gutter, paddingRight: space.s12, paddingTop: space.s16, minHeight: size.target }, lines: { paddingHorizontal: gutter, paddingVertical: space.s12, gap: space.s16 }, you: { ...at.said, alignSelf: 'flex-end', backgroundColor: c.action, borderRadius: size.card, paddingHorizontal: space.s16, paddingVertical: space.s12 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter, paddingTop: space.s8 }, input: { backgroundColor: c.panel, borderWidth: at.line, borderColor: c.line }, talk: { flex: 1, paddingHorizontal: gutter, paddingTop: space.s12, gap: space.s12, justifyContent: 'space-between' }, wave: { height: at.wave.height, gap: at.wave.gap, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, waveBar: { ...at.waveBar, backgroundColor: c.action },
}));
