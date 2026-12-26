// Today: the week is the outer orbit, today's plan is the instrument inside it, and people orbit below.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { GROUP, movement, SNACKS, UPCOMING, WEEK, type DayId, type Member, type MoveId, type PlanItem } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, elapsedSeconds, isLogged, loggedCount, minutesFor, restLeft, setCount, setText, type Session, type State } from '../lab/model';
import { whole } from '../lab/progress';
import { RevealScroll } from '../lab/reveal';
import { useNow } from '../lab/useLab';
import { Figure } from './figure';
import { Give, Primary, Roll, RoundBtn, spring, Swing, Txt } from './kit';
import { Beads, Breath, Brighten, Dial, MiniRing, Orbiter, polar, Pool, Pulse, WeekArc } from './light';
import { lamp, light } from './light.tokens';
import { Ahead, doneWords, recordedOn } from './plan';
import { dock, dockRoom } from './shell.tokens';
import { day as s, room } from './today.tokens';
import { c, sp } from './tokens';

type Moon = { key: string; value: string; word: string; say: string; size: number; tint: object };
/** What the instrument is showing: the plan for a day, the workout under way, a finished one, or a rest day. */
type Reading = {
  kind: 'plan' | 'live' | 'done' | 'rest'; title: string; line: string; move: MoveId; weight: boolean;
  items: readonly PlanItem[]; moons: Moon[];
};

export function Today() {
  const { state, act, reduceMotion } = useApp();
  const { width, height, top, bottom, short, large } = useDevice();
  const [spin, setSpin] = useState<1 | -1>(1);
  const { session } = state;
  const scroll = useRef<ScrollView | null>(null);
  const groupAt = useRef(0);
  const chosen = WEEK.find((d) => d.id === state.day) ?? WEEK[2];
  const isToday = chosen.kind === 'today';
  const live = isToday ? session : null;
  // A finished day shows what was really recorded, not what was planned.
  const record = live ? null : recordedOn(state.history, chosen);
  const doneToday = recordedOn(state.history, WEEK[2]) !== null;
  const pick = (id: DayId) => {
    setSpin(WEEK.findIndex((d) => d.id === id) >= WEEK.findIndex((d) => d.id === state.day) ? 1 : -1);
    act({ type: 'day', day: id });
  };

  const moonSize = short ? room.satShort : room.sat;
  const word = (n: number, one: string) => (n === 1 ? one : `${one}s`);
  const moon = (at: number, n: number, one: string, tint: object, unit = word(n, one)): Moon => ({ key: one, value: whole(n), word: unit, say: `${whole(n)} ${unit}`, size: moonSize[at], tint });
  const read = (): Reading => {
    if (live) {
      const it = live.items[live.at.item];
      return { kind: 'live', title: movement(it.move).name, line: '', move: it.move, weight: live.draft.kg > 0, items: live.items, moons: [] };
    }
    if (record) {
      const { items } = record;
      return {
        kind: 'done', title: record.title, line: doneWords(chosen, record.times), move: items[0].move, weight: items[0].sets[0].kg > 0, items,
        moons: [moon(0, record.minutes, 'minute', s.satLime), moon(2, record.sets, 'set', s.sat), record.kg > 0 ? moon(1, record.kg, 'kg', s.satPeach, 'kg lifted') : moon(1, items.length, 'movement', s.satPeach)],
      };
    }
    const workout = isToday ? state.workout : chosen.workout;
    if (!workout) return { kind: 'rest', title: chosen.long, line: 'Rest day', move: 'calf', weight: false, items: [], moons: [] };
    const { items } = workout;
    return {
      kind: 'plan', title: workout.title, move: items[0].move, weight: items[0].sets[0].kg > 0, items, line: isToday ? 'Today' : `${chosen.long}, coming up`,
      moons: [moon(0, minutesFor(items), 'minute', s.satLime), moon(1, items.length, 'movement', s.sat), moon(2, setCount(items), 'set', s.satPeach)],
    };
  };
  const reading = read();
  const stage = height - top - room.dock - Math.max(bottom, dock.lift) - room.dockGap;

  const instrument = <Instrument reading={reading} session={live} spin={spin} turnKey={`${state.day}-${reading.kind}`} room={stage} onGroup={() => scroll.current?.scrollTo({ y: groupAt.current, animated: !reduceMotion })} />;
  // The one bright button always speaks about the day on the dial. A workout under way comes before any of them.
  const go = (to: 'workout' | 'plan') => () => act({ type: 'go', to });
  const main = session ? { testID: 't2-carry-on', icon: 'play' as const, label: isToday && session.pausedAt === null ? 'Carry on' : 'Back to your workout', onPress: go('workout') }
    : record ? { testID: 't2-see-history', icon: 'check' as const, label: 'See it in your history', onPress: () => act({ type: 'open-entry', id: record.id }) }
      : isToday ? { testID: 't2-start', icon: 'play' as const, label: 'Start today’s workout', hint: 'Shows what is in it first', onPress: go('workout') }
        : chosen.workout ? { testID: 't2-see-plan', icon: 'calendar-days' as const, label: `See ${chosen.long}’s plan`, onPress: go('plan') }
          : { testID: 't2-back-today', icon: undefined, label: 'Back to today', onPress: () => pick(WEEK[2].id) };
  const start = <Swing from="below" order={2} style={s.start}><Primary {...main} icon={large ? undefined : main.icon} /></Swing>;
  const hello = session ? (large ? 'Going well.' : 'Going well, Alex.') : doneToday ? 'Well done, Alex.' : large ? 'Hi Alex.' : 'Hi Alex. Let’s move.';

  return (
    <RevealScroll scrollRef={scroll} reduceMotion={reduceMotion} testID="t2-today" contentContainerStyle={{ paddingBottom: dockRoom + bottom + tail }}>
      <View style={[s.stage, { minHeight: stage }]}>
        <Swing from="left" style={s.hello}><Txt kind="title" accessibilityRole="header">{hello}</Txt></Swing>
        <View style={s.week}><WeekArc width={large ? width : width - 12} day={state.day} doneToday={doneToday} onPick={pick} /></View>
        {large ? <><Words reading={reading} session={live} spin={spin} turnKey={state.day} />{start}<View style={s.middleFlow}>{live ? <SoFar session={live} /> : <Facts reading={reading} />}{reading.kind === 'rest' ? null : instrument}</View></>
          : <><View style={s.middle}>{instrument}<Words reading={reading} session={live} spin={spin} turnKey={state.day} /></View>{start}</>}
      </View>
      <Group onPlace={(y) => { groupAt.current = y; }} />
      <Snacks />
      <View style={s.next}>
        <Swing from="left" style={s.nextHead}><Txt kind="heading" accessibilityRole="header">Next up</Txt></Swing>
        <Ahead entry={UPCOMING[0]} index={0} />
      </View>
    </RevealScroll>
  );
}
const tail = 24;

