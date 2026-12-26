// Workout: a line-up of everything in it before it starts, then one instrument that changes mood between work, rest and
// pause. Nothing starts by opening the tab.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { movement, type PlanItem } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, elapsedSeconds, isLogged, itemDone, itemSummary, loggedCount, minutesFor, neighbour, setCount, setText, weightText, type Session } from '../lab/model';
import { useNow } from '../lab/useLab';
import { AfterImages, Figure, raisedBy } from './figure';
import { Give, LinkBtn, Primary, Roll, RoundBtn, spring, Swing, Txt } from './kit';
import { Pause } from './pause';
import { Beads, Comet, Drifter, FloorLight, RingArcs, useMood, useRingPlan, type SetLook } from './ring';
import { ring, ringStyles } from './ring.tokens';
import { CountArc, Pool, RestClock, RestControls, RestNudges, RestPanel, RestWords } from './rest';
import { dockRoom } from './shell.tokens';
import { c } from './tokens';
import { dial, lineup, room, w } from './workout.tokens';

export function Workout() {
  const { state } = useApp();
  return state.session ? <Live session={state.session} /> : <Ready />;
}

/* ---------------- how to do it ---------------- */

export function HowTo({ item }: { item: PlanItem }) {
  const m = movement(item.move);
  return (
    <View style={w.how}>
      <View style={w.howArt}><View><FloorLight size={190} id="t2how" raised={190 * -0.135} /><Figure move={item.move} size={190} weight={item.sets.some((set) => set.kg > 0)} /></View></View>
      {m.steps.map((step, i) => (
        <View key={step} style={w.howStep}><View style={w.howNumber}><Txt kind="strong" tone={c.lime}>{i + 1}</Txt></View><Txt style={w.shrink}>{step}</Txt></View>
      ))}
      <Txt tone={c.soft}>{m.why}</Txt>
      <View style={w.howSets}>{item.sets.map((set, i) => <View key={i} style={w.howSet}><Txt kind="smallStrong">Set {i + 1}: {setText(item.move, set)}</Txt></View>)}</View>
    </View>
  );
}

/* ---------------- before it starts ---------------- */

const inSentence = (title: string) => title.charAt(0).toLowerCase() + title.slice(1);
/** "3 sets of 8–10 reps, 12–14 kg" */
function plainly(it: PlanItem): string {
  const sum = itemSummary(it);
  return `${sum.sets} of ${sum.reps}, ${sum.weight === 'Bodyweight' ? 'bodyweight' : sum.weight}`;
}

