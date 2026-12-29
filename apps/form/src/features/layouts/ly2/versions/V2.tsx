// 2. Left page, right page. The screen is an open book with the person on the spine. Everything about your left is on the left
// page and everything about your right on the right, from the first look to how many repeats each side gets.
// Something extra: more repeats on one side, set for each side on its own page.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  count, holds, list, laterOf, LATER, minutesOf, MOVES, moveOf, movesOf, PLACES, placeOf, stanceOf, TODAY, WHY, wordsOf, EVEN_NOTE, type Answer, type MoveId, type PartId,
} from '../model';
import { Person } from '../person/Person';
import type { Points } from '../person/types';
import { Arrive, H, Main, Press, Quiet, SeeLink, T, Undo, useRoom } from '../ui';

const ROWS: readonly Readonly<{ part: PartId; name: string; left: string; right: string }>[] = [
  { part: 'shoulders', name: 'Shoulder', left: 'higher', right: 'higher' }, { part: 'hips', name: 'Hip', left: 'higher', right: 'higher' },
  { part: 'balance', name: 'Leg', left: 'steadier', right: 'steadier' }, { part: 'feet', name: 'Foot', left: 'more weight', right: 'more weight' },
];

/** The two pages and the fold between them. */
function Pages({ children, plain }: { children: ReactNode; plain?: boolean }) {
  const { skin } = useRoom(), bare = skin.id === 'white';
  return (
    <View style={b.fill}>
      <View style={[StyleSheet.absoluteFill, b.row]} pointerEvents="none"><View style={{ flex: 1, backgroundColor: skin.page }} /><View style={{ flex: 1, backgroundColor: plain || bare ? skin.page : skin.page2 }} /></View>
      {children}
    </View>
  );
}

/** At larger text the page scrolls and the buttons stay where they are. */
function Roll({ on, children }: { on: boolean; children: ReactNode }) {
  return on ? <ScrollView style={b.fill}>{children}</ScrollView> : <>{children}</>;
}

