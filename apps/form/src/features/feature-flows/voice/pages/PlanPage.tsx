// The plan: this week as paper shapes on a winding path, big where there is a workout and small where the day is
// free. When something moves, its ticket hops to the new day and both days turn over. A workout opens in place
// to show the moving figure, its cues and every set; nothing here opens settings.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { fadeTiming, motionEasing, timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv } from '../../kit';
import { Target, type PageProps } from '../contract';
import { targets, type DayId, type PlanDay, type PlanItem } from '../model';
import { lettering, t, voice } from '../tokens';
import { Deal, Turn } from '../turn';
import { plan } from './plan.tokens';
import { NEXT_WEEK, openDay, resetPlanView, usePlanView } from './planData';
import { DayFace, movementFor, Posed } from './planFaces';
import { OpenDay } from './planOpen';
import { decor, SeatAction } from './todayParts';

type Slot = Readonly<{ x: number; y: number; w: number; h: number }>;
type Slots = Readonly<Record<DayId, Slot>>;
type Room = Readonly<{ width: number; compact: boolean; large: boolean; open: DayId | null; finished: boolean; tall: Readonly<Record<string, number>> }>;

const isDone = (day: PlanDay, finished: boolean) => day.done || (day.today && finished);
/** Everything a day's face is drawn from; when it changes the card turns over. */
const faceOf = (day: PlanDay, finished: boolean, minutes: number) => (day.item ? `${day.item.id}|${minutes}|${isDone(day, finished)}` : 'free');
const minutesOf = (day: PlanDay, today: number) => (day.today ? today : day.item?.minutes ?? 0);

/** Never three stones in a row: a day keeps its row when its neighbour changes size. */
const PER_ROW = 2;

/** Fills rows with days in order: a stone takes one share, a ticket what is left beside a stone, today a whole row. */
function layWeek(week: readonly PlanDay[], room: Room, faces: Readonly<Record<string, string>>): { slots: Slots; height: number } {
  const w = plan.week;
  const gap = room.compact ? w.gapCompact : w.gap;
  const stone = room.compact ? w.stoneCompact : w.stone;
  const slots: Partial<Record<DayId, Slot>> = {};
  let y = 0;
  let row: { id: DayId; w: number; h: number }[] = [];
  const flush = () => {
    if (!row.length) return;
    const high = Math.max(...row.map((item) => item.h));
    const used = row.reduce((sum, item) => sum + item.w, 0) + gap * (row.length - 1);
    const spare = room.width - used;
    // Room left beside small stones is shared out, so the path shows between them.
    let x = spare > stone / 2 ? spare / (row.length + 1) : 0;
    const extra = spare > stone / 2 ? spare / (row.length + 1) : 0;
    row.forEach((item, index) => {
      slots[item.id] = { x, y: y + (high - item.h) / 2 + (item.h < high ? (index % 2 ? 1 : -1) * w.stagger : 0), w: item.w, h: item.h };
      x += item.w + gap + extra;
    });
    y += high + gap;
    row = [];
  };
  for (const day of week) {
    const open = room.open === day.id;
    const whole = room.large || open || (day.today && day.item !== null);
    const width = whole ? room.width : day.item?.kind === 'strength' ? room.width - stone - gap : stone;
    const guess = open ? w.openGuess : !day.item ? (room.large ? w.listFree : stone) : day.item.kind === 'walk' ? (room.large ? w.listFree : w.walk)
      : isDone(day, room.finished) ? w.done : day.today ? w.today : w.planned;
    const h = room.tall[`${day.id}|${faces[day.id]}|${open && day.item !== null}|${width}`] ?? guess;
    const used = row.reduce((sum, item) => sum + item.w + gap, 0);
    if (row.length === PER_ROW || (row.length && used + width > room.width + 1)) flush();
    row.push({ id: day.id, w: width, h });
    if (whole) flush();
  }
  flush();
  return { slots: slots as Slots, height: Math.max(0, y - gap) };
}

type Hop = Readonly<{ key: number; to: DayId; item: PlanItem; a: Slot; b: Slot; was: PlanDay }>;