/* ---------------- the instrument ---------------- */

function Instrument({ reading, session, spin, turnKey, room: stage, onGroup }: { reading: Reading; session: Session | null; spin: 1 | -1; turnKey: string; room: number; onGroup: () => void }) {
  const { width, large, short } = useDevice();
  // What the greeting, the week, the words and the button need; the dial gets everything that is left.
  const used = (short ? 270 : 286) + (session ? 24 : 0);
  const size = large ? width * room.dialLarge : Math.max(room.dialMin, Math.min(width - room.side * 2 - 26, stage - used));
  const mid = size / 2;
  const r = mid - lamp.glow / 2 - 1;
  const { kind, items, move, weight } = reading;
  const moons: Moon[] = session ? [] : reading.moons;
  const sizes = session ? [...(short ? room.satLiveShort : room.satLive)] : moons.map((m) => m.size);
  const toDeg = (px: number) => (px / r) * (180 / Math.PI);
  const gap = 5;
  const notch = large || kind === 'rest' ? 0 : toDeg(sizes.reduce((a, b) => a + b, 0) + gap * (sizes.length + 1) + lamp.arc);
  const notchAt = 194;
  // The moons sit on the ring's own orbit, in the opening it leaves for them, reading left to right.
  let at = notchAt + notch / 2 - toDeg(gap + lamp.arc / 2);
  const seats = sizes.map((d) => { const angle = at - toDeg(d / 2); const seat = polar(mid, mid, r, angle); at -= toDeg(d + gap); return { x: seat.x - d / 2, y: seat.y - d / 2, d, angle, mid, r }; });
  const lit = session ? (item: number, set: number) => isLogged(session, { item, set }) : () => kind === 'done';
  const figure = size * (short ? room.figureShort : room.figureInDial);
  const lift = size * (large ? 0 : short ? room.liftShort : room.figureLift);
  const resting = session?.phase === 'rest';
  const glow = Math.min(width, size * room.pool);

  return (
    <View>
      <View style={[s.dialRow, { width: size, height: size + (large ? 0 : overhang) }]}>
        <Breath size={glow} tone={kind === 'rest' || resting ? c.aqua : c.lime} strength={kind === 'rest' ? 0.42 : 0.24} style={[s.poolIn, { top: (size - glow) / 2 }]} />
        <Dial size={size} sets={kind === 'rest' ? [] : items.map((it) => it.sets.length)} lit={lit} current={session && session.phase !== 'done' ? session.at : null} tone={resting ? c.aqua : c.lime} notch={notch} notchAt={notchAt} turnKey={turnKey} spin={spin} orbit={kind !== 'rest'}
          unlit={kind === 'rest' ? c.aqua : lamp.unlit}>
          {kind === 'rest' ? <RestDay spin={spin} turnKey={turnKey} /> : (
            <Swing key={`${turnKey}-${move}`} from={spin === 1 ? 'right' : 'left'} style={{ marginBottom: lift * 2 }}>
              <Figure move={move} size={figure} weight={weight} mode="loop" />
            </Swing>
          )}
        </Dial>
        {large ? null : (
          <View style={light.fill} pointerEvents="box-none">
            {session ? <LiveMoons session={session} seats={seats} />
              : moons.map((m, i) => (
                <Moon key={m.key} seat={seats[i]} order={i} tint={m.tint} label={m.say}>
                  <Roll value={m.value} kind={i === 0 ? 'number' : 'heading'} label={m.say} />
                  <Txt kind="small" tone={c.soft}>{m.word}</Txt>
                </Moon>
              ))}
            <GroupMoon size={size} r={r} onPress={onGroup} />
          </View>
        )}
      </View>
    </View>
  );
}
const overhang = 34;

