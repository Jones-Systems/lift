// 2. A mirror. The body stands in the middle, everything about the left is on the left and everything about the right on the
// right, at the height it belongs to. You answer by touching the side that is higher, and each side counts in its own half.
// Added: one more set on the side that did less, so both sides don't get the same amount by habit.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { compare, Flags, Hurt, HurtLink, PlaceRow, SwapRow } from './blocks';
import { Bar, Body, Btn, both, Icon, IconBtn, k_, leanOf, Levels, Pick, Press, Rise, SeeLink, sideColor, T, Undo, unitOf, useCounter, useFlow, useLook } from './kit';
import { checked, COMMON, COUNT_IDS, COUNTS, countsDone, doseOf, extraMinutes, findingOf, LOOKS, lookOf, looksDone, MOVES, MUSCLES, nextCount, nextLook, placeWords, sideWord, againOn, type LookId, type MoveId, type Side } from './model';

const ROWS: readonly LookId[] = ['shoulders', 'hips', 'knees', 'feet'];
const HINT: Record<LookId, string> = { head: '', shoulders: 'Touch the higher shoulder', hips: 'Touch the higher hip', knees: 'Bend a little. Touch the knee that drifts in', feet: 'Touch the side with more weight' };
const TAG: Record<LookId, string> = { head: '', shoulders: 'higher', hips: 'higher', knees: 'drifts in', feet: 'more weight' };