export function PlanPage({ app, update }: PageProps) {
  const { width: column, gutter, compact, large } = useFlowEnv();
  const width = column - gutter * 2;
  const { open } = usePlanView();
  const reduce = useReduceMotion();
  const finished = app.workout.status === 'finished';
  const [tall, setTall] = useState<Readonly<Record<string, number>>>({});
  const [seen, setSeen] = useState(app.week);
  const [hop, setHop] = useState<Hop | null>(null);
  useEffect(() => resetPlanView, []);

  const measure = useCallback((key: string, height: number) => setTall((now) => (Math.abs((now[key] ?? 0) - height) < 1 ? now : { ...now, [key]: height })), []);
  const lay = (week: readonly PlanDay[]) => {
    const faces = Object.fromEntries(week.map((day) => [day.id, faceOf(day, finished, minutesOf(day, app.workout.minutes))]));
    return { faces, ...layWeek(week, { width, compact, large, open, finished, tall }, faces) };
  };
  // The same workout on a different day than a moment ago: its ticket hops across, and the day it lands on turns
  // over as it gets there.
  if (seen !== app.week) {
    const to = app.week.find((day) => day.item && seen.some((was) => was.id !== day.id && was.item?.id === day.item?.id));
    const from = to ? seen.find((was) => was.item?.id === to.item?.id) : undefined;
    const was = seen.find((day) => day.id === to?.id);
    setSeen(app.week);
    setHop(to?.item && from && was && !reduce ? { key: seen.length + (hop?.key ?? 0), to: to.id, item: to.item, a: lay(seen).slots[from.id], b: lay(app.week).slots[to.id], was } : null);
  }
  const [landed, setLanded] = useState(0);
  useEffect(() => {
    if (!hop) return undefined;
    const id = setTimeout(() => setLanded(hop.key), plan.hop.turnAfter);
    return () => clearTimeout(id);
  }, [hop]);
  const week = hop && landed !== hop.key ? app.week.map((day) => (day.id === hop.to ? hop.was : day)) : app.week;
  const { faces, slots, height } = lay(week);
  /** The day that was open last, so closing it folds it back and nothing else moves. */
  const shut = useRef<DayId | null>(null);
  useEffect(() => { if (open) shut.current = open; }, [open]);
  const first = app.week[0];
  const last = app.week[app.week.length - 1];
  const workouts = app.week.filter((day) => day.item);
  const count = workouts.filter((day) => isDone(day, finished)).length;
  return (
    <View style={s.page}>
      <View style={s.head}>
        <View style={s.headText}>
          <T role="meta" tone="secondary">{`October ${first.date} to ${last.date}`}</T>
          <T role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">Your week</T>
        </View>
        <Turn face={`${count}|${workouts.length}`}><View style={s.badge}><T role="meta" style={lettering.strong}>{`${count} of ${workouts.length} done`}</T></View></Turn>
      </View>
      <View style={{ height }}>
        {large ? null : <Trail week={week} slots={slots} width={width} height={height} />}
        {week.map((day, index) => {
          const done = isDone(day, finished);
          const slot = slots[day.id];
          const opened = open === day.id && day.item !== null;
          const key = `${day.id}|${faces[day.id]}|${opened}|${slot.w}`;
          const minutes = minutesOf(day, app.workout.minutes);
          return (
            <Place key={day.id} id={day.id} slot={slot} open={open}>
              <Deal index={index}>
                <Target id={targets.day(day.id)} radius={day.item ? plan.ticket.radius : plan.ticket.stoneRadius}>
                  <Turn face={faces[day.id]}>
                    <Unfold key={opened ? 'open' : 'shut'} play={opened || shut.current === day.id} from={opened ? plan.motion.unfold : plan.motion.foldBack}>
                      {opened
                        ? <OpenDay app={app} day={day} done={done} minutes={minutes} width={slot.w} update={update} onLayout={(value) => measure(key, value)} />
                        : <DayFace day={day} done={done} minutes={minutes} width={slot.w} minHeight={minHeightOf(day, done, slot.w, compact, large)} onOpen={() => openDay(day.id)} onLayout={(value) => measure(key, value)} />}
                    </Unfold>
                  </Turn>
                </Target>
              </Deal>
            </Place>
          );
        })}
        {hop ? <HopTicket key={hop.key} hop={hop} /> : null}
      </View>
      <Under height={height}><ComingUp /></Under>
    </View>
  );
}

function minHeightOf(day: PlanDay, done: boolean, width: number, _compact: boolean, large: boolean) {
  const w = plan.week;
  if (!day.item) return large ? w.listFree : width;
  if (day.item.kind === 'walk') return large ? w.listFree : w.walk;
  return done ? w.done : day.today ? w.today : w.planned;
}

