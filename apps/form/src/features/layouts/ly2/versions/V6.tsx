// 6. Step back from the phone. You leave the phone on a shelf and stand in front of a mirror. One line at a time, in words large
// enough to read from two steps away, moves on by itself; a touch anywhere pauses it. You write things down only when you return.
// Something extra: hands-free, and read aloud if you like. The exercises can be led the same way.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { answered, count, doseOf, EVEN_NOTE, extraSide, LATER, laterOf, list, minutesOf, moveOf, movesOf, PARTS, PLACES, placeOf, stanceOf, WHY_SHORT, wordsOf, type Answer, type Move } from '../model';
import { Person } from '../person/Person';
import type { PersonProps } from '../person/types';
import { paper, type Skin } from '../skin';
import { Arrive, Dress, H, Main, Press, Quiet, SeeLink, T, Undo, useRoom, Wash } from '../ui';

/** The whole screen in one calm mint, with dark words large enough to read from across the room. */
const across: Skin = { ...paper, id: 'mint', page: '#cfe8df', page2: '#e4f4ee', lift: '#a9cfc2', soft: '#355850', link: '#0a5a48', hair: '#9cc5b7', look: { ...paper.look, top: '#fbf5e8', shorts: '#4f7482', shadowStrength: 0.26 } };
type Line = Readonly<{ words: string; seconds: number; person: Omit<PersonProps, 'look' | 'calm' | 'style'> }>;
const LOOKS: readonly Line[] = [
  { words: 'Take two steps back.', seconds: 6, person: { label: 'A person standing', turn: 0 } },
  { words: 'Let your arms hang. Is one shoulder higher?', seconds: 12, person: { label: 'Looking at the shoulders', guides: ['shoulders'], crop: 'upper' } },
  { words: 'Hands on your hips. Is one hand higher?', seconds: 12, person: { label: 'Looking at the hips', guides: ['hips'], crop: 'hips' } },
  { words: 'Close your eyes. Which foot carries more?', seconds: 12, person: { label: 'Feeling the weight on each foot', guides: ['feet'] } },
  { words: 'Hold a counter. Lift one foot, then the other.', seconds: 20, person: { label: 'Standing on one leg', pose: 'hip', turn: 30, reps: 2 } },
  { words: 'Back to a wall. Does your head touch it?', seconds: 14, person: { label: 'Seen from the side', turn: 90, guides: ['plumb'], stance: { head: 0.5 } } },
];
const linesOf = (m: Move, dose: string): Line => ({ words: `${m.name}. ${m.cues[0]}.`, seconds: m.minutes * 40, person: { label: `${m.how} ${dose}`, pose: m.pose, turn: m.turn, crop: m.crop, marks: m.marks, reps: 4 } });

const canSpeak = Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window;
function say(words: string | null) { if (!canSpeak) return; try { window.speechSynthesis.cancel(); if (words) { const u = new SpeechSynthesisUtterance(words); u.rate = 0.92; window.speechSynthesis.speak(u); } } catch { /* Reading aloud is a help; the words are on the screen. */ } }