type Seat = { x: number; y: number; d: number; angle: number; mid: number; r: number };
/** A small moon that glides along the dial's own orbit into its seat, the lower ones from either side. */
function Moon({ seat, order, tint, label, sweep = order < 2 ? 40 : -40, children }: { seat: Seat; order: number; tint: object; label?: string; sweep?: number; children: ReactNode }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withDelay(order * 70, withSpring(1, spring('float'))); }, [order, reduceMotion, p]);
  const { x, y, d, angle, mid, r } = seat;
  const roll = useAnimatedStyle(() => { const at = polar(mid, mid, r, angle + (1 - p.value) * sweep); return { transform: [{ translateX: at.x - d / 2 - x }, { translateY: at.y - d / 2 - y }] }; });
  return <Reanimated.View accessible={label !== undefined} accessibilityLabel={label} style={[s.sat, tint, { left: x, top: y, width: d, height: d }, roll]}>{children}</Reanimated.View>;
}
/** The group keeps you company on the first screen: a lilac moon outside the dial that leads down to everyone. */
function GroupMoon({ size, r, onPress }: { size: number; r: number; onPress: () => void }) {
  const { short, width } = useDevice();
  const total = useGroupTotal();
  const d = short ? room.moonShort : room.moon;
  const mid = size / 2;
  const out = r + d / 2 + lamp.arc / 2 + 5;
  // A narrow screen lifts the moon round the dial, so its words never touch the edge.
  const widest = Math.asin(Math.min(1, (width / 2 - d / 2 - room.moonEdge) / out)) * (180 / Math.PI);
  const angle = Math.min(short ? room.moonAtShort : room.moonAt, widest);
  const at = polar(mid, mid, out, angle);
  return (
    <Moon seat={{ x: at.x - d / 2, y: at.y - d / 2, d, angle, mid, r: out }} order={3} tint={s.sat} sweep={34}>
      <MiniRing size={d} total={GROUP.goal} done={total} tone={c.lilac} unlit={c.lift3} stroke={4} />
      <Give testID="t2-group-moon" label={`${GROUP.name}, ${total} of ${GROUP.goal} workouts this week`} hint="Goes to your group" onPress={onPress} style={[s.moonPress, { width: d, height: d }]}>
        <Icon name="users-round" size={20} color={c.lilac} />
        <Txt kind="choice" maxFontSizeMultiplier={lamp.week.cap} style={s.moonWords}>{total}{short ? '/' : ' of '}{GROUP.goal}</Txt>
      </Give>
    </Moon>
  );
}

