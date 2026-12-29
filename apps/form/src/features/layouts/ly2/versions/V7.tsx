// 7. Stand the person like you. One person, one handle under your thumb. You move the person until they stand as you do; then the
// same handle takes them slowly through each exercise, and finally picks the days. The screen never changes to another one.
// Something extra: the exercises move only as fast as your thumb, so you can see what goes where before you try it.
import { useRef, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, View } from 'react-native';
import { count, EVEN_NOTE, laterOf, LATER, minutesOf, MOVES, moveOf, movesOf, PARTS, partOf, PLACES, placeOf, stanceOf, WHY, WHY_SHORT, list, wordsOf, doseOf, type Answer, type MoveId, type PartId } from '../model';
import { Person } from '../person/Person';
import type { Points } from '../person/types';
import { Arrive, H, Main, Press, Quiet, SeeLink, T, Undo, useRoom } from '../ui';

const ORDER: readonly PartId[] = ['shoulders', 'hips', 'feet', 'head', 'balance'];
const ENDS: Record<PartId, readonly [string, string]> = { shoulders: ['Left higher', 'Right higher'], hips: ['Left higher', 'Right higher'], feet: ['Onto my left', 'Onto my right'], head: ['Over my shoulders', 'In front'], balance: ['Left steadier', 'Right steadier'] };
const POINT: Record<MoveId, (p: Points) => readonly [number, number]> = { head: (p) => [p.ear[0], p.ear[1] + (p.shoulderL[1] - p.ear[1]) * 0.45], blades: (p) => [(p.shoulderL[0] + p.shoulderR[0]) / 2, p.shoulderL[1] + (p.hipL[1] - p.shoulderL[1]) * 0.28], hip: (p) => [(p.hipL[0] + p.hipR[0]) / 2, p.hipL[1] - 8], heels: (p) => [(p.kneeL[0] + p.kneeR[0]) / 2, p.kneeL[1] + (p.footL[1] - p.kneeL[1]) * 0.32] };
/** Where the handle stands for an answer, and which answer a place stands for. */
const spot = (id: PartId, a: Answer | undefined): number => (id === 'head' ? (a === 'far' ? 1 : a === 'over' ? -1 : 0) : a === 'left' ? -1 : a === 'right' ? 1 : 0);
const meant = (id: PartId, v: number): Answer => (id === 'head' ? (v < -0.33 ? 'over' : v > 0.33 ? 'far' : 'front') : v < -0.3 ? 'left' : v > 0.3 ? 'right' : 'even');

