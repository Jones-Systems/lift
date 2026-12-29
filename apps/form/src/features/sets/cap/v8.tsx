// 8. Every change is a step on one line at the top of Today, and you can stand on any of them. Swap two pieces by pressing them; step back when it was a mistake.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, useApp } from './frame';
import { Btn, Panel, reveal, Round, Row, st, T, useKit } from './kit';
import { apply, combine, FULL, leads, NORMAL, same, swap, type Arrangement, type Op } from './model';
import { pieceKey, Pieces } from './pieces';
import { opening, type VersionProps } from './versions';
import { gaps, radii, sizes, strokes } from './tokens';

type Step = Readonly<{ when: string; text: string; arr: Arrangement; touched: readonly PieceId[] }>;
const t = (op: Op) => op;
/** The sample history: each step is the one before it with one change. */
const past: readonly Step[] = (() => {
  const out: Step[] = [{ when: '1 October', text: 'How Form came', arr: NORMAL, touched: [] }];
  const add = (when: string, text: string, arr: Arrangement, touched: PieceId[]) => out.push({ when, text, arr, touched });
  const now = () => out[out.length - 1].arr;
  add('14 October', 'Back squat added', apply(now(), t({ t: 'add', screen: 'today', id: 'squat', size: 'm', to: 2 })), ['squat']);
  add('17 November', 'Walking put away', apply(now(), t({ t: 'away', screen: 'today', id: 'walking' })), []);
  add('3 December', 'Shoulder work moved up', apply(now(), t({ t: 'move', screen: 'today', id: 'shoulder', to: 1 })), ['shoulder']);
  add('Yesterday, 9:40 pm', 'Back squat and This week swapped', swap(now(), 'today', 'squat', 'week'), ['squat', 'week']);
  return out;
})();
const base = past[3].arr;
const here = apply(base, { t: 'size', screen: 'today', id: 'squat', size: 'l' }), there = apply(apply(base, { t: 'add', screen: 'today', id: 'sleep', size: 's', to: 4 }), { t: 'away', screen: 'today', id: 'coach' });
const forks: readonly Step[] = [
  { when: 'Both together', text: 'Back squat larger, Sleep added, From Coach put away', arr: combine(base, here, there).result, touched: ['squat', 'sleep'] },
  { when: 'This phone', text: 'Back squat made larger', arr: here, touched: ['squat'] },
  { when: 'Your other phone', text: 'Sleep added, From Coach put away', arr: there, touched: ['sleep'] },
];