const REST_WORDS = 'Nothing planned. A two-minute snack is there if you want one.';
/** What the instrument is pointing at, in words. */
function Words({ reading, session, spin, turnKey }: { reading: Reading; session: Session | null; spin: 1 | -1; turnKey: string }) {
  const { large } = useDevice();
  const { kind } = reading;
  return (
    <Swing key={`${turnKey}-${reading.title}`} from={spin === 1 ? 'right' : 'left'} order={1} style={large ? s.wordsBig : s.words}>
      {session ? <LiveWords session={session} /> : (
        <>
          {large && reading.line === 'Today' ? null : <Txt kind="strong" tone={kind === 'rest' ? c.aqua : c.lime} center={!large}>{reading.line}</Txt>}
          <Txt kind="title" center={!large} accessibilityRole="header">{reading.title}</Txt>
        </>
      )}
    </Swing>
  );
}

function RestDay({ spin, turnKey }: { spin: 1 | -1; turnKey: string }) {
  return (
    <Swing key={turnKey} from={spin === 1 ? 'right' : 'left'} style={s.restWords}>
      <Txt kind="heading" center>Rest is part of the plan.</Txt>
      <Txt center tone={c.soft}>{REST_WORDS}</Txt>
    </Swing>
  );
}

function LiveMoons({ session, seats }: { session: Session; seats: readonly Seat[] }) {
  const now = useNow(session.pausedAt === null, 1000);
  const time = clock(elapsedSeconds(session, now));
  const done = loggedCount(session);
  const total = setCount(session.items);
  return (
    <>
      <Moon seat={seats[0]} order={0} tint={s.satLime}>
        <Roll value={time} kind="number" label={`${time} so far`} />
        <Txt kind="small" tone={c.soft}>{session.pausedAt !== null ? 'paused' : 'so far'}</Txt>
      </Moon>
      <Moon seat={seats[1]} order={2} tint={s.satPeach}>
        <Roll value={String(done)} kind="heading" label={`${done} of ${total} sets done`} />
        <Txt kind="small" tone={c.soft} aria-hidden>of {total} sets</Txt>
      </Moon>
    </>
  );
}
function LiveWords({ session }: { session: Session }) {
  const { large } = useDevice();
  const resting = session.phase === 'rest';
  const now = useNow(resting && session.pausedAt === null, 500);
  const it = session.items[session.at.item];
  const name = movement(it.move).name;
  if (session.phase === 'done') return <><Txt kind="strong" tone={c.lime} center={!large}>Every set done</Txt><Txt kind="title" center={!large} accessibilityRole="header">Ready to finish</Txt></>;
  return (
    <>
      {large && !resting ? null : <Txt kind="strong" tone={resting ? c.aqua : c.lime} center={!large}>{resting ? `Resting, ${restLeft(session, now)} seconds left. Next:` : session.title}</Txt>}
      <Txt kind={name.length > 21 ? 'heading' : 'title'} center={!large} accessibilityRole="header">{name}</Txt>
      <Txt kind="strong" center={!large}>Set {session.at.set + 1} of {it.sets.length}<Txt tone={c.soft}>{`  ${setText(it.move, session.draft).replace(/ /g, '\u00a0').replace(',\u00a0', ', ')}`}</Txt></Txt>
    </>
  );
}

/** What the moons say, for text too large to fit a moon. It follows the button, so the button is always on the first screen. */
function Facts({ reading }: { reading: Reading }) {
  if (reading.kind === 'live') return null;
  return <Txt tone={c.soft} style={s.soFar}>{reading.kind === 'rest' ? REST_WORDS : `${reading.moons.map((m) => m.say.replace(/ /g, '\u00a0')).join(', ')}.`}</Txt>;
}
/** The same for a workout under way. */
function SoFar({ session }: { session: Session }) {
  const now = useNow(session.pausedAt === null, 1000);
  return <Txt tone={c.soft} style={s.soFar}>{clock(elapsedSeconds(session, now))} so far, {loggedCount(session)} of {setCount(session.items)} sets done.</Txt>;
}

/* ---------------- the group ---------------- */

