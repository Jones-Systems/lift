// Coach opens over the page and changes it in view. One question and one answer at a time, in large words: it never turns into a chat.
import { useEffect, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { sayDay } from '../../whole/core/dates';
import { lastTime } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Field, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Sets } from './parts';
import { useCrew } from './people';
import { answer, openers, type Said } from './talk';
import { box } from './tokens';

export function Coach() {
  const { s, change, go, coach, undo, hush } = useForm(), { pals } = useCrew(), styles = useStyles(), { bottom } = useSpot(), [asked, setAsked] = useState(''), [said, setSaid] = useState<Said | null>(null), [back, setBack] = useState(false), [words, setWords] = useState(''), [hearing, setHearing] = useState(false), last = said?.log ? lastTime(s, said.log) : null;
  const ask = (text: string) => { const q = text.trim(); if (!q) return; const a = answer(s, q, pals); hush(); setAsked(q); setSaid(a); setBack(false); setWords(''); if (a.change) change(...a.change); if (a.go) { go(...a.go); coach(true); } };
  const offers = said?.more ?? openers(s).filter((x) => x !== asked);
  return <View testID="coach" style={styles.room}>
    {hearing ? <Hearing onDone={(text) => { setHearing(false); if (text) ask(text); }} /> : <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.inside}>
      {said ? <View accessibilityLiveRegion="polite" style={styles.answer}><Txt role="meta" tone="soft">{`You: ${asked}`}</Txt><Txt role="button" tone={said.stop ? 'stop' : 'ink'} style={styles.said} testID="coach-said">{back ? 'Put back the way it was.' : said.text}</Txt>
        {said.log && last ? <View style={styles.log}><Txt tone="soft">{sayDay(last.date)}</Txt><Sets id={said.log} sets={last.sets} /></View> : null}
        {said.change && !back && s.notice?.before ? <Button small kind="quiet" icon="undo-2" label="Undo" testID="undo" onPress={() => { undo(); setBack(true); }} style={styles.start} /> : null}</View>
        : <Txt role="button" style={styles.said}>{s.live ? 'What should change in this workout?' : 'What would you like to change?'}</Txt>}
      <View>{offers.slice(0, said ? 3 : 4).map((x) => <Tap key={x} testID={`say-${x.split(' ').slice(0, 2).join('-').toLowerCase()}`} label={x} onPress={() => ask(x)} style={styles.offer}><Txt role="bodyStrong" tone="action">{x}</Txt></Tap>)}</View></ScrollView>}
    {hearing ? null : <View style={[styles.foot, { paddingBottom: bottom }]}><View style={styles.grow}><Field hideLabel label="Ask Coach" placeholder="Say it your own way" value={words} onChangeText={setWords} onSubmitEditing={() => ask(words)} testID="coach-input" /></View>{words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" onPress={() => ask(words)} /> : <IconButton icon="mic" label="Talk" testID="coach-mic" onPress={() => setHearing(true)} />}</View>}
  </View>;
}
/** While someone talks: a line that moves with the voice, whether they are heard, and the words, which can be tapped and changed. This sample records nothing. */
function Hearing({ onDone }: { onDone: (text: string | null) => void }) {
  const styles = useStyles(), { calm } = useLook(), { s } = useForm(), { bottom } = useSpot(), sample = openers(s)[0], all = sample.split(' '), [heard, setHeard] = useState(0), [edit, setEdit] = useState<string | null>(null), [bars] = useState(() => Array.from({ length: 24 }, () => new Animated.Value(0.15))), text = edit ?? all.slice(0, heard).join(' '), done = heard >= all.length;
  useEffect(() => { if (edit !== null) return undefined; const timer = setInterval(() => setHeard((n) => Math.min(all.length, n + 1)), 480); return () => clearInterval(timer); }, [all.length, edit]);
  useEffect(() => { if (calm || done || edit !== null) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.12 + Math.abs(Math.sin(Date.now() / 160 + i * 1.9)) * 0.88, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm, done, edit]);
  return <View style={[styles.hearing, { paddingBottom: bottom }]}><View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.bar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, box.wave] }) }]} />)}</View>
    <Txt tone="soft" accessibilityLiveRegion="polite">{edit !== null ? 'Listening is paused while you change the words.' : done ? 'Got it. Tap the words to change them.' : 'We can hear you.'}</Txt>
    {edit !== null ? <Field hideLabel autoFocus label="What we heard" value={edit} onChangeText={setEdit} /> : <Tap label={`Change these words: ${text}`} disabled={!done} onPress={() => setEdit(text)}><Txt role="sectionTitle">{text || ' '}</Txt></Tap>}
    <Txt role="caption" tone="soft">Sample words. Nothing is recorded.</Txt>
    <View style={styles.pair}><Button fill small label="Send" testID="coach-heard" disabled={!text.trim() || !done} onPress={() => onDone(text)} /><Button fill small kind="quiet" label="Type instead" onPress={() => onDone(null)} /></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  room: { flexShrink: 1 }, grow: { flex: 1 }, scroll: { flexGrow: 0, flexShrink: 1 }, inside: { paddingHorizontal: size.gutter, gap: space.s12, paddingBottom: space.s8 }, answer: { gap: space.s8 }, said: { fontWeight: '700' as const }, log: { gap: space.s8 }, start: { alignSelf: 'flex-start' },
  offer: { minHeight: size.buttonSmall, justifyContent: 'center', borderTopWidth: box.hair, borderTopColor: c.line }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: size.gutter, paddingTop: space.s8 },
  hearing: { paddingHorizontal: size.gutter, gap: space.s8 }, wave: { height: box.wave + space.s8, flexDirection: 'row', alignItems: 'center', gap: box.waveGap }, bar: { width: box.waveBar, borderRadius: box.waveBar, backgroundColor: c.action }, pair: { flexDirection: 'row', gap: space.s12, paddingTop: space.s8 },
}));
