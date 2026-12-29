// 5. Which is more like you? Every step is a choice between two pictures side by side. The one you touch comes forward and the next
// pair slides in. How you stand, which exercise you would rather do, and where it goes are all decided the same way.
// Something extra: two exercises that do a similar job, so you pick the one you will actually do.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { answered, briefOf, EVEN_NOTE, LATER, laterOf, moveOf, PARTS, placeOf, stanceOf, WHY_SHORT, list, MOVES, wordsOf, type Answer, type MoveId, type PartId, type Place } from '../model';
import { Person } from '../person/Person';
import type { PersonProps } from '../person/types';
import { Arrive, H, Main, Press, Quiet, SeeLink, T, Undo, useRoom } from '../ui';

type Half = Readonly<{ id: string; name: string; more?: string; person: Omit<PersonProps, 'look' | 'calm' | 'style'> }>;
type Pair = Readonly<{ title: string; note: string; left: Half; right: Half; middle?: string }>;
const DUOS: readonly (readonly [MoveId, MoveId])[] = [['head', 'blades'], ['hip', 'heels']];
const LAST = PARTS.length;

export function V5() {
  const { state, act, skin, small, top, bottom, scale } = useRoom(), { step, at, answers } = state, [picked, setPicked] = useState<string | null>(null), wait = useRef<ReturnType<typeof setTimeout> | null>(null), { calm } = useRoom();
  useEffect(() => () => { if (wait.current) clearTimeout(wait.current); }, []);
  /** The one touched comes forward for a moment before the next pair. */
  const then = (id: string, next: () => void) => { if (picked) return; if (calm) { next(); return; } setPicked(id); wait.current = setTimeout(() => { setPicked(null); next(); }, 720); };
  /** On to the next pair, or straight back to the summary when only one answer was being changed. */
  const onward = (from: number) => act(PARTS.every((x, i) => i === from || answers[x.id]) ? { type: 'go', step: 'noticed', keep: true } : { type: 'go', step: 'check', at: from + 1 });

  if (step === 'start') {
    return (
      <Two pair={{ title: 'Which is more like you?', note: 'A few pairs of pictures, about three minutes. Stand in front of a mirror and touch the one that looks most like you.', left: { id: 'a', name: '', person: { label: 'A person with one shoulder a little higher', stance: { shoulder: -1 }, guides: ['shoulders'] } }, right: { id: 'b', name: '', person: { label: 'A person with level shoulders', stance: {}, guides: ['shoulders'] } } }} id="start"
        foot={<><Main label={answered(state) ? 'Carry on' : 'Show me the first pair'} testID="ly2-begin" onPress={() => act({ type: 'go', step: 'check' })} /><SeeLink center /></>} />
    );
  }
  if (step === 'check') {
    const part = PARTS[at], choose = (a: Answer) => { act({ type: 'answer', part: part.id, answer: a, change: !!answers[part.id] }); then(a, () => onward(at)); };
    return <Two id={part.id} pair={pairOf(part.id)} picked={picked} chosen={answers[part.id]} onPick={(id) => choose(id as Answer)}
      foot={<><Press onPress={() => choose(part.id === 'head' ? 'front' : 'even')} label={pairOf(part.id).middle} testID="ly2-middle" style={[d.middle, { backgroundColor: skin.page2 }]}><T k="label" center>{pairOf(part.id).middle}</T></Press>
        <View style={d.foot}><Quiet label="Back" testID="ly2-back" onPress={() => act(at ? { type: 'go', step: 'check', at: at - 1 } : { type: 'go', step: 'start' })} /><T k="small" color={skin.soft}>{at + 1} of {LAST}</T><Quiet label="I can’t tell" testID="ly2-unsure" onPress={() => { act({ type: 'answer', part: part.id, answer: 'unsure' }); onward(at); }} /></View></>} />;
  }
  if (step === 'noticed') {
    return (
      <View style={d.fill}>
        <ScrollView style={{ marginTop: top + 8 }} contentContainerStyle={{ paddingBottom: 16, paddingTop: small ? 14 : 28 }}><Arrive id="noticed" style={{ gap: small ? 10 : 16 }}>
          <View style={{ paddingHorizontal: 26 }}><H size={small ? 28 : 34}>This is how you stand</H><T k="body" color={skin.soft} style={{ marginTop: 4 }}>Tap a line to see its pair again.</T></View>
          <View style={[d.sides, scale > 1.35 && { flexDirection: 'column' }]}>{(['front', 'side'] as const).map((view) => (
            <View key={view} style={[d.side, { backgroundColor: view === 'side' ? skin.page2 : skin.page }]}>
              <Person look={skin.look} calm={calm} label={view === 'side' ? 'You from the side' : 'You from the front'} turn={view === 'side' ? 90 : 0} guides={view === 'side' ? ['plumb'] : ['shoulders', 'hips']} stance={view === 'side' ? { head: stanceOf(answers).head } : { ...stanceOf(answers), head: 0 }} style={{ height: small ? 180 : 280 }} top={6} bottom={4} />
              {PARTS.filter((x) => (x.view === 'side' || x.id === 'balance') === (view === 'side')).map((x) => <Press key={x.id} label={`${wordsOf(x.id, answers[x.id]).said} Change`} onPress={() => act({ type: 'go', step: 'check', at: PARTS.indexOf(x) })} style={d.said} testID={`ly2-change-${x.id}`}><T k="lead" size={18} most={1.7} center>{briefOf(x.id, answers[x.id])}</T></Press>)}
            </View>
          ))}</View>
          <Undo where="*" style={{ paddingHorizontal: 26 }} />
          <View style={{ paddingHorizontal: 26, gap: 4 }}><T k="body">{EVEN_NOTE} {WHY_SHORT}</T><SeeLink /></View>
        </Arrive></ScrollView>
        <View style={[d.base, { paddingBottom: bottom + 18 }]}><Main label="Now, which exercises?" onPress={() => act({ type: 'go', step: 'practice' })} /></View>
      </View>
    );
  }
  if (step === 'practice') {
    const i = Math.min(at, 1), [a, b] = DUOS[i].map(moveOf), now = state.moves ?? [], done = (some = true) => act(!i ? { type: 'go', step: 'practice', at: 1 } : some ? { type: 'go', step: 'plan' } : { type: 'go', step: 'saved' });
    /** Neither is an answer too, and it is kept as one. */
    const neither = () => { for (const m of MOVES) if (!state.moves || DUOS[i].includes(m.id)) act({ type: 'drop', move: m.id }); done(now.some((m) => !DUOS[i].includes(m))); };
    const half = (m: typeof a): Half => ({ id: m.id, name: m.name, more: `${m.muscles}\n${m.short[0].toUpperCase()}${m.short.slice(1)}`, person: { label: m.how, pose: m.pose, turn: m.turn > 90 ? 148 : m.turn, crop: m.crop === 'upper' ? 'upper' : 'full', marks: m.marks, reps: 2, ask: state.asks, flip: m.id === 'hip' && answers.balance === 'left' } });
    return <Two id={`duo${i}`} pair={{ title: i ? 'For steadier standing' : 'For your neck and shoulders', note: 'Both do a similar job. Touch the one you would rather do.', left: half(a), right: half(b) }} picked={picked} chosen={now.find((m) => DUOS[i].includes(m))}
      onPick={(id) => then(id, () => { const other = DUOS[i].find((m) => m !== id)!, base = state.moves ?? []; if (base.includes(other)) act({ type: 'swap', from: other, to: id as MoveId }); else if (!state.moves) { for (const m of ['head', 'blades', 'hip', 'heels'] as const) if (m !== id) act({ type: 'drop', move: m }); act({ type: 'add', move: id as MoveId }); } else act({ type: 'add', move: id as MoveId }); done(); })}
      foot={<View style={[d.foot, d.wrap]}><Quiet label="Back" testID="ly2-back" onPress={() => act(i ? { type: 'go', step: 'practice', at: 0 } : { type: 'go', step: 'noticed' })} /><Quiet label="Show both again" testID="ly2-again" onPress={() => act({ type: 'ask' })} /><Quiet label="Neither" testID="ly2-neither" onPress={neither} /></View>} />;
  }
  const mine: readonly MoveId[] = state.moves ?? ['head', 'hip'], shown = mine[mine.length - 1] ?? null;
  if (step === 'plan') {
    const put = (id: Place) => then(id, () => { act({ type: 'place', place: id }); act({ type: 'go', step: 'saved' }); });
    return <Two id="plan" pair={{ title: 'And where in your week?', note: `${list(mine.map((m, i) => (i ? moveOf(m).name.toLowerCase() : moveOf(m).name)))}, a few minutes ${mine.length > 1 ? 'together' : 'at a time'}.`,
      left: { id: 'warmup', name: 'With my workouts', more: 'Tuesdays and Fridays', person: { label: 'The exercises before a workout', pose: moveOf(mine[0]).pose, turn: moveOf(mine[0]).turn, marks: moveOf(mine[0]).marks } },
      right: { id: 'snack', name: 'On their own', more: 'Weekdays at 3:00', person: { label: 'The exercises as a short snack', pose: moveOf(mine[mine.length - 1]).pose, turn: moveOf(mine[mine.length - 1]).turn, marks: moveOf(mine[mine.length - 1]).marks } } }}
      picked={picked} chosen={state.place ?? undefined} onPick={(id) => put(id as Place)}
      foot={<><Press onPress={() => put('kettle')} label="While the kettle is on" testID="ly2-middle" style={[d.middle, { backgroundColor: skin.page2 }]}><T k="label" center>Or while the kettle is on</T></Press><View style={d.foot}><Quiet label="Back" testID="ly2-back" onPress={() => act({ type: 'go', step: 'practice', at: 1 })} /></View></>} />;
  }
  return (
    <View style={d.fill}>
      <View style={[d.pair, { flex: undefined, height: small ? 210 : 330, flexDirection: 'row' }]}>
        <Person look={skin.look} calm={calm} label="How you stand today" stance={{ ...stanceOf(answers), head: 0 }} guides={['shoulders']} style={[d.fill, { backgroundColor: skin.page2 }]} top={top + 20} bottom={10} />
        <Person look={skin.look} calm={calm} label={shown ? moveOf(shown).how : 'A person seen from the side'} pose={shown ? moveOf(shown).pose : 'stand'} turn={shown ? moveOf(shown).turn : 90} marks={shown ? moveOf(shown).marks : undefined} style={d.fill} top={top + 20} bottom={10} />
      </View>
      <ScrollView style={d.fill} contentContainerStyle={{ padding: 26, gap: 14 }}>
        <H>{mine.length ? 'It is in your plan' : 'Nothing to practice for now'}</H>
        <T k="lead">{mine.length ? `${list(mine.map((m, i) => (i ? moveOf(m).name.toLowerCase() : moveOf(m).name)))}, ${placeOf(state.place ?? 'warmup').said.replace('my ', 'your ')}.` : 'You chose neither of each pair, and that is fine. What you noticed is kept.'}</T>
        <Undo where="*" />
        <T k="body" color={skin.soft}>We look at the same pairs again on {laterOf(state.weeks).date}, and you will see both answers side by side.</T>
        <View style={[d.foot, { justifyContent: 'flex-start', gap: 22, flexWrap: scale > 1.3 ? 'wrap' : 'nowrap' }]}>{LATER.filter((x) => x.weeks !== state.weeks).map((x) => <Quiet key={x.weeks} label={x.name} onPress={() => act({ type: 'weeks', weeks: x.weeks })} testID={`ly2-weeks-${x.weeks}`} />)}</View>
      </ScrollView>
      <View style={[d.base, d.foot, { paddingBottom: bottom + 18 }]}><Quiet label="Change it" testID="ly2-back" onPress={() => act(mine.length ? { type: 'go', step: 'plan' } : { type: 'go', step: 'practice' })} /><Main label="Close" testID="ly2-close" onPress={() => act({ type: 'again' })} style={d.fill} /></View>
    </View>
  );
}

