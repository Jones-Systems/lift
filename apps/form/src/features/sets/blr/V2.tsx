// 2. Standard: the screen is your two sides. Left hand, left half; right hand, right half. Tap a half when that side stops
// and the turn passes to the other, the way two players share a chess clock. Nothing is typed, and the two levels that
// build up are the whole story.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { last, Name, other, SIDES, tests, TODAY, type Side } from './model';
import { Btn, Chip, Enter, Go, Page, Press, Row, s, Sudden, T, useClock, useGlide, useLook, useRoomy, useStage } from './kit';
import { sp, tint } from './tokens';

const TURNS = 3, TALL = 92, FORGOT = 90, lastTime = last(tests.carry.done);
type Times = Record<Side, number[]>;
const none: Times = { left: [], right: [] }, sample: Times = { left: [38, 34, 31], right: [45, 41, 40] };
const best = (n: readonly number[]) => (n.length ? Math.max(...n) : 0);

export function V2({ state }: { state: string }) {
  const [at, setAt] = useState<'today' | 'carry'>(state && !['saved', 'lower', 'later'].includes(state) ? 'carry' : 'today'), [times, setTimes] = useState<Times>(state === 'done' || state === 'saved' ? sample : state === 'lower' ? { left: [26, 24, 21], right: sample.right } : state === 'right' ? { left: [38], right: [] } : none);
  const [turn, setTurn] = useState<Side | null>(null), [next, setNext] = useState<Side | null>(state === 'right' ? 'right' : null), [saved, setSaved] = useState(state === 'saved' || state === 'lower'), [swapped, setSwapped] = useState(false), [later, setLater] = useState(state === 'later'), [before, setBefore] = useState<Record<Side, number>>(state === 'later' ? { left: best(sample.left), right: best(sample.right) } : { left: lastTime.left ?? 0, right: lastTime.right ?? 0 });
  const clock = useClock(), look = useLook(), glide = useGlide(), roomy = useRoomy(), { height, short, bottom } = useStage();
  const total = times.left.length + times.right.length, done = times.left.length >= TURNS && times.right.length >= TURNS, forgot = turn !== null && clock.secs >= FORGOT, missed = SIDES.find((x) => !times[x].length) ?? null, lower = SIDES.some((x) => times[x].length > 0 && best(times[x]) <= before[x] - tests.carry.least);

  // After one side stops there is a moment to change hands, then the other side's clock runs.
  useEffect(() => { if (!next) return undefined; const id = setTimeout(() => begin(next), 2400); return () => clearTimeout(id); });
  const begin = (side: Side) => { setNext(null); setTurn(side); clock.start(); };
  const end = (side: Side, secs: number) => {
    const after = { ...times, [side]: [...times[side], secs] }; clock.clear(); setTurn(null); setTimes(after);
    if (after[other(side)].length < TURNS) setNext(other(side)); else if (after[side].length < TURNS) setNext(side);
  };
  const tap = (side: Side) => { if (done) return; if (turn) { if (turn === side) end(side, clock.secs); return; } begin(next ?? side); };
  const undo = () => {
    setNext(null); if (turn) { clock.clear(); setTurn(null); return; }
    const from: Side | null = !total ? null : times.left.length === times.right.length ? 'right' : times.left.length > times.right.length ? 'left' : 'right';
    if (from) setTimes({ ...times, [from]: times[from].slice(0, -1) });
  };
  const flip = () => { setTimes({ left: times.right, right: times.left }); setSwapped(!swapped); if (turn) setTurn(other(turn)); if (next) setNext(other(next)); };

  if (at === 'today') return (
    <Page name={saved ? 'Today, carries saved' : 'Today'} tab="today" foot={saved ? <Btn kind="quiet" label="See next Thursday" onPress={() => { setBefore({ left: best(times.left) || before.left, right: best(times.right) || before.right }); setSaved(false); setLater(true); }} testID="see-later" /> : <Btn label="Start" onPress={() => { setTimes(none); setAt('carry'); }} testID="start" />}>
      <View style={s.gap4}><T r="small" color={look.soft}>{later ? 'Thursday, January 7' : TODAY}</T><T r="title" header>{saved ? 'Carries done' : 'One-hand carry'}</T><T r="strong">{saved ? 'Full body, 20 minutes left' : 'First of four today'}</T></View>
      {saved ? (
        <Enter style={st.block}>
          {lower ? <Sudden /> : null}
          <T testID="summary">{missed ? `Your ${other(missed)} held for ${best(times[other(missed)])} seconds. The ${missed} had no turn, so there’s nothing to compare today.` : `Your left held for ${best(times.left)} seconds and your right for ${best(times.right)}. Last time it was ${before.left} and ${before.right}.`}</T>
          <T>{missed ? 'A turn you miss is never made up later.' : lower ? 'One shorter day isn’t a change. If it goes on, or a hand feels different, ask a doctor.' : best(times.left) >= before.left + tests.carry.least ? 'The left is holding on longer than it did.' : 'A few seconds either way comes and goes, so the plan stays as it is.'} Next time the left goes first again.</T>
          <Go label="Change something" onPress={() => { setSaved(false); setAt('carry'); }} testID="change" />
          {lower ? null : <Sudden />}
        </Enter>
      ) : (
        <View style={st.block}>
          <Press label={`Start. Last time, left ${before.left} seconds, right ${before.right}`} onPress={() => { setTimes(none); setAt('carry'); }} testID="small-halves" style={[st.small, { height: short ? 150 : 230 }]}>
            {SIDES.map((side) => (
              <View key={side} style={[st.half, side === 'left' ? st.leftHalf : st.rightHalf, { backgroundColor: look.quiet }]}>
                <View style={[st.level, { height: `${(before[side] / TALL) * 100}%`, backgroundColor: tint.level }]} />
                <View style={st.smallWords}><T r="head">{Name[side]}</T><T>{`${before[side]} last time`}</T></View>
              </View>
            ))}
          </Press>
          {later ? <T testID="last-time">{roomy ? 'The left goes first again.' : 'The left goes first again. A line on each half shows where last time ended.'}</T> : <T>Three turns with each hand, 25 lb. Tap the left half when your left hand stops, and the right hand’s turn begins.</T>}
          <T color={look.soft}>Clear the floor, and keep a wall within reach.</T>
        </View>
      )}
    </Page>
  );

  const words = (side: Side): [string, string] => {
    if (done) return [`${best(times[side])}`, 'seconds, your longest'];
    if (turn === side) return [`${clock.secs}`, forgot ? '' : 'Tap when it stops'];
    if (next === side) return ['', times[other(side)].length || times[side].length ? 'Change hands. Tap to go now.' : ''];
    if (turn || next) return [times[side].length ? `${last(times[side])}` : '', times[side].length ? 'Resting' : 'Waiting'];
    return ['', side === 'left' && total === 0 ? 'Tap to begin. It goes first while it’s fresh.' : total === 0 ? 'Or begin here' : times[side].length <= times[other(side)].length ? 'Tap to go' : 'Resting'];
  };
  return (
    <View style={[s.fill, { backgroundColor: look.paper }]}>
      <Page name={done ? 'Carries, both sides done' : turn ? `Carry, ${turn} hand` : 'Carry'} still plain onBack={() => { clock.clear(); setTurn(null); setNext(null); setAt('today'); }} backLabel="Today" head={(
        <Row style={[s.between, { paddingHorizontal: look.gutter, paddingBottom: sp[12] }]}><T r="strong">One-hand carry, 25 lb</T><T r="small" color={look.soft}>{done ? 'All turns done' : `Turn ${Math.min(TURNS, Math.min(times.left.length, times.right.length) + 1)} of ${TURNS}`}</T></Row>
      )}>
        <View style={st.halves} testID="halves">
          {SIDES.map((side) => {
            const mine = turn === side || next === side || (!turn && !next && !total && side === 'left'), [number, line] = words(side), level = done ? best(times[side]) : turn === side ? clock.secs : last(times[side]) ?? 0;
            return (
              <Press key={side} testID={`half-${side}`} label={`${Name[side]} hand. ${number ? `${number} seconds. ` : ''}${line}`} onPress={() => tap(side)} style={[st.half, side === 'left' ? st.leftHalf : st.rightHalf, { backgroundColor: mine ? '#dcebe5' : look.quiet }, glide('background-color', 260)]}>
                <View pointerEvents="none" style={[st.level, { height: `${Math.min(1, level / TALL) * 100}%`, backgroundColor: mine || done ? '#b9d6cb' : '#d3dfe1' }, turn === side ? null : glide('height', 420)]} />
                {roomy ? null : <View pointerEvents="none" style={[st.lastLine, { bottom: `${Math.min(1, before[side] / TALL) * 100}%`, borderColor: look.edge }]} />}
                <View style={[st.halfWords, short && st.halfShort]}>
                  <T r="head">{Name[side]}</T>
                  <T r="number" size={short ? 64 : 80} live={false} testID={`secs-${side}`}>{number || ' '}</T>
                  <T center>{line}</T>
                  {forgot && turn === side ? <Enter style={s.gap8}><T r="strong" center>Still carrying?</T><Chip label={`Use last time, ${before[side]}`} onPress={() => end(side, before[side])} testID="use-last" style={st.white} /></Enter> : null}
                </View>
                <T r="small" center style={st.past} color={look.ink}>{times[side].length ? times[side].join('   ') : ' '}</T>
              </Press>
            );
          })}
        </View>
        <View style={{ paddingHorizontal: look.gutter, paddingBottom: bottom + 8, paddingTop: sp[10], gap: sp[6], minHeight: height < 700 ? 120 : 136 }}>
          {swapped ? <T r="small" live testID="swapped">Every turn moved to the other hand.</T> : null}
          <Row style={st.tools}>
            <Go label="Undo" icon="undo-2" onPress={undo} testID="undo" />
            <Go label="Wrong hand" icon="repeat" onPress={flip} testID="flip" />
          </Row>
          <Btn label={done ? 'Save' : 'Finish early'} kind={done ? 'main' : 'quiet'} disabled={!total} onPress={() => { clock.clear(); setTurn(null); setNext(null); setSwapped(false); setSaved(true); setAt('today'); }} testID="save" />
        </View>
      </Page>
    </View>
  );
}

const st = StyleSheet.create({
  block: { gap: sp[14], marginTop: sp[24] }, small: { flexDirection: 'row', gap: sp[4], marginHorizontal: -sp[24] }, smallWords: { flex: 1, alignItems: 'center', paddingTop: sp[20], gap: sp[2] }, halves: { flex: 1, flexDirection: 'row', gap: sp[4] }, half: { flex: 1, overflow: 'hidden', justifyContent: 'space-between', alignItems: 'stretch' }, leftHalf: { borderTopRightRadius: sp[28], borderBottomRightRadius: sp[28] }, rightHalf: { borderTopLeftRadius: sp[28], borderBottomLeftRadius: sp[28] },
  level: { position: 'absolute', left: 0, right: 0, bottom: 0 }, lastLine: { position: 'absolute', left: sp[24], right: sp[24], borderTopWidth: sp[2], borderStyle: 'dashed' }, halfWords: { flex: 1, alignItems: 'center', paddingTop: sp[34], paddingHorizontal: sp[14], gap: sp[10] }, halfShort: { paddingTop: sp[18], gap: sp[4] }, past: { paddingBottom: sp[18] }, white: { backgroundColor: tint.white }, tools: { justifyContent: 'space-between' },
});