const ROW = 80;
/** Everyone's light on one orbit round the shared goal. Nobody is in front: each ring is that person's own week. */
/** The group's week, counting each workout you saved today. */
const timesToday = (state: State) => recordedOn(state.history, WEEK[2])?.times ?? 0;
function useGroupTotal(): number {
  const { state } = useApp();
  return GROUP.members.reduce((sum, m) => sum + m.done, timesToday(state));
}
function Group({ onPlace }: { onPlace: (y: number) => void }) {
  const { width, bottom, large } = useDevice();
  const { state } = useApp();
  const total = useGroupTotal();
  const yours = recordedOn(state.history, WEEK[2]);
  const people = GROUP.members.map((m) => (m.you && yours ? { ...m, done: m.done + yours.times, line: `${yours.title} today` } : m));
  const place = (event: LayoutChangeEvent) => onPlace(event.nativeEvent.layout.y);
  const say = `${total} of ${GROUP.goal} workouts this week`;
  const left = GROUP.goal - total;
  const words = <Txt tone={c.soft}>{left > 0 ? `${left} more workout${left === 1 ? '' : 's'} between you to reach this week’s goal.` : 'You have reached this week’s goal together.'}</Txt>;
  // The section starts just past the dock, so its heading is never cut in half on the first screen.
  const below = { marginTop: room.dock + Math.max(bottom, dock.lift) + 6 };
  if (large) {
    return (
      <View style={below} onLayout={place}>
        <View style={s.totalFlow}><Txt kind="title" accessibilityRole="header">{GROUP.name}</Txt><Txt kind="heading" tone={c.lilac}>{say}</Txt>{words}</View>
        {people.map((m) => <View key={m.id} style={s.personFlow}><Person member={m} wide={width - sp.gutter * 2} inset={sp.gutter} /></View>)}
      </View>
    );
  }
  const boxH = ROW * people.length + 20;
  const R = Math.min(172, width * 0.44);
  const cx = -30;
  const cy = boxH / 2;
  const size = R * 2 + 60;
  const mid = size / 2;
  return (
    <View style={below} onLayout={place}>
      <Pool size={R * 3.6} tone={c.lilac} strength={0.3} style={[light.fill, { left: cx - R * 1.8, top: cy + 76 - R * 1.8 }]} />
      <Swing from="below" style={s.groupHead}>
        <Txt kind="title" accessibilityRole="header">{GROUP.name}</Txt>
        {words}
      </Swing>
      <View style={{ height: boxH }}>
        <View style={[light.fill, { left: cx - mid, top: cy - mid, width: size, height: size }]} pointerEvents="none">
          <Beads size={size} r={R - 45} from={20} to={160} total={GROUP.goal} lit={total} tone={c.lilac} />
          <Beads size={size} r={R} from={-20} to={200} total={1} lit={0} unlit={c.lift3} stroke={3} />
          <Orbiter size={size} r={R} tone={c.lilac} dot={4} periodMs={26000} from={40} />
        </View>
        <View accessible accessibilityLabel={say} style={[s.orbitTotal, { top: cy - 56 }]}>
          <Roll value={String(total)} kind="mega" label={say} />
          <Txt kind="heading" tone={c.lilac} aria-hidden>of {GROUP.goal}</Txt>
        </View>
        {people.map((m, i) => {
          const y = cy + (i - (people.length - 1) / 2) * ROW;
          const x = cx + Math.sqrt(Math.max(0, R * R - (y - cy) ** 2));
          return <Swing key={m.id} from="left" order={i} style={[s.person, { left: x - 29, top: y - 32, width: width - x + 29 - 14 }]}><Person member={m} wide={width - x + 29 - 14} /></Swing>;
        })}
      </View>
    </View>
  );
}
/** One person's light with their own week round it. A cheer runs from the heart to their ring, which stays bright. `wide` is the row's own width, `inset` its margin. */
function Person({ member, wide, inset = 0 }: { member: Member; wide: number; inset?: number }) {
  const { state, act } = useApp();
  const sent = state.cheered.includes(member.id);
  const line = sent ? `Cheer sent to ${member.name}` : member.line;
  return (
    <>
      <View style={s.face}>
        <Brighten on={sent} style={s.halo}><Pool size={haloSize} tone={c.lilac} strength={0.55} /></Brighten>
        <View style={s.faceBack} />
        <MiniRing size={faceSize} total={member.goal} done={member.done} tone={member.you ? c.lime : lamp.lilacQuiet} unlit={lamp.dim} />
        <Brighten on={sent} style={light.fill}><MiniRing size={faceSize} total={member.goal} done={member.done} tone={c.lilac} unlit={lamp.dim} stroke={lamp.arcThin + 1.5} /></Brighten>
        <View aria-hidden style={[s.faceIn, member.you && s.faceYou, sent && s.faceSent]}><Txt kind="strong" tone={sent ? c.lilac : member.you ? c.lime : c.ink}>{member.name[0]}</Txt></View>
      </View>
      <View style={s.personWords} accessible accessibilityLiveRegion={member.you ? 'none' : 'polite'} accessibilityLabel={`${member.name}, ${member.done} of ${member.goal} workouts. ${line}`}>
        <Txt kind="strong">{member.name}<Txt tone={c.soft}>{`  ${member.done}\u00a0of\u00a0${member.goal}`}</Txt></Txt>
        <Txt kind="small" tone={sent ? c.lilac : c.soft}>{line}</Txt>
      </View>
      {member.you ? null : <RoundBtn testID={`t2-cheer-${member.id}`} icon={sent ? 'check' : 'heart'} label={sent ? `Cheer sent to ${member.name}` : `Cheer for ${member.name}`} onPress={() => act({ type: 'cheer', id: member.id })} style={s.cheer} fill={sent ? c.lilacWash : c.lift2} tone={c.lilac} />}
      <Pulse beat={sent ? 1 : 0} from={inset + wide - 26} to={inset + faceSize / 2} tone={c.lilac} />
    </>
  );
}
const haloSize = 104;
const faceSize = 58;