function Ready() {
  const { state, act, openSheet } = useApp();
  const { height, width, top, bottom, short, large } = useDevice();
  const { workout } = state;
  const { items } = workout;
  const minutes = minutesFor(items);
  const [area, setArea] = useState(0);
  const pitch = Math.max(short ? 58 : 66, Math.min(lineup.pitchMax, (area - 8) / items.length));
  const spot = Math.min(lineup.spotMax, pitch - (short ? 4 : 10), width < lineup.narrow ? lineup.spotNarrow : lineup.spotMax);
  const laneHeight = pitch * items.length;
  const show = (it: PlanItem) => openSheet({ title: movement(it.move).name, body: <HowTo item={it} />, testID: 't2-how' });
  const canShorten = items.length > 3;
  const bulge = short || width < lineup.narrow ? lineup.bulgeShort : lineup.bulge;
  const lit = usePassingLight(items.length);
  return (
    <View style={[w.screen, { height: height - top }]}>
      <Swing from="left" style={large ? w.readyHeadLarge : w.readyHead}>
        <Txt kind="title" accessibilityRole="header" style={w.shrink}>{workout.title}</Txt>
        <View style={large ? undefined : w.minutes} accessible accessibilityLabel={`About ${minutes} minutes`}>
          <Txt kind="huge" tone={c.lime}>{minutes}</Txt><Txt kind="smallStrong" tone={c.soft} style={w.minutesTight}>minutes</Txt>
        </View>
      </Swing>
      <ScrollView showsVerticalScrollIndicator={false} style={w.grow} contentContainerStyle={w.lineup} onLayout={(event) => setArea(event.nativeEvent.layout.height)}>
        {large ? items.map((it) => <Mover key={it.key} it={it} spot={64} lit={false} onPress={() => show(it)} />) : area ? (
          <View style={{ height: Math.max(laneHeight, area) }}>
            <Lane width={width} height={Math.max(laneHeight, area)} items={items} pitch={pitch} pad={(Math.max(laneHeight, area) - laneHeight) / 2} bulge={bulge} />
            {items.map((it, i) => (
              <Mover key={it.key} it={it} spot={spot} lit={i === lit} order={i} onPress={() => show(it)}
                at={{ y: (Math.max(laneHeight, area) - laneHeight) / 2 + i * pitch, height: pitch, x: curveX(((i + 0.5) / items.length) * 2 - 1, bulge) - spot / 2 + 34 }} />
            ))}
          </View>
        ) : null}
      </ScrollView>
      <View style={[w.readyFoot, { paddingBottom: dockRoom + bottom }]}>
        <Primary label={`Start ${inSentence(workout.title)}`} testID="t2-start" onPress={() => act({ type: 'start', now: Date.now() })} />
        <View style={w.links}>
          <LinkBtn label="Change it" hint="Opens the plan, where you can edit this workout" testID="t2-change" onPress={() => act({ type: 'go', to: 'plan' })} />
          {canShorten ? <LinkBtn label="Short on time?" hint="Makes today about 20 minutes" icon="timer" testID="t2-shorten" onPress={() => act({ type: 'offer', id: 'shorten', now: Date.now() })} /> : null}
        </View>
      </View>
    </View>
  );
}
/** The light walks down the line once, so each movement shows itself, then waits with the first one. */
function usePassingLight(count: number): number {
  const { reduceMotion } = useApp();
  const [lit, setLit] = useState(0);
  useEffect(() => {
    setLit(0);
    if (reduceMotion) return undefined;
    let i = 0;
    const timer = setInterval(() => { i += 1; setLit(i % count); if (i >= count) clearInterval(timer); }, lineup.passMs);
    return () => clearInterval(timer);
  }, [count, reduceMotion]);
  return lit;
}
/** Sideways place on the big arc, for a height between -1 (top) and 1 (bottom). */
const curveX = (v: number, bulge: number) => bulge * (1 - v * v) + 10;