/** Opening swings the big card down from its top edge at once; closing brings the ticket back the same way, smaller. */
function Unfold({ play, from, children }: { play: boolean; from: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const angle = useSharedValue(0);
  const fade = useSharedValue(1);
  useLayoutEffect(() => {
    if (!play) return;
    if (reduce) { fade.value = 0; fade.value = withTiming(1, fadeTiming(true)); return; }
    angle.value = from;
    angle.value = withSpring(0, voice.motion.soft);
    // Plays once, when this face of the day appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const swing = useAnimatedStyle(() => ({ opacity: fade.value, transformOrigin: 'top', transform: [{ perspective: voice.motion.perspective }, { rotateX: `${angle.value}deg` }] }));
  return <Animated.View style={swing}>{children}</Animated.View>;
}

/** Holds a day at its place in the week and lets it glide when the week is laid out again. */
function Place({ id, slot, open, children }: { id: DayId; slot: Slot; open: DayId | null; children: ReactNode }) {
  const reduce = useReduceMotion();
  const x = useSharedValue(slot.x);
  const y = useSharedValue(slot.y);
  const before = useRef<{ w: number; open: DayId | null } | null>(null);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = { w: slot.w, open };
    if (!was || reduce) { x.value = slot.x; y.value = slot.y; return; }
    if (was.open !== open) {
      // Opening or closing: the day itself takes its new width at once, the others make room without a bounce.
      x.value = id === open || id === was.open ? slot.x : withSpring(slot.x, voice.motion.soft);
      y.value = withSpring(slot.y, voice.motion.soft);
      return;
    }
    // A day the coach is changing folds its old face where it was, then glides.
    const wait = was.w === slot.w ? 0 : voice.motion.turnOut;
    x.value = withDelay(wait, withSpring(slot.x, plan.motion.slot));
    y.value = withDelay(wait, withSpring(slot.y, open ? voice.motion.soft : plan.motion.slot));
  }, [id, slot.x, slot.y, slot.w, open, reduce, x, y]);
  const at = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return <Animated.View style={[s.place, { width: slot.w, zIndex: id === open ? 1 : 0 }, at]}>{children}</Animated.View>;
}

/** The path the week follows, through the middle of every day. It redraws softly when the week changes. */
function Trail({ week, slots, width, height }: { week: readonly PlanDay[]; slots: Slots; width: number; height: number }) {
  const reduce = useReduceMotion();
  const p = plan.week.path;
  const middle = week.map((day) => ({ x: slots[day.id].x + slots[day.id].w / 2, y: slots[day.id].y + slots[day.id].h / 2 }));
  const d = middle.map((point, index) => {
    if (!index) return `M${point.x} ${point.y}`;
    const before = middle[index - 1];
    const bend = (point.y - before.y) * p.bend;
    return `C${before.x} ${before.y + bend} ${point.x} ${point.y - bend} ${point.x} ${point.y}`;
  }).join(' ');
  const shown = useSharedValue(1);
  useLayoutEffect(() => { shown.value = 0; shown.value = withTiming(1, fadeTiming(reduce, plan.hop.time)); }, [d, reduce, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Animated.View pointerEvents="none" style={[s.trail, fade]} {...decor}>
      <Svg width={width} height={height}>
        <Path d={d} stroke={p.color} strokeWidth={p.width} strokeLinecap="round" fill="none" />
        <Path d={d} stroke={p.dash} strokeWidth={p.dashWidth} strokeDasharray={p.dashes} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/** The workout itself, on its way from one day to another. */
function HopTicket({ hop }: { hop: Hop }) {
  const h = plan.hop;
  const go = useSharedValue(0);
  const shown = useSharedValue(1);
  const [away, setAway] = useState(false);
  useEffect(() => {
    go.value = withTiming(1, timingConfig(h.time, false, motionEasing.inOut));
    // Stays on its new day until the card underneath has swung in.
    shown.value = withDelay(h.time, withTiming(0, timingConfig(h.fade, false)));
    const id = setTimeout(() => setAway(true), h.time + h.fade);
    return () => clearTimeout(id);
    // One hop per ticket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ax = hop.a.x + (hop.a.w - h.width) / 2;
  const ay = hop.a.y + (hop.a.h - h.height) / 2;
  const bx = hop.b.x + (hop.b.w - h.width) / 2;
  const by = hop.b.y + (hop.b.h - h.height) / 2;
  const fly = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [
      { translateX: ax + (bx - ax) * go.value },
      { translateY: ay + (by - ay) * go.value - Math.sin(go.value * Math.PI) * h.lift },
      { rotate: `${Math.sin(go.value * Math.PI) * (bx < ax ? -h.tilt : h.tilt)}deg` },
      { scale: 1 + Math.sin(go.value * Math.PI) * 0.06 },
    ],
  }));
  if (away) return null;
  return (
    <Animated.View pointerEvents="none" style={[s.hop, fly]} {...decor}>
      <Posed movement={movementFor(hop.item)} size={h.figure} />
      <T role="meta" fixed style={[lettering.strong, s.hopTitle]}>{hop.item.title}</T>
    </Animated.View>
  );
}

/** Next week glides along when the week above it grows or shrinks. */
function Under({ height, children }: { height: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const last = useRef(height);
  const y = useSharedValue(0);
  useLayoutEffect(() => {
    const by = last.current - height;
    last.current = height;
    if (!by || reduce) return;
    y.value += by;
    y.value = withSpring(0, voice.motion.soft);
  }, [height, reduce, y]);
  const glide = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={glide}>{children}</Animated.View>;
}

function ComingUp() {
  const { large, gutter } = useFlowEnv();
  const n = plan.next;
  return (
    <View style={s.next}>
      <T role="bodyStrong" accessibilityRole="header">Coming up next week</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.nextScroll, { marginHorizontal: -gutter }]} contentContainerStyle={[s.nextRow, { paddingHorizontal: gutter }]}>
        {NEXT_WEEK.map((item, index) => (
          <Deal key={item.id} index={index + 3}>
            <View accessible accessibilityLabel={`${item.day}: ${item.title}, ${item.minutes} minutes`}
              style={[s.note, { width: large ? n.largeWidth : n.width, backgroundColor: n.fills[index], transform: [{ rotate: `${index % 2 ? n.tilt : -n.tilt}deg` }] }]}>
              <T role="meta" tone="secondary">{item.day}</T>
              <T role="meta" style={lettering.strong}>{item.title}</T>
              <T role="meta" tone="secondary">{`${item.minutes} min`}</T>
            </View>
          </Deal>
        ))}
      </ScrollView>
    </View>
  );
}

/** Edits the workout itself: opens the next one still to do, in place, with every set and a way to swap. */
export function PlanSeat({ app }: PageProps) {
  const { open } = usePlanView();
  const next = app.week.find((day) => day.item?.kind === 'strength' && !isDone(day, app.workout.status === 'finished'));
  if (open) return <SeatAction testID="plan-seat" label="Looks good" icon="check" onPress={() => openDay(null)} />;
  if (!next) return null;
  return <SeatAction testID="plan-seat" label="Edit workout" hint={`Opens ${next.long}’s workout here`} icon="pencil" onPress={() => openDay(next.id)} />;
}

const s = StyleSheet.create({
  page: { gap: plan.gap },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: plan.gap, rowGap: plan.headGap },
  headText: { flexShrink: 1, gap: plan.headGap },
  badge: { paddingHorizontal: plan.badge.paddingX, paddingVertical: plan.badge.paddingY, borderRadius: plan.badge.radius, backgroundColor: plan.badge.fill, boxShadow: plan.ticket.shadow },
  place: { position: 'absolute', left: 0, top: 0 },
  trail: { ...StyleSheet.absoluteFill },
  hop: {
    position: 'absolute', left: 0, top: 0, width: plan.hop.width, minHeight: plan.hop.height, borderRadius: plan.hop.radius, paddingHorizontal: plan.hop.padX, flexDirection: 'row',
    alignItems: 'center', gap: plan.ticket.rowGap, backgroundColor: plan.ticket.stone, boxShadow: plan.open.shadow, zIndex: 2,
  },
  hopTitle: { flexShrink: 1 },
  next: { gap: t.space.s0 },
  nextScroll: { flexGrow: 0 },
  nextRow: { gap: plan.next.gap, paddingVertical: plan.next.bleed },
  note: { minHeight: plan.next.minHeight, borderRadius: plan.next.radius, borderCurve: 'continuous', padding: plan.next.padding, boxShadow: plan.next.shadow },
});
