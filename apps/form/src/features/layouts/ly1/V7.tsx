// 7. Today's workout comes first. The check is its first line and opens in place with every answer in view at once; the small
// exercises then slot in between the lifts, where they'll be done. Added: one cue carried into the lifts that use the same muscle.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { compare, Dose, Hurt, HurtLink, SwapRow } from './blocks';
import { Body, Btn, both, Icon, k_, leanOf, Press, Rise, SeeLink, sideColor, T, Undo, unitOf, useCounter, useFlow, useLook } from './kit';
import { againOn, checked, COMMON, COUNT_IDS, COUNTS, countsDone, doseWords, extraMinutes, findingOf, LOOKS, looksDone, MOVES, MUSCLES, PLACE_IDS, PLACES, sideWord, WEEK, type Answer, type LookId, type MoveId } from './model';

const LIFTS: Record<string, string> = { 'Back squat': '3 × 8, 40 kg', 'Romanian deadlift': '3 × 10, 35 kg', 'Reverse lunge': '3 × 10, 12 kg', 'Calf raise': '2 × 12, 16 kg' };
const TODAY_LIFTS = [...WEEK[0].lifts, 'Calf raise'], MINUTES = 48;
/** Three answers side by side, left, even, right, so the whole check is one glance. */
const SHORT: Record<LookId, readonly (readonly [Answer, string])[]> = {
  head: [['even', 'Over shoulder'], ['forward', 'Forward']], shoulders: [['L', 'Left up'], ['even', 'Level'], ['R', 'Right up']], hips: [['L', 'Left up'], ['even', 'Level'], ['R', 'Right up']], knees: [['L', 'Left in'], ['even', 'Straight'], ['R', 'Right in']], feet: [['L', 'Left'], ['even', 'Even'], ['R', 'Right']],
};

