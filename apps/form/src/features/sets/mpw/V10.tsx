// 10. One lent workout, itemised. Today's workout runs once with everything members have. Afterwards the thirty-five minutes
// come back as a line with four marks: what membership did, when, and by how much. Each can be kept or put back, for free.
// Only then comes the price, with a graph that shows yearly against monthly for as long as you think you will stay.
import { useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { money, paidAfter, PRICE, yearWinsFrom } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, Panel, PriceLines, s as k, Standing, T, Tap, useGlide, useSet } from './kit';
import { isMember, outcome } from './store';
import { RING, ROUND, u } from './tokens';

type Item = { at: number; move: string; reps: number; kg: number; set: string; what: string; was: string; now: string; why: string };
/** What membership did in the lent workout, in minutes from its start. */
const ITEMS: readonly Item[] = [
  { at: 9, move: 'Goblet squat', reps: 8, kg: 14, set: 'Set 3 of 3', what: 'Weight', was: '12 kg', now: '14 kg', why: 'Set two had three reps to spare.' },
  { at: 16, move: 'Floor press', reps: 10, kg: 8, set: 'Set 2 of 3', what: 'Rest', was: '90 s', now: '60 s', why: 'You were ready early, twice.' },
  { at: 24, move: 'One-arm row', reps: 10, kg: 10, set: 'Set 2 of 2', what: 'Sets', was: '3', now: '2', why: 'Your grip went first last week.' },
  { at: 30, move: 'Calf raise', reps: 12, kg: 0, set: 'Set 1 of 2', what: 'Added', was: '0 min', now: '5 min', why: 'Ankles and calves, in the time you saved.' },
];
const MINUTES = 35;

export function V10() {
  const { state, send, look, start } = useSet(), member = isMember(state), [run, setRun] = useState<number | null>(start === 'workout' ? 0 : null), [done, setDone] = useState(start !== 'home' && start !== 'workout'), [back, setBack] = useState<readonly number[]>([]), [own, setOwn] = useState(false);
  const toggle = (i: number) => setBack(back.includes(i) ? back.filter((x) => x !== i) : [...back, i]);
  if (state.view === 'ask') return <Receipt back={back} toggle={toggle} />;
  if (run !== null) return <Running at={run} next={() => { if (run < ITEMS.length - 1) setRun(run + 1); else { setRun(null); setDone(true); send({ type: 'open' }); } }} leave={() => setRun(null)} />;
  const kept = ITEMS.length - back.length;
  return (
    <Page tabs="workout">
      <Head name="Workout" />
      <T r="title" header style={s.title}>{done ? 'Done, 35 minutes' : 'Full-body strength'}</T>
      {done ? null : <View style={s.figures}><Fig n="35" text="minutes" /><Fig n="5" text="movements" /><Fig n="13" text="sets" /></View>}
      {done && own && !member ? (
        <View style={s.after}>
          <T c="soft">On your own numbers, and saved. Nothing in your plan was changed.</T>
          <Link label="Lend me the next one" testID="mpw-lend-next" onPress={() => { setOwn(false); setDone(false); }} />
        </View>
      ) : done ? (
        <View style={s.after}>
          <T c="soft">{member ? 'Every workout now runs like this one.' : `${kept === 0 ? 'Everything is as it was before.' : `${kept === 1 ? 'One change stays' : `${['', '', 'Two', 'Three', 'Four'][kept]} changes stay`} in your plan.`} The next workout runs on your own numbers.`}</T>
          <Panel style={s.kept}><Timeline picked={null} back={back} />{ITEMS.map((item, i) => <View key={item.at} style={k.between}><T r="strong">{item.move}</T><T c="soft">{back.includes(i) ? `${item.what.toLowerCase()} ${item.was}, as before` : `${item.what.toLowerCase()} ${item.now}`}</T></View>)}</Panel>
          {member ? <Standing /> : null}
          <Link label="Look at the list again" testID="mpw-open" onPress={() => send({ type: 'open' })} />
        </View>
      ) : (
        <>
          <Panel tone="wash" style={s.lent}><T r="head">This one runs like a member’s</T><T>It sets weights, rest and sets as you go. It happens once, it is free, and afterwards you see exactly what it did.</T></Panel>
          <Button label="Begin" testID="mpw-begin" onPress={() => setRun(0)} style={s.gap} />
          <Button plain label="Begin on my own numbers" testID="mpw-own" onPress={() => { setOwn(true); setDone(true); }} style={s.small} />
          <T r="small" c="soft" style={s.small}>On your own numbers, nothing is changed and nothing is asked.</T>
        </>
      )}
      <View style={{ backgroundColor: look.paper }} />
    </Page>
  );
}
function Fig({ n, text, tall }: { n: string; text: string; tall?: boolean }) { return <View style={k.fill}><T r="number" size={tall ? 84 : 36}>{n}</T><T r="small" c="soft">{text}</T></View>; }