export function V7() {
  const { state, act, skin, calm, small, top, bottom, scale, wide } = useRoom(), { answers, step } = state, [part, setPart] = useState<PartId>('shoulders'), [live, setLive] = useState<number | null>(null);
  const [move, setMove] = useState<MoveId | null>(null), [held, setHeld] = useState(0), [points, setPoints] = useState<Points | null>(null), chosen = movesOf(state), large = scale > 1.35;
  const mode = step === 'practice' ? 'muscles' : step === 'plan' ? 'plan' : step === 'saved' || step === 'later' ? 'date' : 'stand';
  const a = answers[part], at = live ?? spot(part, a), touched = ORDER.filter((id) => answers[id]).length;
  const stance = { ...stanceOf(answers), ...(part === 'shoulders' ? { shoulder: at } : part === 'hips' ? { hips: at * 1.4 } : part === 'feet' ? { weight: at } : {}), head: part === 'head' ? (at + 1) / 2 : 0 };
  const m = move ? moveOf(move) : null, seeing = mode === 'muscles';
  const settle = (x: number) => { setLive(null); act({ type: 'answer', part, answer: meant(part, x), change: false }); };
  const place = PLACES.findIndex((x) => x.id === state.place), week = LATER.findIndex((x) => x.weeks === state.weeks);

  const title = mode === 'stand' ? (touched ? wordsOf(part, live === null ? a : meant(part, live)).said || `Now your ${partOf(part).name.toLowerCase()}` : 'Stand the person like you') : seeing ? (m ? m.name : 'These could use practice') : mode === 'plan' ? (state.place ? placeOf(state.place).name : 'Where in your week?') : 'In your plan';
  const note = mode === 'stand' ? partOf(part).how : seeing ? (m ? m.how : `${EVEN_NOTE} Touch a name to see its exercise.`) : mode === 'plan' ? (state.place ? placeOf(state.place).more : `${count(chosen.length, 'exercise')}, about ${minutesOf(state)} minutes.`) : `${list(chosen.map((id, i) => (i ? moveOf(id).name.toLowerCase() : moveOf(id).name)))}, ${placeOf(state.place ?? 'warmup').said.replace('my ', 'your ')}. We look again on ${laterOf(state.weeks).date}.`;
  const labels = (['head', 'blades', 'hip', 'heels'] as const);
  return (
    <View style={s.fill}>
      <View style={{ paddingHorizontal: 26, paddingTop: top + (small ? 14 : 28), minHeight: large ? undefined : small ? 112 : 150 }}><Arrive id={`${mode}-${move}`} from={6} style={{ gap: 6 }}><H size={small ? 27 : 32}>{title}</H><T k="body" color={skin.soft} most={large ? 1.6 : undefined}>{note}</T></Arrive></View>
      {seeing && !m && large ? (
        // With larger text the names need the width of the screen, so they stand as a list.
        <ScrollView style={s.fill} contentContainerStyle={s.names}><T k="body">{WHY_SHORT}</T>{labels.map((id) => <Press key={id} onPress={() => { setHeld(0); setMove(id); }} label={`${moveOf(id).muscles}. ${chosen.includes(id) ? 'In your set' : 'Not in your set'}`} testID={`ly2-muscle-${id}`}><T k="label" color={chosen.includes(id) ? skin.link : skin.soft}>{moveOf(id).muscles}</T></Press>)}</ScrollView>
      ) : <View style={s.fill}>
        <Person look={skin.look} calm={calm} style={StyleSheet.absoluteFill} top={6} bottom={6} label={m ? m.how : title} onPoints={setPoints}
          stance={mode === 'stand' ? stance : {}} turn={m ? m.turn : seeing ? 128 : mode === 'stand' && part === 'head' ? 90 : mode === 'stand' ? 0 : -24} pose={m ? m.pose : mode === 'stand' && part === 'balance' && at ? 'hip' : 'stand'} flip={mode === 'stand' && part === 'balance' && at > 0}
          crop={m ? m.crop : mode === 'stand' && (part === 'shoulders' || part === 'head') && live !== null ? 'full' : 'full'} held={m ? held : null} marks={mode === 'stand' ? undefined : m ? m.marks : labels.flatMap((id) => (chosen.includes(id) ? moveOf(id).marks : []))}
          guides={mode !== 'stand' ? [] : part === 'head' ? ['plumb'] : part === 'balance' ? [] : [part]} />
        {seeing && !m && points ? labels.map((id, i) => { const [x, y] = POINT[id](points), right = i % 2 === 0, on = chosen.includes(id); return (
          <View key={id} style={[s.tagRow, { top: y - 26 }]} pointerEvents="box-none">
            <View style={[s.lead, right ? { left: x, right: '37%' } : { right: undefined, left: '35%', width: Math.max(0, x - wide * 0.35) }, { backgroundColor: on ? skin.deep : skin.hair }]} />
            <Press onPress={() => { setHeld(0); setMove(id); }} label={`${moveOf(id).muscles}. ${on ? 'In your set' : 'Not in your set'}`} testID={`ly2-muscle-${id}`} style={[s.tag, right ? { right: 12 } : { left: 12 }]}><T k="label" size={17} most={1.35} color={on ? skin.link : skin.soft} style={{ textAlign: right ? 'left' : 'right' }}>{moveOf(id).muscles}</T></Press>
          </View>
        ); }) : null}
      </View>}
      <View style={[s.dock, { backgroundColor: skin.page2, paddingBottom: bottom + (small ? 10 : 18) }]}>
        {mode === 'stand' ? <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.words}>{ORDER.map((id) => <Press key={id} role="tab" on={part === id} label={`${partOf(id).name}${answers[id] ? `, ${wordsOf(id, answers[id]).short}` : ''}`} testID={`ly2-part-${id}`} onPress={() => { setLive(null); setPart(id); }} style={s.word}><T k={part === id ? 'label' : 'body'} size={17} most={1.6} color={part === id ? skin.ink : answers[id] ? skin.link : skin.soft}>{partOf(id).name}</T><View style={[s.under, { backgroundColor: part === id ? skin.deep : 'transparent' }]} /></Press>)}</ScrollView>
          <Rail value={at} onMove={setLive} onEnd={settle} ends={ENDS[part]} label={partOf(part).ask} words={wordsOf(part, meant(part, at)).short} />
          <Main label={touched < ORDER.length ? (a ? 'Next' : part === 'head' ? 'It touches if I try' : 'Both sides alike') : 'That is how I stand'} testID="ly2-begin" onPress={() => { if (!a) act({ type: 'answer', part, answer: meant(part, 0) }); const next = ORDER.find((id) => id !== part && !answers[id]); if (next) setPart(next); else act({ type: 'go', step: 'practice' }); }} />
          <View style={s.two}><Quiet label="Hard to tell" testID="ly2-unsure" onPress={() => { act({ type: 'answer', part, answer: 'unsure' }); const next = ORDER.find((id) => id !== part && !answers[id]); if (next) setPart(next); }} /><SeeLink /></View>
        </> : seeing ? (m ? <>
          <T k="small" center color={skin.soft}>{doseOf(state, m.id)}. Move them with your thumb.</T>
          <Rail value={held * 2 - 1} onMove={(x) => setHeld((x + 1) / 2)} onEnd={(x) => setHeld((x + 1) / 2)} ends={['Start', 'Hold']} label={`Move the person through ${m.name}`} words={held > 0.5 ? 'Hold' : 'Start'} free />
          <Main label={chosen.includes(m.id) ? 'Keep it' : 'Add it'} onPress={() => { if (!chosen.includes(m.id)) act({ type: 'add', move: m.id }); setMove(null); }} />
          <View style={s.two}><Quiet label="All the muscles" testID="ly2-back" onPress={() => setMove(null)} />{chosen.includes(m.id) ? <Quiet label="Leave it out" testID="ly2-drop" onPress={() => { act({ type: 'drop', move: m.id }); setMove(null); }} /> : null}</View>
        </> : <>
          <Undo where={MOVES.map((x) => x.id)} style={{ alignSelf: 'center' }} />
          {large ? null : <T k="body">{WHY.split('. ').slice(0, 2).join('. ')}.</T>}
          <Main label={chosen.length ? `Put ${count(chosen.length, 'exercise').toLowerCase()} in my plan` : 'Choose at least one'} disabled={!chosen.length} onPress={() => act({ type: 'go', step: 'plan' })} />
          <View style={s.two}><Quiet label="Back to how I stand" testID="ly2-back" onPress={() => act({ type: 'go', step: 'check' })} /></View>
        </>) : mode === 'plan' ? <>
          <Rail value={place < 0 ? 0 : [-1, 1, 0][place]} faint={place < 0} onMove={() => undefined} onEnd={(x) => act({ type: 'place', place: PLACES[x < -0.33 ? 0 : x > 0.33 ? 1 : 2].id })} ends={['Workouts', 'Afternoons']} middle="Kettle" label="Where in your week" words={state.place ? placeOf(state.place).name : 'Not chosen'} />
          <Main label="Keep this" disabled={!state.place} onPress={() => act({ type: 'go', step: 'saved' })} /><View style={s.two}><Quiet label="Back" testID="ly2-back" onPress={() => act({ type: 'go', step: 'practice' })} /></View>
        </> : <>
          <Rail value={week - 1} onMove={() => undefined} onEnd={(x) => act({ type: 'weeks', weeks: LATER[Math.round(x) + 1].weeks })} ends={['2 weeks', '6 weeks']} middle="4 weeks" label="When to look again" words={laterOf(state.weeks).name} />
          <Main label="Close" testID="ly2-close" onPress={() => act({ type: 'again' })} /><View style={s.two}><Quiet label="Change the place" testID="ly2-back" onPress={() => act({ type: 'go', step: 'plan' })} /></View>
        </>}
      </View>
    </View>
  );
}