/** The lane itself, with one small step of light per set between the movements. */
function Lane({ width, height, items, pitch, pad, bulge }: { width: number; height: number; items: readonly PlanItem[]; pitch: number; pad: number; bulge: number }) {
  const at = (y: number): [number, number] => [curveX(((y - pad) / (pitch * items.length)) * 2 - 1, bulge) + 34, y];
  const n = 28;
  const line = Array.from({ length: n + 1 }, (_, i) => at((i / n) * (height + 80) - 40)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return (
    <Svg pointerEvents="none" aria-hidden width={width} height={height} style={w.lane}>
      <Defs><LinearGradient id="t2lane" x1="0" y1="0" x2="0" y2="1"><Stop offset={0} stopColor={lineup.light} stopOpacity={0} /><Stop offset={0.16} stopColor={lineup.light} stopOpacity={0.38} /><Stop offset={0.6} stopColor={lineup.light} stopOpacity={0.16} /><Stop offset={1} stopColor={lineup.light} stopOpacity={0.05} /></LinearGradient></Defs>
      <Path d={line} stroke="url(#t2lane)" strokeWidth={lineup.pathWidth} strokeLinecap="round" fill="none" />
      <Path d={line} stroke={lineup.light} strokeOpacity={0.5} strokeWidth={1.500} strokeDasharray={[1, 9]} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
function Mover({ it, spot, lit, onPress, at, order = 0 }: { it: PlanItem; spot: number; lit: boolean; onPress: () => void; at?: { x: number; y: number; height: number }; order?: number }) {
  const { large } = useDevice();
  const m = movement(it.move);
  const row = (
    <Pressable accessibilityRole="button" accessibilityLabel={`${m.name}. ${plainly(it)}`} accessibilityHint="Shows how to do it" testID={`t2-line-${it.move}`} onPress={onPress}
      style={large || !at ? w.moverLarge : [w.mover, { height: at.height, paddingLeft: at.x }]}>
      <Spot size={spot} lit={lit}>
        {lit ? <View style={{ transform: [{ translateY: -raisedBy(it.move, spot) }] }}><Figure move={it.move} size={spot * 0.96} trail={false} weight={it.sets[0].kg > 0} /></View> : <Figure move={it.move} size={spot * 0.76} mode="still" fit weight={it.sets[0].kg > 0} />}
      </Spot>
      <View style={w.moverText}>
        <Txt kind="strong">{m.name}</Txt>
        <Txt kind="small" tone={c.soft}>{plainly(it)}</Txt>
      </View>
    </Pressable>
  );
  return at ? <Swing order={order} from="right" style={[w.moverAt, { top: at.y }]}>{row}</Swing> : row;
}

/** Where one figure stands. The light swells on as it arrives and lets go as it moves along. */
function Spot({ size, lit, children }: { size: number; lit: boolean; children: React.ReactNode }) {
  const { reduceMotion } = useApp();
  const on = useSharedValue(lit ? 1 : 0);
  useEffect(() => { on.value = reduceMotion ? (lit ? 1 : 0) : withSpring(lit ? 1 : 0, spring('swing')); }, [lit, reduceMotion, on]);
  const light = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, on.value)), transform: [{ scale: 0.6 + on.value * 0.4 }] }));
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1 + on.value * 0.1 }] }));
  return (
    <Reanimated.View aria-hidden style={[w.spot, { width: size, height: size, borderRadius: size / 2 }, swell]}>
      <Reanimated.View pointerEvents="none" style={[w.spotLight, { borderRadius: size / 2 }, light]} />
      {children}
    </Reanimated.View>
  );
}

/* ---------------- during a workout ---------------- */

