// Coach: a narrow strip over the bottom of any page, so the rows above it can be watched as they change.
import { useEffect, useState } from 'react';
import { Animated, ScrollView, TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { lift, wash } from '../shared/tokens';
import { useOpen } from './glance';
import { Act, Log, Steady } from './parts';
import { openers, reply, type Said } from './talk';
import { gutter, SAFE, sizes } from './tokens';

/** On a small phone its words stop growing sooner, so the page behind stays in view. */
export function Coach() { const { short } = useLook(); return <Steady to={short ? 1.25 : 1.5}><Strip /></Steady>; }
function Strip() {
  const { s, change, go, home, coach, undo } = useForm(), open = useOpen(), styles = useStyles(), { c, short } = useLook(), type = useInputType('body'), [said, setSaid] = useState<Said>(() => ({ text: s.live ? 'What should change in this set?' : 'What would you like to change?', options: openers(s) })), [words, setWords] = useState(''), [hearing, setHearing] = useState(false), [did, setDid] = useState(false);
  const say = (text: string) => { const asked = text.trim(); if (!asked) return; const a = reply(s, asked); setSaid(a); setWords(''); setHearing(false); setDid(!!a.change); if (a.change) change(...a.change); if (a.go) { const [name, p] = a.go; if (name === 'plan' || name === 'progress' || name === 'today') home(name); else if (name === 'day' || name === 'trend') open(name, p); else { go(name, p); } if (!['sore', 'get-help', 'unwell'].includes(name)) coach(true); } };
  return <Arrive rise={60} fast style={styles.spot}><View testID="coach" accessibilityLabel="Coach" role="dialog" style={styles.strip}>
    <View style={styles.head}><View accessibilityLiveRegion="polite" style={styles.grow}>{hearing ? <Hearing onWords={setWords} /> : <><Txt role="bodyStrong" numberOfLines={short ? 4 : undefined}>{said.text}</Txt>{said.log ? <Log id={said.log.id} date={said.log.date} sets={said.log.sets} box="small" /> : null}</>}</View>
      {did && s.notice?.before && !hearing ? <Button small kind="quiet" testID="undo" icon="undo-2" label="Undo" onPress={() => { undo(); setDid(false); setSaid({ text: 'Put back.', options: openers(s) }); }} /> : null}<IconButton bare icon="x" label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
    {said.options?.length && !hearing ? <ScrollView key={said.options.join()} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.options}>{said.options.map((x, i) => <Act white key={x} testID={`say-${i}`} label={x} onPress={() => say(x)} />)}</ScrollView> : null}
    <View style={styles.foot}><TextInput testID="coach-input" accessibilityLabel="Tell Coach" placeholder={hearing ? 'Your words show here' : 'Say it or type it'} placeholderTextColor={c.soft} value={words} onFocus={() => setHearing(false)} onChangeText={setWords} onSubmitEditing={() => say(words)} {...type.scaling} style={[type.style, styles.input]} />
      {words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" tone="action" onPress={() => say(words)} /> : <IconButton icon={hearing ? 'x' : 'mic'} label={hearing ? 'Stop listening' : 'Talk'} testID="coach-mic" tone="action" onPress={() => { setWords(''); setHearing(!hearing); }} />}</View>
  </View></Arrive>;
}
/** A line that moves with a voice, and words that say it is heard. Nothing is recorded here: it shows sample words, which can be tapped and changed. */
function Hearing({ onWords }: { onWords: (words: string) => void }) {
  const styles = useStyles(), { calm } = useLook(), [heard, setHeard] = useState(0), [bars] = useState(() => Array.from({ length: 16 }, () => new Animated.Value(0.2)));
  useEffect(() => { const all = 'Lighter weights today'.split(' '); let n = 0; const timer = setInterval(() => { n += 1; if (n > all.length) { clearInterval(timer); return; } setHeard(n); onWords(all.slice(0, n).join(' ')); }, 600); return () => clearInterval(timer); }, [onWords]);
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm]);
  return <View style={styles.hearing}><View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, sizes.wave.height] }) }]} />)}</View><Txt role="meta">{heard ? 'We can hear you. Sample words, nothing is recorded.' : 'Listening. Say what should change.'}</Txt></View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0, gap: space.s4 }, spot: { position: 'absolute', left: 0, right: 0, bottom: 0 }, strip: { backgroundColor: wash.sun, ...sizes.strip, ...lift.high, paddingTop: space.s12, paddingBottom: SAFE.bottom, gap: space.s8 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: gutter, paddingRight: space.s8, minHeight: size.target },
  scroll: { flexGrow: 0 }, options: { paddingHorizontal: gutter, gap: space.s8 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: c.panel, ...sizes.field, paddingHorizontal: space.s20, paddingVertical: space.s12 }, hearing: { gap: space.s4 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center' }, waveBar: { ...sizes.waveBar, backgroundColor: c.action },
}));
