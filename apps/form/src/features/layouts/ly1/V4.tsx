// 4. One drawing across time. Left and right are two lines from the first check to the next one; today's dot climbs while you
// hold, the sessions appear between now and the next check, and what's under the drawing is about the date you're on.
// Added: fresh eyes, which covers the earlier numbers while you count.
import { useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { compare, Dose, Flags, Hurt, HurtLink, SwapRow } from './blocks';
import { Body, Btn, Icon, IconBtn, k_, leanOf, Levels, Pick, Plumb, Press, Rise, sideColor, T, Undo, useCounter, useFlow, useGlide, useLook } from './kit';
import { againOn, checked, COMMON, COUNT_IDS, COUNTS, countsDone, doseWords, extraMinutes, findingOf, LAST, lineOf, LOOKS, looksDone, lookOf, MOVES, nextCount, nextLook, PLACE_IDS, PLACES, SEE, sideWord, SIDES, WEEKS, type CountId, type LookId, type MoveId, type Pair, type Side } from './model';

const TOP = 52, FOOT = 54, FROM = 44, GAP = 4;
/** The number at one end of a line. It rises from the ground to its value. */
function Spot({ x, y, floor, color, n, side, words = 0, shown, up }: { x: number; y: number; floor: number; color: string; n: number; side: Side; /** How far the words move so the two sides never touch. */ words?: number; shown: boolean; up: boolean }) {
  const c = useLook(), v = useGlide(floor - y, 520);
  return (
    <Animated.View style={[p.spot, { left: x, bottom: Animated.add(v, FOOT) }]}>
      <View style={[p.dot, { backgroundColor: color, borderColor: c.bg }]} />
      {shown ? <View style={[p.words, { top: -17 + words }]}><T size={28} num color={color} most={1.15}>{n}</T><T size={16} color={c.soft} most={1.15}>{sideWord(side).toLowerCase()}</T></View>
        : <View style={[p.label, up ? { bottom: 9 } : { top: 9 }]}><T size={20} num color={color} most={1.15} centre>{n}</T></View>}
    </Animated.View>
  );
}

export function V4() {
  const f = useFlow(), { s, act, big, small, wide } = f, c = useLook(), counter = useCounter();
  const [shown, setShown] = useState<CountId | null>(null), [fresh, setFresh] = useState(true), [edit, setEdit] = useState<LookId | null>(null), [open, setOpen] = useState<MoveId | null>(null), [why, setWhy] = useState(false);
  const look = edit ?? nextLook(s), next = nextCount(s), all = checked(s), finding = findingOf(s), now = counter.running ?? next, two = s.round === 2, q = look ? lookOf(look) : null;
  const counting = !q && !!now, stage = q ? 'look' : now ? 'count' : s.step === 'look' || s.step === 'count' ? 'noticed' : s.step === 'why' ? 'noticed' : s.step, planning = stage === 'moves' || stage === 'place' || stage === 'done';
  const id: CountId = counting ? now!.id : shown ?? finding.count, cover = counting && fresh, most = id === 'stand' ? 38 : 26;

  const high = big ? 236 : small ? 218 : 306, room = high - TOP - FOOT, floor = high - FOOT, week = (wide - FROM - 38) / (two ? 14 : 10), x = (weeks: number) => FROM + weeks * week, today = two ? GAP * 2 : GAP;
  const y = (n: number) => floor - (n / most) * room;
  const past: readonly (readonly [at: number, day: string, pair: Pair])[] = two ? [[0, LAST, COUNTS[id].last], [GAP, 'Dec 29', s.before[id]]] : [[0, LAST, s.before[id]]];
  const live = counter.running, here: Pair = { L: live?.side === 'L' ? counter.n : s.counts[id].L, R: live?.side === 'R' ? counter.n : s.counts[id].R };
  const dates: readonly (readonly [number, Pair])[] = [...(cover ? [] : past.map(([at, , pair]) => [at, pair] as const)), [today, here]];
  const nudge = (side: Side) => {
    const n = here[side]!, o = here[side === 'L' ? 'R' : 'L'], low = Math.min(0, floor - 20 - y(n)), near = o === null ? 0 : Math.max(0, 28 - Math.abs(y(n) - y(o))) / 2;
    return low + (o === null ? 0 : n > o || (n === o && side === 'L') ? -near : near);
  };
  const path = (side: Side) => dates.filter(([, pair]) => pair[side] !== null).map(([at, pair], i) => `${i ? 'L' : 'M'}${x(at)} ${y(pair[side]!)}`).join(' ');
  const days = planning ? Array.from({ length: s.weeks * 7 }, (_, d) => d).filter((d) => s.days.includes((d + 1) % 7)) : [];

  const drawing = (
    <View style={{ height: high }}>
      <View style={[p.today, { left: x(today) - 27, width: 54, height: high - 10, backgroundColor: c.tint }]} />
      <Svg width={wide} height={high} style={k_.over}>
        <Line x1={x(0)} x2={wide - 22} y1={floor} y2={floor} stroke={c.line} strokeWidth={2} strokeLinecap="round" />
        {!live && here.L !== null && here.R !== null ? <Line x1={x(today)} x2={x(today)} y1={y(here.L)} y2={y(here.R)} stroke={c.soft} strokeWidth={1.5} strokeDasharray="3 5" /> : null}
        {SIDES.map((side) => <Path key={side} d={path(side)} stroke={sideColor(c, side)} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
      </Svg>
      {cover ? <Press onPress={() => setFresh(false)} label="Earlier numbers are covered while you count. Show them" testID="ly1-fresh" style={[p.cover, { width: x(today) - 40 }]}><T size={16} color={c.soft} most={1.15}>{big || small ? 'Covered' : 'Covered while you count'}</T><T size={16} w={1} most={1.15}>Show</T></Press> : null}
      {dates.map(([at, pair]) => SIDES.map((side) => pair[side] === null ? null : <Spot key={`${id}${at}${side}`} x={x(at)} y={y(pair[side]!)} floor={floor} n={pair[side]!} side={side} color={sideColor(c, side)} shown={at === today} words={at === today ? nudge(side) : 0} up={side === 'L' ? pair.L! >= (pair.R ?? 0) : pair.R! > (pair.L ?? 0)} />))}
      {days.map((d) => <View key={d} style={[p.tick, { left: x(today + d / 7) - 3, top: floor - 4, backgroundColor: c.main }]} />)}
      {past.map(([at, day]) => <T key={day} size={16} color={c.soft} most={1.15} centre style={[p.date, { left: x(at) - 40, top: floor + 14 }]}>{day}</T>)}
      <T size={16} w={1} color={c.main} most={1.15} centre style={[p.date, { left: x(today) - 40, top: floor + 14 }]}>Today</T>
      {WEEKS.map((w) => { const on = s.weeks === w; return (
        <Press key={w} disabled={!planning && !on} onPress={() => act({ type: 'weeks', weeks: w })} label={`Check again in ${w} weeks, ${againOn(s, w)}`} accessibilityState={{ selected: on }} testID={`ly1-weeks-${w}`} style={[p.when, { left: x(today + w) - 24, top: floor - 24 }]}>
          {on || planning ? <View style={[p.ring, { borderColor: on ? c.main : c.line, backgroundColor: on && planning ? c.main : c.bg }]}>{on && planning ? <Icon name="check" size={13} color={c.onMain} /> : null}</View> : null}
          {on ? null : planning ? <T size={16} color={c.soft} most={1.15}>{`${w} wk`}</T> : null}
        </Press>
      ); })}
      <T size={16} w={planning ? 1 : 0} color={planning ? c.ink : c.soft} most={1.15} centre style={[p.date, { left: Math.min(wide - 88, x(today + s.weeks) - 40), top: floor + 14 }]}>{againOn(s).slice(5)}</T>
      {counting || !all ? null : <View style={p.switch}>{COUNT_IDS.map((k) => <Press key={k} onPress={() => setShown(k)} label={COUNTS[k].name} accessibilityState={{ selected: id === k }} testID={`ly1-line-${k}`} style={[p.half, { backgroundColor: id === k ? c.panel : 'transparent' }]}><T size={16} w={1} most={1.15} color={id === k ? c.ink : c.soft}>{k === 'stand' ? 'One leg' : 'Heel raises'}</T></Press>)}</View>}
    </View>
  );
  const check = q || now ? (
    <View style={[p.card, { backgroundColor: c.panel }]}>
      <View style={big ? k_.gap8 : p.beside}>
        <View style={big ? p.personBig : p.person}>
          <Body style={k_.fill} pose={q ? 'stand' : now?.id === 'heel' ? 'heel' : 'hipstand'} mirror={q || !now ? true : now.side === 'L'} side={q ? 'both' : 'L'} lean={q ? leanOf(s) : {}} lit={q || !now ? [] : [now.id === 'stand' ? 'hip' : 'calf']} shots={[{ yaw: q?.view === 'side' ? Math.PI / 2 : q ? 0 : 0.2, zoom: big ? 1 : q ? (q.view === 'side' ? 1 : 1.2) : now?.id === 'stand' ? 1.45 : 1.15 }]} label="You, from the side being asked about">
            {([b], box) => q ? q.view === 'side' ? <Plumb p={b} box={box} /> : <Levels p={b} box={box} at={['shoulder', 'hip', 'knee']} reach={12} strong={look === 'shoulders' ? 'shoulder' : look === 'hips' ? 'hip' : look === 'knees' ? 'knee' : null} /> : null}
          </Body>
        </View>
        {q && look ? (
          <Rise k={look} from={6} style={p.ask}><T size={small ? 20 : 24} w={2}>{q.ask}</T>
            <View style={k_.gap8}>{q.options.map(([a, label]) => <Pick key={a} label={label} on={s.looks[look] === a} onPress={() => { act({ type: 'look', id: look, answer: a }); setEdit(null); }} testID={`ly1-answer-${a}`} />)}</View></Rise>
        ) : now ? (
          <Rise k={now.id + now.side} from={6} style={p.ask}>
            <T size={small ? 20 : 24} w={2}>{`${sideWord(now.side)} leg`}</T>
            <T size={16} color={c.soft}>{small ? COUNTS[now.id].name : `${COUNTS[now.id].name}. ${COUNTS[now.id].how}`}</T>
            {live ? <Btn kind="accent" label={`Stop at ${counter.n}`} onPress={counter.stop} testID="ly1-stop" /> : <Btn label="Start" onPress={() => counter.begin(now.id, now.side)} testID="ly1-start" />}
            {live ? null : <Btn kind="bare" label="Use sample" onPress={() => act({ type: 'fill' })} testID="ly1-fill" />}
          </Rise>
        ) : null}
      </View>
      <View style={p.did}>
        <T size={16} color={c.soft}>{`${looksDone(s) + countsDone(s)} of ${LOOKS.length + 4}`}</T>
        {LOOKS.filter((l) => s.looks[l.id] !== null && l.id !== look).slice(-1).map((l) => <Press key={l.id} onPress={() => setEdit(l.id)} label={`${l.name}: ${lineOf(s, l.id)}. Change`} testID={`ly1-edit-${l.id}`} style={p.last}><T size={16} color={c.soft} most={1.4} style={k_.shrink}>{`${l.name}: ${(lineOf(s, l.id) ?? '').toLowerCase()}`}</T><Icon name="pencil" size={16} color={c.ink} /></Press>)}
      </View>
      <Undo at="look" />
    </View>
  ) : null;
  const plan = (
    <Rise style={k_.gap12}>
      <View style={p.inset}><T size={24} w={2}>{`${days.length} sessions before ${againOn(s).slice(5)}`}</T><T color={c.soft}>{extraMinutes(s) ? `${extraMinutes(s)} minutes each` : 'No extra time: they fit between your sets'}</T></View>
      <Undo at="weeks" />
      <View style={k_.wrap}>{PLACE_IDS.map((k) => <Pick key={k} label={PLACES[k].short} on={s.place === k} onPress={() => act({ type: 'place', id: k })} testID={`ly1-place-${k}`} style={p.grow} />)}</View>
      <Undo at="place" /><Undo at="added" /><Hurt />
      <View style={[p.card, p.list, { backgroundColor: c.panel }]}>
        {s.moves.map((m) => (
          <View key={m}>
            <Press onPress={() => setOpen(open === m ? null : m)} label={`${MOVES[m].name}, ${doseWords(s, m)}`} accessibilityState={{ expanded: open === m }} testID={`ly1-move-${m}`} style={p.move}><T size={18} w={1} style={big ? p.line : k_.fill}>{MOVES[m].name}</T><T num color={c.soft} size={16}>{doseWords(s, m)}</T><Icon name={open === m ? 'chevron-down' : 'chevron-right'} size={18} color={c.soft} /></Press>
            {open === m ? <Rise style={p.detail}><View style={p.film}><Body style={k_.fill} pose={m} play lit={[MOVES[m].muscle]} mirror shots={[{ x: 0, w: 0.5, yaw: m === 'chin' ? 0.4 : Math.PI * 0.85 }, { x: 0.5, w: 0.5, yaw: Math.PI / 2 }]} label={`${MOVES[m].name}, shown twice`} /></View><T>{MOVES[m].cues[0]}. {MOVES[m].cues[1]}.</T><Dose id={m} /><View style={k_.wrap}><SwapRow id={m} onSwap={setOpen} /><HurtLink id={m} /></View></Rise> : null}
            <Undo at={`move-${m}`} />
          </View>
        ))}
      </View>
    </Rise>
  );
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}>
        <T size={24} most={1.1} w={2} style={k_.fill} accessibilityRole="header">{planning ? (s.added ? 'In your plan' : 'Until the next check') : 'Left and right, over time'}</T>
        <IconBtn icon="info" label={SEE.title} bg="transparent" onPress={f.see} testID="ly1-see" />
      </View>
      {big ? null : drawing}
      <ScrollView contentContainerStyle={p.scroll}>
        {big ? <View style={p.wideOut}>{drawing}</View> : null}
        {check}
        {stage === 'noticed' ? (
          <Rise style={[k_.gap12, p.fills, p.inset]}>
            <T size={small ? 26 : 30} w={2}>{two ? compare(s).title : finding.title}</T>
            <View style={big ? k_.gap12 : [p.result, why ? null : p.fills]}>
              <View style={[k_.gap12, big ? null : k_.fill]}>
                <T size={18} color={c.soft}>{finding.gap ? (two ? compare(s).line : `${finding.gap} ${finding.count === 'stand' ? 'seconds' : 'reps'} between left and right. It was ${Math.abs((s.before[finding.count].L ?? 0) - (s.before[finding.count].R ?? 0))} on ${LAST}.`) : 'Left and right are close enough to train as they are.'}</T>
                {why ? null : <Btn kind="quiet" small label="Why this happens" onPress={() => setWhy(true)} testID="ly1-why" style={p.start} />}
              </View>
              {why || big || finding.key === 'close' ? null : <View style={p.where}><Body style={k_.fill} pose="stand" mirror lean={leanOf(s)} lit={[finding.key]} side={finding.side ?? 'both'} shots={[{ yaw: finding.key === 'neck' ? 1.1 : Math.PI * 0.86, zoom: small ? 1.05 : 1.2 }]} label={`${finding.short}, shown on the body`} /></View>}
            </View>
            {why ? <Rise style={[p.card, p.why, { backgroundColor: c.panel }]}><T>{finding.why}</T><T size={16} color={c.soft}>{COMMON}</T><Flags /></Rise> : null}
          </Rise>
        ) : null}
        {planning ? plan : null}
      </ScrollView>
      {q || now ? <View style={{ height: f.bottom }} /> : (
        <View style={[p.foot, { paddingBottom: f.bottom }]}>
          {stage === 'noticed' ? <Btn label={s.added ? 'Back to my plan' : 'Three small exercises until then'} onPress={() => act({ type: 'step', to: s.added ? 'done' : 'place' })} testID="ly1-next" />
            : stage === 'done' ? <View style={k_.row8}><Btn kind="quiet" label="Take out" onPress={() => act({ type: 'remove' })} style={k_.fill} testID="ly1-remove" /><Btn label="Check again" onPress={() => { setWhy(false); setShown(null); setFresh(true); act({ type: 'recheck' }); }} style={k_.fill} testID="ly1-recheck" /></View>
              : <Btn label="Add to my plan" onPress={() => { setOpen(null); act({ type: 'commit' }); }} testID="ly1-commit" />}
        </View>
      )}
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 10, minHeight: 48 }, scroll: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14, flexGrow: 1 }, wideOut: { marginHorizontal: -16 },
  today: { position: 'absolute', top: 4, borderRadius: 27 }, spot: { position: 'absolute', width: 0, height: 0 }, dot: { position: 'absolute', left: -9, top: -9, width: 18, height: 18, borderRadius: 9, borderWidth: 3 }, label: { position: 'absolute', left: -24, width: 48 }, words: { position: 'absolute', left: 34, flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  date: { position: 'absolute', width: 80 }, tick: { position: 'absolute', width: 7, height: 7, borderRadius: 4 }, when: { position: 'absolute', width: 48, minHeight: 48, alignItems: 'center', paddingTop: 13, gap: 7 }, ring: { width: 22, height: 22, borderRadius: 11, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' }, cover: { position: 'absolute', left: 22, top: 60, minHeight: 48, gap: 2 },
  switch: { position: 'absolute', right: 14, top: 0, flexDirection: 'row' }, half: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
  card: { borderRadius: 30, padding: 16, gap: 10, flexGrow: 1 }, list: { paddingVertical: 6, gap: 0, flexGrow: 0 }, why: { flexGrow: 0 }, where: { flex: 0.8, minHeight: 170 }, result: { flexDirection: 'row', gap: 12 }, fills: { flexGrow: 1 }, beside: { flexDirection: 'row', gap: 12, flexGrow: 1 }, person: { flex: 0.8, minHeight: 270 }, personBig: { height: 210 }, line: { width: '100%' }, ask: { flex: 1, gap: 12, justifyContent: 'center' }, did: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 44 }, last: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, flexShrink: 1 },
  grow: { flexGrow: 1, paddingHorizontal: 12 }, move: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', minHeight: 56, columnGap: 10 }, detail: { gap: 10, paddingBottom: 10 }, film: { height: 210 }, start: { alignSelf: 'flex-start' }, inset: { paddingHorizontal: 6 }, foot: { paddingHorizontal: 22, paddingTop: 8 },
});
