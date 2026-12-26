import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View, type StyleProp, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { clock, useApp, useNow, useTheme } from '../app';
import { history, loadText, moves, type MoveId, type PlannedSet } from '../data/sample';
import { doneIn, elapsed, slot, type Live, type LoggedSet } from '../data/state';
import type { Role } from '../lettering.tokens';
import type { OrnamentTones } from '../parts/Ornament';
import { Button, Flip, Page, Round, T, Tap } from '../parts/ui';
import { base, part } from '../theme.tokens';
import { vine as v, wk } from './workout.tokens';

/** The space a page really has. `tight` pages keep the essentials and drop the flourishes. */
export function useRoom() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { scale } = useTheme();
  const w = Math.min(width, part.phone.maxWidth), h = Math.min(height, part.phone.maxHeight) - insets.top - insets.bottom;
  return { width: w, height: h, tight: h / (1 + (scale - 1) * 0.7) < 720 };
}

/** Numbers someone has changed but not logged yet. They outlive a change of version or a trip to another page. */
const drafts = new Map<string, LoggedSet>();
const draftKey = (live: Live, move: number, set: number) => live.startedAt + ':' + slot(move, set);
export const valueOf = (live: Live, move: number, set: number): LoggedSet =>
  drafts.get(draftKey(live, move, set)) ?? live.logged[slot(move, set)] ?? live.workout.moves[move].sets[set];
export const keep = (live: Live, move: number, set: number, value: LoggedSet | null) => {
  if (value) drafts.set(draftKey(live, move, set), value); else drafts.delete(draftKey(live, move, set));
};

export const say = { count: (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many) };
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
export const inWords = (n: number) => words[n] ?? String(n);
/** "8 repetitions, 2 × 35 lb" */
export const setText = (move: MoveId, set: PlannedSet) => say.count(set.reps, 'repetition') + ', ' + (set.load ? loadText(move, set.load) : 'bodyweight');
export const lastTime = (move: MoveId, set: number) => {
  const entry = history.find(e => e.sets?.[move]?.length), list = entry?.sets?.[move];
  return entry && list ? { date: entry.date, set: list[Math.min(set, list.length - 1)] } : null;
};

export function useTones(onDeep?: boolean): OrnamentTones & { now: string; wash: string; ground: string } {
  const { c, composed } = useTheme();
  return onDeep && composed
    ? { ink: c.onDeep, vein: c.rest, outline: c.onDeepSoft, accent: c.onDeepAccent, now: c.onDeepAccent, wash: 'transparent', ground: c.rest }
    : { ink: c.chart, vein: composed ? c.raised : '#FFFFFF', outline: composed ? '#A5835A' : '#7FAEA4', accent: c.accent, now: composed ? c.accent : c.accent, wash: c.accentWash, ground: c.raised };
}

/** The top of every workout page: the way out, the running time, a pause, and the other version. */
export function Bar({ live, onDeep, still }: { live: Live; onDeep?: boolean; still?: boolean }) {
  const { go, send } = useApp();
  const { c, composed } = useTheme();
  const now = useNow(1000, !live.pausedAt);
  const ms = elapsed(live, now), color = onDeep ? c.onDeep : c.ink;
  return <View style={wk.bar}>
    <Round icon="back" label="Back to Today. Your workout stays open." color={color} onPress={() => go('today-active', undefined, 'back')} testID="leave-set" />
    <View style={wk.time} accessible accessibilityRole="timer" accessibilityLabel={Math.floor(ms / 60000) + ' minutes so far' + (live.pausedAt ? ', paused' : '')}>
      <T role="heading" color={color} tabular style={wk.timer} numberOfLines={1}>{clock(ms)}</T>
    </View>
    {!still && <Round icon={live.pausedAt ? 'play' : 'pause'} label={live.pausedAt ? 'Resume the clock' : 'Pause'} color={color}
      fill={onDeep ? (composed ? '#FFFFFF1F' : '#FFFFFFB3') : c.sunk} testID="pause"
      onPress={() => { if (live.pausedAt) send({ type: 'resume' }); else { send({ type: 'pause' }); go('pause', undefined, 'rise'); } }} />}
    <Flip onDeep={onDeep && composed} />
  </View>;
}

/** Shown when a workout page is opened with no workout under way. */
export function Nothing({ title, text }: { title: string; text: string }) {
  const { go } = useApp();
  return <Page back scroll={false}><View style={wk.empty}>
    <T role="title" accessibilityRole="header">{title}</T><T tone="soft">{text}</T>
    <Button label="See today’s workout" onPress={() => go('confirm')} />
    <Button kind="quiet" label="Go to Today" onPress={() => go('today')} />
  </View></Page>;
}