function Live({ session }: { session: Session }) {
  const { act, openSheet, reduceMotion } = useApp();
  const { width, height, top, bottom, short, large } = useDevice();
  const { items, at, phase, last, beat } = session;
  const paused = session.pausedAt !== null;
  const resting = phase === 'rest';
  const done = phase === 'done';
  const dialSize = Math.min(short ? dial.short : dial.tall, (width - 16) / 2 - dial.reachOut);
  const spare = height - top - bottom - room.top - room.title - room.stepper + room.tuck - dialSize - room.foot - (short ? room.gapsShort : room.gaps);
  const size = large ? Math.min(room.ringLarge, width - 60) : Math.round(Math.max(room.ringMin, Math.min(room.ringMax, width - room.side * 2, spare)));
  const plan = useRingPlan(items, size, short);
  const item = items[at.item];
  const m = movement(item.move);
  const fixing = phase === 'work' && isLogged(session, at);
  const mood = useMood(resting, reduceMotion, beat && last ? 460 : 0);
  const breath = useSharedValue(0.5);
  // While the pool rises, the figure that just finished its set is still the one in the light.
  const move = resting && last ? items[last.item].move : item.move;
  const weight = resting && last ? (session.logged[`${last.item}:${last.set}`]?.kg ?? 0) > 0 : session.draft.kg > 0;
  const body = figureSize(plan.radius);
  const raised = done ? 0 : raisedBy(move, body);
  const lookOf = (i: number, set: number): SetLook => (isLogged(session, { item: i, set }) ? 'done' : !done && i === at.item && set === at.set ? 'now' : 'todo');
  const pick = (i: number) => {
    const open = items[i].sets.findIndex((_, set) => !isLogged(session, { item: i, set }));
    act({ type: 'goto', at: { item: i, set: Math.max(0, open) } });
  };
  const fromAngle = last ? plan.arcs.find((arc) => arc.item === last.item && arc.set === last.set)?.from ?? 0 : 0;
  const how = () => openSheet({ title: m.name, body: <HowTo item={item} />, testID: 't2-how' });

  const stage = (
    <Stage size={size} paused={paused}>
      <FloorLight size={size} id="t2floor" raised={raised} />
      <Pool size={size} plan={plan} session={session} mood={mood} breath={breath} still={paused} />
      <Dimmed mood={mood} size={size}><RingArcs plan={plan} lookOf={lookOf} reduceMotion={reduceMotion} width={short ? ring.arcShort : ring.arc} /></Dimmed>
      {reduceMotion || paused || resting ? null : <Drifter size={size} radius={plan.radius - ring.target / 2 - 10} reduceMotion={reduceMotion} />}
      <CountArc plan={plan} session={session} mood={mood} />
      <Leaving mood={mood} raised={raised}>
        <AfterImages beat={beat} move={move} weight={weight} size={body} />
        <Figure key={done ? 'done' : move} move={move} size={body} mode={done ? 'celebrate' : paused || resting ? 'still' : 'loop'} weight={weight} />
      </Leaving>
      {resting ? <RestClock session={session} mood={mood} wide={plan.radius > 118} words={!large} /> : null}
      <Beads plan={plan} items={items} current={done ? -1 : at.item} isDone={(i) => itemDone(session, i)} short={short} weightOf={(i) => items[i].sets[0].kg > 0} onPick={pick}
        label={(i) => `${movement(items[i].move).name}, movement ${i + 1} of ${items.length}, ${items[i].sets.filter((_, set) => isLogged(session, { item: i, set })).length} of ${items[i].sets.length} sets logged`} />
      <Comet plan={plan} beat={beat} from={fromAngle} reduceMotion={reduceMotion} />
    </Stage>
  );

  const title = done ? (
    <View style={w.title}><Txt kind="title" center accessibilityRole="header">That’s every set!</Txt></View>
  ) : (
    <View style={w.title}>
      {resting ? <RestWords session={session} breath={breath} /> : (
        <Swing key={m.id} from="left">
          <Txt kind={m.name.length > 20 || (short && m.name.length > 17) ? 'heading' : 'number'} accessibilityRole="header">{m.name}</Txt>
          <Txt tone={c.soft}>{m.cue}</Txt>
        </Swing>
      )}
    </View>
  );
  const panel = done ? (
    <Swing from="below" style={w.doneText}>
      <View style={w.doneCount}><Txt kind={large ? 'huge' : 'mega'} tone={c.lime}>{loggedCount(session)}</Txt><Txt kind="heading">{loggedCount(session) === 1 ? 'set, all yours' : 'sets, all yours'}</Txt></View>
      <Txt tone={c.soft} center>Take a breath and shake it all out.</Txt>
    </Swing>
  ) : resting ? <RestPanel session={session} figureSize={dialSize} /> : (
    <View style={large ? w.dialsLarge : w.dials}>
      <Dial field="reps" session={session} size={dialSize} />
      <Dial field="kg" session={session} size={dialSize} />
    </View>
  );
  const action = done ? <Primary label="Finish and save" testID="t2-finish" onPress={() => act({ type: 'finish', now: Date.now() })} />
    : resting ? <RestControls /> : <Primary label={fixing ? 'Save the change' : 'Log this set'} icon="check" testID="t2-log" onPress={() => act({ type: 'log', now: Date.now() })} />;
  const middle = (
    <>
      {paused ? <View style={w.title} /> : title}
      <View style={w.stageRow}>
        {paused && large ? null : stage}
        {large && resting && !paused ? <Txt tone={c.aqua}>of rest left</Txt> : null}
        {done || resting || large || paused ? null : (
          <View style={w.corner}>
            <Give label={`How to do the ${m.name}`} testID="t2-steps" onPress={how} style={w.steps}><Icon name="list-ordered" size={20} color={c.ink} /><Txt kind="smallStrong">Steps</Txt></Give>
          </View>
        )}
      </View>
      {done || paused ? null : <Stepper session={session} tuck={!large} />}
      {large && !done && !resting && !paused ? <View style={w.gutter}><LinkBtn label="See the steps" onPress={how} /></View> : null}
    </>
  );
  return (
    <View style={[w.screen, { height: height - top }]}>
      {paused ? <View style={w.hold} /> : <TopLine session={session} />}
      {large ? <ScrollView showsVerticalScrollIndicator={false} style={w.grow} contentContainerStyle={w.large}>{middle}{paused ? null : panel}{resting && !paused ? <View style={w.gutter}><RestNudges /></View> : null}</ScrollView> : <>{middle}{paused ? null : <><View style={w.spacer} />{panel}<View style={w.spacer} /></>}</>}
      {paused ? <View style={w.over}><Pause session={session} /></View> : <View style={[w.foot, { paddingBottom: bottom + 6 }]}>{action}</View>}
    </View>
  );
}
const figureSize = (radius: number) => (radius - ring.target / 2) * 2;

