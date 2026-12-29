// 4. Time runs down the page. The last check, today's, the days the exercises land on and the next check are one line you
// scroll along, and each opens where it stands. Added: fresh eyes, which keeps the last numbers covered until you've counted.
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { compare, Dose, Flags, Hurt, HurtLink, SwapRow } from './blocks';
import { Bar, Body, Btn, both, Icon, k_, leanOf, Levels, Pick, Plumb, Press, Rise, SeeLink, sideColor, T, Undo, unitOf, useCounter, useFlow, useLook } from './kit';
import { AGAIN, checked, COMMON, COUNT_IDS, COUNTS, countsDone, doseWords, extraMinutes, findingOf, LAST, lineOf, LOOKS, looksDone, lookOf, MOVES, nextCount, nextLook, PLACE_IDS, PLACES, sideWord, SIDES, WEEK, WEEKS, type LookId, type MoveId } from './model';

const DATES = ['Mon 4', 'Tue 29', 'Wed 30', 'Thu 31', 'Fri 1', 'Sat 2', 'Sun 3'], ORDER = [1, 2, 3, 4, 5, 6, 0];

/** One stop on the line. */
function Stop({ day, title, side, children, now, end, onPress, testID, open }: { day: string; title: string; side?: ReactNode; children?: ReactNode; now?: boolean; end?: boolean; onPress?: () => void; testID?: string; open?: boolean }) {
  const c = useLook(), head = <View style={p.head}><View style={k_.fill}><T size={16} color={now ? c.main : c.soft} w={now ? 1 : 0}>{day}</T><T size={now ? 24 : 18} w={now ? 2 : 1}>{title}</T></View>{side}{onPress ? <Icon name={open ? 'chevron-down' : 'chevron-right'} size={20} color={c.soft} /> : null}</View>;
  return (
    <View style={p.stop}>
      <View style={p.rail}><View style={[p.bead, now ? { backgroundColor: c.main, width: 18, height: 18, borderRadius: 9 } : { borderColor: c.main, borderWidth: 2, backgroundColor: c.bg }]} />{end ? null : <View style={[p.line, { backgroundColor: c.line }]} />}</View>
      <View style={p.what}>{onPress ? <Press onPress={onPress} label={`${day}, ${title}`} accessibilityState={{ expanded: open }} testID={testID}>{head}</Press> : head}{children}</View>
    </View>
  );
}

