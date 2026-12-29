// 8. The introduction as a design: one quiet green fills the screen and a single white sheet lies on it, set in italics.
// You can draw the sheet aside with a finger, or use the two controls under it.
import { useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform } from 'react-native';
import { person } from './data';
import { HelloForm, useMeeting } from './meeting';
import { CareSheet, PrivacySheet } from './shared';
import { Bar, Box, Button, Changed, Enter, Plain, Round, Screen, useFrame, useRoom, useStoreNow, W } from './ui';
import { face } from './tokens';

export function V8({ state }: { state: string }) {
  const { look, calm } = useFrame(), s = useStoreNow(), m = useMeeting(), { tight, wide } = useRoom(), [step, setStep] = useState(state === 'write' || state === 'sent' ? state : 'meet'), [sheet, setSheet] = useState(state === 'privacy' ? state : ''), [last, setLast] = useState(person('ruth')), x = useRef(new Animated.Value(0)).current, p = m.now;
  const aside = (dir: number) => { const go = () => { x.setValue(0); m.pass('meet'); }; if (calm) { go(); return; } Animated.timing(x, { toValue: dir * wide * 1.2, duration: 360, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(go); };
  const act = useRef(aside); act.current = aside;
  const drag = useRef(PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5, onPanResponderMove: (_, g) => x.setValue(g.dx), onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 110) act.current(Math.sign(g.dx)); else Animated.timing(x, { toValue: 0, duration: 260, useNativeDriver: Platform.OS !== 'web' }).start(); }, onPanResponderTerminate: () => x.setValue(0) })).current;
  const head = <Bar title="Community" right={<Round id="open-privacy" name="eye" label="What others see of you" onPress={() => setSheet('privacy')} />} />, privacy = sheet === 'privacy' ? <PrivacySheet onClose={() => setSheet('')} /> : null;
  if (step === 'write' && p) return <Screen step="write" head={<Bar back={p.name} onBack={() => setStep('meet')} />}><Box bg={look.panel} r={look.radius} p={22} lift gap={18}><W k="title">Dear {p.name},</W><HelloForm who={p.id} onSend={(text) => { setLast(p); m.hello(p.id, text, 'sent'); setStep('sent'); }} /></Box></Screen>;
  // The one full-colour moment: nothing but the words that were sent.
  if (step === 'sent' && s.said[last.id]) return <><Screen step="sent" tabs head={head} foot={<Button id="next" text={m.left ? 'Meet one more person' : 'Close'} onPress={() => setStep('meet')} />}><Box f={1} middle gap={24}><Enter id="sent"><Box gap={24}><W k="display">Your hello is with {last.name}.</W><W k="lead">“{s.said[last.id]}”</W></Box></Enter>{s.change ? <Plain id="undo" icon="undo-2" text="Take it back" onPress={() => { s.undo(); setStep('write'); }} /> : null}</Box></Screen>{privacy}</>;
  return <><Screen step={`meet-${p?.id ?? 'end'}`} tabs head={head} foot={p ? <Box row center gap={12}><Round id="pass" name="x" label={`Set ${p.name} aside`} onPress={() => aside(-1)} /><Button id="hello" f={1} text={`Write to ${p.name}`} onPress={() => setStep('write')} /></Box> : s.passed.length ? <Button id="again" text="See the people I set aside" onPress={m.again} /> : undefined}>
    <Box f={1} middle gap={10}><Changed where="meet" mid />{p ? <Enter id={p.id}><Animated.View {...drag.panHandlers} style={{ transform: [{ translateX: x }, { rotate: x.interpolate({ inputRange: [-wide, wide], outputRange: ['-3deg', '3deg'] }) }] }}><Box bg={look.panel} r={look.radius} lift px={28} pt={tight ? 22 : 40} pb={tight ? 12 : 22} gap={tight ? 14 : 24}>
      <W k="display">{p.name}</W><W k="lead">{p.about}</W><W k="quote" style={{ fontFamily: face.serifItalic }}>“{p.note}”</W><Box row center between gap={8}><W k="small" soft f={1}>In common: {p.shared.toLowerCase()}</W><Round id="care" name="ellipsis" label={`Report or stop seeing ${p.name}`} onPress={() => setSheet('care')} /></Box></Box></Animated.View></Enter>
      : <Box gap={18}><W k="display">That is everyone for this week.</W><W k="lead">We introduce a few people at a time, so there is room to get to know them.</W></Box>}</Box></Screen>
    {privacy ?? (sheet === 'care' && p ? <CareSheet about={p.id} where="meet" onClose={() => setSheet('')} /> : null)}</>;
}