/** The ring never leaves. A pause only sends it up to the corner with its light turned down, and carrying on brings it back. */
function Stage({ size, paused, children }: { size: number; paused: boolean; children: React.ReactNode }) {
  const { reduceMotion } = useApp();
  const { width, short } = useDevice();
  const away = useSharedValue(paused ? 1 : 0);
  useEffect(() => { away.value = reduceMotion ? (paused ? 1 : 0) : withSpring(paused ? 1 : 0, spring('float')); }, [paused, reduceMotion, away]);
  const dx = width - room.pausedX - width / 2;
  const dy = (short ? room.pausedYShort : room.pausedY) - (room.top + room.title + size / 2);
  const to = (short ? room.pausedRingShort : room.pausedRing) / size;
  const style = useAnimatedStyle(() => ({
    opacity: 1 - away.value * (1 - ring.pausedDim),
    transform: [{ translateX: away.value * dx }, { translateY: away.value * dy }, { scale: 1 + away.value * (to - 1) }],
  }));
  return <Reanimated.View pointerEvents={paused ? 'none' : 'box-none'} aria-hidden={paused} style={[{ width: size, height: size }, style]}>{children}</Reanimated.View>;
}
/** The set arcs step back while the pool is the main thing. */
function Dimmed({ mood, size, children }: { mood: SharedValue<number>; size: number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: 1 - mood.value * (1 - ring.dimmed) }));
  return <Reanimated.View pointerEvents="none" style={[ringStyles.layer, { width: size, height: size }, style]}>{children}</Reanimated.View>;
}
/** The figure sinks into the rising pool, and climbs back out of it when the rest is over. */
function Leaving({ mood, raised, children }: { mood: SharedValue<number>; raised: number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - mood.value * 1.7), transform: [{ translateY: mood.value * 34 - raised }, { scale: 1 - Math.max(0, mood.value) * 0.18 }] }));
  return <Reanimated.View pointerEvents="none" style={[ringStyles.fill, style]}>{children}</Reanimated.View>;
}

function TopLine({ session }: { session: Session }) {
  const { act } = useApp();
  const { large } = useDevice();
  return (
    <View style={w.top}>
      <Give label="Back to Today" hint="Your workout keeps running" testID="t2-leave" onPress={() => act({ type: 'go', to: 'today' })} style={w.topBtn}>
        <Icon name="chevron-left" size={22} color={c.soft} />{large ? null : <Txt kind="strong" tone={c.soft}>Today</Txt>}
      </Give>
      <Elapsed session={session} />
      <Give label="Pause" testID="t2-pause" onPress={() => act({ type: 'pause', now: Date.now() })} style={[w.topBtn, w.topPause]}>
        <Icon name="pause" size={20} color={c.ink} />{large ? null : <Txt kind="strong">Pause</Txt>}
      </Give>
    </View>
  );
}
function Elapsed({ session }: { session: Session }) {
  const now = useNow(session.pausedAt === null);
  const seconds = elapsedSeconds(session, now);
  return <View style={w.elapsed}><Roll value={clock(seconds)} kind="number" label={`${Math.floor(seconds / 60)} minutes so far`} /></View>;
}

