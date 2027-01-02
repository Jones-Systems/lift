// Being listened to: its own clear view. A line that moves with the voice, whether we can hear it, and the words, which can be tapped and changed.
// This preview uses no microphone and plays nothing: it shows sample words.
import { useEffect, useState } from 'react';
import { Animated, ScrollView, TextInput, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useInputType } from '../../variants/a/theme';
import { wash } from '../shared/tokens';
import { useVoice } from './page';
import { useBig } from './say';
import { heardHere } from './talk';
import { k } from './tokens';

const BARS = 27;
export function Listen({ p }: { p: Params }) {
  const { s, back, coach } = useForm(), { say } = useVoice(), under = [...s.nav.stacks[s.nav.tab], ...s.nav.covers].filter((r) => r.name !== 'listen').at(-1), [sample] = useState(() => heardHere(s, { page: under?.name ?? 'today', id: under?.p.id }));
  return <Hear sample={sample} silent={p.hear === 'none'} onClose={back} onType={() => { back(); coach(true); }} onWords={(words) => { back(); setTimeout(() => say(words), 0); }} />;
}
/** The listening page itself, for the app and for the first launch. */
export function Hear({ sample: line, silent, onClose, onType, onWords, prompt = 'Say it in your own words' }: { sample: string; silent?: boolean; onClose: () => void; onType: () => void; onWords: (words: string) => void; prompt?: string }) {
  const styles = useStyles(), { bottom, top } = useSpot(), big = useBig(), type = useInputType(big), sample = line.split(' ');
  const [heard, setHeard] = useState(0), [deaf, setDeaf] = useState(!!silent), [edit, setEdit] = useState<string | null>(null), words = edit ?? sample.slice(0, heard).join(' '), fixing = edit !== null, all = fixing || heard >= sample.length;
  useEffect(() => { if (deaf || fixing || heard >= sample.length) return undefined; const timer = setTimeout(() => setHeard(heard + 1), heard ? 330 : 1100); return () => clearTimeout(timer); }, [heard, deaf, fixing, sample.length]);
  const status = fixing ? 'Paused while you change the words' : deaf ? 'We are not hearing anything' : all ? 'Got it' : heard ? 'We can hear you' : prompt;
  return <View testID="listen" accessibilityViewIsModal style={[styles.page, { paddingTop: top, paddingBottom: bottom + space.s8 }]}>
    <View style={styles.top}><IconButton bare icon="x" label="Stop listening" testID="listen-close" onPress={onClose} /></View>
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.fill} contentContainerStyle={styles.body}>
      <View accessibilityLiveRegion="polite"><Txt role="sectionTitle" tone={deaf ? 'care' : 'action'} testID="listen-status">{status}</Txt></View>
      <Wave on={!deaf && !fixing && !all} />
      {deaf ? <View style={styles.tips}>{['Hold the phone a little closer.', 'Check that the microphone is on for Form in Settings.', 'Or type it. It does the same.'].map((x) => <Txt key={x}>{x}</Txt>)}</View>
        : fixing ? <TextInput autoFocus multiline testID="listen-words" accessibilityLabel="Your words" value={words} onChangeText={setEdit} {...type.scaling} style={[type.style, styles.input]} />
          : words ? <Tap testID="listen-edit" label={`${words}. Tap to change the words`} onPress={() => setEdit(words)} style={styles.words}><Txt role={big}>{words}</Txt></Tap> : null}
      {words && !deaf && !fixing && all ? <Txt tone="soft">Tap the words to change them.</Txt> : null}
    </ScrollView>
    <View style={styles.foot}>{deaf ? <><Button label="Try again" testID="listen-again" onPress={() => { setHeard(0); setDeaf(false); }} /><Button kind="quiet" label="Type it" onPress={onType} /></>
      : <Button label="Do this" testID="coach-heard" disabled={!all || !words.trim()} onPress={() => onWords(words)} />}
      <Txt role="caption" tone="soft" style={styles.center}>Sample words. This preview does not use your microphone.</Txt></View>
  </View>;
}
/** Rises and falls with the voice. Flat when nothing is heard. */
export function Wave({ on, low }: { on: boolean; /** In the strip over a workout. */ low?: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [bars] = useState(() => Array.from({ length: BARS }, () => new Animated.Value(0.05)));
  useEffect(() => {
    const to = (b: Animated.Value, v: number, ms: number) => Animated.timing(b, { toValue: v, duration: ms, useNativeDriver: false }).start(), middle = (BARS - 1) / 2, shape = (i: number) => 1 - (Math.abs(i - middle) / middle) ** 1.6 * 0.8;
    if (!on) { bars.forEach((b) => to(b, 0.05, 300)); return undefined; }
    if (calm) { bars.forEach((b, i) => to(b, shape(i) * 0.5, 1)); return undefined; }
    const timer = setInterval(() => { const t = Date.now() / 1000, loud = 0.45 + 0.4 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1)); bars.forEach((b, i) => to(b, Math.max(0.05, shape(i) * loud * (0.45 + 0.55 * Math.abs(Math.sin(t * 7 + i * 1.9)))), 110)); }, 110);
    return () => clearInterval(timer);
  }, [on, calm, bars]);
  return <View aria-hidden style={[styles.wave, low && styles.waveLow]}>{bars.map((b, i) => <Animated.View key={i} style={[styles.bar, on && styles.barOn, { height: b.interpolate({ inputRange: [0, 1], outputRange: [0, low ? k.waveLow : k.wave] }) }]} />)}</View>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: wash.white }, fill: { flex: 1 }, top: { paddingHorizontal: space.s8, minHeight: size.target }, body: { paddingHorizontal: k.gutter, gap: short || roomy ? space.s12 : space.s24, paddingTop: short || roomy ? 0 : space.s32, paddingBottom: space.s24 },
  wave: { height: short || roomy ? k.wave / 2 : k.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', maxWidth: k.person }, waveLow: { height: k.waveLow }, bar: { flexGrow: 0, flexShrink: 1, ...k.waveBar, backgroundColor: c.stageDeep, maxHeight: '100%' }, barOn: { backgroundColor: c.action },
  words: { minHeight: size.target }, input: { color: c.ink, ...k.noRing, ...k.inputBig, backgroundColor: wash.leafPale, borderRadius: k.cornerRadius, padding: space.s16, textAlignVertical: 'top' }, tips: { gap: space.s8 }, foot: { paddingHorizontal: k.gutter, gap: space.s8 }, center: { textAlign: 'center' as const },
}));