export function V4() {
  const f = useFlow(), { s, act, big } = f, c = useLook(), counter = useCounter(), scroll = useRef<ScrollView | null>(null);
  const [past, setPast] = useState(false), [fresh, setFresh] = useState(true), [edit, setEdit] = useState<LookId | null>(null), [open, setOpen] = useState<MoveId | null>(null), [day, setDay] = useState<number | null>(null), [why, setWhy] = useState(false);
  const look = edit ?? nextLook(s), next = nextCount(s), all = checked(s), finding = findingOf(s), now = counter.running ?? next, two = s.round === 2, hide = fresh && !all, was = two ? 'Dec 29' : LAST;
  const q = look ? lookOf(look) : null, planned = s.added || (all && s.step !== 'look' && s.step !== 'count' && s.step !== 'noticed');
  const today = (
    <Stop day={two ? 'Today, Jan 26' : 'Today, Dec 29'} title={all ? (two ? compare(s).title : finding.title) : 'A two-minute check'} now>
      {!all || edit ? (
        <View style={[p.check, { backgroundColor: c.panel }]}>
          <View style={big ? k_.gap8 : p.beside}>
            <View style={p.person}>
              <Body style={k_.fill} pose={q ? 'stand' : now?.id === 'heel' ? 'heel' : 'hipstand'} mirror={q || !now ? true : now.side === 'L'} side={q ? 'both' : 'L'} lean={leanOf(s)} lit={q || !now ? [] : [now.id === 'stand' ? 'hip' : 'calf']} shots={[{ yaw: q?.view === 'side' ? Math.PI / 2 : q ? 0 : 0.2 }]} label="You, from the side being asked about">
                {([b], box) => q ? q.view === 'side' ? <Plumb p={b} box={box} /> : <Levels p={b} box={box} at={['shoulder', 'hip', 'knee']} reach={12} strong={look === 'shoulders' ? 'shoulder' : look === 'hips' ? 'hip' : look === 'knees' ? 'knee' : null} /> : null}
              </Body>
            </View>
            {q && look ? (
              <Rise k={look} from={6} style={p.ask}><T size={20} w={2}>{q.ask}</T>
                <View style={k_.gap8}>{q.options.map(([a, label]) => <Pick key={a} label={label} on={s.looks[look] === a} onPress={() => { act({ type: 'look', id: look, answer: a }); setEdit(null); }} testID={`ly1-answer-${a}`} />)}</View></Rise>
            ) : now ? (
              <Rise k={now.id + now.side} from={6} style={p.ask}>
                <T size={20} w={2}>{`${COUNTS[now.id].name}, ${sideWord(now.side).toLowerCase()}`}</T>
                <View style={k_.base}><T size={64} num color={counter.running ? c.ink : c.line}>{counter.running ? counter.n : 0}</T><T color={c.soft}>{COUNTS[now.id].unit}</T></View>
                <T size={16} color={c.soft}>{COUNTS[now.id].how}</T>
                {counter.running ? <Btn small kind="accent" label="Stop" onPress={counter.stop} testID="ly1-stop" /> : <Btn small label="Start" onPress={() => counter.begin(now.id, now.side)} testID="ly1-start" />}
              </Rise>
            ) : null}
          </View>
          <View style={k_.between}><T size={16} color={c.soft}>{`${looksDone(s) + countsDone(s)} of ${LOOKS.length + 4} done`}</T>{!q ? <Btn kind="bare" label="Use sample" onPress={() => { counter.cancel(); act({ type: 'fill' }); }} testID="ly1-fill" /> : null}</View>
        </View>
      ) : (
        <Rise style={k_.gap12}>
          {COUNT_IDS.map((id) => <View key={id} style={k_.gap8}><T size={16} color={c.soft}>{COUNTS[id].name}</T>{SIDES.map((side) => { const n = s.counts[id][side] ?? 0; return <View key={side} style={p.barRow}><T size={16} w={1} style={p.side}>{sideWord(side)}</T><View style={k_.fill}><Bar value={n} most={36} color={sideColor(c, side)} height={12} /></View><T num style={p.n}>{n}</T><T size={16} color={c.soft} style={p.was}>{`was ${s.before[id][side]}`}</T></View>; })}</View>)}
          {why ? <Rise><T>{finding.why}</T><T size={16} color={c.soft} style={p.gap}>{COMMON}</T><Flags /></Rise> : <Btn kind="quiet" small label="Why this happens" onPress={() => setWhy(true)} testID="ly1-why" style={p.start} />}
        </Rise>
      )}
      {looksDone(s) && !all ? <View style={k_.wrap}>{LOOKS.filter((l) => s.looks[l.id] !== null).map((l) => <Press key={l.id} onPress={() => setEdit(l.id)} label={`${l.name}: ${lineOf(s, l.id)}. Change`} testID={`ly1-edit-${l.id}`} style={[p.chip, { backgroundColor: c.tint }]}><T size={16}>{`${l.name}: ${(lineOf(s, l.id) ?? '').toLowerCase()}`}</T></Press>)}</View> : null}
      <Undo at="look" />
      {all && !planned ? <Btn label="Put three exercises on the line" onPress={() => act({ type: 'step', to: 'place' })} testID="ly1-next" /> : null}
    </Stop>
  );
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}><T size={24} w={2} style={k_.fill} accessibilityRole="header">Line-up and balance</T><SeeLink style={p.see} /></View>
      <ScrollView ref={scroll} contentContainerStyle={[p.scroll, { paddingBottom: f.bottom + 24 }]}>
        <Stop day={was} title={two ? 'Your last check' : 'Your first check'} onPress={() => setPast(!past)} open={past} testID="ly1-past" side={hide ? <T size={16} color={c.soft}>Covered</T> : <T num color={c.soft}>{`${s.before.stand.L} · ${s.before.stand.R} s`}</T>}>
          {past ? <Rise style={k_.gap12}>{hide ? <T color={c.soft}>These stay covered until you’ve counted today, so you aren’t counting toward a number.</T> : COUNT_IDS.map((id) => <T key={id} num>{`${COUNTS[id].name}: left ${s.before[id].L}, right ${s.before[id].R} ${unitOf(id, 2)}`}</T>)}
            {all ? null : <Pick label="Fresh eyes: keep them covered" on={fresh} onPress={() => setFresh(!fresh)} testID="ly1-fresh" style={p.start} />}</Rise> : null}
        </Stop>
        {today}
        {planned ? (
          <>
            <Stop day="From today" title={s.added ? `${s.moves.length} exercises, ${extraMinutes(s) ? `+${extraMinutes(s)} min` : 'no extra time'}` : 'Three small exercises'}>
              <Hurt /><Undo at="move" />
              {s.moves.map((id) => <View key={id}><Press onPress={() => setOpen(open === id ? null : id)} label={`${MOVES[id].name}, ${doseWords(s, id)}`} accessibilityState={{ expanded: open === id }} testID={`ly1-move-${id}`} style={p.move}><T w={1} style={k_.fill}>{MOVES[id].name}</T><T num color={c.soft} size={16}>{doseWords(s, id)}</T></Press>
                {open === id ? <Rise style={[p.detail, { backgroundColor: c.panel }]}><View style={p.film}><Body style={k_.fill} pose={id} play lit={[MOVES[id].muscle]} mirror shots={[{ x: 0, w: 0.5, yaw: id === 'chin' ? 0.4 : Math.PI * 0.85 }, { x: 0.5, w: 0.5, yaw: Math.PI / 2 }]} label={`${MOVES[id].name}, shown twice`} /></View><T>{MOVES[id].cues[0]}. {MOVES[id].cues[1]}.</T><Dose id={id} /><View style={k_.wrap}><SwapRow id={id} onSwap={setOpen} /><HurtLink id={id} /></View></Rise> : null}</View>)}
              <View style={k_.wrap}>{PLACE_IDS.map((id) => <Pick key={id} label={PLACES[id].short} on={s.place === id} onPress={() => act({ type: 'place', id })} testID={`ly1-place-${id}`} />)}</View>
              <Undo at="place" /><Undo at="days" /><Undo at="added" />
            </Stop>
            {ORDER.map((d) => { const w = WEEK.find((x) => x.day === d), on = s.days.includes(d); if (!w && !on && day !== d) return null; return (
              <Stop key={d} day={DATES[d]} title={w ? w.name : 'Snack at 12:30'} side={<Press onPress={() => act({ type: 'day', day: d })} label={`${DATES[d]}, ${on ? 'take the exercises out' : 'put the exercises in'}`} accessibilityState={{ checked: on }} accessibilityRole="switch" testID={`ly1-day-${d}`} style={[p.add, { backgroundColor: on ? c.main : c.tint }]}><Icon name={on ? 'check' : 'plus'} size={16} color={on ? c.onMain : c.ink} /><T size={16} w={1} color={on ? c.onMain : c.ink}>{s.place === 'rests' ? 'In rests' : `+${extraMinutes(s)} min`}</T></Press>} />
            ); })}
            <Stop day={AGAIN[s.weeks]} title="Next check" end>
              <View style={k_.row8}>{WEEKS.map((w) => <Pick key={w} label={`${w} weeks`} on={s.weeks === w} onPress={() => act({ type: 'weeks', weeks: w })} testID={`ly1-weeks-${w}`} style={p.third} />)}</View>
              <Undo at="weeks" />
              {s.added ? <View style={k_.wrap}><Btn small kind="quiet" label="Check now instead" onPress={() => { setWhy(false); act({ type: 'recheck' }); scroll.current?.scrollTo({ y: 0, animated: !f.calm }); }} testID="ly1-recheck" /><Btn small kind="bare" label="Take them out" onPress={() => act({ type: 'remove' })} testID="ly1-remove" /></View> : null}
            </Stop>
          </>
        ) : <Stop day={AGAIN[s.weeks]} title="Next check" end />}
      </ScrollView>
      {planned && !s.added ? <View style={[p.foot, { paddingBottom: f.bottom, backgroundColor: c.bg }]}><Btn label="Add to my plan" onPress={() => act({ type: 'commit' })} testID="ly1-commit" /></View> : null}
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', paddingHorizontal: 22, minHeight: 48, columnGap: 12 }, see: {}, scroll: { paddingLeft: 14, paddingRight: 20, paddingTop: 10 },
  stop: { flexDirection: 'row', gap: 10 }, rail: { width: 24, alignItems: 'center' }, bead: { width: 14, height: 14, borderRadius: 7, marginTop: 18 }, line: { flex: 1, width: 2, marginTop: 4, marginBottom: -14 }, what: { flex: 1, paddingBottom: 22, gap: 12 }, head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  check: { borderRadius: 28, padding: 16, gap: 10 }, beside: { flexDirection: 'row', gap: 12 }, person: { flex: 0.8, minHeight: 316 }, ask: { flex: 1, gap: 10, justifyContent: 'center' }, chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center', paddingVertical: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, side: { minWidth: 42 }, n: { minWidth: 24, textAlign: 'right' }, was: { minWidth: 54 }, gap: { marginTop: 8 }, start: { alignSelf: 'flex-start' }, move: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', minHeight: 48, columnGap: 10 }, detail: { borderRadius: 26, padding: 14, gap: 10 }, film: { height: 210 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, borderRadius: 22, paddingHorizontal: 14 }, third: { flex: 1, paddingHorizontal: 4 }, foot: { paddingHorizontal: 22, paddingTop: 10 },
});