export function V2() {
  const { state, act, skin, calm, small, top, bottom, scale, tall } = useRoom(), { step, answers } = state, bare = skin.id === 'white', large = scale > 1.35;
  const [points, setPoints] = useState<Points | null>(null), [side, setSide] = useState(false), [each, setEach] = useState<Partial<Record<MoveId, readonly [number, number]>>>({});
  const chosen = movesOf(state), at = Math.min(state.at, Math.max(0, chosen.length - 1)), base = { paddingBottom: bottom + (small ? 10 : 20) };
  const heading = (words: string, more?: string) => (
    <View style={{ paddingTop: top + (small ? 14 : 26), paddingHorizontal: 24, gap: 4 }}><Arrive id={words}><H center k={bare ? 'italic' : 'title'} size={bare ? (small ? 32 : 40) : small ? 27 : 31}>{words}</H>{more ? <T center k="body" color={skin.soft} style={{ marginTop: 6 }}>{more}</T> : null}</Arrive></View>
  );

  if (step === 'check' || step === 'start') {
    const mark = (part: PartId, a: Answer) => act({ type: 'answer', part, answer: answers[part] === a ? 'even' : a, change: true });
    const y = (part: PartId): number => { if (!points) return 0; const m = (a: readonly [number, number], c: readonly [number, number]) => (a[1] + c[1]) / 2; return part === 'shoulders' ? m(points.shoulderL, points.shoulderR) : part === 'hips' ? m(points.hipL, points.hipR) : part === 'balance' ? m(points.kneeL, points.kneeR) : m(points.footL, points.footR); };
    const done = () => { for (const r of ROWS) if (!answers[r.part]) act({ type: 'answer', part: r.part, answer: 'even' }); if (!answers.head) { setSide(true); return; } act({ type: 'go', step: 'noticed' }); };
    const line = (r: (typeof ROWS)[number], s: 'left' | 'right') => {
      const on = answers[r.part] === s, words = s === 'left' ? r.left : r.right;
      return (
        <Press key={`${r.part}-${s}`} role="checkbox" on={on} label={`Your ${s} ${r.name.toLowerCase()}: ${words}`} testID={`ly2-${r.part}-${s}`} onPress={() => mark(r.part, s)}
          style={[b.line, large ? b.lineLarge : { position: 'absolute', top: Math.max(4, y(r.part) - 30) }, s === 'left' ? { left: 14, alignItems: 'flex-start' } : { right: 14, alignItems: 'flex-end' }]}>
          <T k="small" color={on ? skin.link : skin.soft} most={1.6}>{r.name}</T>
          <View style={[b.tag, on && !bare && { backgroundColor: skin.deep }, (!on || bare) && b.bare, bare && [b.stroke, { borderRadius: 0, borderBottomColor: on ? skin.deep : 'transparent' }]]}><T k="lead" size={bare ? 23 : 19} most={1.4} color={on ? (bare ? skin.link : skin.onDeep) : skin.ink}>{words}</T></View>
        </Press>
      );
    };
    const head = answers.head, stance = stanceOf(answers);
    return (
      <Pages>
        {heading(side ? 'Now from the side' : step === 'start' && !bare ? 'How do you stand?' : 'Your left, your right', side ? 'Stand against a wall. Is your head on it?' : 'Look in a mirror. Touch what is true, and leave the rest.')}
        <View style={b.fill}>
          {large ? null : <Person look={skin.look} calm={calm} label={side ? 'A person seen from the side' : 'A person seen in a mirror'} stance={side ? { head: head ? stance.head : 0.5 } : { ...stance, head: 0 }} turn={side ? 90 : 0} guides={side ? ['plumb'] : answers.shoulders && answers.shoulders !== 'even' ? ['shoulders'] : answers.hips && answers.hips !== 'even' ? ['hips'] : []} onPoints={setPoints} top={small ? 6 : 18} bottom={4} style={StyleSheet.absoluteFill} />}
          {side ? (
            <View style={[b.fill, b.row, { paddingTop: large ? 20 : small ? 116 : 190, justifyContent: 'space-between', paddingHorizontal: 14 }]}>
              <View style={b.sideCol}>{([['over', 'It rests there easily']] as const).map(([id, words]) => <SideAnswer key={id} on={head === id} words={words} onPress={() => act({ type: 'answer', part: 'head', answer: id })} id={id} />)}</View>
              <View style={[b.sideCol, b.right]}>{([['front', 'Only if I try'], ['far', 'Not quite']] as const).map(([id, words]) => <SideAnswer key={id} right on={head === id} words={words} onPress={() => act({ type: 'answer', part: 'head', answer: id })} id={id} />)}</View>
            </View>
          ) : large ? <ScrollView contentContainerStyle={{ gap: 18, padding: 14 }}>{ROWS.map((r) => <View key={r.part} style={b.pair}>{line(r, 'left')}{line(r, 'right')}</View>)}</ScrollView>
            : points ? ROWS.flatMap((r) => [line(r, 'left'), line(r, 'right')]) : null}
        </View>
        <View style={[b.base, base]}>
          {side ? <View style={[b.row, b.between]}><Quiet label="Front again" onPress={() => setSide(false)} testID="ly2-back" /><Main label="Turn the page" disabled={!head} onPress={() => act({ type: 'go', step: 'noticed' })} style={b.wide} /></View>
            : <Main label={head ? 'Turn the page' : 'Turn to the side'} onPress={done} testID="ly2-begin" />}
        </View>
      </Pages>
    );
  }
  if (step === 'noticed') {
    const says = (s: 'left' | 'right') => ROWS.filter((r) => answers[r.part] === s), nothing = 'Nothing stood out on this side.';
    const page = (s: 'left' | 'right') => (
      <View style={[b.half, s === 'right' && b.halfRight]}>
        <T k="italic" color={skin.link} size={24}>On your {s}</T>
        {says(s).length ? says(s).map((r) => <Press key={r.part} onPress={() => act({ type: 'go', step: 'check' })} label={`${r.name} ${s === 'left' ? r.left : r.right}. Change`} style={b.said}><T k="lead" most={1.7}>{r.part === 'feet' ? 'Carries more of your weight.' : r.part === 'balance' ? 'The steadier leg to stand on.' : `The ${r.name.toLowerCase()} sits a little higher.`}</T></Press>) : <T k="lead" most={1.7} color={skin.soft}>{nothing}</T>}
      </View>
    );
    return (
      <Pages>
        <ScrollView style={b.fill}>
          {heading('What you noticed', wordsOf('head', answers.head).said)}
          <View style={[b.row, { marginTop: small ? 18 : 34, flexDirection: scale > 1.6 ? 'column' : 'row' }]}>{page('left')}{page('right')}</View>
          <Undo where="*" style={{ paddingHorizontal: 24 }} />
          <View style={[b.why, { backgroundColor: skin.lift, borderRadius: 22, marginTop: small ? 20 : 36 }]}><T k="read" size={18}>{EVEN_NOTE} {WHY}</T><SeeLink /></View>
        </ScrollView>
        <View style={[b.base, b.row, b.between, base]}><Quiet label="Back" onPress={() => { setSide(false); act({ type: 'go', step: 'check' }); }} testID="ly2-back" /><Main label="Turn the page" onPress={() => act({ type: 'go', step: 'practice' })} style={b.wide} /></View>
      </Pages>
    );
  }
  if (step === 'practice' && chosen.length) {
    const m = moveOf(chosen[at]), both = !m.sided, start: readonly [number, number] = both ? [m.id === 'head' ? 6 : 8, m.id === 'head' ? 6 : 8] : [holds(state, 'left'), holds(state, 'right')], now = each[m.id] ?? start, spare = MOVES.filter((x) => !chosen.includes(x.id));
    const set = (i: 0 | 1, by: number) => setEach({ ...each, [m.id]: now.map((n, k) => (both || k === i ? Math.min(12, Math.max(1, n + by)) : n)) as unknown as readonly [number, number] });
    const page = (i: 0 | 1) => (
      <View style={[b.count, i ? b.countRight : null]}>
        <T k="italic" color={skin.link} size={19} most={1.3}>{both ? 'Together' : i ? 'Right' : 'Left'}</T>
        <T k="huge" size={bare ? (small ? 66 : 92) : small ? 50 : 62} most={1.15}>{now[i]}</T>
        <T k="small" color={skin.soft} most={1.4}>{both ? (now[i] === 1 ? 'repeat' : 'repeats') : now[i] === 1 ? 'hold' : 'holds'}</T>
        <View style={b.steps}>
          <Press onPress={() => set(i, 1)} label={both ? 'One more' : `One more on the ${i ? 'right' : 'left'}`} testID={`ly2-more-${i ? 'right' : 'left'}`} style={[b.step, bare ? null : { backgroundColor: skin.lift, borderRadius: 24 }]}><T k="head" most={1.2} center>+</T></Press>
          <Press onPress={() => set(i, -1)} label={both ? 'One fewer' : `One fewer on the ${i ? 'right' : 'left'}`} testID={`ly2-fewer-${i ? 'right' : 'left'}`} style={[b.step, bare ? null : { backgroundColor: skin.lift, borderRadius: 24 }]}><T k="head" most={1.2} center>−</T></Press>
        </View>
      </View>
    );
    // An exercise both sides do together has one count, so the right page carries what to feel for.
    const cues = <View style={[b.count, b.cues]}><T k="italic" color={skin.link} size={19} most={1.3}>Feel for</T>{m.cues.map((x) => <T key={x} k="small" most={1.4} style={b.cue}>{x}</T>)}</View>;
    return (
      <Pages>
        <Roll on={large}>
        {heading(m.name)}
        <View style={large ? { height: bare ? 330 : 300 } : [b.fill, { minHeight: 220 }]}>
          <Person look={skin.look} calm={calm} label={`${m.name}. ${m.how}`} pose={m.pose} turn={m.turn} crop={m.crop} marks={m.marks} reps={2} ask={state.asks} flip={m.sided && now[1] > now[0]} style={StyleSheet.absoluteFill} top={6} bottom={4} />
          <View style={[StyleSheet.absoluteFill, b.row, b.between, { alignItems: 'center' }]} pointerEvents="box-none">{page(0)}{both ? cues : page(1)}</View>
        </View>
        <View style={{ paddingHorizontal: 26, gap: 6 }}><T k="body" center most={small ? 1.5 : 1.7}>{m.how}</T><Undo where="*" style={p2.center} />
          <View style={[b.row, b.between, b.wraps]}><Quiet label="Leave it out" onPress={() => act({ type: 'drop', move: m.id })} testID="ly2-drop" />{spare.length && chosen.length < 3 ? <Quiet label={`Add ${spare[0].name.toLowerCase()}`} onPress={() => act({ type: 'add', move: spare[0].id })} testID="ly2-add" /> : <Quiet label="Show me again" onPress={() => act({ type: 'ask' })} testID="ly2-again" />}</View>
        </View>
        </Roll>
        <View style={[b.base, b.row, b.between, base]}><Quiet label="Back" onPress={() => act(at ? { type: 'go', step: 'practice', at: at - 1 } : { type: 'go', step: 'noticed' })} testID="ly2-back" /><Main label={at < chosen.length - 1 ? `Next, ${moveOf(chosen[at + 1]).name.toLowerCase()}` : 'Turn the page'} onPress={() => act(at < chosen.length - 1 ? { type: 'go', step: 'practice', at: at + 1 } : { type: 'go', step: 'plan' })} style={b.wide} /></View>
      </Pages>
    );
  }
  if (step === 'practice') return <Pages plain>{heading('Nothing chosen', 'You left every exercise out. Would you like one back?')}<View style={[b.fill, { padding: 26 }]}><Undo where="*" />{MOVES.map((m) => <Quiet key={m.id} label={m.name} onPress={() => act({ type: 'add', move: m.id })} />)}</View></Pages>;
  if (step === 'plan') {
    const pick = (key: string, on: boolean, head: string, more: string, onPress: () => void) => <Pick key={key} id={key} on={on} head={head} more={more} onPress={onPress} />;
    return (
      <Pages>
        <ScrollView style={b.fill}>
          {heading('Two things to settle', `${count(chosen.length, 'exercise')}, about ${minutesOf(state)} minutes.`)}
          <View style={[b.row, { marginTop: small ? 20 : 44, flexDirection: scale > 1.6 ? 'column' : 'row' }]}>
            <View style={b.half}><T k="italic" color={skin.link} size={24}>When to practice</T><View style={b.picks}>{PLACES.map((x) => pick(x.id, state.place === x.id, x.name, x.when, () => act({ type: 'place', place: x.id })))}</View></View>
            <View style={[b.half, b.halfRight]}><T k="italic" color={skin.link} size={24}>When to look again</T><View style={b.picks}>{LATER.map((x) => pick(String(x.weeks), state.weeks === x.weeks, x.name, x.date.split(', ')[1], () => act({ type: 'weeks', weeks: x.weeks })))}</View></View>
          </View>
        </ScrollView>
        <View style={[b.base, b.row, b.between, base]}><Quiet label="Back" onPress={() => act({ type: 'go', step: 'practice' })} testID="ly2-back" /><Main label="Keep this" disabled={!state.place} onPress={() => act({ type: 'go', step: 'saved' })} style={b.wide} /></View>
      </Pages>
    );
  }
  // Kept: one page, nothing left to decide.
  return (
    <Pages plain>
      <ScrollView style={[b.fill, { marginTop: top + 8 }]} contentContainerStyle={{ flexGrow: 1 }}>
      <Person look={skin.look} calm={calm} label="A person standing at ease" turn={-20} marks={chosen.flatMap((id) => moveOf(id).marks)} style={{ height: tall * (large ? 0.3 : small ? 0.38 : 0.44) }} top={24} />
      <Arrive id="kept" style={b.kept}>
        <H center k={bare ? 'italic' : 'title'} size={bare ? 38 : 31}>It is in your plan</H>
        <T k="lead" center>{list(chosen.map((id, i) => (i ? moveOf(id).name.toLowerCase() : moveOf(id).name)))}, {placeOf(state.place ?? 'warmup').said.replace('my ', 'your ')}. We look again on {laterOf(state.weeks).date}.</T>
        <SeeLink center />
      </Arrive>
      </ScrollView>
      <View style={[b.base, b.row, b.between, base]}><Quiet label="Change it" onPress={() => act({ type: 'go', step: 'plan' })} testID="ly2-back" /><Main label="Close the book" onPress={() => act({ type: 'again' })} style={b.wide} testID="ly2-close" /></View>
    </Pages>
  );
}
/** How a choice shows: a filled shape, or in the words-only dress just a stroke of the accent. */
function useMark(on: boolean) { const { skin } = useRoom(), bare = skin.id === 'white'; return { box: bare ? [b.stroke, { borderBottomColor: on ? skin.deep : 'transparent', borderRadius: 0 }] : on ? { backgroundColor: skin.deep } : null, ink: on ? (bare ? skin.link : skin.onDeep) : skin.ink, soft: on && !bare ? skin.onDeep : skin.soft }; }
function Pick({ id, on, head, more, onPress }: { id: string; on: boolean; head: string; more: string; onPress: () => void }) {
  const m = useMark(on);
  return <Press role="radio" on={on} onPress={onPress} label={`${head}, ${more}`} testID={`ly2-place-${id}`} style={[b.pick, m.box]}><T k="lead" most={1.5} color={m.ink}>{head}</T><T k="small" most={1.6} color={m.soft}>{more}</T></Press>;
}
function SideAnswer({ on, words, onPress, right, id }: { on: boolean; words: string; onPress: () => void; right?: boolean; id: string }) {
  const m = useMark(on);
  return <Press role="radio" on={on} onPress={onPress} label={words} testID={`ly2-head-${id}`} style={[b.tag, b.sideAnswer, m.box, right && b.right]}><T k="lead" most={1.4} color={m.ink} style={right ? { textAlign: 'right' } : null}>{words}</T></Press>;
}
export const BOOK_TODAY = TODAY;
const p2 = StyleSheet.create({ center: { alignSelf: 'center' } });
const b = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row' }, wraps: { flexWrap: 'wrap', rowGap: 0 }, between: { justifyContent: 'space-between', alignItems: 'center', gap: 18 }, base: { paddingHorizontal: 22, paddingTop: 10 }, wide: { flex: 1 }, right: { alignItems: 'flex-end' },
  line: { minHeight: 60, width: '34%', justifyContent: 'center' }, lineLarge: { width: '48%' }, pair: { flexDirection: 'row', justifyContent: 'space-between' }, stroke: { borderBottomWidth: 3 }, spine: { position: 'absolute', left: '50%', top: '18%', bottom: '18%', width: 1 }, tag: { paddingVertical: 5, paddingHorizontal: 13, borderRadius: 18 }, bare: { paddingHorizontal: 0 },
  sideCol: { width: '33%', gap: 12 }, sideAnswer: { minHeight: 56, paddingHorizontal: 12, marginHorizontal: -4 },
  half: { flex: 1, paddingLeft: 22, paddingRight: 14, gap: 12 }, halfRight: { paddingLeft: 18, paddingRight: 18 }, said: { minHeight: 48 }, why: { marginHorizontal: 16, padding: 20, gap: 4, marginBottom: 16 },
  count: { width: 92, alignItems: 'center', gap: 2 }, countRight: {}, cues: { alignItems: 'flex-end', gap: 14, width: 96, marginRight: 14 }, cue: { textAlign: 'right' }, steps: { gap: 10, marginTop: 8 }, step: { width: 52, height: 48, alignItems: 'center' }, picks: { gap: 8, marginHorizontal: -12 }, pick: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 12, minHeight: 72, gap: 2 },
  kept: { paddingHorizontal: 30, paddingVertical: 24, gap: 16, flexGrow: 1, justifyContent: 'center' },
});
