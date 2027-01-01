// Coach opens over any screen and changes it in view. Talk, type, or pick an answer. Every change can be undone.
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { useForm } from '../../core/store';
import { Button, Chip, Chips, Field, IconButton, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { answer, openers, type Answer } from './coachTalk';
import { sizes } from './tokens';

type Line = { you: boolean; text: string; options?: string[] };
export function Coach() {
  const { s, change, go, coach } = useForm(), styles = useStyles(), { bottom } = useSpot(), [lines, setLines] = useState<Line[]>([{ you: false, text: s.live ? 'What should change in this workout?' : 'What would you like to change?', options: openers(s) }]), [words, setWords] = useState(''), [hearing, setHearing] = useState(false), scroll = useRef<ScrollView>(null), last = lines[lines.length - 1];
  const say = (text: string) => {
    const said = text.trim(); if (!said) return; const a: Answer = answer(s, said);
    setLines((was) => [...was, { you: true, text: said }, { you: false, text: a.text, options: a.options }]); setWords('');
    if (a.change) change(...a.change); if (a.go) { const [name, p] = a.go; go(name, p); coach(true); }
  };
  return <View testID="coach" style={styles.room}>
    <Button small kind="plain" icon="user-round" label="What I know about you" testID="coach-about" onPress={() => go('about-you')} style={styles.about} />
    <ScrollView ref={scroll} style={styles.grow} contentContainerStyle={styles.lines} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>{lines.map((x, i) => <View key={i} style={x.you ? styles.you : styles.coach}><Txt tone={x.you ? 'onAction' : 'ink'}>{x.text}</Txt></View>)}
      {last.options && !hearing ? <Chips label="Answers">{last.options.map((x) => <Chip key={x} label={x} onPress={() => say(x)} />)}</Chips> : null}</ScrollView>
    <View style={[styles.foot, { paddingBottom: bottom + space.s8 }]}>{hearing ? <Hearing onDone={(text) => { setHearing(false); if (text) say(text); }} />
      : <><View style={styles.grow}><Field hideLabel label="Message Coach" placeholder="Ask or change something" value={words} onChangeText={setWords} onSubmitEditing={() => say(words)} testID="coach-input" /></View>{words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" onPress={() => say(words)} /> : <IconButton icon="mic" label="Talk" testID="coach-mic" onPress={() => setHearing(true)} />}</>}</View>
  </View>;
}
/** A moving line while someone talks, so it is plain that they are heard. This prototype records nothing and plays sample words. */
function Hearing({ onDone }: { onDone: (text: string | null) => void }) {
  const styles = useStyles(), { calm } = useLook(), [heard, setHeard] = useState(0), sample = 'Make today shorter', words = sample.split(' '), [bars] = useState(() => Array.from({ length: 18 }, () => new Animated.Value(0.2)));
  useEffect(() => { const timer = setInterval(() => setHeard((n) => Math.min(words.length, n + 1)), 500); return () => clearInterval(timer); }, [words.length]);
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm]);
  return <View style={styles.hearing}><View style={styles.wave} aria-hidden>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, 34] }) }]} />)}</View>
    <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{heard ? words.slice(0, heard).join(' ') : 'We can hear you'}</Txt><Txt role="caption" tone="soft">{heard ? 'We can hear you. Sample words, nothing is recorded.' : 'Say what you need'}</Txt></View>
    <View style={styles.row}><Button fill small label="Send" testID="coach-heard" disabled={heard < words.length} onPress={() => onDone(sample)} /><Button fill small kind="quiet" label="Cancel" onPress={() => onDone(null)} /></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  room: { flex: 1 }, about: { alignSelf: 'flex-start', marginLeft: space.s12 }, grow: { flex: 1 }, lines: { paddingHorizontal: size.gutter, gap: space.s12, paddingBottom: space.s16 }, you: { alignSelf: 'flex-end', ...sizes.you, backgroundColor: c.action, borderRadius: size.card, paddingHorizontal: space.s16, paddingVertical: space.s12 }, coach: { alignSelf: 'flex-start', ...sizes.coach, backgroundColor: c.quiet, borderRadius: size.card, paddingHorizontal: space.s16, paddingVertical: space.s12 },
  foot: { flexDirection: 'row', gap: space.s8, alignItems: 'center', paddingHorizontal: size.gutter, paddingTop: space.s8 }, hearing: { flex: 1, gap: space.s12 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, waveBar: { ...sizes.waveBar, backgroundColor: c.action }, row: { flexDirection: 'row', gap: space.s12 },
}));
