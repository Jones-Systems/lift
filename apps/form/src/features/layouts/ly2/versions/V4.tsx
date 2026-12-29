// 4. Head to feet. A full-height person and five lines, each at the height of the part it describes. The same five lines hold what
// you noticed, what to practice and what has changed; a line opens where it stands while the person turns and comes closer.
// Something extra: then and now, last month's answers and today's on the same body.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  answered, BEFORE, BEFORE_DATE, doseOf, EVEN_NOTE, extraSide, LATER, laterOf, minutesOf, MOVES, moveOf, movesOf, partOf, PARTS, PLACES, placeOf, stanceOf, TODAY, TOP_DOWN, WHY, wordsOf, type MoveId, type PartId,
} from '../model';
import { Person } from '../person/Person';
import type { Points } from '../person/types';
import { Arrive, H, Main, Press, Quiet, SeeLink, T, Undo, useRoom } from '../ui';

type Tab = 'notice' | 'practice' | 'again';
const TABS: readonly (readonly [Tab, string])[] = [['notice', 'Notice'], ['practice', 'Practice'], ['again', 'Look again']];
const MOVE_AT: Record<PartId, MoveId | null> = { head: 'head', shoulders: 'blades', hips: 'hip', balance: null, feet: 'heels' };

export function V4() {
  const { state, act, skin, calm, small, top, bottom, scale } = useRoom(), { answers } = state, mint = skin.id === 'mint', large = scale > 1.35;
  const [tab, setTab] = useState<Tab>(state.step === 'practice' || state.step === 'plan' ? 'practice' : state.step === 'saved' || state.step === 'later' ? 'again' : 'notice');
  const [open, setOpen] = useState<PartId | 'plan' | 'why' | 'next' | null>(state.step === 'check' ? (state.at ? 'feet' : 'head') : state.step === 'plan' ? 'plan' : null), [points, setPoints] = useState<Points | null>(null), [then, setThen] = useState(false);
  const chosen = movesOf(state), all = answered(state) === PARTS.length, part = open && open !== 'plan' && open !== 'why' && open !== 'next' ? partOf(open) : null, again = laterOf(state.weeks).date.split(', ')[1];
  const go = (t: Tab) => { setTab(t); setOpen(null); setThen(false); act({ type: 'go', step: t }); };
  const y = (id: PartId): number => { if (!points) return 0; const m = (a: readonly [number, number], b: readonly [number, number]) => (a[1] + b[1]) / 2; return id === 'head' ? points.head[1] : id === 'shoulders' ? m(points.shoulderL, points.shoulderR) : id === 'hips' ? m(points.hipL, points.hipR) : id === 'balance' ? m(points.kneeL, points.kneeR) : m(points.footL, points.footR); };
  // Lines keep a finger's width between them even where the body is short of room.
  const ys = TOP_DOWN.reduce<number[]>((list, id) => { const want = y(id) - 30; return [...list, list.length ? Math.max(want, list[list.length - 1] + 64) : Math.max(0, want)]; }, []);
  const move = part && tab === 'practice' ? MOVE_AT[part.id] : null, m = move ? moveOf(move) : null;
  const stance = stanceOf(then ? BEFORE : answers), side = part?.view === 'side' || (tab === 'again' && part?.id === 'head');
  const next = () => { const i = TOP_DOWN.findIndex((id) => id !== open && !answers[id]); setOpen(i < 0 ? null : TOP_DOWN[i]); };

  const row = (id: PartId, i: number) => {
    const p = partOf(id), a = answers[id], mv = MOVE_AT[id], on = mv && chosen.includes(mv);
    if (tab === 'practice' && !mv) return null;
    const head = tab === 'practice' ? moveOf(mv!).name : tab === 'again' ? wordsOf(id, then ? BEFORE[id] : a ?? BEFORE[id]).short : a ? wordsOf(id, a).short : 'Take a look';
    const changed = tab === 'again' && a && a !== BEFORE[id];
    const over = tab === 'practice' ? (on ? moveOf(mv!).short : 'Not in your set') : changed ? `${p.name}, ${then ? 'then' : 'changed'}` : p.name;
    // A line that just changed has the way back on the line itself.
    const said = state.undo && (state.undo.where === id || state.undo.where === mv) ? state.undo.said : null;
    return (
      <View key={id} style={large ? null : { position: 'absolute', left: 0, right: 0, top: ys[i] }}>
      <Press onPress={() => setOpen(id)} label={`${p.name}. ${head}`} testID={`ly2-line-${id}`} style={h.row}>
        <T k="small" most={1.5} color={skin.soft}>{over}</T>
        <T k={mint ? 'italic' : 'lead'} size={small ? (mint ? 23 : 21) : mint ? 26 : 23} most={1.4} color={(tab === 'practice' ? on : a || tab === 'again') ? (changed ? skin.link : skin.ink) : skin.link}>{head}</T>
      </Press>
      {said ? <Quiet label="Undo" a11y={`${said}. Undo`} onPress={() => act({ type: 'undo' })} testID="ly2-undo" style={h.undo} /> : null}
      </View>
    );
  };

  // At larger text the words need the whole width: the person steps aside unless a part is open and the phone has room for both.
  const wide = large && (small || !part);
  return (
    <View style={h.fill}>
      <View style={[h.head, { paddingTop: top + (small ? 12 : 26) }]}>
        <H k="title" size={mint ? (small ? 32 : 40) : small ? 27 : 31}>{tab === 'notice' ? 'Head to feet' : tab === 'practice' ? 'Small exercises' : 'Then and now'}</H>
        {open && wide ? null : <T k="small" color={skin.soft}>{tab === 'notice' ? (all ? 'Tap a line to change it' : `${TODAY}. About three minutes`) : tab === 'practice' ? (!chosen.length ? 'None chosen yet' : state.place ? `In your plan, ${placeOf(state.place).when[0].toLowerCase()}${placeOf(state.place).when.slice(1)}` : `${chosen.length} chosen, about ${minutesOf(state)} minutes`) : `${BEFORE_DATE} and today`}</T>}
      </View>
      <View style={h.body}>
        {wide ? null : <Person look={skin.look} calm={calm} style={[h.person, mint && h.tallPerson, open && open !== 'why' ? h.personOpen : null]} onPoints={open ? undefined : setPoints}
          label={m ? m.how : part ? part.ask : 'A person standing, seen as in a mirror'} pose={m ? m.pose : part?.id === 'balance' && tab === 'notice' && (answers.balance === 'left' || answers.balance === 'right') ? 'hip' : 'stand'} reps={m && !mint ? 2 : 0} echo={mint && !!m} ask={state.asks}
          flip={part?.id === 'balance' ? answers.balance === 'right' : m?.sided ? extraSide(state) === 'right' : false} turn={m ? m.turn : side ? 90 : 0} crop={m ? (m.crop === 'full' ? 'full' : m.crop) : part ? (part.crop === 'full' ? 'full' : part.crop) : 'full'}
          stance={side ? { head: then ? stance.head : answers.head ? stance.head : 0.55 } : m ? {} : { ...stance, head: 0 }} marks={tab === 'practice' ? (m ? m.marks : chosen.flatMap((id) => moveOf(id).marks)) : undefined}
          guides={part && !m ? (side ? ['plumb'] : part.guide === 'plumb' ? [] : [part.guide]) : tab === 'again' ? ['shoulders'] : []} />}
        {open ? <ScrollView style={h.panel} contentContainerStyle={[h.panelIn, wide && { paddingLeft: 24, justifyContent: 'flex-start' }]}><Arrive id={`${tab}-${open}`} style={{ gap: 10 }}>{panel()}</Arrive></ScrollView>
          : <ScrollView style={h.lines} contentContainerStyle={large ? { gap: 14, paddingLeft: 24, paddingTop: 10 } : { flex: 1 }}>{large || points ? TOP_DOWN.map(row) : null}</ScrollView>}
      </View>
      <View style={[h.base, { paddingBottom: bottom + (small ? 8 : 14) }]}>
        {open ? null : <><Undo where="place" />{tab === 'notice' ? (all ? <View style={h.two}><Quiet label="Why it matters" onPress={() => setOpen('why')} testID="ly2-why" /><Main label="What to practice" onPress={() => go('practice')} style={h.fill} /></View> : <Main label={answered(state) ? 'Carry on' : 'Begin at the top'} onPress={next} testID="ly2-begin" />)
          : tab === 'practice' ? (state.place ? <View style={h.two}><Quiet label="Change when" onPress={() => setOpen('plan')} testID="ly2-when" /><Main label="Then and now" onPress={() => go('again')} style={h.fill} /></View> : <Main label="Put them in my plan" disabled={!chosen.length} onPress={() => setOpen('plan')} />)
          : <><Quiet center label={`We look again on ${again}`} a11y={`We look again on ${again}. Change`} onPress={() => setOpen('next')} testID="ly2-next-look" /><View style={h.two}>{([[true, BEFORE_DATE], [false, 'Today']] as const).map(([v, name]) => <Press key={name} role="radio" on={then === v} onPress={() => setThen(v)} label={name} testID={v ? 'ly2-then' : 'ly2-now'} style={[h.when, { backgroundColor: then === v ? skin.deep : skin.page2 }]}><T k="label" center most={1.4} color={then === v ? skin.onDeep : skin.ink}>{name}</T></Press>)}</View></>}</>}
        <View style={h.tabs} accessibilityRole="tablist">{TABS.map(([id, name]) => <Press key={id} role="tab" on={tab === id} onPress={() => go(id)} label={name} testID={`ly2-tab-${id}`} style={h.tab}><T k={tab === id ? 'label' : 'body'} size={17} most={1.35} center color={tab === id ? skin.ink : skin.soft}>{name}</T><View style={[h.mark, { backgroundColor: tab === id ? skin.deep : 'transparent' }]} /></Press>)}</View>
      </View>
    </View>
  );

  function panel(): ReactNode {
    const back = <Quiet label={tab === 'practice' ? 'All four' : 'All five'} onPress={() => setOpen(null)} testID="ly2-back" a11y="Back to all the lines" />;
    if (open === 'why') return <><T k="read">{EVEN_NOTE} {WHY}</T><SeeLink />{back}</>;
    if (open === 'plan') return <><T k="head">When suits you?</T>{PLACES.map((x) => <Option key={x.id} id={x.id} on={state.place === x.id} label={x.name} more={x.when} onPress={() => { act({ type: 'place', place: x.id }); setOpen(null); }} />)}<Quiet label="Not yet" onPress={() => setOpen(null)} testID="ly2-back" /></>;
    if (open === 'next') return <><T k="head">When shall we look again?</T>{LATER.map((x) => <Option key={x.weeks} id={String(x.weeks)} on={state.weeks === x.weeks} label={x.date.split(', ')[1]} more={x.name} onPress={() => { act({ type: 'weeks', weeks: x.weeks }); setOpen(null); }} />)}{back}</>;
    if (!part) return null;
    if (m) {
      const on = chosen.includes(m.id);
      return <><T k="head">{m.name}</T><T k="body">{m.how}</T><T k="small" color={skin.soft}>{doseOf(state, m.id)}. It wakes {m.wakes}.</T>
        <Main label={on ? 'Keep it' : 'Add this one'} onPress={() => { if (!on) act({ type: 'add', move: m.id }); setOpen(null); }} testID="ly2-toggle" />{on ? <Quiet label="Leave it out" onPress={() => { act({ type: 'drop', move: m.id }); setOpen(null); }} testID="ly2-drop" /> : null}<Quiet label="Show me again" onPress={() => act({ type: 'ask' })} testID="ly2-again" />{back}</>;
    }
    if (tab === 'again') return <><T k="small" color={skin.soft}>{BEFORE_DATE}</T><T k="lead">{wordsOf(part.id, BEFORE[part.id]).said}</T><T k="small" color={skin.soft} style={{ marginTop: 8 }}>Today</T><T k="lead">{answers[part.id] ? wordsOf(part.id, answers[part.id]).said : 'Not looked at yet.'}</T>{back}</>;
    const a = answers[part.id];
    return <><T k="small" color={skin.soft}>{part.how}</T><T k="head">{part.ask}</T>{part.answers.map((x) => <Option key={x.id} id={x.id} on={a === x.id} label={x.label} onPress={() => { act({ type: 'answer', part: part.id, answer: x.id, change: !!a }); if (a) setOpen(null); else if (calm) next(); else setTimeout(next, 700); }} />)}
      <Quiet label="Hard to tell" onPress={() => { act({ type: 'answer', part: part.id, answer: 'unsure' }); next(); }} testID="ly2-unsure" />{back}</>;
  }
}
export const NEXT_LOOK = laterOf;
function Option({ id, label, more, on, onPress }: { id: string; label: string; more?: string; on: boolean; onPress: () => void }) {
  const { skin } = useRoom();
  return <Press role="radio" on={on} onPress={onPress} label={more ? `${label}, ${more}` : label} testID={`ly2-place-${id}`} style={[h.option, { backgroundColor: on ? skin.deep : skin.page2, borderRadius: 24 }]}><T k="label" color={on ? skin.onDeep : skin.ink}>{label}</T>{more ? <T k="small" color={on ? skin.onDeep : skin.soft}>{more}</T> : null}</Press>;
}
const h = StyleSheet.create({
  fill: { flex: 1 }, head: { paddingHorizontal: 24, gap: 2 }, body: { flex: 1, flexDirection: 'row' }, person: { width: '49%' }, tallPerson: { width: '53%', marginLeft: -10 }, personOpen: { width: '42%', marginLeft: 0 }, lines: { flex: 1, marginRight: 14 }, row: { minHeight: 60, justifyContent: 'center' }, undo: { position: 'absolute', right: 0, top: -11, alignItems: 'flex-end' },
  panel: { flex: 1 }, panelIn: { paddingLeft: 10, paddingRight: 20, paddingVertical: 14, flexGrow: 1, justifyContent: 'center' }, base: { paddingHorizontal: 20, paddingTop: 6, gap: 6 }, two: { flexDirection: 'row', gap: 14, alignItems: 'center' }, when: { flex: 1, borderRadius: 999, minHeight: 54, paddingHorizontal: 12 },
  tabs: { flexDirection: 'row', justifyContent: 'space-between' }, tab: { minHeight: 48, flex: 1, alignItems: 'center', gap: 3 }, mark: { height: 3, width: 26, borderRadius: 2 }, option: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 10 },
});