export function V7() {
  const f = useFlow(), { s, act, small } = f, c = useLook(), counter = useCounter(), all = checked(s), finding = findingOf(s), two = s.round === 2;
  const [open, setOpen] = useState(s.step !== 'look' || two), [move, setMove] = useState<MoveId | null>(null), [carry, setCarry] = useState(true), [why, setWhy] = useState(false), [seen, setSeen] = useState(all);
  const planned = s.added && !two ? true : seen && all, extra = planned ? extraMinutes(s) : 0, cueMove = s.moves.find((m) => MOVES[m].muscle === finding.key) ?? s.moves[0], cue = MOVES[cueMove].cues[1];
  const attached = (lift: string) => (planned && s.place === 'rests' ? s.moves.filter((m) => (MOVES[m].lifts.find((l) => TODAY_LIFTS.includes(l)) ?? TODAY_LIFTS[1]) === lift) : []);
  const insert = (id: MoveId, note: string) => (
    <Rise key={id} style={[p.slot, { backgroundColor: c.panel }]}>
      <Press onPress={() => setMove(move === id ? null : id)} label={`${MOVES[id].name}, ${doseWords(s, id)}, ${note}`} accessibilityState={{ expanded: move === id }} testID={`ly1-move-${id}`} style={p.slotHead}><View style={[p.tick, { backgroundColor: c.accent }]} /><View style={k_.fill}><T w={1}>{MOVES[id].name}</T><T size={16} color={c.soft}>{note}</T></View><T size={16} num color={c.soft}>{doseWords(s, id).replace(' each side', '')}</T></Press>
      {move === id ? <Rise style={k_.gap8}><View style={p.film}><Body style={k_.fill} pose={id} play lit={[MOVES[id].muscle]} mirror shots={[{ w: 0.5, yaw: id === 'chin' ? 0.4 : Math.PI * 0.85 }, { x: 0.5, w: 0.5, yaw: Math.PI / 2 }]} label={`${MOVES[id].name}, shown twice`} /></View><T>{MOVES[id].cues[0]}. {MOVES[id].cues[1]}.</T><Dose id={id} /><View style={k_.wrap}><SwapRow id={id} onSwap={setMove} /><HurtLink id={id} /></View></Rise> : null}
      <Undo at={`move-${id}`} />
    </Rise>
  );
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}>
        <View style={k_.fill}><T size={16} color={c.soft}>Today, Tuesday</T><T size={small ? 26 : 30} w={2} accessibilityRole="header">Lower body</T></View>
        <View style={p.time}><T size={30} num>{MINUTES + extra}</T><T size={16} color={c.soft}>{extra ? `min, +${extra}` : 'min'}</T></View>
      </View>
      <ScrollView contentContainerStyle={p.list}>
        <View style={[p.check, { backgroundColor: c.panel }]}>
          {!open && !planned && !f.big ? <View style={{ height: small ? 176 : 292 }}><Body style={k_.fill} pose="stand" mirror shots={[{ x: 0.08, w: 0.44, yaw: 0 }, { x: 0.5, w: 0.42, yaw: Math.PI / 2 }]} label="A person standing, from the front and from the side" /></View> : null}
          <Press onPress={() => setOpen(!open)} label={planned ? `Your check: ${finding.title}` : 'Two-minute check before you lift'} accessibilityState={{ expanded: open }} testID="ly1-open" style={p.checkHead}>
            <View style={k_.fill}><T size={planned ? 18 : 20} w={planned ? 1 : 2}>{planned ? (two ? compare(s).title : finding.title) : 'How do you line up today?'}</T><T size={16} color={c.soft}>{planned ? `Left ${s.counts[finding.count].L}, right ${s.counts[finding.count].R} ${unitOf(finding.count, 2)}` : open ? `${looksDone(s) + countsDone(s)} of ${LOOKS.length + 4}` : 'Two minutes, before you lift'}</T></View>
            <Icon name={open ? 'chevron-down' : 'chevron-right'} size={22} color={c.soft} />
          </Press>
          {open ? (
            <Rise style={p.sheet}>
              <View style={p.cols}>
                <View style={p.person}><Body style={k_.fill} pose="stand" mirror lean={leanOf(s)} lit={all && finding.key !== 'close' ? [finding.key] : []} side={finding.side ?? 'both'} shots={[{ h: 0.5, yaw: all ? Math.PI : 0 }, { y: 0.5, h: 0.5, yaw: Math.PI / 2 }]} label="You, as answered so far, from the front and the side" /></View>
                <View style={p.rows}>{LOOKS.map((l) => <View key={l.id} style={p.look}><T size={16} w={1}>{l.id === 'feet' ? 'Weight on your feet' : l.id === 'knees' ? 'Knees drift' : l.name}</T><View style={[p.segs, { backgroundColor: c.bg }]}>{SHORT[l.id].map(([a, label]) => { const on = s.looks[l.id] === a; return <Press key={a} onPress={() => act({ type: 'look', id: l.id, answer: on ? null : a })} label={`${l.name}: ${label}`} accessibilityState={{ selected: on }} testID={`ly1-${l.id}-${a}`} style={[p.seg, on && { backgroundColor: c.main }]}><T size={16} w={on ? 1 : 0} most={1.15} color={on ? c.onMain : c.ink} centre>{label}</T></Press>; })}</View></View>)}</View>
              </View>
              {COUNT_IDS.map((id) => <View key={id} style={k_.gap8}><T size={16} w={1}>{COUNTS[id].name}</T><View style={k_.row8}>{both((side) => { const live = counter.running?.id === id && counter.running.side === side, n = live ? counter.n : s.counts[id][side]; return <Press key={side} onPress={() => (live ? counter.stop() : counter.begin(id, side))} label={live ? `Stop ${sideWord(side)} at ${n}` : `${n === null ? 'Start' : 'Count again'}, ${COUNTS[id].name.toLowerCase()}, ${sideWord(side).toLowerCase()}`} testID={`ly1-count-${id}-${side}`} style={[p.count, { backgroundColor: live ? c.accentSoft : c.bg }]}><T size={16} w={1} color={c.soft} style={k_.fill}>{sideWord(side)}</T>{n === null ? <><Icon name="play" size={16} color={c.main} /><T size={16} w={1} color={c.main}>Start</T></> : <T size={26} num color={sideColor(c, side)}>{n}</T>}{live ? <T size={16} w={1} color={c.accent}>Stop</T> : null}</Press>; })}</View></View>)}
              {all ? <>{why ? <Rise><T>{finding.why}</T><T size={16} color={c.soft} style={p.gap}>{COMMON}</T></Rise> : <Btn kind="bare" label="What does it mean?" onPress={() => setWhy(true)} testID="ly1-why" style={p.start} />}</> : <View style={k_.between}><T size={16} color={c.soft} style={k_.shrink}>Eyes open, hands free. Stop when you touch down.</T><Btn kind="bare" label="Sample" a11y="Use sample answers" onPress={() => { counter.cancel(); act({ type: 'fill' }); }} testID="ly1-fill" /></View>}
              <SeeLink />
            </Rise>
          ) : null}
        </View>
        {planned ? <Rise style={k_.gap8}><View style={[p.places, { backgroundColor: c.tint }]}>{PLACE_IDS.map((id) => { const on = s.place === id; return <Press key={id} onPress={() => act({ type: 'place', id })} label={PLACES[id].name} accessibilityState={{ selected: on }} testID={`ly1-place-${id}`} style={[p.place, on && { backgroundColor: c.main }]}><T size={16} w={1} most={1.3} centre color={on ? c.onMain : c.ink}>{PLACES[id].short}</T></Press>; })}</View><Undo at="place" /><Undo at="added" /><Hurt /></Rise> : null}
        {planned && s.place === 'warmup' ? s.moves.map((id) => insert(id, 'Before the first lift')) : null}
        {TODAY_LIFTS.map((lift, i) => { const uses = planned && carry && MOVES[cueMove].lifts.includes(lift); return (
          <View key={lift} style={k_.gap8}>
            <View style={p.lift}><T size={16} num color={c.soft} style={p.no}>{i + 1}</T><View style={k_.fill}><T size={18} w={1}>{lift}</T>{f.big ? <T size={16} num color={c.soft}>{LIFTS[lift]}</T> : null}{uses ? <Rise><T size={16} color={c.accent} w={1}>{cue}</T></Rise> : null}</View>{f.big ? null : <T size={16} num color={c.soft}>{LIFTS[lift]}</T>}</View>
            {attached(lift).map((id) => insert(id, `While you rest from the ${lift.startsWith('Romanian') ? lift : lift.toLowerCase()}`))}
          </View>
        ); })}
        {planned && s.place === 'snack' ? <Rise style={k_.gap8}><T size={16} color={c.soft} style={p.apart}>Weekdays at 12:30</T>{s.moves.map((id) => insert(id, MUSCLES[MOVES[id].muscle].name))}</Rise> : null}
        {planned ? <Press onPress={() => setCarry(!carry)} accessibilityRole="switch" accessibilityState={{ checked: carry }} label={`Carry the cue into my lifts: ${cue}`} testID="ly1-carry" style={p.carry}><View style={k_.fill}><T w={1}>Carry the cue into my lifts</T><T size={16} color={c.soft}>{`“${cue}” shows on lifts that use the ${MUSCLES[MOVES[cueMove].muscle].name.toLowerCase()}`}</T></View><View style={[p.track, { backgroundColor: carry ? c.main : c.line }, carry && p.trackOn]}><View style={p.knob} /></View></Press> : null}
      </ScrollView>
      <View style={[p.foot, { paddingBottom: f.bottom }]}>
        {!planned ? all ? <Btn label="Slot in three small exercises" onPress={() => { setSeen(true); setOpen(false); act({ type: 'step', to: 'moves' }); }} testID="ly1-next" /> : open ? <Btn kind="quiet" label="Lift without the check" onPress={() => setOpen(false)} testID="ly1-skip" /> : <Btn label="Check first, two minutes" onPress={() => setOpen(true)} testID="ly1-check" />
          : s.added && (!two || s.step === 'done') ? <><T size={16} centre color={c.soft}>{`Kept for ${s.place === 'snack' ? 'weekdays' : 'Tue, Thu and Sat'}. Next check ${againOn(s)}.`}</T><View style={k_.row8}><Btn kind="quiet" label="Take out" onPress={() => act({ type: 'remove' })} style={k_.fill} testID="ly1-remove" /><Btn label="Check again" onPress={() => { setSeen(false); setWhy(false); setOpen(true); setMove(null); act({ type: 'recheck' }); }} style={k_.fill} testID="ly1-recheck" /></View></>
            : <Btn label={s.place === 'snack' ? 'Keep as a snack' : 'Keep in my workouts'} onPress={() => { setMove(null); act({ type: 'commit' }); }} testID="ly1-commit" />}
      </View>
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 22, paddingBottom: 8 }, time: { flexDirection: 'row', alignItems: 'baseline', gap: 5 }, list: { paddingHorizontal: 16, gap: 10, paddingBottom: 16 },
  check: { borderRadius: 28, overflow: 'hidden' }, checkHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 72, paddingHorizontal: 20, paddingVertical: 12 }, sheet: { paddingHorizontal: 14, paddingBottom: 10, gap: 12 }, cols: { flexDirection: 'row', gap: 8 }, person: { width: 96 }, rows: { flex: 1, gap: 8 }, look: { gap: 4 }, segs: { flexDirection: 'row', borderRadius: 22, minHeight: 44 }, seg: { flex: 1, borderRadius: 22, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  count: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54, borderRadius: 27, paddingHorizontal: 18 }, gap: { marginTop: 8 }, start: { alignSelf: 'flex-start' }, places: { flexDirection: 'row', borderRadius: 26, padding: 4 }, place: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  lift: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 10 }, no: { minWidth: 18 }, slot: { borderRadius: 24, paddingHorizontal: 14, paddingVertical: 4, marginLeft: 26 }, slotHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }, tick: { width: 4, height: 30, borderRadius: 2 }, film: { height: 200 }, apart: { marginTop: 8, marginLeft: 10 },
  carry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 10, paddingVertical: 8 }, track: { width: 52, height: 30, borderRadius: 15, padding: 3, alignItems: 'flex-start' }, trackOn: { alignItems: 'flex-end' }, knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#ffffff' }, foot: { paddingHorizontal: 22, paddingTop: 10, gap: 8 },
});