export function V8({ state }: VersionProps) {
  const { skin, empty, width, gutter, roomy } = useKit(), first: readonly Step[] = empty ? [past[0]] : state === 'full' ? [past[0], { when: '29 December', text: 'Seven pieces added', arr: FULL, touched: [] }] : state === 'phones' ? past.slice(0, 4) : past;
  const [steps, setSteps] = useState(first), [open, setOpen] = useState(opening(state) || ['line', 'back', 'phones'].includes(state)), [spot, setSpot] = useState(state === 'back' ? first.length - 2 : first.length - 1), [swapping, setSwapping] = useState(state === 'swap'), [held, setHeld] = useState<PieceId | null>(state === 'swap' ? 'week' : null), [fork, setFork] = useState(state === 'phones' ? 0 : -1);
  const app = useApp(first[first.length - 1].arr), last = steps.length - 1, seen = fork >= 0 ? forks[fork] : steps[Math.min(spot, last)], live = open ? seen.arr : app.arr;
  const push = (arr: Arrangement, text: string, touched: readonly PieceId[]) => { const next = [...steps, { when: 'Just now', text, arr, touched }]; setSteps(next); setSpot(next.length - 1); app.set(arr, text); };
  const look = (n: number) => { const to = Math.max(0, Math.min(last, n)); setSpot(to); const id = steps[to].touched[0]; if (id) reveal(pieceKey('today', id)); };
  const press = (id: PieceId) => { if (!held) { setHeld(id); return; } if (held !== id) { push(swap(app.arr, 'today', held, id), `${pieces[held].name} and ${pieces[id].name} swapped`, [held, id]); setSwapping(false); setOpen(true); reveal(pieceKey('today', id)); } setHeld(null); };
  const use = () => { if (fork >= 0) { push(forks[fork].arr, `${forks[fork].when}: ${forks[fork].text}`, forks[fork].touched); setFork(-1); } else push(seen.arr, `Went back to ${seen.when}`, []); setOpen(false); };

  const track = width - gutter * 2 - 24, gapX = steps.length > 1 ? Math.min(84, (track - 46) / (steps.length - 1)) : 0;
  const line = (
    <View style={[s.line, { width: gapX * (steps.length - 1) + 46 }]} accessibilityRole="adjustable" accessibilityLabel={`Step ${spot + 1} of ${steps.length}`}>
      <View style={[s.rail, { backgroundColor: skin.tint2, width: gapX * (steps.length - 1) }]} /><View style={[s.rail, { backgroundColor: skin.accent, width: gapX * spot }]} />
      {steps.map((x, i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Step ${i + 1}: ${x.when}, ${x.text}`} accessibilityState={{ selected: i === spot }} onPress={() => look(i)} style={[s.stop, { left: gapX * i }]}><View style={i === spot ? [s.dotNow, { backgroundColor: skin.accent, borderColor: skin.panel }] : [s.dot, { backgroundColor: i < spot ? skin.accent : skin.tint2 }]} /></Pressable>)}
    </View>
  );
  const panel = swapping ? (
    <Panel><T k="strong" s={18}>{held ? `${pieces[held].name} with which one?` : 'Press the two pieces to swap.'}</T><T s={16} c="soft">Each swap is a step you can go back from.</T><Btn quiet small label="Done" onPress={() => { setSwapping(false); setHeld(null); }} /></Panel>
  ) : open && fork >= 0 ? (
    <Panel>
      <T k="title" s={21}>Both phones changed Today.</T>
      {forks.map((f, i) => <Pressable key={f.when} accessibilityRole="radio" accessibilityState={{ checked: fork === i }} accessibilityLabel={`${f.when}: ${f.text}`} onPress={() => { setFork(i); if (f.touched[0]) reveal(pieceKey('today', f.touched[0])); }} style={({ pressed }) => [s.fork, { backgroundColor: fork === i ? skin.mark : skin.tint }, pressed && st.pressed]}><View style={[s.pip, { borderColor: skin.accent, backgroundColor: fork === i ? skin.accent : 'transparent' }]} /><View style={st.fill}><T k="strong">{f.when}</T><T s={16} c="soft">{f.text}</T></View></Pressable>)}
      <Btn label={fork === 0 ? 'Use both' : `Use ${fork === 1 ? 'this phone’s' : 'the other phone’s'}`} onPress={use} testID="cap-use" />
      <T s={16} c="soft">The others stay on your line of changes.</T>
    </Panel>
  ) : null;
  const strip = open && fork < 0 && !swapping ? (
    <View style={[s.under, { paddingHorizontal: gutter - 8, backgroundColor: leads(live) ? skin.calm : skin.bg }]}><View testID="cap-line" style={[s.strip, { backgroundColor: skin.panel }]}>
      <Row><View style={st.fill} accessibilityLiveRegion="polite"><T k="title" s={21} most={1.15}>{seen.text}</T><T s={16} c="soft" most={1.15}>{spot === last ? `${seen.when} · showing now` : seen.when}</T></View><Round icon="x" label="Close" onPress={() => { setOpen(false); setSpot(last); }} /></Row>
      {steps.length > 1 ? <>{line}<Row wrap={roomy} gap={8}><Btn small quiet label="Earlier" disabled={spot === 0} onPress={() => look(spot - 1)} testID="cap-earlier" /><Btn small quiet label="Later" disabled={spot === last} onPress={() => look(spot + 1)} testID="cap-later" /><View style={st.fill}>{spot === last ? <Btn small quiet label="Swap two" onPress={() => { setOpen(false); setSwapping(true); }} testID="cap-swap" /> : <Btn small label="Use this one" onPress={use} testID="cap-use" />}</View></Row></>
        : <><T>Nothing has changed yet. When something does, you can step back from here.</T><Btn quiet label="Swap two pieces" onPress={() => { setOpen(false); setSwapping(true); }} /></>}
    </View></View>
  ) : null;
  const newest = steps[last], ringed = open ? seen.touched : held ? [held] : undefined;
  const head = strip ? (roomy ? undefined : strip) : open || swapping ? undefined : <Row style={[s.head, { paddingHorizontal: gutter, backgroundColor: leads(app.arr) ? skin.calm : skin.bg }]} gap={8}><View style={st.fill}><T s={16} k="strong">{empty ? 'Today is how it came' : newest.text}</T><T s={16} c="soft">{empty ? 'No changes yet' : newest.when}</T></View><Btn small quiet label={empty ? 'Change it' : 'Step back'} icon={empty ? undefined : 'rotate-ccw-clock'} onPress={() => { setOpen(true); setSpot(empty ? 0 : Math.max(0, last - 1)); const id = steps[last].touched[0]; if (id) reveal(pieceKey('today', id), 120); }} testID="cap-step" /></Row>;
  const page = useMemo(() => <Pieces screen="today" arr={live} ring={ringed} onPiece={swapping ? press : undefined} />, [live, ringed, swapping, held, app.arr, steps]);
  return <AppFrame app={{ ...app, arr: app.page ? app.arr : live, set: (next, why) => push(next, why ?? 'Changed', []) }} head={app.tab === 'today' ? head : undefined} today={<>{roomy ? strip : null}{page}</>} panel={app.tab === 'today' ? panel : null} start={!panel} />;
}
const s = StyleSheet.create({
  head: { paddingTop: gaps.s4, paddingBottom: gaps.s12 }, under: { paddingBottom: gaps.s10, zIndex: 2 }, strip: { borderRadius: radii.s22, paddingHorizontal: gaps.s12, paddingTop: gaps.s10, paddingBottom: gaps.s12, gap: gaps.s6 }, line: { height: sizes.s46, justifyContent: 'center' }, rail: { position: 'absolute', height: sizes.s3, borderRadius: radii.s2, left: gaps.s23 }, stop: { position: 'absolute', width: sizes.s46, height: sizes.s46, alignItems: 'center', justifyContent: 'center' }, dot: { width: sizes.s12, height: sizes.s12, borderRadius: radii.s6 }, dotNow: { width: sizes.s24, height: sizes.s24, borderRadius: radii.s12, borderWidth: strokes.strong },
  fork: { flexDirection: 'row', alignItems: 'center', gap: gaps.s12, borderRadius: radii.s16, paddingHorizontal: gaps.s14, paddingVertical: gaps.s10, minHeight: sizes.s60 }, pip: { width: sizes.s18, height: sizes.s18, borderRadius: radii.s9, borderWidth: strokes.line },
});