/** The workout itself, short. The numbers and Log set never move; what changed is said in one fixed place above them. */
function Running({ at, next, leave }: { at: number; next: () => void; leave: () => void }) {
  const { look, big } = useSet(), item = ITEMS[at];
  return (
    <Page dock={<Button label={at === ITEMS.length - 1 ? 'Log the last set' : 'Log set'} testID="mpw-log" onPress={next} />}>
      <Head name={`${item.at} minutes in`} onClose={leave} />
      <Timeline picked={at} back={[]} upTo={at} />
      <T r="title" size={34} header style={s.moving}>{item.move}</T>
      <T c="soft">{item.set}</T>
      <View style={[s.changeBox, big && s.loose]}><Appear key={at} style={[s.change, { backgroundColor: look.wash, borderRadius: look.corner.panel }]}><T r="strong">{`${item.what}: ${item.was} to ${item.now}`}</T><T c="soft">{item.why}</T></Appear></View>
      <View style={s.figures}><Fig tall n={`${item.reps}`} text="reps" /><Fig tall n={item.kg ? `${item.kg}` : '0'} text={item.kg ? 'kg' : 'kg, your own weight'} /></View>
      <T c="soft" style={s.then}>{at === ITEMS.length - 1 ? 'Then you are done.' : `Later: ${ITEMS[at + 1].move.toLowerCase()}.`}</T>
    </Page>
  );
}

/** Thirty-five minutes from left to right, with a mark where something was changed. */
function Timeline({ picked, onPick, back, upTo }: { picked: number | null; onPick?: (i: number) => void; back: readonly number[]; /** While the workout runs: only what has happened so far. */ upTo?: number }) {
  const { look } = useSet();
  return (
    <View>
      <View style={s.lane}>
        <View style={[s.rail, { backgroundColor: look.quiet }]} />
        {upTo === undefined ? null : <View style={[s.rail, s.gone, { width: `${(ITEMS[upTo].at / MINUTES) * 100}%`, backgroundColor: look.accent }]} />}
        {ITEMS.map((item, i) => {
          if (upTo !== undefined && i > upTo) return null;
          const on = picked === i, off = back.includes(i), dot = <View style={[s.mark, { backgroundColor: off ? look.surface : look.accent, borderColor: off ? look.soft : look.accent }, on && s.markOn]} />;
          return onPick
            ? <Tap key={item.at} role="radio" on={on} label={`Minute ${item.at}: ${item.what}, ${item.was} to ${item.now}${off ? ', put back' : ''}`} testID={`mpw-item-${i}`} onPress={() => onPick(i)} style={[s.spot, { left: `${(item.at / MINUTES) * 100}%` }]}>{dot}</Tap>
            : <View key={item.at} style={[s.spot, { left: `${(item.at / MINUTES) * 100}%` }]}>{dot}</View>;
        })}
      </View>
      <View style={k.between}><T r="small" c="soft">0 min</T><T r="small" c="soft">{`${MINUTES} min`}</T></View>
    </View>
  );
}