/* ---------------- exercise snacks ---------------- */

const SNACK_SIZE = [168, 142, 156] as const;
const SNACK_DROP = [0, 26, 8] as const;
function Snacks() {
  const { openSheet } = useApp();
  const { large } = useDevice();
  const had = useSnacked();
  return (
    <View style={s.snacks}>
      <Swing from="left" style={s.snackHead}>
        <Txt kind="heading" accessibilityRole="header">Exercise snacks</Txt>
        <Txt tone={c.soft}>Two or three minutes, no equipment.</Txt>
      </Swing>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.snackLane}>
        {SNACKS.map((snack, i) => {
          const m = movement(snack.move);
          const size = SNACK_SIZE[i % 3];
          const done = had(snack.id);
          return (
            <Swing key={snack.id} from="right" order={i} style={{ marginTop: large ? 0 : SNACK_DROP[i % 3] }}>
              <Give testID={`t2-snack-${snack.id}`} label={`${m.name}, ${snack.minutes} minutes. ${snack.line}${done ? '. Done today' : ''}`} onPress={() => openSheet({ title: m.name, body: <SnackSheet id={snack.id} />, testID: 't2-snack-sheet' })} style={s.snack}>
                <View style={[s.snackPool, done && s.snackDone, { width: size, height: size }]}>
                  <Pool size={size * 1.2} tone={done ? c.lime : i % 2 ? c.peach : c.aqua} strength={0.4} style={s.poolIn} />
                  <Figure move={snack.move} size={size * 0.78} mode="still" />
                </View>
                <View style={[s.snackBadge, done && s.snackBadgeDone]}>{done ? <Icon name="check" size={16} color={c.lime} /> : null}<Txt kind="strong" tone={done ? c.lime : c.ink}>{done ? 'Done' : `${snack.minutes} min`}</Txt></View>
                <View style={[s.snackWords, large && { width: size * 1.5 }]}><Txt kind="strong" center>{m.name}</Txt><Txt tone={c.soft} center>{snack.line}</Txt></View>
              </Give>
            </Swing>
          );
        })}
      </ScrollView>
    </View>
  );
}
/** Which snacks are already in today's history. */
function useSnacked(): (id: string) => boolean {
  const { state } = useApp();
  return (id) => { const snack = SNACKS.find((x) => x.id === id); return !!snack && state.history.some((e) => e.kind === 'snack' && e.ago === 0 && e.title === `${movement(snack.move).name}s`); };
}
function SnackSheet({ id }: { id: string }) {
  const { act, closeSheet } = useApp();
  const { short } = useDevice();
  const snack = SNACKS.find((x) => x.id === id);
  if (!snack) return null;
  const m = movement(snack.move);
  const size = short ? 168 : 214;
  return (
    <View style={s.sheetBody}>
      <View style={[s.sheetFigure, { height: size * 1.02 }]}><Breath size={size * 1.35} tone={c.aqua} strength={0.4} style={s.poolIn} /><Figure move={snack.move} size={size} /></View>
      <Txt kind="strong" tone={c.aqua}>{snack.line}</Txt>
      <Steps steps={m.steps} />
      <Primary testID="t2-snack-done" icon="check" label={`Done, add ${snack.minutes} minutes`} onPress={() => { act({ type: 'snack', id: snack.id }); closeSheet(); }} />
    </View>
  );
}
function Steps({ steps }: { steps: readonly string[] }) {
  return <>{steps.map((step, i) => <Swing key={step} from="right" order={i + 1} style={s.step}><View style={s.stepDot}><Txt kind="strong" tone={c.lime}>{i + 1}</Txt></View><Txt style={s.stepText}>{step}</Txt></Swing>)}</>;
}