/** A number that rolls a short way in the direction it changed, then settles. */
export function Rolling({ value, role = 'figureLarge', color, style }: { value: number; role?: Role; color?: string; style?: StyleProp<TextStyle> }) {
  const { calm } = useApp();
  const { composed, motion } = useTheme();
  const was = useRef(value), t = useSharedValue(1), way = useSharedValue(1);
  useLayoutEffect(() => {
    if (was.current === value) return;
    way.value = value > was.current ? 1 : -1;
    was.current = value;
    if (calm) return;
    t.value = 0;
    t.value = composed ? withTiming(1, { duration: motion.settle * 0.6, easing: Easing.bezier(0.2, 0.7, 0.2, 1), reduceMotion: ReduceMotion.Never })
      : withSpring(1, { stiffness: 380, damping: 18, reduceMotion: ReduceMotion.Never });
  }, [value, calm, composed, motion.settle, t, way]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: 22 * way.value * (1 - t.value) }], opacity: 0.25 + 0.75 * Math.min(1, t.value) }));
  return <Reanimated.View style={roll}><T role={role} color={color} tabular style={style}>{value}</T></Reanimated.View>;
}

export const leafPath = (n: number, w: number) => `M0 0C${-w} ${-n * 0.34} ${-w * 0.92} ${-n * 0.72} 0 ${-n}C${w * 0.92} ${-n * 0.72} ${w} ${-n * 0.34} 0 0Z`;

/**
 * Every movement and set in one line that can be stepped through freely. Movements are the large marks.
 * The open movement's sets grow between them, leaves on a stem in Composed and beads in Friendly.
 */
export function Vine({ live, at, onDeep, onPick }: { live: Live; at: { move: number; set: number } | null; onDeep?: boolean; onPick: (move: number, set: number) => void }) {
  const { width } = useRoom();
  const { calm } = useApp();
  const list = live.workout.moves, open = at?.move ?? live.at.move;
  const count = list.length + list[open].sets.length;
  const cell = Math.max(v.cell, (width - v.pad * 2) / count);
  const strip = useRef<ScrollView>(null);
  const place = (open + 1.5 + (at?.set ?? 0)) * cell - width / 2;
  const first = useRef(true);
  useEffect(() => {
    if (cell * count + v.pad * 2 > width + 1) strip.current?.scrollTo({ x: Math.max(0, place), animated: !calm && !first.current });
    first.current = false;
  }, [place, cell, count, width, calm]);
  return <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={v.strip} accessibilityLabel="Steps of this workout">
    <View style={v.row}>{list.map((m, i) => <Group key={i + m.move} live={live} index={i} open={i === open} cell={cell} at={at} onDeep={onDeep} last={i === list.length - 1} onPick={onPick} />)}</View>
  </ScrollView>;
}

function Group({ live, index, open, cell, at, onDeep, last, onPick }: {
  live: Live; index: number; open: boolean; cell: number; at: { move: number; set: number } | null; onDeep?: boolean; last: boolean; onPick: (move: number, set: number) => void;
}) {
  const { calm } = useApp();
  const { composed, motion, c } = useTheme();
  const m = live.workout.moves[index], done = doneIn(live, index), total = m.sets.length;
  const wide = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    const to = open ? 1 : 0;
    wide.value = calm ? to : composed ? withTiming(to, { duration: motion.settle, easing: Easing.bezier(0.3, 0.04, 0.12, 1), reduceMotion: ReduceMotion.Never })
      : withSpring(to, { stiffness: 240, damping: 26, reduceMotion: ReduceMotion.Never });
  }, [open, calm, composed, motion.settle, wide]);
  const room = useAnimatedStyle(() => ({ width: Math.max(0, wide.value) * total * cell }));
  const go = () => { const next = m.sets.findIndex((_, k) => !live.logged[slot(index, k)]); onPick(index, next < 0 ? 0 : next); };
  return <View style={base.row}>
    <Tap role="tab" selected={open} label={moves[m.move].name + ', ' + done + ' of ' + total + ' sets done'} onPress={go} style={[v.slot, { width: cell }]} testID={'mark-' + index}>
      <Mark index={index} open={open} done={done} total={total} onDeep={onDeep} cell={cell} ends={[index === 0, last && !open]} />
    </Tap>
    <Reanimated.View style={[base.row, base.clip, room]} aria-hidden={!open} pointerEvents={open ? 'auto' : 'none'}>
      {!composed && <View style={[v.track, { backgroundColor: onDeep ? '#FFFFFF80' : c.sunk }]} />}
      {m.sets.map((_, k) => <Tap key={k} role="tab" selected={at?.move === index && at.set === k} disabled={!open} onPress={() => onPick(index, k)}
        label={'Set ' + (k + 1) + ' of ' + total + (live.logged[slot(index, k)] ? ', done' : '')} style={[v.slot, { width: cell }]} testID={'step-' + index + '-' + k}>
        <Step up={k % 2 === 0} done={!!live.logged[slot(index, k)]} here={at?.move === index && at.set === k} onDeep={onDeep} cell={cell} end={last && k === total - 1} />
      </Tap>)}
    </Reanimated.View>
  </View>;
}

