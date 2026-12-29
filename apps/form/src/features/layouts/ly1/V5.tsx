// 5. Muscle by muscle, sideways. Four small muscles, one page each: close up on the body, what it does, a quick look and a count,
// and the one exercise for it. A fifth page gathers what you added. Added: a page for each small muscle you can open any day.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { compare, Dose, HurtLink, PlaceRow } from './blocks';
import { Bar, Body, Btn, Icon, IconBtn, k_, leanOf, Pick, Press, Rise, SeeLink, sideColor, T, Undo, useCounter, useFlow, useLook } from './kit';
import { againOn, COMMON, COUNTS, countsDone, extraMinutes, findingOf, gapOf, lineOf, lookOf, looksDone, lower, inline, MOVES, MUSCLE_IDS, MUSCLES, other, placeWords, sideWord, SIDES, type CountId, type LookId, type MoveId, type MuscleId, type State } from './model';
import type { Shot } from './person/types';

const PAGE: Record<MuscleId, Readonly<{ look: LookId; count: CountId | null; move: MoveId; shot: Shot; big: Shot }>> = {
  hip: { look: 'hips', count: 'stand', move: 'hipstand', shot: { yaw: Math.PI * 0.74, at: 1.02, zoom: 1.9 }, big: { yaw: Math.PI * 0.8 } },
  calf: { look: 'feet', count: 'heel', move: 'heel', shot: { yaw: Math.PI * 0.86, at: 0.42, zoom: 1.9 }, big: { yaw: Math.PI * 0.8 } },
  blade: { look: 'shoulders', count: null, move: 'yraise', shot: { yaw: Math.PI, at: 1.3, zoom: 1.9 }, big: { yaw: Math.PI * 0.9 } },
  neck: { look: 'head', count: null, move: 'chin', shot: { yaw: 1.1, at: 1.46, zoom: 2.4 }, big: { yaw: 1.3 } },
};
const TAB: Record<MuscleId, string> = { hip: 'Hip', calf: 'Calf', blade: 'Shoulder', neck: 'Neck' };
const seen = (s: State, m: MuscleId) => { const g = PAGE[m]; return s.looks[g.look] !== null && (!g.count || SIDES.every((x) => s.counts[g.count!][x] !== null)); };

