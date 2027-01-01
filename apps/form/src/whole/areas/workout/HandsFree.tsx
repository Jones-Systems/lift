// Training without touching the phone: what you can say, and how your cues are read. In this prototype nothing is heard or recorded,
// so each phrase can be tapped to see what it does.
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { endRest, lighterNow, logSet, moreRest, nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';
import { Button, Note, Row, Rows, Section, Segments, SheetBody, Stack, Toggle, Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { warmNow } from './moves';
import { useEndWarm, useKept } from './Reading';
import { sizes } from './tokens';
import { canSpeak } from './voice';

/** A small line that moves while the phone listens. */
export function Wave() {
  const styles = useStyles(), { calm } = useLook(), [bars] = useState(() => Array.from({ length: 5 }, () => new Animated.Value(0.4)));
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.25 + Math.abs(Math.sin(Date.now() / 260 + i * 1.5)) * 0.75, duration: 160, useNativeDriver: false }).start()), 160); return () => clearInterval(timer); }, [bars, calm]);
  return <View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.bar, { height: b.interpolate({ inputRange: [0, 1], outputRange: ['10%', '100%'] }) }]} />)}</View>;
}
const gaps = [{ id: '2', label: '2 sec' }, { id: '4', label: '4 sec' }, { id: '8', label: '8 sec' }] as const, paces = [{ id: 'slow', label: 'Slow' }, { id: 'normal', label: 'Normal' }, { id: 'quick', label: 'Quick' }] as const;

export function HandsFree() {
  const { s, set, back, change } = useForm(), styles = useStyles(), [kept, keep] = useKept(), live = s.live, m = live?.moves[live.at], resting = live?.phase === 'rest', voice = kept.voice, endWarm = useEndWarm();
  const say = (words: string, make: (f: Facts) => Facts) => { back(); change(words, make); };
  const phrases: [string, string, () => void][] = !live || !m ? [] : [
    warmNow(s, kept.skips) ? ['“Ready”', 'Ends the warm-up and starts set 1', () => { back(); endWarm(); }] : resting ? ['“Ready”', 'Ends the rest', () => { back(); set(endRest); }] : ['“Done”', `Logs set ${live.set + 1} with the numbers on the screen`, () => say(`Logged set ${live.set + 1} of ${nameOf(m.id).toLowerCase()}.`, (f) => logSet(f, Date.now()))],
    ...(resting ? [['“More rest”', '30 more seconds', () => say('30 more seconds.', (f) => moreRest(f, 30))] as [string, string, () => void]] : []),
    ...(live.draft.load ? [['“Lighter”', '5 lb less for the sets you have left', () => say('5 lb lighter.', (f) => lighterNow(f))] as [string, string, () => void]] : []),
  ];
  return <SheetBody testID="hands-sheet">
    <Rows><Toggle testID="listen" title="Listen for me" sub="Log a set without touching the phone" on={kept.listening} onChange={(listening) => keep({ listening })} /></Rows>
    {kept.listening ? <Section title="What you can say"><View style={styles.hears}><Wave /><Txt role="bodyStrong">Listening</Txt></View>
      {phrases.length ? <Rows>{phrases.map(([title, sub, act]) => <Row key={title} testID={`say-${title.replace(/\W/g, '').toLowerCase()}`} title={title} sub={sub} plain onPress={act} />)}</Rows> : null}<Txt role="meta" tone="soft">This is a sample. Nothing is heard or recorded, so tap a phrase to see what it does.</Txt></Section> : null}
    <Section title="Your cues, read aloud"><Rows><Toggle testID="aloud" title="Read them at the start of each set" sub={canSpeak() ? undefined : 'This phone build has no voice yet'} on={s.prefs.spoken} onChange={(spoken) => set((f) => ({ ...f, prefs: { ...f.prefs, spoken } }))} /></Rows>
      {s.prefs.spoken ? <Stack gap="s16"><Stack gap="s8"><Txt role="bodyStrong">How fast</Txt><Segments testID="pace" label="How fast" options={paces} value={voice.pace} onChange={(pace) => keep({ voice: { ...voice, pace } })} /></Stack>
        <Stack gap="s8"><Txt role="bodyStrong">Quiet between cues</Txt><Segments testID="gap" label="Quiet between cues" options={gaps} value={`${voice.gap}` as '4'} onChange={(gap) => keep({ voice: { ...voice, gap: Number(gap) } })} /></Stack>
        <Rows><Toggle testID="repeat" title="Keep repeating" sub="Until you log the set" on={voice.again} onChange={(again) => keep({ voice: { ...voice, again } })} /></Rows></Stack> : null}</Section>
    {live ? <Button label="Back to my workout" testID="hands-done" onPress={back} /> : <Note>Start a workout to try this.</Note>}
  </SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({ wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, bar: { ...sizes.waveBar, backgroundColor: c.action }, hears: { flexDirection: 'row', alignItems: 'center', gap: space.s12 } }));