export function V2() {
  const f = useFlow(), { s, act, small, big, wide } = f, c = useLook(), counter = useCounter(), [extra, setExtra] = useState(true), [open, setOpen] = useState<MoveId>(s.moves[0]);
  const look = nextLook(s), next = nextCount(s), finding = findingOf(s), short = finding.side, now = counter.running ?? next;
  if (s.step === 'moves' || s.step === 'place' || s.step === 'done') return <Plan extra={extra} setExtra={setExtra} open={s.moves.includes(open) ? open : s.moves[0]} setOpen={setOpen} />;
  const phase = look ? 'look' : next || counter.running ? 'count' : 'read', high = phase === 'look' ? (small ? 448 : 624) : small ? 372 : 520, half = wide / 2;
  const touch = (id: LookId, a: Side | 'even') => act({ type: 'look', id, answer: a });
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}><T size={20} w={2} accessibilityRole="header">Left</T><T size={16} color={c.soft} style={k_.fill} centre>{phase === 'read' ? (s.round === 2 ? 'Jan 26, then and now' : 'As in a mirror') : `${looksDone(s) + countsDone(s)} of ${LOOKS.length + 4}`}</T><T size={20} w={2}>Right</T></View>
      <ScrollView style={k_.fill} contentContainerStyle={p.grow} scrollEnabled={big || small}>
        <View style={{ height: high }}>
          <Body style={k_.fill} pose={phase === 'count' && now ? (now.id === 'stand' ? 'hipstand' : 'heel') : 'stand'} mirror={phase === 'count' && now?.id === 'stand' ? now.side === 'L' : true} lean={phase === 'count' ? {} : leanOf(s)} side={phase === 'count' && now?.id === 'stand' ? 'L' : phase === 'read' ? short ?? 'both' : 'both'}
            lit={phase === 'count' && now ? [now.id === 'stand' ? 'hip' : 'calf'] : phase === 'read' && finding.key !== 'close' ? [finding.key] : []} shots={[{ yaw: phase === 'look' && look === 'head' ? Math.PI / 2 : phase === 'read' && finding.key !== 'neck' ? Math.PI : 0, x: 0.08, w: 0.84, zoom: phase === 'look' && !small ? 1.08 : 1 }]} label="You, as in a mirror: your left is on the left">
            {([b], box) => phase === 'look' && look !== 'head' ? (
              <>
                <Levels p={b} box={box} at={['shoulder', 'hip', 'knee']} strong={look === 'shoulders' ? 'shoulder' : look === 'hips' ? 'hip' : look === 'knees' ? 'knee' : null} />
                {ROWS.map((id) => {
                  const y = b[id === 'shoulders' ? 'shoulder' : id === 'hips' ? 'hip' : id === 'knees' ? 'knee' : 'ankle'].L[1], a = s.looks[id], on = look === id;
                  return both((side) => a === null && !on ? null : (
                    <Press key={id + side} onPress={() => touch(id, a === side ? 'even' : side)} testID={`ly1-touch-${id}-${side}`} label={`${sideWord(side)} ${TAG[id]}`} accessibilityState={{ selected: a === side }} style={[p.zone, side === 'L' ? p.zoneL : p.zoneR, { top: y - 32, width: half - 74 }]}>
                      {a === side ? <T size={17} w={1} color={sideColor(c, side)} style={side === 'R' ? p.right : undefined}>{TAG[id]}</T> : on ? <View style={[p.ring, { borderColor: c.accent, backgroundColor: c.panel }]} /> : a === 'even' && side === 'R' ? <T size={16} color={c.soft}>{id === 'knees' ? 'both over' : 'even'}</T> : null}
                    </Press>
                  ));
                })}
              </>
            ) : phase === 'read' ? <Levels p={b} box={box} at={['shoulder', 'hip']} reach={14} /> : null}
          </Body>
          {phase !== 'look' ? COUNT_IDS.map((id, i) => both((side) => {
            const live = counter.running?.id === id && counter.running.side === side, n = live ? counter.n : s.counts[id][side], up = now?.id === id && now.side === side, large = phase === 'read' || now?.id === id;
            return (
              <View key={id + side} style={[p.count, side === 'L' ? p.sideL : p.sideR, { top: high * (i ? 0.62 : 0.2), width: half - (small ? 56 : 70) }]}>
                <T size={16} color={c.soft} style={side === 'R' ? p.right : undefined}>{id === 'stand' ? 'One leg' : 'Heel raises'}</T>
                {n !== null ? <View style={k_.base}><T size={large ? 46 : 28} num color={sideColor(c, side)}>{n}</T><T size={16} color={c.soft}>{unitOf(id, n)}</T></View> : <T size={large ? 46 : 28} num color={c.line}>–</T>}
                <T size={16} color={c.soft} style={side === 'R' ? p.right : undefined}>{`was ${s.before[id][side]}`}</T>
                {phase === 'read' ? <Press onPress={() => act({ type: 'count', id, side, n: null })} label={`Count ${COUNTS[id].name.toLowerCase()}, ${sideWord(side).toLowerCase()}, again`} testID={`ly1-redo-${id}-${side}`} style={p.redo}><Icon name="rotate-ccw" size={18} color={c.soft} /></Press> : up && !live ? <Btn small label="Start" onPress={() => counter.begin(id, side)} testID="ly1-start" style={p.start} /> : null}
              </View>
            );
          })) : null}
        </View>
      </ScrollView>
      <View style={[p.foot, { paddingBottom: f.bottom }]}>
        {phase === 'look' && look ? (
          <>
            <Rise k={look} from={6}><T size={20} w={2} centre>{look === 'head' ? lookOf('head').ask : HINT[look]}</T></Rise>
            {look === 'head' ? <View style={p.three}><Pick label="Over it" on={false} onPress={() => act({ type: 'look', id: 'head', answer: 'even' })} testID="ly1-answer-even" style={k_.fill} /><Pick label="A little forward" on={false} onPress={() => act({ type: 'look', id: 'head', answer: 'forward' })} testID="ly1-answer-forward" style={k_.fill} /></View>
              : <View style={p.three}><Btn small kind="quiet" label={look === 'knees' ? 'Both over the toes' : 'Even'} onPress={() => touch(look, 'even')} testID="ly1-answer-even" style={k_.fill} /><Btn small kind="quiet" label="Can’t tell" onPress={() => act({ type: 'look', id: look, answer: 'skip' })} testID="ly1-answer-skip" style={k_.fill} /></View>}
            <Undo at="look" />
          </>
        ) : phase === 'count' && now ? (
          <>
            <T size={16} color={c.soft} centre>{COUNTS[now.id].how}</T>
            {counter.running ? <Btn kind="accent" label={`Stop at ${counter.n}`} onPress={counter.stop} testID="ly1-stop" /> : <View style={p.three}><Btn label={`Start ${sideWord(now.side).toLowerCase()}`} onPress={() => counter.begin(now.id, now.side)} testID="ly1-begin" style={k_.fill} /><Btn kind="quiet" label="Use sample" onPress={() => act({ type: 'fill' })} testID="ly1-fill" /></View>}
          </>
        ) : (
          <>
            <T size={24} w={2} centre>{s.round === 2 ? compare(s).title : finding.title}</T>
            {s.step === 'why' ? <Rise style={k_.gap8}><T>{finding.why}</T>{big ? null : <T size={16} color={c.soft}>{COMMON}</T>}</Rise> : <View style={small ? k_.between : null}><Press onPress={() => act({ type: 'step', to: 'why' })} label="Why" testID="ly1-why" style={p.mid}><T w={1} color={c.main}>Why?</T><Icon name="chevron-down" size={18} color={c.main} /></Press>{small ? <SeeLink style={k_.shrink} /> : null}</View>}
            <Btn label={s.added ? 'Back to my plan' : 'What to do about it'} after="arrow-right" onPress={() => act({ type: 'step', to: s.added ? 'done' : 'moves' })} testID="ly1-next" />
            {s.step === 'why' || small ? null : <SeeLink style={p.mid} />}
          </>
        )}
      </View>
    </View>
  );
}