export function V5() {
  const f = useFlow(), { s, wide } = f, c = useLook(), strip = useRef<ScrollView | null>(null), [at, setAt] = useState(() => (s.step === 'place' || s.step === 'done' ? 4 : 0));
  const [high, setHigh] = useState<number | undefined>(undefined);
  const go = (i: number) => { setAt(i); strip.current?.scrollTo({ x: i * wide, animated: !f.calm }); };
  // Someone who hasn't added anything yet starts from an empty plan here: each page adds its own exercise.
  const [mine, setMine] = useState<readonly MoveId[]>(() => (s.added || s.step === 'place' ? s.moves : [])), has = (id: MoveId) => mine.includes(id);
  const flip = (id: MoveId) => { const next = has(id) ? mine.filter((m) => m !== id) : [...mine, id]; setMine(next); if (!s.moves.includes(id) && next.includes(id)) f.act({ type: 'add', id }); };
  const page = at < 4 ? MUSCLE_IDS[at] : null;
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.tabs} accessibilityRole="tablist">
        {MUSCLE_IDS.map((m, i) => <Press key={m} accessibilityRole="tab" onPress={() => go(i)} label={`${MUSCLES[m].name}${seen(s, m) ? ', checked' : ''}`} accessibilityState={{ selected: at === i }} testID={`ly1-tab-${m}`} style={p.tab}><View style={k_.row8}><T size={17} w={at === i ? 2 : 1} color={at === i ? c.ink : c.soft} most={1.25}>{TAB[m]}</T>{seen(s, m) ? <Icon name="check" size={14} color={c.main} /> : null}</View><View style={[p.under, { backgroundColor: at === i ? c.main : 'transparent' }]} /></Press>)}
        <Press accessibilityRole="tab" onPress={() => go(4)} label={`My set, ${mine.length} exercises`} accessibilityState={{ selected: at === 4 }} testID="ly1-tab-set" style={p.tab}><View style={[p.badge, { backgroundColor: at === 4 ? c.main : c.tint }]}><T size={16} w={1} num color={at === 4 ? c.onMain : c.ink} most={1.25}>{mine.length}</T></View></Press>
      </View>
      <View style={k_.fill} onLayout={(e) => setHigh(e.nativeEvent.layout.height)}>
        {page ? <View style={[p.stage, { height: f.small ? 172 : 400 }]}><Closeup m={page} /></View> : null}
        <ScrollView ref={strip} horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: at * wide, y: 0 }} contentContainerStyle={{ height: high }} scrollEventThrottle={32} onScroll={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / wide); if (i !== at && i >= 0 && i < 5) setAt(i); }} style={k_.fill} testID="ly1-strip">
          {MUSCLE_IDS.map((m) => <View key={m} style={{ width: wide, height: high }}><View style={{ height: f.small ? 172 : 400 }} pointerEvents="none" /><MusclePage m={m} on={has(PAGE[m].move)} flip={() => flip(PAGE[m].move)} next={() => go(MUSCLE_IDS.indexOf(m) + 1)} /></View>)}
          <View style={{ width: wide, height: high }}><SetPage mine={mine} flip={flip} go={go} /></View>
        </ScrollView>
      </View>
    </View>
  );
}
function Closeup({ m }: { m: MuscleId }) {
  const f = useFlow(), { s } = f, c = useLook(), g = PAGE[m], [show, setShow] = useState<MuscleId | null>(null), [again, setAgain] = useState(0), moving = show === m;
  const short = g.count ? lower(s.counts[g.count]) : null;
  return (
    <>
      <Body style={k_.fill} pose={moving ? g.move : 'stand'} play={moving} again={again} mirror lean={leanOf(s)} lit={[m]} side={moving ? 'both' : short ?? 'both'} shots={[moving ? g.big : g.shot]} label={`${MUSCLES[m].name}, shown on the body`} />
      <Btn small kind="quiet" icon={moving ? 'rotate-ccw' : 'play'} label={moving ? 'Again' : MOVES[g.move].name} onPress={() => { if (moving) setAgain(again + 1); setShow(m); }} testID="ly1-show" style={[p.show, { backgroundColor: c.panel }]} />
      {moving ? <IconBtn icon="x" label="Back to the muscle" onPress={() => setShow(null)} bg={c.panel} style={p.shut} /> : null}
    </>
  );
}
function MusclePage({ m, on, flip, next }: { m: MuscleId; on: boolean; flip: () => void; next: () => void }) {
  const f = useFlow(), { s, act, small } = f, c = useLook(), counter = useCounter(), g = PAGE[m], x = MUSCLES[m], q = lookOf(g.look), pair = g.count ? s.counts[g.count] : null, short = pair ? lower(pair) : null, [why, setWhy] = useState(false);
  const done = seen(s, m), first = g.count ? lower(s.before[g.count]) ?? 'L' : 'L', open = pair ? [first, other(first)].find((side) => pair[side] === null) : undefined;
  return (
    <View style={[k_.fill, p.panel, { backgroundColor: c.panel, paddingBottom: f.bottom }]}><ScrollView contentContainerStyle={p.inner}>
      <View><T size={small ? 24 : 28} w={2}>{x.name}</T><T size={16} color={c.soft}>{x.job}</T></View>
      {s.looks[g.look] === null ? (
        <View style={k_.gap8}><T w={1}>{q.ask}</T><View style={k_.wrap}>{q.options.map(([a, label]) => <Pick key={a} label={label} on={false} onPress={() => act({ type: 'look', id: g.look, answer: a })} testID={`ly1-answer-${a}`} style={p.grow} />)}</View></View>
      ) : <View style={k_.between}><T style={k_.shrink}><T w={1}>{q.name}: </T>{(lineOf(s, g.look) ?? '').toLowerCase()}</T><Btn kind="bare" label="Change" onPress={() => act({ type: 'look', id: g.look, answer: null })} testID="ly1-change-look" /></View>}
      <Undo at={`look-${g.look}`} />
      {g.count && pair && s.looks[g.look] !== null ? (
        <View style={k_.gap12}>
          {SIDES.map((side) => { const live = counter.running?.side === side, n = live ? counter.n : pair[side]; return (
            <View key={side} style={p.row}><T w={1} style={p.side}>{sideWord(side)}</T><View style={k_.fill}><Bar value={n ?? 0} most={g.count === 'stand' ? 36 : 26} color={sideColor(c, side)} height={14} /></View>
              {n !== null ? <T size={24} num style={p.n}>{n}</T> : null}{live ? <Btn small kind="accent" label="Stop" onPress={counter.stop} testID="ly1-stop" /> : n === null ? <Btn small kind={open === side ? 'main' : 'quiet'} label="Start" a11y={`Start ${sideWord(side).toLowerCase()}`} onPress={() => counter.begin(g.count!, side)} testID={`ly1-start-${side}`} /> : <IconBtn icon="rotate-ccw" size={18} label={`Count ${sideWord(side).toLowerCase()} again`} bg="transparent" onPress={() => act({ type: 'count', id: g.count!, side, n: null })} />}</View>
          ); })}
          {done && short ? <T w={1}>{`${gapOf(pair)} ${g.count === 'stand' ? 'seconds' : 'reps'} less on the ${sideWord(short).toLowerCase()}`}</T> : open ? <View style={k_.between}><T size={16} color={c.soft} style={k_.shrink}>{COUNTS[g.count].how}</T><Btn kind="bare" label="Sample" onPress={() => { counter.cancel(); for (const side of SIDES) if (pair[side] === null) act({ type: 'count', id: g.count!, side, n: s.round === 2 ? COUNTS[g.count!].later[side] : COUNTS[g.count!].sample[side] }); }} testID="ly1-fill" /></View> : null}
        </View>
      ) : null}
      {why ? <Rise><T size={16} color={c.soft}>{COMMON}</T></Rise> : null}
      {done ? <View style={k_.row8}><Btn kind={on ? 'quiet' : 'main'} icon={on ? 'check' : 'plus'} label={on ? 'In my set' : `Add ${inline(g.move)}`} onPress={flip} style={k_.fill} testID={`ly1-add-${m}`} /><IconBtn icon="arrow-right" label="Next muscle" onPress={next} style={p.next} testID="ly1-next" /></View> : null}
      <View style={k_.between}><SeeLink style={k_.shrink} />{!why && done ? <Btn kind="bare" label="Is that normal?" onPress={() => setWhy(true)} testID="ly1-why" /> : null}</View>
    </ScrollView></View>
  );
}
function SetPage({ mine, flip, go }: { mine: readonly MoveId[]; flip: (id: MoveId) => void; go: (i: number) => void }) {
  const f = useFlow(), { s, act } = f, c = useLook(), [open, setOpen] = useState<MoveId | null>(null), done = s.added && s.step === 'done', count = looksDone(s) + countsDone(s), full = { ...s, moves: mine }, two = s.round === 2 && s.counts.stand.R !== null;
  const save = () => { s.moves.filter((m) => !mine.includes(m)).forEach((id) => act({ type: 'drop', id })); act({ type: 'commit' }); };
  return (
    <View style={k_.fill}>
      <ScrollView contentContainerStyle={p.set}>
        <T size={28} w={2}>{two ? compare(s).title : done ? 'In your plan' : mine.length ? 'My set' : 'Nothing in your set yet'}</T>
        {done ? <T color={c.soft}>{`${placeWords(s)}, ${extraMinutes(full) ? `+${extraMinutes(full)} min` : 'no extra time'}. Next check ${againOn(s)}.`}</T> : !mine.length ? <><T color={c.soft}>{count ? `${findingOf(s).title}. Its page has one exercise for it.` : 'Check a muscle, then add its exercise from the same page.'}</T><Btn label="Start with the hip" onPress={() => go(0)} testID="ly1-first" /></> : null}
        {mine.map((id) => <View key={id} style={[p.item, { backgroundColor: c.panel }]}><View style={k_.between}><Press onPress={() => setOpen(open === id ? null : id)} label={`${MOVES[id].name}, change`} accessibilityState={{ expanded: open === id }} testID={`ly1-move-${id}`} style={[k_.fill, p.itemName]}><T size={18} w={1}>{MOVES[id].name}</T><T size={16} color={c.soft}>{MOVES[id].cues[0]}</T></Press><IconBtn icon="x" size={18} label={`Take out ${inline(id)}`} bg="transparent" onPress={() => flip(id)} testID={`ly1-drop-${id}`} /></View>{open === id ? <Rise><Dose id={id} /><HurtLink id={id} /></Rise> : null}</View>)}
        {MUSCLE_IDS.some((m) => !mine.includes(PAGE[m].move)) && mine.length ? <View style={k_.wrap}>{MUSCLE_IDS.filter((m) => !mine.includes(PAGE[m].move)).map((m) => <Btn key={m} small kind="quiet" icon="plus" label={MOVES[PAGE[m].move].name} onPress={() => flip(PAGE[m].move)} testID={`ly1-put-${m}`} />)}</View> : null}
        {mine.length && !done ? <><PlaceRow /><Undo at="place" /><Undo at="added" /></> : null}
      </ScrollView>
      {mine.length ? <View style={[p.foot, { paddingBottom: f.bottom }]}>{done ? <View style={k_.row8}><Btn kind="quiet" label="Change" onPress={() => act({ type: 'step', to: 'place' })} style={k_.fill} testID="ly1-change" /><Btn label="Check again" onPress={() => { act({ type: 'recheck' }); go(0); }} style={k_.fill} testID="ly1-recheck" /></View> : <Btn label="Add to my plan" onPress={save} testID="ly1-commit" />}</View> : null}
    </View>
  );
}
const p = StyleSheet.create({
  tabs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 }, tab: { minHeight: 48, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 }, under: { height: 3, borderRadius: 2, alignSelf: 'stretch', marginTop: 4 }, badge: { minWidth: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stage: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2, pointerEvents: 'box-none' }, show: { position: 'absolute', right: 16, bottom: 14 }, shut: { position: 'absolute', right: 16, top: 8 }, panel: { borderTopLeftRadius: 32, borderTopRightRadius: 32, flexGrow: 1 }, inner: { padding: 22, paddingTop: 18, paddingBottom: 8, gap: 14, flexGrow: 1 }, grow: { flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }, side: { minWidth: 44 }, n: { minWidth: 32, textAlign: 'right' }, next: { width: 56, height: 56, borderRadius: 28 }, set: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 20, gap: 12 }, item: { borderRadius: 26, paddingLeft: 18, paddingRight: 8, paddingVertical: 8 }, itemName: { minHeight: 48, justifyContent: 'center' }, foot: { paddingHorizontal: 22, paddingTop: 10 },
});