function pairOf(id: PartId): Pair {
  const part = PARTS.find((x) => x.id === id)!, note = part.how;
  const from = (stance: PersonProps['stance'], label: string, more: Partial<PersonProps> = {}) => ({ label, stance, crop: part.crop === 'feet' ? ('full' as const) : part.crop, guides: part.guide === 'plumb' ? (['plumb'] as const) : [part.guide], ...more });
  switch (id) {
    case 'shoulders': return { title: 'Your shoulders', note, left: { id: 'left', name: 'Left is higher', person: from({ shoulder: -1 }, 'Left shoulder higher') }, right: { id: 'right', name: 'Right is higher', person: from({ shoulder: 1 }, 'Right shoulder higher') }, middle: 'They look about even' };
    case 'hips': return { title: 'Your hips', note, left: { id: 'left', name: 'Left is higher', person: from({ hips: -1.6 }, 'Left hip higher') }, right: { id: 'right', name: 'Right is higher', person: from({ hips: 1.6 }, 'Right hip higher') }, middle: 'They look about even' };
    case 'feet': return { title: 'Your weight', note, left: { id: 'left', name: 'More on my left', person: from({ weight: -1.5 }, 'Leaning onto the left foot') }, right: { id: 'right', name: 'More on my right', person: from({ weight: 1.5 }, 'Leaning onto the right foot') }, middle: 'Both feet alike' };
    case 'balance': return { title: 'Standing on one leg', note, left: { id: 'left', name: 'Steadier on my left', person: { label: 'Standing on the left leg', pose: 'hip', turn: 30 } }, right: { id: 'right', name: 'Steadier on my right', person: { label: 'Standing on the right leg', pose: 'hip', turn: 30, flip: true } }, middle: 'Both legs alike' };
    default: return { title: 'Your head', note: 'Stand with your back against a wall and see where your head comes to rest.', left: { id: 'over', name: 'On the wall', person: from({ head: 0 }, 'Head over the shoulders', { turn: 90 }) }, right: { id: 'far', name: 'In front of it', person: from({ head: 1 }, 'Head in front of the shoulders', { turn: 90 }) }, middle: 'It touches if I try' };
  }
}