type PlanProps = { extra: boolean; setExtra: (on: boolean) => void; open: MoveId; setOpen: (id: MoveId) => void };
/** The same split, now for the work: each side has its own sets, and their lengths can be compared at a glance. */
function Plan({ extra, setExtra, open, setOpen }: PlanProps) {
  const f = useFlow(), { s, act, small } = f, c = useLook(), [again, setAgain] = useState(0), short = findingOf(s).side, setsFor = (id: typeof open, side: Side) => doseOf(s, id).sets + (extra && MOVES[id].each && short === side ? 1 : 0);
  const m = MOVES[open], place = s.step === 'place', done = s.step === 'done';
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}><IconBtn icon="chevron-left" label="Back" bg="transparent" onPress={() => act({ type: 'step', to: done ? 'place' : place ? 'moves' : 'noticed' })} testID="ly1-back" style={p.back} /><T size={20} w={2} style={k_.fill} accessibilityRole="header">{done ? 'In your plan' : place ? 'Where they go' : 'Left and right, on purpose'}</T></View>
      <ScrollView contentContainerStyle={[p.plan, { paddingBottom: 20 }]}>
        <Hurt />
        {place ? <><PlaceRow /><Undo at="place" /></> : (
          <>
            {!done ? (
              <View style={{ height: small ? 190 : 268 }}>
                <Body style={k_.fill} pose={m.id} play again={again} lit={[m.muscle]} mirror={m.id === 'hipstand' ? short !== 'R' : true} side={m.id === 'hipstand' ? 'L' : 'both'} shots={[{ yaw: m.id === 'chin' ? 1.3 : m.id === 'hipstand' ? 0.2 : Math.PI * 0.85 }]} label={`${m.name}, shown twice`} />
                <IconBtn icon="rotate-ccw" label="Show it again" onPress={() => setAgain(again + 1)} bg={c.panel} style={p.replay} />
              </View>
            ) : <T color={c.soft}>{`${placeWords(s)}, ${extraMinutes(s) ? `+${extraMinutes(s)} min` : 'no extra time'}. Next check ${againOn(s)}.`}</T>}
            {s.moves.map((id) => {
              const on = open === id && !done, x = MOVES[id], d = doseOf(s, id);
              return (
                <View key={id} style={[p.move, on && { backgroundColor: c.panel }]}>
                  <Press onPress={() => setOpen(id)} label={`${x.name}, ${MUSCLES[x.muscle].name}`} testID={`ly1-move-${id}`} style={p.name}><T size={18} w={1} centre>{x.name}</T><T size={16} color={c.soft} centre>{MUSCLES[x.muscle].name}</T></Press>
                  {x.each ? <View style={p.sides}>{both((side) => <View key={side} style={[k_.fill, k_.gap8]}><T size={17} num color={sideColor(c, side)} style={side === 'R' ? p.right : undefined}>{`${setsFor(id, side)} × ${d.n}${x.unit === 's' ? ' s' : ''}`}</T><Bar value={setsFor(id, side)} most={5} color={sideColor(c, side)} height={12} from={side === 'L' ? 'right' : 'left'} /></View>)}</View>
                    : <T size={17} num centre>{`${d.sets} × ${d.n}, both together`}</T>}
                  {on ? <Rise style={k_.gap8}><T centre>{x.cues[0]}. {x.cues[1]}.</T><View style={p.edit}><IconBtn icon="minus" label="Less" onPress={() => act({ type: 'dose', id, by: -1 })} /><SwapRow id={id} onSwap={setOpen} style={k_.fill} /><IconBtn icon="plus" label="More" onPress={() => act({ type: 'dose', id, by: 1 })} testID="ly1-more" /></View><HurtLink id={id} style={p.mid} /></Rise> : null}
                  <Undo at={`move-${id}`} />
                </View>
              );
            })}
            {short && !done ? <Press onPress={() => setExtra(!extra)} label={`One more set on the ${sideWord(short).toLowerCase()}`} accessibilityState={{ checked: extra }} accessibilityRole="switch" testID="ly1-extra" style={[p.extra, { backgroundColor: c.tint }]}><T w={1} style={k_.fill}>{`One more set on the ${sideWord(short).toLowerCase()}`}</T><View style={[p.track, { backgroundColor: extra ? c.main : c.line }, extra && p.trackOn]}><View style={p.knob} /></View></Press> : null}
            {done ? <Flags /> : null}
          </>
        )}
      </ScrollView>
      <View style={[p.foot, { paddingBottom: f.bottom }]}>
        {done ? <><View style={p.three}><Btn small kind="quiet" label="Change" onPress={() => act({ type: 'step', to: 'moves' })} style={k_.fill} testID="ly1-change" /><Btn small kind="quiet" label="Take out" onPress={() => act({ type: 'remove' })} style={k_.fill} testID="ly1-remove" /></View><Btn label="Check again now" onPress={() => act({ type: 'recheck' })} testID="ly1-recheck" /><SeeLink style={p.mid} /></>
          : place ? <><Undo at="added" /><Btn label="Add to my plan" onPress={() => act({ type: 'commit' })} testID="ly1-next" /></> : <Btn label={s.added ? 'Keep these' : 'Choose when'} after="arrow-right" onPress={() => act({ type: 'step', to: 'place' })} testID="ly1-next" />}
      </View>
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, minHeight: 46 }, back: { marginLeft: -14 }, grow: { flexGrow: 1, justifyContent: 'center' }, right: { textAlign: 'right' }, mid: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 },
  zone: { position: 'absolute', height: 64, justifyContent: 'center' }, zoneL: { left: 0, paddingLeft: 24, alignItems: 'flex-start' }, zoneR: { right: 0, paddingRight: 24, alignItems: 'flex-end' }, ring: { width: 34, height: 34, borderRadius: 17, borderWidth: 3 },
  count: { position: 'absolute', gap: 2 }, sideL: { left: 24, alignItems: 'flex-start' }, sideR: { right: 24, alignItems: 'flex-end' }, redo: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }, start: { marginTop: 8, paddingHorizontal: 20 },
  foot: { paddingHorizontal: 22, paddingTop: 10, gap: 12 }, three: { flexDirection: 'row', gap: 8 }, plan: { paddingHorizontal: 18, gap: 10 }, replay: { position: 'absolute', right: 4, bottom: 8 },
  move: { borderRadius: 26, paddingHorizontal: 16, paddingVertical: 10, gap: 8 }, name: { minHeight: 48, justifyContent: 'center' }, sides: { flexDirection: 'row', gap: 6 }, edit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  extra: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 26, minHeight: 56, paddingHorizontal: 20, paddingVertical: 8 }, track: { width: 52, height: 30, borderRadius: 15, padding: 3, alignItems: 'flex-start' }, trackOn: { alignItems: 'flex-end' }, knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#ffffff' },
});