/** The one handle. It can be dragged, its ends can be touched, and arrow keys and a screen reader can move it. */
function Rail({ value, onMove, onEnd, ends, middle, label, words, free, faint }: { value: number; onMove: (v: number) => void; onEnd: (v: number) => void; ends: readonly [string, string]; middle?: string; label: string; words: string; /** Stays where it is let go. */ free?: boolean; faint?: boolean }) {
  const { skin } = useRoom(), wide = useRef(1), from = useRef(0), now = useRef(value), [drag, setDrag] = useState<number | null>(null), shown = drag ?? value;
  const live = useRef({ onMove, onEnd, value }); live.current = { onMove, onEnd, value };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from.current = live.current.value; now.current = from.current; setDrag(from.current); },
    onPanResponderMove: (_, g) => { now.current = Math.min(1, Math.max(-1, from.current + g.dx / (wide.current / 2))); setDrag(now.current); live.current.onMove(now.current); },
    onPanResponderRelease: () => { setDrag(null); live.current.onEnd(now.current); }, onPanResponderTerminate: () => { setDrag(null); live.current.onEnd(now.current); },
  })).current;
  const nudge = (by: number) => onEnd(Math.min(1, Math.max(-1, (free ? value : Math.round(value)) + by * (free ? 0.25 : 1))));
  const keys = { onKeyDown: (e: { key?: string; nativeEvent?: { key?: string } }) => { const key = e.key ?? e.nativeEvent?.key; if (key === 'ArrowLeft') nudge(-1); else if (key === 'ArrowRight') nudge(1); } } as object;
  return (
    <View style={{ gap: 0 }}>
      <View {...pan.panHandlers} {...keys} focusable accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: words }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)} testID="ly2-rail"
        onLayout={(e) => { wide.current = Math.max(1, e.nativeEvent.layout.width - 60); }} style={s.rail}>
        <View style={[s.line, { backgroundColor: skin.hair }]} />{free ? null : <View style={[s.home, { backgroundColor: skin.hair }]} />}
        <View style={[s.knobRow]} pointerEvents="none"><View style={{ flex: Math.max(0.0001, shown + 1) }} /><View style={[s.knob, { backgroundColor: skin.deep, opacity: faint && drag === null ? 0.35 : 1 }]}><View style={[s.grip, { backgroundColor: skin.onDeep }]} /><View style={[s.grip, { backgroundColor: skin.onDeep }]} /></View><View style={{ flex: Math.max(0.0001, 1 - shown) }} /></View>
      </View>
      <View style={s.ends}>
        <Press onPress={() => onEnd(-1)} label={ends[0]} testID="ly2-end-left" style={s.end}><T k="body" size={17} most={1.4}>{ends[0]}</T></Press>
        {middle ? <Press onPress={() => onEnd(0)} label={middle} testID="ly2-end-middle" style={s.end}><T k="body" size={17} most={1.4} center>{middle}</T></Press> : null}
        <Press onPress={() => onEnd(1)} label={ends[1]} testID="ly2-end-right" style={s.end}><T k="body" size={17} most={1.4} style={{ textAlign: 'right' }}>{ends[1]}</T></Press>
      </View>
    </View>
  );
}
export const PARTS_SHOWN = PARTS.length;
const s = StyleSheet.create({
  names: { paddingHorizontal: 26, paddingVertical: 10, gap: 6 },
  fill: { flex: 1 }, dock: { paddingHorizontal: 22, paddingTop: 10, gap: 8, borderTopLeftRadius: 30, borderTopRightRadius: 30 }, words: { flexGrow: 1, justifyContent: 'space-between' }, word: { minHeight: 46, minWidth: 44, paddingHorizontal: 5, alignItems: 'center' }, under: { height: 3, width: 22, borderRadius: 2, marginTop: 2 },
  rail: { height: 60, justifyContent: 'center', cursor: 'pointer', touchAction: 'none' } as object, line: { position: 'absolute', left: 10, right: 10, height: 6, borderRadius: 3 }, home: { position: 'absolute', left: '50%', marginLeft: -3, width: 6, height: 20, borderRadius: 3 },
  knobRow: { flexDirection: 'row' }, knob: { width: 60, height: 52, borderRadius: 26, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center' }, grip: { width: 2, height: 16, borderRadius: 1, opacity: 0.7 }, ends: { flexDirection: 'row', justifyContent: 'space-between' }, end: { minWidth: 80 },
  two: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', columnGap: 18 }, tagRow: { position: 'absolute', left: 0, right: 0, height: 52 }, tag: { position: 'absolute', top: 0, width: '33%', minHeight: 52 }, lead: { position: 'absolute', top: 25, height: 1.5 },
});
