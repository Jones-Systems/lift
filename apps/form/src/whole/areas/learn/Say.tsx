// Words someone types or says, edited in the same place. While they talk, a line moves with their voice and says whether it hears them.
// This prototype records nothing: it shows sample words.
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { Button, Field, IconButton, Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { sizes } from './tokens';

export function Say({ label, value, onChange, sample, placeholder, hideLabel, testID }: { label: string; value: string; onChange: (words: string) => void; /** What the prototype pretends to hear. */ sample: string; placeholder?: string; hideLabel?: boolean; testID?: string }) {
  const styles = useStyles(), [talking, setTalking] = useState(false);
  if (talking) return <Hearing sample={sample} onDone={(words) => { setTalking(false); if (words) onChange([value.trim(), words].filter(Boolean).join(' ')); }} />;
  return <View style={styles.row}><View style={styles.grow}><Field testID={testID} label={label} hideLabel={hideLabel} placeholder={placeholder} value={value} onChangeText={onChange} /></View><IconButton icon="mic" label="Say it instead" testID="say-mic" onPress={() => setTalking(true)} /></View>;
}
function Hearing({ sample, onDone }: { sample: string; onDone: (words: string | null) => void }) {
  const styles = useStyles(), { calm } = useLook(), words = sample.split(' '), [n, setN] = useState(-2), [bars] = useState(() => Array.from({ length: 24 }, () => new Animated.Value(0.1))), heard = Math.max(0, n), hears = n >= 0;
  useEffect(() => { const timer = setInterval(() => setN((x) => Math.min(words.length, x + 1)), 450); return () => clearInterval(timer); }, [words.length]);
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: hears ? 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85 : 0.1, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm, hears]);
  return <View testID="hearing" style={styles.hearing}>
    <View style={styles.wave} aria-hidden>{bars.map((b, i) => <Animated.View key={i} style={[styles.bar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [sizes.waveLow, sizes.waveHigh] }) }]} />)}</View>
    <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{heard ? words.slice(0, heard).join(' ') : hears ? 'Go ahead' : 'We are not hearing anything yet'}</Txt><Txt role="meta" tone="soft">{hears ? 'We can hear you. Sample words, nothing is recorded.' : 'Hold the phone a little closer.'}</Txt></View>
    <View style={styles.buttons}><Button fill small label="Use these words" testID="say-use" disabled={heard < words.length} onPress={() => onDone(sample)} /><Button small kind="quiet" label="Cancel" onPress={() => onDone(null)} /></View>
  </View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s8 }, grow: { flex: 1 }, hearing: { gap: space.s12 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, bar: { ...sizes.waveBar, backgroundColor: c.action },
  buttons: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 },
}));