export function V6() {
  const { state, act, skin, small, top, bottom, scale } = useRoom(), { step, answers, at } = state, [aloud, setAloud] = useState(false);
  const chosen = movesOf(state), away = step === 'start' || step === 'check' || step === 'do';
  const toggle = () => setAloud((v) => { if (v) say(null); return !v; });
  useEffect(() => () => say(null), []);

  if (away) {
    const lines = step === 'do' ? chosen.map((id) => linesOf(moveOf(id), doseOf(state, id))) : LOOKS;
    return (
      <Dress skin={across}><Wash color={across.page} style={v.fill}>
        {step === 'start' ? <Start aloud={aloud} toggle={toggle} />
          : <Across key={step} lines={lines} from={at} aloud={aloud} toggle={toggle} onEnd={() => act({ type: 'go', step: step === 'do' ? 'finished' : 'write' })} last={step === 'do' ? 'Finish' : 'I’m back'} />}
      </Wash></Dress>
    );
  }
  const page = (title: string, children: ReactNode, foot: ReactNode) => (
    <View style={v.fill}>
      <ScrollView style={[v.fill, { marginTop: top + 8 }]} contentContainerStyle={{ paddingHorizontal: 26, paddingTop: small ? 18 : 38, paddingBottom: 18 }}><Arrive id={title} style={{ gap: small ? 12 : 20 }}><H size={small ? 29 : 36}>{title}</H>{children}</Arrive></ScrollView>
      <View style={[v.base, { paddingBottom: bottom + (small ? 10 : 18) }]}>{foot}</View>
    </View>
  );
  if (step === 'write' || step === 'noticed') {
    const all = answered(state) === PARTS.length;
    return page(all ? 'What you noticed' : 'What did you notice?', <>
      {PARTS.map((part) => { const a = answers[part.id]; return (
        <View key={part.id} accessibilityRole="radiogroup" accessibilityLabel={part.ask} style={{ gap: 4 }}>
          <T k="lead" size={small ? 19 : 20}>{a ? wordsOf(part.id, a).said : part.ask}</T>
          <View style={[v.three, scale > 1.6 && { flexDirection: 'column' }]}>{part.answers.map((x) => <Press key={x.id} role="radio" on={a === x.id} label={x.label} testID={`ly2-${part.id}-${x.id}`} onPress={() => act({ type: 'answer', part: part.id, answer: x.id as Answer, change: !!a })} style={[v.word, a === x.id && { backgroundColor: skin.deep }]}><T k="label" size={17} most={1.6} center color={a === x.id ? skin.onDeep : skin.link}>{x.label}</T></Press>)}</View>
          <Undo where={part.id} />
        </View>
      ); })}
      <SeeLink />
    </>, <View style={v.two}><Quiet label="Look again" testID="ly2-back" onPress={() => act({ type: 'go', step: 'check' })} /><Main label="Next" disabled={!all} onPress={() => act({ type: 'go', step: 'practice' })} style={v.fill} /></View>);
  }
  if (step === 'practice') {
    return page(count(chosen.length, 'small exercise'), <>
      <T k="body" color={skin.soft}>{EVEN_NOTE} {WHY_SHORT}</T>
      {chosen.map((id) => { const m = moveOf(id); return <View key={id} style={v.item}><Person look={skin.look} calm label={m.how} pose={m.pose} turn={m.turn} crop={m.crop} marks={m.marks} flip={m.sided && extraSide(state) === 'right'} style={v.small} /><View style={v.fill}><T k="head">{m.name}</T><T k="body">{doseOf(state, id)}</T><T k="small" color={skin.soft}>For {m.wakes}</T></View></View>; })}
    </>, <><Main label={`Lead me through, ${minutesOf(state)} minutes`} onPress={() => act({ type: 'go', step: 'do' })} testID="ly2-lead" /><View style={[v.two, v.apart]}><Quiet label="Back" testID="ly2-back" onPress={() => act({ type: 'go', step: 'write' })} /><Quiet label="Just put them in my plan" testID="ly2-main" onPress={() => act({ type: 'go', step: 'plan' })} /></View></>);
  }
  if (step === 'finished' || step === 'plan') {
    return page(step === 'finished' ? 'Well done. When next?' : 'When suits you?', <>
      {PLACES.map((x) => <Press key={x.id} role="radio" on={state.place === x.id} label={`${x.name}, ${x.when}`} testID={`ly2-place-${x.id}`} onPress={() => act({ type: 'place', place: x.id })} style={[v.choice, { backgroundColor: state.place === x.id ? skin.deep : skin.page2 }]}><T k="head" size={22} color={state.place === x.id ? skin.onDeep : skin.ink}>{x.name}</T><T k="body" color={state.place === x.id ? skin.onDeep : skin.soft}>{x.more}</T></Press>)}
    </>, <View style={v.two}><Quiet label="Back" testID="ly2-back" onPress={() => act({ type: 'go', step: 'practice' })} /><Main label="Keep this" disabled={!state.place} onPress={() => act({ type: 'go', step: 'saved' })} style={v.fill} /></View>);
  }
  return page('It is in your plan', <>
    <T k="lead">{list(chosen.map((id, i) => (i ? moveOf(id).name.toLowerCase() : moveOf(id).name)))}, {placeOf(state.place ?? 'warmup').said.replace('my ', 'your ')}.</T>
    <Person look={skin.look} calm label="How you stood today" stance={{ ...stanceOf(answers), head: 0 }} guides={['shoulders', 'hips']} style={{ height: small ? 200 : 330 }} />
    <View><T k="body" color={skin.soft}>Step back and look again on</T><T k="huge" size={small ? 38 : 46}>{laterOf(state.weeks).date.split(', ')[1]}</T></View>
    <View style={v.three}>{LATER.map((x) => <Press key={x.weeks} role="radio" on={state.weeks === x.weeks} label={x.name} testID={`ly2-weeks-${x.weeks}`} onPress={() => act({ type: 'weeks', weeks: x.weeks })} style={[v.word, state.weeks === x.weeks && { backgroundColor: skin.deep }]}><T k="label" size={17} most={1.5} center color={state.weeks === x.weeks ? skin.onDeep : skin.link}>{x.weeks} weeks</T></Press>)}</View>
    <SeeLink />
  </>, <View style={v.two}><Quiet label="Change it" testID="ly2-back" onPress={() => act({ type: 'go', step: 'plan' })} /><Main label="Close" testID="ly2-close" onPress={() => act({ type: 'again' })} style={v.fill} /></View>);
}