function Mark({ index, open, done, total, onDeep, cell, ends }: { index: number; open: boolean; done: number; total: number; onDeep?: boolean; cell: number; ends: [boolean, boolean] }) {
  const { composed, c } = useTheme();
  const tones = useTones(onDeep);
  const full = done >= total;
  if (!composed) return <View style={[v.mound, { backgroundColor: full ? c.action : open ? c.accentWash : c.raised, borderColor: full ? c.action : open ? c.accent : c.edge }]}>
    <T role="label" color={full ? c.onAction : c.ink}>{index + 1}</T></View>;
  const mid = v.height / 2, r = v.mark / 2 - 2, round = 2 * Math.PI * r;
  return <>
    <Svg width={cell} height={v.height} style={base.cover}>
      <Path d={`M${ends[0] ? cell / 2 : 0} ${mid}H${ends[1] ? cell / 2 : cell}`} stroke={tones.outline} strokeWidth={1.7} />
      <Circle cx={cell / 2} cy={mid} r={r + 3.5} fill={tones.ground} />
      <Circle cx={cell / 2} cy={mid} r={r} fill={full ? tones.ink : open ? tones.wash : 'none'} stroke={full ? tones.ink : tones.outline} strokeWidth={1.7} />
      {done > 0 && !full && <G rotation={-90} originX={cell / 2} originY={mid}>
        <Circle cx={cell / 2} cy={mid} r={r} fill="none" stroke={tones.ink} strokeWidth={3.4} strokeDasharray={`${round * done / total} ${round}`} />
      </G>}
    </Svg>
    <T role="subheading" color={full ? tones.ground : onDeep ? c.onDeep : c.ink} style={v.number}>{index + 1}</T>
  </>;
}

function Step({ up, done, here, onDeep, cell, end }: { up: boolean; done: boolean; here: boolean; onDeep?: boolean; cell: number; end: boolean }) {
  const { calm } = useApp();
  const { composed, c, motion } = useTheme();
  const tones = useTones(onDeep);
  const ink = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    const to = done ? 1 : 0;
    ink.value = calm ? to : composed ? withTiming(to, { duration: motion.settle, easing: Easing.bezier(0.2, 0.9, 0.25, 1), reduceMotion: ReduceMotion.Never })
      : withSpring(to, { stiffness: 260, damping: 13, reduceMotion: ReduceMotion.Never });
  }, [done, calm, composed, motion.settle, ink]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: ink.value }], opacity: ink.value > 0.02 ? 1 : 0 }));
  if (!composed) return <View style={base.center}>
    <View style={[here ? v.beadNow : v.bead, { backgroundColor: c.raised, borderColor: here ? c.accent : c.chart3 }]} />
    <Reanimated.View style={[base.cover, base.center, grow]}><View style={[here ? v.beadNow : v.bead, { backgroundColor: c.action, borderColor: here ? c.accent : c.action }]} /></Reanimated.View>
  </View>;
  const mid = v.height / 2, way = up ? -1 : 1, bend = 7 * way, x = cell / 2;
  const stem = `M0 ${mid}C${cell * 0.3} ${mid + bend} ${cell * 0.62} ${mid + bend} ${end ? cell * 0.8 : cell} ${mid}`;
  const turn = up ? 22 : 158, root = mid + bend * 0.72;
  const shape = leafPath(v.leaf, v.leafWidth);
  return <>
    <Svg width={cell} height={v.height} style={base.cover}>
      <Path d={stem} stroke={tones.outline} strokeWidth={1.7} fill="none" strokeLinecap="round" />
      {here && <Circle cx={x} cy={mid - way * 13} r={3.6} fill={tones.now} />}
      <G x={x - 3} y={root} rotation={turn}>
        <Path d={shape} fill={here ? tones.wash : 'none'} stroke={here ? (onDeep ? c.onDeepAccent : c.accentInk) : tones.outline} strokeWidth={here ? 2.2 : 1.5} strokeLinejoin="round" />
      </G>
    </Svg>
    <Reanimated.View style={[base.cover, { transformOrigin: `${x - 3}px ${root}px` }, grow]}>
      <Svg width={cell} height={v.height}><G x={x - 3} y={root} rotation={turn}>
        <Path d={shape} fill={tones.ink} stroke={here ? tones.now : tones.ink} strokeWidth={here ? 2.2 : 1.5} strokeLinejoin="round" />
        <Path d={`M0 ${-v.leaf * 0.2}V${-v.leaf * 0.74}`} stroke={tones.ground} strokeWidth={1.2} strokeLinecap="round" />
      </G></Svg>
    </Reanimated.View>
  </>;
}
export type Kids = { children?: ReactNode };