/** Two pictures and nothing else to look at. The one chosen takes more of the screen. */
function Two({ id, pair, foot, onPick, picked, chosen }: { id: string; pair: Pair; foot: ReactNode; onPick?: (id: string) => void; picked?: string | null; chosen?: string }) {
  const { skin, calm, top, bottom, small, scale } = useRoom(), lean = useRef(new Animated.Value(0)).current, slide = useRef(new Animated.Value(calm ? 0 : 1)).current;
  useEffect(() => { Animated.timing(lean, { toValue: !picked ? 0 : picked === pair.left.id ? -1 : picked === pair.right.id ? 1 : 0, duration: calm ? 0 : picked ? 420 : 0, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [picked, pair.left.id, pair.right.id, lean, calm]);
  useEffect(() => { if (calm) { slide.setValue(0); return; } slide.setValue(1); Animated.timing(slide, { toValue: 0, duration: 460, easing: Easing.bezier(0.2, 0.7, 0.2, 1), useNativeDriver: false }).start(); }, [id, slide, calm]);
  const half = (h: Half, right: boolean) => {
    const on = chosen === h.id || picked === h.id;
    return (
      <Animated.View style={{ flexBasis: 0, flexGrow: lean.interpolate({ inputRange: [-1, 0, 1], outputRange: right ? [0.62, 1, 1.4] : [1.4, 1, 0.62] }), backgroundColor: right ? skin.page2 : skin.page, overflow: 'hidden' }}>
        <Press disabled={!onPick} role={onPick ? 'radio' : 'button'} on={on} label={h.name ? `${h.name}. ${(h.more ?? '').replace('\n', ', ')}` : h.person.label} testID={`ly2-pick-${right ? 'right' : 'left'}`} onPress={() => onPick?.(h.id)} style={d.half}>
          <Person {...h.person} look={skin.look} calm={calm} style={d.fill} bottom={4} top={6} />
          {h.name ? <View style={[d.name, on && { backgroundColor: skin.deep }]}><T k="lead" center most={1.35} color={on ? skin.onDeep : skin.ink}>{h.name}</T>{h.more ? <T k="small" center most={1.35} color={on ? skin.onDeep : skin.soft}>{h.more}</T> : null}</View> : null}
        </Press>
      </Animated.View>
    );
  };
  return (
    <View style={d.fill}>
      <View style={{ paddingTop: top + (small ? 14 : 28), paddingHorizontal: 26, paddingBottom: small ? 10 : 18, gap: 6 }}><Arrive id={id}><H size={small ? 28 : 34}>{pair.title}</H><T k="body" color={skin.soft} most={scale > 1.6 ? 1.5 : 2} style={{ marginTop: 4 }}>{pair.note}</T></Arrive></View>
      <Animated.View style={[d.pair, { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 90] }) }], opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>{half(pair.left, false)}{half(pair.right, true)}</Animated.View>
      <View style={[d.base, { paddingBottom: bottom + (small ? 8 : 16) }]}>{foot}</View>
    </View>
  );
}
const d = StyleSheet.create({
  fill: { flex: 1 }, pair: { flex: 1, flexDirection: 'row' }, half: { flex: 1 }, name: { marginHorizontal: 10, marginBottom: 12, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 18, minHeight: 48, justifyContent: 'center' },
  base: { paddingHorizontal: 22, paddingTop: 10, gap: 4 }, middle: { minHeight: 56, borderRadius: 999, paddingHorizontal: 18 }, wrap: { flexWrap: 'wrap', rowGap: 0 }, foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 14, minHeight: 48 }, said: { minHeight: 44, paddingVertical: 3, paddingHorizontal: 8 }, sides: { flexDirection: 'row' }, side: { flex: 1, paddingBottom: 10 },
});
