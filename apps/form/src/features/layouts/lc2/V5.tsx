// 5. A map of what you share. You stand at the foot of it. The more you have in common with someone, the nearer they stand,
// and people move when you say what matters to you.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { people, person, type Person, type PersonId, type Trait } from './data';
import { HelloForm } from './meeting';
import { CareSheet, PrivacySheet } from './shared';
import { Bar, Box, Button, Changed, Choice, Letter, Plain, Round, Screen, Sheet, Tap, useFrame, useRoom, useStoreNow, W } from './ui';

const ASKED: readonly [Trait, string][] = [['knees', 'Knees'], ['mornings', 'Mornings'], ['home', 'At home']], ACROSS: Record<PersonId, number> = { ruth: 0.3, walter: 0.72, ines: 0.14, tomas: 0.58 };
function Place({ p, near, wide, high, on, onPress }: { p: Person; near: number; wide: number; high: number; on: boolean; onPress: () => void }) {
  const { calm, look } = useFrame(), y = useRef(new Animated.Value(near)).current;
  useEffect(() => { if (calm) { y.setValue(near); return undefined; } const a = Animated.timing(y, { toValue: near, duration: 700, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: Platform.OS !== 'web' }); a.start(); return () => a.stop(); }, [near, calm, y]);
  const w = 104;
  return <Animated.View style={{ position: 'absolute', left: ACROSS[p.id] * (wide - w), top: 0, width: w, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [high * 0.04, high * 0.62] }) }] }}>
    <Tap id={`person-${p.id}`} on={on} label={`${p.name}, ${p.age}. ${p.about}`} onPress={onPress} center gap={4}><Box r={36} p={3} edge={on ? look.accent : look.page}><Letter who={p.id} s={58} on={on} /></Box><W k="strong">{p.name}</W></Tap></Animated.View>;
}
export function V5({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), { wide, big } = useRoom(), [cares, setCares] = useState<readonly Trait[]>(['knees', 'mornings']), [who, setWho] = useState<PersonId | null>(state === 'person' || state === 'sent' ? 'ruth' : null), [sheet, setSheet] = useState(state === 'privacy' ? 'privacy' : ''), [high, setHigh] = useState(360);
  const p = who ? person(who) : null, score = (q: Person) => (cares.length ? cares.filter((t) => q.traits.includes(t)).length / cares.length : 0.5), shown = people.filter((q) => !s.quiet.includes(q.id)), w = wide - 48;
  return <><Screen step="map" tabs still={!big} head={<Bar title="Community" right={<Round id="open-privacy" name="eye" label="What others see of you" onPress={() => setSheet('privacy')} />} />}
    foot={<Box min={big ? undefined : 184} end>{p ? <Box gap={10}><Box row center gap={10}><W k="title" f={1}>{p.name}, {p.age}</W><Round id="person-care" name="ellipsis" label={`Report or stop seeing ${p.name}`} onPress={() => setSheet('care')} /><Round id="person-close" name="x" label="Back to the map" onPress={() => setWho(null)} /></Box><W>{p.about}</W>
      {s.said[p.id] ? s.change?.where === 'person' ? <Changed where="person" /> : <W k="strong" c={look.accent}>Your hello is with {p.name}.</W> : <Button id="hello" text={`Say hello to ${p.name}`} onPress={() => setSheet('hello')} />}</Box>
      : <Box gap={12}><Changed where="care" /><W k="heading">What matters to you?</W><Box row wrap gap={8}>{ASKED.map(([t, word]) => <Choice key={t} id={`care-${t}`} role="checkbox" text={word} on={cares.includes(t)} onPress={() => setCares(cares.includes(t) ? cares.filter((x) => x !== t) : [...cares, t])} />)}</Box><W k="small" soft>People move nearer or further away as you choose.</W></Box>}</Box>}>
    <Box f={1} min={big ? 520 : 260}>
      <Box f={1} style={{ minHeight: 0 }}><Box f={1} clip r={28} bg={look.panel}><Box f={1} bg="#f1f4ef" /><Box f={1} bg="#e7eee8" /><Box f={1} bg={look.tone} /></Box>
        <Box at={{ t: 0, l: 0, r: 0, b: 0 }}><Animated.View style={{ flex: 1 }} onLayout={(e) => setHigh(e.nativeEvent.layout.height)}>
          <Box at={{ t: 14, r: 18 }}><W k="small" soft>Less in common</W></Box>{shown.map((q) => <Place key={q.id} p={q} near={score(q)} wide={w} high={high - 76} on={who === q.id} onPress={() => setWho(who === q.id ? null : q.id)} />)}
          <Box at={{ b: 12, l: 0, r: 0 }} center><Box row center gap={10}><Letter who="you" on s={42} /><W k="strong">You</W></Box></Box></Animated.View></Box></Box></Box>
  </Screen>{sheet === 'privacy' ? <PrivacySheet onClose={() => setSheet('')} /> : sheet === 'care' && p ? <CareSheet about={p.id} onClose={() => { setSheet(''); setWho(null); }} /> : sheet === 'hello' && p ? <Sheet id="write" title={`Say hello to ${p.name}`} onClose={() => setSheet('')}><HelloForm who={p.id} onSend={(text) => { s.set({ said: { ...s.said, [p.id]: text } }, { where: 'person', text: `Your hello is with ${p.name}.` }); setSheet(''); }} /></Sheet> : null}</>;
}