function Receipt({ back, toggle }: { back: readonly number[]; toggle: (i: number) => void }) {
  const { state, send, look, big, openInfo } = useSet(), [picked, setPicked] = useState(0), [price, setPrice] = useState(state.status !== 'idle'), item = ITEMS[picked], off = back.includes(picked), member = isMember(state);
  const buttons = outcome(state) ? <Answer /> : member ? <Button plain label="Back to workouts" testID="mpw-away" onPress={() => send({ type: 'home' })} /> : (
    <View style={s.dock}>
      <PriceLines />
      <View style={[k.pair, big && k.column]}><Button plain label="Once was enough" testID="mpw-no" onPress={() => send({ type: 'decline' })} style={big ? null : [k.fill, s.pad]} /><Button label="Start free week" testID="mpw-yes" onPress={() => send({ type: 'buy' })} style={big ? null : [k.fill, s.pad]} /></View>
      <Legal />
    </View>
  );
  return (
    <Page dock={buttons}>
      <Head name="Your lent workout" onClose={() => send({ type: member ? 'home' : 'decline' })} />
      <T r="title" header style={s.title}>Four things it did for you</T>
      <Panel style={s.receipt}>
        <Timeline picked={picked} onPick={setPicked} back={back} />
        <Appear key={picked} rise={0} style={s.item}>
          <T c="soft">{`Minute ${item.at}, ${item.move.toLowerCase()}`}</T>
          <View style={s.fromTo}><T r="strong">{item.what}</T><T r="number" size={24} c="soft" style={off ? null : s.struck}>{item.was}</T><T r="number" size={36} c={off ? 'soft' : 'ink'} style={off ? s.struck : null}>{item.now}</T></View>
          <T>{item.why}</T>
        </Appear>
        <View style={[k.wrap, s.itemLinks]}>
          <Link label={off ? 'Use it again' : 'Put it back'} icon={off ? 'redo-2' : 'undo-2'} testID="mpw-put-back" onPress={() => toggle(picked)} />
          <Link label={picked === ITEMS.length - 1 ? 'First one' : 'Next one'} testID="mpw-next" onPress={() => setPicked((picked + 1) % ITEMS.length)} />
        </View>
      </Panel>
      <View style={[k.between, s.total]}><T c="soft">Paid for this workout</T><T r="number" size={24}>$0.00</T></View>
      <T c="soft">Members train like this every time. They also ask Coach without a limit, and see their own film beside the movement.</T>
      <View style={[k.wrap, s.itemLinks]}>
        <Link label={price ? 'Hide the graph' : 'What it costs over time'} on={price} testID="mpw-graph" onPress={() => setPrice(!price)} />
        <Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} />
      </View>
      {price ? <Appear><Costs /></Appear> : null}
    </Page>
  );
}