function Start({ aloud, toggle }: { aloud: boolean; toggle: () => void }) {
  const { skin, act, calm, small, top, bottom, scale } = useRoom(), large = scale > 1.35;
  return (
    <View style={v.fill}>
      <ScrollView style={{ marginTop: top + 8, flexGrow: large ? 1 : 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 28, paddingTop: small || large ? 26 : 54, gap: 14 }}><Arrive id="start" style={{ gap: 14 }}><H k="huge" size={small ? 42 : 52}>Lean the phone on a shelf.</H><T k="lead" color={skin.soft}>Stand in front of a mirror. You will see what to look at, one thing at a time. No need to touch the phone until you are back.</T></Arrive></ScrollView>
      {large ? null : <Person look={skin.look} calm={calm} label="A person standing two steps away" turn={-18} style={v.fill} top={10} bottom={6} />}
      <View style={[v.base, { paddingBottom: bottom + (small ? 10 : 18) }]}>
        <Main label="Begin, about two minutes" testID="ly2-begin" onPress={() => act({ type: 'go', step: 'check' })} />
        <View style={[v.two, v.apart]}>{canSpeak ? <Quiet label={aloud ? 'Reading aloud, turn off' : 'Read it aloud'} onPress={toggle} testID="ly2-aloud" /> : null}<Quiet label="I’d rather write" onPress={() => act({ type: 'go', step: 'write' })} testID="ly2-write" /></View>
      </View>
    </View>
  );
}

/** One line at a time. It started because someone asked it to; it stops at a touch. With less motion it waits for a touch instead. */
function Across({ lines, from, aloud, toggle, onEnd, last }: { lines: readonly Line[]; from: number; aloud: boolean; toggle: () => void; onEnd: () => void; last: string }) {
  const { skin, calm, small, top, bottom } = useRoom(), [i, setI] = useState(Math.min(from, lines.length - 1)), [held, setHeld] = useState(calm), run = useRef(new Animated.Value(0)).current, went = useRef(0), line = lines[i];
  const next = useCallback(() => { went.current = 0; run.setValue(0); if (i < lines.length - 1) setI(i + 1); else onEnd(); }, [i, lines.length, onEnd, run]);
  useEffect(() => { if (aloud && (calm || !held)) say(line.words); }, [aloud, line.words, held, calm]);
  useEffect(() => {
    if (held) return undefined;
    const id = run.addListener(({ value }) => { went.current = value; });
    const go = Animated.timing(run, { toValue: 1, duration: line.seconds * 1000 * (1 - went.current), easing: Easing.linear, useNativeDriver: false });
    go.start(({ finished }) => { if (finished) next(); });
    return () => { run.removeListener(id); go.stop(); };
  }, [held, i, line.seconds, next, run]);
  return (
    <Pressable style={v.fill} accessibilityRole="button" accessibilityLabel={`${line.words} ${held ? 'Paused. Touch to go on' : 'Touch to pause'}`} testID="ly2-anywhere" onPress={() => (calm ? next() : setHeld(!held))}>
      <Arrive id={i} from={18} style={{ paddingHorizontal: 28, paddingTop: top + (small ? 26 : 50), minHeight: small ? 190 : 250 }}><T k="huge" size={small ? 44 : 54} accessibilityRole="header">{line.words}</T></Arrive>
      <Person {...line.person} look={skin.look} calm={calm} style={v.fill} top={0} bottom={8} />
      <View style={[v.base, { paddingBottom: bottom + (small ? 10 : 18) }]}>
        <View style={v.track}>{lines.map((x, n) => <View key={x.words} style={[v.bit, { flex: x.seconds, backgroundColor: n < i ? skin.deep : skin.lift }]}>{n === i ? <Animated.View style={{ height: 4, borderRadius: 2, backgroundColor: skin.deep, width: run.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}</View>)}</View>
        <T k="body" center color={skin.soft} style={{ marginTop: 6 }}>{calm ? 'Touch anywhere for the next one' : held ? 'Paused. Touch anywhere to go on' : 'Touch anywhere to pause'}</T>
        <View style={[v.two, v.apart]}><Quiet label="Back" testID="ly2-back" onPress={() => { went.current = 0; run.setValue(0); setI(Math.max(0, i - 1)); }} />{canSpeak ? <Quiet label={aloud ? 'Voice off' : 'Voice on'} onPress={toggle} testID="ly2-aloud" /> : null}<Quiet label={i === lines.length - 1 ? last : 'Next'} testID="ly2-next" onPress={next} /></View>
      </View>
    </Pressable>
  );
}
const v = StyleSheet.create({
  fill: { flex: 1 }, base: { paddingHorizontal: 24, paddingTop: 8, gap: 4 }, two: { flexDirection: 'row', alignItems: 'center', gap: 18 }, apart: { justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 0 }, three: { flexDirection: 'row', gap: 6, marginHorizontal: -10 }, word: { flex: 1, minHeight: 46, borderRadius: 999, paddingHorizontal: 8 },
  item: { flexDirection: 'row', gap: 14, alignItems: 'center' }, small: { width: 84, height: 116 }, choice: { borderRadius: 22, paddingHorizontal: 20, paddingVertical: 16, gap: 4 }, track: { flexDirection: 'row', gap: 6, paddingTop: 6 }, bit: { height: 4, borderRadius: 2, overflow: 'hidden' },
});