/** Back and forward through every set, tucked into the free corners under the ring. */
function Stepper({ session, tuck }: { session: Session; tuck: boolean }) {
  const { act } = useApp();
  const { at, items, phase } = session;
  const resting = phase === 'rest';
  const logged = isLogged(session, at);
  const count = items[at.item].sets.length;
  const text = count === 1 ? 'One set' : `Set ${at.set + 1} of ${count}`;
  return (
    <View style={[w.stepper, tuck && { marginTop: -room.tuck }]}>
      <RoundBtn icon="chevron-left" label="Previous set" testID="t2-back" disabled={!neighbour(session, -1)} onPress={() => act({ type: 'browse', by: -1 })} />
      <View style={w.stepperText} accessibilityLiveRegion="polite">
        <Txt kind="heading" center tone={resting ? c.aqua : c.ink}>{logged && !resting ? `${text}, logged` : text}</Txt>
      </View>
      <RoundBtn icon="chevron-right" label="Next set" testID="t2-forward" disabled={!neighbour(session, 1)} onPress={() => act({ type: 'browse', by: 1 })} />
    </View>
  );
}

/* ---------------- the two dials ---------------- */

const TICK = 360 / dial.ticks;
/** A round dial that turns under the thumb: drag sideways, or tap the buttons on its edge. The number rolls. */
function Dial({ field, session, size }: { field: 'reps' | 'kg'; session: Session; size: number }) {
  const { act, reduceMotion } = useApp();
  const { large, short } = useDevice();
  const move = session.items[session.at.item].move;
  const m = movement(move);
  const value = session.draft[field];
  const none = field === 'kg' && value === 0;
  const unit = field === 'reps' ? (m.timed ? 'seconds' : value === 1 ? 'rep' : 'reps') : m.each ? 'kg each' : 'kg';
  const tone = field === 'reps' ? dial.reps : dial.kg;
  const spoken = field === 'reps' ? `${value} ${unit}` : weightText(move, value);
  const step = (by: -1 | 1) => act({ type: 'draft', field, by });

  const turn = useSharedValue(0);
  const target = useSharedValue(0);
  const held = useSharedValue(false);
  const sent = useSharedValue(0);
  const start = useSharedValue(0);
  const before = useRef(value);
  useEffect(() => {
    const by = value - before.current;
    before.current = value;
    if (!by || held.value) return;
    target.value += Math.sign(by) * Math.min(4, Math.max(1, Math.round(Math.abs(by)))) * TICK;
    turn.value = reduceMotion ? target.value : withSpring(target.value, spring('swing'));
  }, [value, reduceMotion, held, target, turn]);
  const drag = useMemo(() => Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-14, 14])
    .onStart(() => { held.value = true; sent.value = 0; start.value = target.value; })
    .onUpdate((event) => {
      turn.value = start.value + (event.translationX / dial.step) * TICK;
      const steps = Math.round(event.translationX / dial.step);
      while (sent.value < steps) { sent.value += 1; runOnJS(step)(1); }
      while (sent.value > steps) { sent.value -= 1; runOnJS(step)(-1); }
    })
    .onFinalize(() => {
      if (!held.value) return;
      held.value = false;
      target.value = start.value + sent.value * TICK;
      turn.value = reduceMotion ? target.value : withSpring(target.value, spring('swing'));
    }),
  // `step` only wraps the stable dispatcher.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [reduceMotion, field]);
  const ticks = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  const words = none ? <Txt kind={short && !large ? 'smallStrong' : 'strong'} tone={tone}>Bodyweight</Txt> : <Roll value={String(value)} kind={String(value).length > 2 ? 'number' : 'huge'} />;
  const adjustable = {
    accessible: true, accessibilityRole: 'adjustable' as const, accessibilityLabel: field === 'reps' ? (m.timed ? 'Seconds' : 'Reps') : 'Weight', 'aria-valuetext': spoken, 'aria-valuenow': value,
    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1),
  };
  const less = { label: field === 'reps' ? `Fewer ${m.timed ? 'seconds' : 'reps'}` : 'Less weight', testID: `t2-${field}-less`, onPress: () => step(-1), disabled: none || (field === 'reps' && value <= 1) };
  const more = { label: field === 'reps' ? `More ${m.timed ? 'seconds' : 'reps'}` : 'More weight', testID: `t2-${field}-more`, onPress: () => step(1) };
  if (large) {
    return (
      <View style={w.dialRow}>
        <Give {...less} style={w.dialRowBtn}><Icon name="minus" size={26} color={tone} /></Give>
        <View {...adjustable} style={w.dialRowText}>{words}{none ? null : <Txt kind="small" tone={tone}>{unit}</Txt>}</View>
        <Give {...more} style={w.dialRowBtn}><Icon name="plus" size={26} color={tone} /></Give>
      </View>
    );
  }
  return (
    <View style={[w.dialBox, { width: size + dial.reachOut, height: size }]}>
      <GestureDetector gesture={drag}>
        <View {...adjustable} testID={`t2-dial-${field}`} style={[w.dialFace, { width: size, height: size }]}>
          <DialFace size={size} />
          <Reanimated.View pointerEvents="none" style={[w.dialLayer, { width: size, height: size }, ticks]}><Ticks size={size} /></Reanimated.View>
          <DialLight size={size} tone={tone} />
          <View pointerEvents="none" style={w.dialValue}>{words}{none ? null : <Txt kind="smallStrong" tone={tone} style={w.dialUnit}>{unit}</Txt>}</View>
        </View>
      </GestureDetector>
      <View style={[w.dialBtnAt, { left: 0 }]}><Give {...less} style={[w.dialBtn, short && w.dialBtnShort]}><Icon name="minus" size={24} color={c.ink} /></Give></View>
      <View style={[w.dialBtnAt, { right: 0 }]}><Give {...more} style={[w.dialBtn, short && w.dialBtnShort]}><Icon name="plus" size={24} color={c.ink} /></Give></View>
    </View>
  );
}
function DialFace({ size }: { size: number }) {
  const r = size / 2;
  return (
    <Svg pointerEvents="none" width={size} height={size} style={w.dialLayer}>
      <Defs><LinearGradient id="t2dial" x1="0" y1="0" x2="0" y2="1"><Stop offset={0} stopColor={dial.faceTop} /><Stop offset={1} stopColor={dial.face} /></LinearGradient></Defs>
      <Circle cx={r} cy={r} r={r} fill="url(#t2dial)" />
    </Svg>
  );
}
/** The fixed point the marks turn past. */
function DialLight({ size, tone }: { size: number; tone: string }) {
  return <Svg pointerEvents="none" width={size} height={dial.lightRoom} style={w.dialLayer}><Circle cx={size / 2} cy={dial.lightAt} r={dial.lightGlow} fill={tone} fillOpacity={0.25} /><Circle cx={size / 2} cy={dial.lightAt} r={dial.light} fill={tone} /></Svg>;
}
function Ticks({ size }: { size: number }) {
  const r = size / 2;
  return (
    <Svg width={size} height={size}>
      {Array.from({ length: dial.ticks }, (_, i) => {
        const a = (i * TICK * Math.PI) / 180;
        const major = i % 3 === 0;
        const from = r - 6;
        const to = from - (major ? dial.reachMajor : dial.reach);
        return <Line key={i} x1={r + Math.sin(a) * from} y1={r - Math.cos(a) * from} x2={r + Math.sin(a) * to} y2={r - Math.cos(a) * to} stroke={major ? dial.tickMajor : dial.tick} strokeWidth={dial.tickWidth} strokeLinecap="round" />;
      })}
    </Svg>
  );
}