const TALL = 130, TOP = paidAfter('month', 12);
/** What has been paid by the end of each month. Drag or tap to the month you think you would stop. */
function Costs() {
  const { look, send, state } = useSet(), [month, setMonth] = useState(6), [w, setW] = useState(320), box = useRef<View | null>(null), left = useRef(0), cross = yearWinsFrom();
  const x = (m: number) => ((m - 0.5) / 12) * w, y = (v: number) => TALL - (v / TOP) * (TALL - u * 3), at = useGlide(x(month));
  const monthly = paidAfter('month', month), yearly = PRICE.year, cheaper = monthly < yearly ? 'month' : 'year', diff = money(Math.abs(Math.round((monthly - yearly) * 100)) / 100);
  const move = (px: number) => setMonth(Math.min(12, Math.max(1, Math.ceil(((px - left.current) / w) * 12))));
  const steps = Array.from({ length: 12 }, (_, i) => `${i ? 'L' : 'M'}${x(i + 1)} ${y(paidAfter('month', i + 1))}`).join(' ');
  return (
    <Panel style={s.costs}>
      <T r="head" live testID="mpw-stay">{`If you stay ${month} ${month === 1 ? 'month' : 'months'}`}</T>
      <View style={k.between}>
        <View style={k.fill}><View style={s.name}><View style={[s.key, { backgroundColor: look.soft }]} /><T r="small" c="soft">Monthly</T></View><T r="number" size={28}>{money(monthly)}</T></View>
        <View style={k.fill}><View style={s.name}><View style={[s.key, { backgroundColor: look.accent }]} /><T r="small" c="soft">Yearly</T></View><T r="number" size={28}>{money(yearly)}</T></View>
      </View>
      <View ref={box} accessible accessibilityRole="adjustable" accessibilityLabel="Months you would stay" accessibilityValue={{ min: 1, max: 12, now: month, text: `${month} months, monthly ${money(monthly)}, yearly ${money(yearly)}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => setMonth(Math.min(12, Math.max(1, month + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))} testID="mpw-costs"
        style={s.graph} onLayout={(e) => setW(e.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => { const px = e.nativeEvent.pageX; box.current?.measureInWindow((bx) => { left.current = bx; move(px); }); }} onResponderMove={(e) => move(e.nativeEvent.pageX)}>
        <Animated.View pointerEvents="none" style={[s.now, { backgroundColor: look.quiet, width: w / 12, transform: [{ translateX: Animated.subtract(at, w / 24) }] }]} />
        <Svg width={w} height={TALL} pointerEvents="none" style={s.lines}>
          <Line x1={0} y1={TALL} x2={w} y2={TALL} stroke={look.line} strokeWidth={1} />
          <Path d={steps} stroke={look.soft} strokeWidth={2} fill="none" strokeLinejoin="round" />
          <Line x1={x(1)} y1={y(yearly)} x2={x(12)} y2={y(yearly)} stroke={look.accent} strokeWidth={2} />
          <Circle cx={x(month)} cy={y(monthly)} r={5} fill={look.soft} stroke={look.surface} strokeWidth={2} /><Circle cx={x(month)} cy={y(yearly)} r={5} fill={look.accent} stroke={look.surface} strokeWidth={2} />
        </Svg>
      </View>
      <View style={k.between}><T r="small" c="soft">1 month</T><T r="small" c="soft">12 months</T></View>
      <View style={k.row}>
        <Tap label="One month less" testID="mpw-month-less" disabled={month === 1} onPress={() => setMonth(month - 1)} style={[k.round, { backgroundColor: look.quiet }]}><T r="head" style={k.centre}>−</T></Tap>
        <T r="small" style={k.fill}>{`${cheaper === 'month' ? 'Monthly' : 'Yearly'} costs ${diff} less. ${month < cross ? 'Yearly is one charge, at the start.' : `Yearly wins from month ${cross}.`}`}</T>
        <Tap label="One month more" testID="mpw-month-more" disabled={month === 12} onPress={() => setMonth(month + 1)} style={[k.round, { backgroundColor: look.quiet }]}><T r="head" style={k.centre}>+</T></Tap>
      </View>
      {state.billing === cheaper ? <T r="small" c="soft">{`You have ${cheaper === 'month' ? 'monthly' : 'yearly'} chosen below.`}</T> : <Link label={`Choose ${cheaper === 'month' ? 'monthly' : 'yearly'}`} testID="mpw-choose" onPress={() => send({ type: 'bill', billing: cheaper })} />}
    </Panel>
  );
}

const s = StyleSheet.create({
  title: { marginTop: u, marginBottom: u * 3 }, figures: { flexDirection: 'row', gap: u * 4, marginTop: u * 2 }, after: { gap: u * 4 }, lent: { marginTop: u * 6, gap: u * 1.5 }, gap: { marginTop: u * 5 }, small: { marginTop: u * 2.5 },
  moving: { marginTop: u * 4 }, then: { marginTop: u * 6 }, gone: { position: 'absolute', left: 0, marginRight: 0 },
  changeBox: { height: u * 32, justifyContent: 'center' }, loose: { height: 'auto', marginVertical: u * 4 }, change: { padding: u * 4, gap: u }, lane: { height: u * 12, justifyContent: 'center', marginRight: u * 3 }, rail: { height: u * 2.5, borderRadius: ROUND, marginRight: -u * 3 },
  spot: { position: 'absolute', width: u * 12, height: u * 12, marginLeft: -u * 6, alignItems: 'center', justifyContent: 'center' }, mark: { width: u * 4.5, height: u * 4.5, borderRadius: ROUND, borderWidth: RING }, markOn: { width: u * 7, height: u * 7 },
  kept: { gap: u * 2 }, receipt: { gap: u * 2, paddingVertical: u * 4 }, item: { gap: u, minHeight: u * 24 }, fromTo: { flexDirection: 'row', alignItems: 'baseline', gap: u * 3, flexWrap: 'wrap' }, struck: { textDecorationLine: 'line-through' }, itemLinks: { columnGap: u * 6 }, total: { marginTop: u * 4, marginBottom: u * 2 },
  dock: { gap: u * 1.5 }, pad: { paddingHorizontal: u * 2 }, costs: { gap: u * 2.5, marginTop: u * 2 }, name: { flexDirection: 'row', alignItems: 'center', gap: u * 2 }, key: { width: u * 4, height: u, borderRadius: ROUND }, graph: { height: TALL }, lines: { position: 'absolute', top: 0, left: 0, zIndex: 1 }, now: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: u * 2 },
});
