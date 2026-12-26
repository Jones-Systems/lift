// T9 Clear Access: Today. The week is the sun's path, today's workout is one big poster you can start from, and the group
// fills a sun together. Whatever is chosen swells toward you; nothing readable waits for a movement.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { smooth } from '../t09t10core/curve';
import { EXERCISES, GROUP, TODAY_ID, UPCOMING, WEEK, type Area, type Day, type HistoryRecord, type PlanItem, type Workout } from '../t09t10core/data';
import { useArrived, useStage } from '../t09t10core/stage';
import { elapsedSeconds, itemText, logKey, plural, repsText, sessionCounts, kgText, useDemo, useNow, workoutSets, type Session } from '../t09t10core/store';
import { AaButton, Btn, Bump, Closer, Figure, Icon, Press, Scene, Tick, Txt, useCloser, useScale09, type IconName } from './kit';
import { areaTone, c, k, size09, spring09 } from './kit.tokens';
import { Pose } from './Swap';
import { biteSize, choiceSize, facePaint, groupSize, HAIR_FRONT, people, posterSize, s, scallop, weekSize, weekTone } from './Today.tokens';

/** The full workout finished today, if there is one. Snacks do not count as today's workout. */
export const doneToday = (history: readonly HistoryRecord[]): HistoryRecord | undefined => history.find((record) => record.date === TODAY_ID && !record.snack);

export function TodayScreen() {
  const { state } = useDemo();
  const { top } = useStage();
  const done = doneToday(state.history);
  return (
    <View style={k.fill}>
    <ScrollView style={k.fill} contentContainerStyle={[s.page, { paddingTop: top }]} showsVerticalScrollIndicator={false} testID="t09-today">
      <Greeting done={!!done} />
      <TodayWeek />
      {state.session ? <LivePoster session={state.session} /> : done ? <DonePoster record={done} /> : <PlanPoster workout={state.workouts.full} />}
      {state.session || done ? null : <ShortOnTime workout={state.workouts.full} />}
      <GroupSun done={!!done} />
      <Snacks />
      <NextUp />
    </ScrollView>
      <StatusCover />
    </View>
  );
}

/** Keeps the clock readable while the page scrolls behind it. */
export function StatusCover() {
  const { top, compact } = useStage();
  return compact ? null : <View pointerEvents="none" style={[s.statusCover, { height: top - 4 }]} />;
}
function Greeting({ done }: { done: boolean }) {
  const { narrow } = useStage();
  return (
    <View style={s.greeting}>
      <View style={k.fill}>
        <Txt role={narrow ? 'title' : 'hero'} heading>{done ? 'Lovely work!' : 'Hello there!'}</Txt>
        <Txt role="strong" color={c.soft}>Wednesday, October 7</Txt>
      </View>
      <AaButton />
    </View>
  );
}
function TodayWeek() {
  const { act } = useDemo();
  return <WeekStrip selectedId={TODAY_ID} onPick={(id) => { act({ type: 'day', id }); act({ type: 'tab', to: 'plan' }); }} />;
}

/* ---------------- the week ---------------- */

const kindIcon: Partial<Record<Day['kind'], IconName>> = { done: 'check', planned: 'dumbbell' };
/** Seven round days along the sun's path. The chosen one swells like a lens; its neighbours stay where they are. */
export function WeekStrip({ selectedId, onPick, ring }: { selectedId: string | null; onPick: (id: string) => void; ring?: boolean }) {
  const { state } = useDemo();
  const { width, narrow } = useStage();
  const { scale, of } = useScale09();
  const scroller = useRef<ScrollView>(null);
  const wide = scale >= weekSize.scrollFrom;
  const size = wide ? weekSize.large : narrow ? weekSize.narrow : weekSize.regular;
  const cell = wide ? Math.max(weekSize.largeCell, 52 * of('label')) : (width - weekSize.inset * 2) / 7;
  const drop = (index: number) => Math.round(size.arc * ((index - 3) / 3) ** 2);
  const finished = !!doneToday(state.history);
  const at = WEEK.findIndex((day) => day.id === selectedId);
  useEffect(() => {
    if (wide && at >= 0) scroller.current?.scrollTo({ x: Math.max(0, at * cell - (width - cell) / 2), animated: false });
  }, [wide, at, cell, width]);
  const path = smooth(WEEK.map((_, index) => [cell * (index + 0.5), size.disc / 2 + drop(index)] as const));
  const strip = (
    <View style={{ width: cell * 7, marginHorizontal: weekSize.inset }}>
      <Svg pointerEvents="none" width={cell * 7} height={size.disc + size.arc} style={k.absolute}>
        <Path d={path.d} stroke={weekTone.band} strokeWidth={weekSize.band} strokeLinecap="round" fill="none" />
      </Svg>
      <View style={s.weekRow}>
        {WEEK.map((day, index) => (
          <DayCell key={day.id} day={day} kind={day.kind === 'today' && finished ? 'done' : day.kind} on={day.id === selectedId} ring={!!ring} size={size} cell={cell} drop={drop(index)}
            detail={day.workoutId ? state.workouts[day.workoutId].name : undefined} onPress={() => onPick(day.id)} />
        ))}
      </View>
    </View>
  );
  return wide ? <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false}>{strip}</ScrollView> : strip;
}
function DayCell({ day, kind, on, ring, size, cell, drop, detail, onPress }: {
  day: Day; kind: Day['kind']; on: boolean; ring: boolean; size: (typeof weekSize)['regular' | 'narrow' | 'large']; cell: number; drop: number; detail?: string; onPress: () => void;
}) {
  const near = useCloser(on, 90);
  const { disc, rest, number } = size;
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: rest + (1 - rest) * near.value }] }));
  const isToday = day.kind === 'today';
  const tone = weekTone[kind];
  const icon = kindIcon[kind];
  const words = kind === 'done' ? 'Done' : kind === 'rest' ? 'Rest day' : `${detail} planned`;
  return (
    <View style={{ width: cell, zIndex: on ? 2 : 1 }}>
      <Press onPress={onPress} selected={on} label={`${isToday ? 'Today, ' : ''}${day.long}. ${words}`} testID={`t09-day-${day.id}`} style={[s.weekCell, { paddingTop: drop }]}>
        <Reanimated.View style={[s.weekDisc, { width: disc, height: disc }, swell]}>
          <Svg width={disc} height={disc} style={k.absolute}>
            {isToday ? <Path d={scallop(disc / 2)} fill={c.sun} stroke={ring && on ? c.ink : 'none'} strokeWidth={3} />
              : <Circle cx={disc / 2} cy={disc / 2} r={disc / 2 - 2.5} fill={tone.fill} stroke={ring && on ? c.ink : kind === 'rest' ? 'none' : tone.edge} strokeWidth={ring && on ? 4 : 3.4} />}
          </Svg>
          <Txt role="heading" color={isToday ? c.ink : tone.ink} style={{ fontSize: number, lineHeight: number * 1.2 }}>{day.date}</Txt>
          {icon ? <View style={[s.weekBadge, { backgroundColor: kind === 'done' ? c.leaf : c.blue }]}><Icon name={icon} size={weekSize.badge - 4} color={c.white} /></View> : null}
        </Reanimated.View>
        <Txt role="label" lines={1} align="center" color={on || isToday ? c.ink : c.soft} style={{ width: cell + weekSize.labelBleed * 2, marginHorizontal: -weekSize.labelBleed }}>{isToday ? 'Today' : day.label}</Txt>
      </Press>
    </View>
  );
}

/* ---------------- the poster ---------------- */

/** How tall the figure's stage can be so that the poster and its button end just above the tab bar. */
function useStageHeight(marks: boolean): number {
  const { height, top, bottom, compact, narrow } = useStage();
  const { scale } = useScale09();
  const week = narrow ? weekSize.narrow : weekSize.regular;
  const words = compact ? posterSize.textCompact : posterSize.textRegular;
  const around = 66 + week.disc + week.arc + 24 + posterSize.fixed + (marks ? posterSize.mark + 24 : 0) + posterSize.peek;
  const least = compact ? posterSize.minStageCompact : posterSize.minStage;
  // Larger words take their room from the picture first, so Start stays close.
  const grown = (66 + 24 + words + 24) * (Math.min(scale, 1.5) - 1);
  const free = height - top - bottom - (compact ? size09.tabCompact : size09.tab) - around - words - grown;
  return Math.round(Math.min(posterSize.maxStage, Math.max(least * Math.min(scale, 1.2), free)));
}

/** Sky, hill, words, a figure on its stage, a row of marks, and one big button over the lower edge. */
function Poster({ area, replay, stage, words, figure, badge, foot, button }: {
  area: Area; replay: string; stage: number; words: ReactNode; figure: ReactNode; badge?: ReactNode; foot?: ReactNode; button: ReactNode;
}) {
  const { width, compact } = useStage();
  const [footHeight, setFootHeight] = useState(0);
  const wide = width - posterSize.side * 2;
  const tone = areaTone[area];
  const under = footHeight;
  const sun = stage * posterSize.sunShare;
  const hill = under + stage * 0.2;
  return (
    <View>
      <View style={[s.poster, { backgroundColor: tone.wash, paddingTop: compact ? 14 : 20 }]}>
        <View key={replay} pointerEvents="none" style={[k.absolute, { left: wide * posterSize.figureX - sun / 2, bottom: under + stage * 0.08 }]}><RisingSun size={sun} color={tone.shape} /></View>
        <View pointerEvents="none" style={[k.absolute, { left: 0, bottom: 0 }]}>
          <Svg width={wide} height={hill}>
            <Ellipse cx={wide * 0.08} cy={hill * 1.12} rx={wide * 0.62} ry={hill * 0.98} fill={tone.shape} opacity={0.5} />
            <Ellipse cx={wide * 0.54} cy={hill + wide * 0.62} rx={wide * 0.98} ry={wide * 0.62 + hill * 0.86} fill={c.white} />
          </Svg>
        </View>
        <View style={s.posterWords}>{words}</View>
        <View style={{ height: stage }}>
          <View pointerEvents="none" style={[k.absolute, { left: wide * posterSize.figureX - stage / 2, bottom: 0 }]}>{figure}</View>
          {badge}
        </View>
        <View onLayout={(event) => setFootHeight(event.nativeEvent.layout.height)} style={{ paddingBottom: posterSize.overlap + 10 }}>{foot}</View>
      </View>
      <View style={s.start}>{button}</View>
    </View>
  );
}
/** The sun climbs into place and its beams turn open. */
export function RisingSun({ size, color, delay = 40 }: { size: number; color: string; delay?: number }) {
  const rise = useCloser(true, delay);
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * size * 0.5 }, { scale: 0.7 + rise.value * 0.3 }] }));
  const open = useAnimatedStyle(() => ({ transform: [{ scale: 0.72 + rise.value * 0.28 }, { rotate: `${(rise.value - 1) * 70}deg` }] }));
  const box = size * 1.4;
  const mid = box / 2;
  return (
    <Reanimated.View style={[{ width: size, height: size }, up]}>
      <Reanimated.View style={[k.absolute, { left: (size - box) / 2, top: (size - box) / 2 }, open]}>
        <Svg width={box} height={box}>
          {Array.from({ length: posterSize.beamCount }, (_, index) => (
            <Path key={index} d={`M${mid} ${mid - size * 0.56} L${mid} ${mid - size * (index % 2 ? 0.61 : 0.665)}`} stroke={color} strokeWidth={size * 0.05} strokeLinecap="round" transform={`rotate(${(index * 360) / posterSize.beamCount} ${mid} ${mid})`} />
          ))}
        </Svg>
      </Reanimated.View>
      <Svg width={size} height={size}><Circle cx={size / 2} cy={size / 2} r={size / 2} fill={color} /></Svg>
    </Reanimated.View>
  );
}
/** Steps up from the ground toward you. */
function StepUp({ size, children }: { size: number; children: ReactNode }) {
  const near = useCloser(true, 80);
  const move = useAnimatedStyle(() => { const scale = 0.8 + near.value * 0.2; return { transform: [{ translateY: ((1 - scale) * size) / 2 }, { scale }] }; });
  return <Reanimated.View style={move}>{children}</Reanimated.View>;
}
function MinutesBadge({ value, unit, top }: { value: string | number; unit: string; top: number }) {
  const { compact } = useStage();
  const { scale } = useScale09();
  const size = (compact ? posterSize.badgeSmall : posterSize.badge) * Math.min(1.3, scale);
  return (
    <Closer from={0.4} lift={0} delay={220} style={[k.absolute, { left: compact ? 14 : 22, top }]}>
      <View style={[s.badge, k.absolute, { width: size, height: size, borderRadius: size / 2 }]}>
        <Txt role="title" align="center" style={{ lineHeight: size * 0.38 }}>{value}</Txt>
        <Txt role="label" align="center">{unit}</Txt>
      </View>
    </Closer>
  );
}

function PlanPoster({ workout }: { workout: Workout }) {
  const { act } = useDemo();
  const { compact, narrow } = useStage();
  const { scale } = useScale09();
  const stage = useStageHeight(true);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = workout.items.find((entry) => entry.key === picked) ?? workout.items[0];
  const exercise = EXERCISES[shown.exerciseId];
  return (
    <Poster area={exercise.area} replay={shown.exerciseId} stage={stage}
      words={<>
        <Txt role={narrow || scale > 1.1 ? 'title' : 'hero'} heading>{workout.name}</Txt>
        <Txt role="strong">{`${plural(workout.items.length, 'move')}, ${plural(workoutSets(workout), 'set')}`}</Txt>
      </>}
      figure={<StepUp key={shown.exerciseId} size={stage}><Figure exerciseId={shown.exerciseId} size={stage} /></StepUp>}
      badge={<MinutesBadge value={workout.minutes} unit={scale >= 1.4 ? 'min' : 'minutes'} top={stage * 0.1} />}
      foot={<>
        <View style={s.caption}><Txt role="strong" align="center" live>{exercise.name}</Txt></View>
        <MoveMarks items={workout.items} shownKey={shown.key} onPick={setPicked} size={compact ? posterSize.markSmall : posterSize.mark} />
      </>}
      button={<Btn label="Start" icon="play" onPress={() => act({ type: 'choose', workoutId: workout.id })} a11y={`Start ${workout.name}`} hint="Shows what is in it first" testID="t09-start" />} />
  );
}
/** One round mark per move along the hill. Tapping one brings that move onto the stage. */
function MoveMarks({ items, shownKey, onPick, size }: { items: readonly PlanItem[]; shownKey: string; onPick: (key: string) => void; size: number }) {
  const { width } = useStage();
  const mid = (items.length - 1) / 2;
  // Up to five moves share one curved row; more wrap onto a second.
  const oneRow = items.length <= 5;
  const fit = oneRow ? Math.min(size, Math.floor((width - (posterSize.side + posterSize.trailSide) * 2) / items.length) - posterSize.markGap * 2) : size;
  return (
    <View style={s.marks}>
      {items.map((entry, index) => (
        <View key={entry.key} style={{ marginTop: oneRow && mid ? posterSize.markArc * ((index - mid) / mid) ** 2 : 0, marginHorizontal: posterSize.markGap }}>
          <Press onPress={() => onPick(entry.key)} selected={entry.key === shownKey} label={`${EXERCISES[entry.exerciseId].name}, ${itemText(entry)}`} hint="Shows this move" testID={`t09-mark-${index}`}>
            <MoveDisc exerciseId={entry.exerciseId} size={fit} on={entry.key === shownKey} />
          </Press>
        </View>
      ))}
    </View>
  );
}
/** A move as a round mark in its area's colour; it swells while it is the one that matters. */
export function MoveDisc({ exerciseId, size, on = true, tick }: { exerciseId: string; size: number; on?: boolean; tick?: boolean }) {
  const near = useCloser(on);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: 0.84 + near.value * 0.16 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: near.value > 0.05 ? 1 : 0, transform: [{ scale: 0.7 + near.value * 0.3 }] }));
  const tone = areaTone[EXERCISES[exerciseId].area];
  return (
    <Reanimated.View style={[{ width: size, height: size }, move]}>
      <View style={[s.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.wash }]}>
        <View style={[k.absolute, { width: size * 0.74, height: size * 0.74, borderRadius: size, backgroundColor: tone.shape, top: size * 0.1, left: size * 0.13 }]} />
        <Pose exerciseId={exerciseId} size={size * 0.92} />
      </View>
      <Reanimated.View pointerEvents="none" style={[s.markRing, { width: size + posterSize.ringOut * 2, height: size + posterSize.ringOut * 2, left: -posterSize.ringOut, top: -posterSize.ringOut, borderRadius: size }, ring]} />
      {tick ? <View style={[k.absolute, { right: posterSize.tickOut, bottom: posterSize.tickOut / 2 }]}><Tick size={24} /></View> : null}
    </Reanimated.View>
  );
}

/* ---------------- a workout under way ---------------- */

function LivePoster({ session }: { session: Session }) {
  const { act } = useDemo();
  const { compact } = useStage();
  const { scale } = useScale09();
  const stage = Math.max(compact ? posterSize.minStageCompact : posterSize.minStage, useStageHeight(true) - 22);
  const now = useNow(session.pausedAt === null, 5000);
  const entry = session.items[session.ex];
  const exercise = EXERCISES[entry.exerciseId];
  const { done, total } = sessionCounts(session);
  const minutes = Math.max(1, Math.floor(elapsedSeconds(session, now) / 60));
  const target = `${repsText(exercise, session.draft.reps)}, ${kgText(exercise, session.draft.kg)}`;
  const status = session.phase === 'done' ? 'Every set is in' : session.pausedAt !== null ? 'Paused' : session.phase === 'rest' ? 'Having a rest' : 'Under way now';
  return (
    <Poster area={exercise.area} replay={entry.exerciseId} stage={stage}
      words={compact ? <>
        <Txt role="heading" heading>{exercise.name}</Txt>
        <Bump beat={session.beat}><Txt role="title" live>{`Set ${session.set + 1} of ${entry.sets.length}`}</Txt></Bump>
        <Txt role="strong">{session.phase === 'active' && session.pausedAt === null ? target : status}</Txt>
      </> : <>
        <View style={s.posterPill}><View style={s.liveDot} /><Txt role="label" color={c.white}>{status}</Txt></View>
        <Txt role={exercise.name.length > 17 || scale > 1.1 ? 'title' : 'hero'} heading>{exercise.name}</Txt>
        <Bump beat={session.beat}><Txt role="heading" live>{`Set ${session.set + 1} of ${entry.sets.length}`}</Txt></Bump>
        <Txt role="strong">{target}</Txt>
      </>}
      figure={<StepUp key={entry.exerciseId} size={stage}><Figure exerciseId={entry.exerciseId} size={stage} /></StepUp>}
      badge={<MinutesBadge value={minutes} unit={compact || scale >= 1.4 ? 'min' : 'min so far'} top={compact ? 0 : stage * 0.2} />}
      foot={<>
        <SessionTrail session={session} />
        {compact ? null : <View style={s.caption}><Txt role="strong" align="center">{`${done} of ${total} sets done`}</Txt></View>}
      </>}
      button={<Btn label={session.phase === 'done' ? 'Finish up' : 'Keep going'} icon="play" onPress={() => act({ type: 'tab', to: 'workout' })} testID="t09-keep-going" />} />
  );
}
/** Large marks for the moves with their sets as small steps climbing between them. */
function SessionTrail({ session }: { session: Session }) {
  const { width, narrow } = useStage();
  const { done, total } = sessionCounts(session);
  const moves = session.items.length;
  const pip = narrow ? posterSize.pipSmall : posterSize.pip;
  const steps = total * pip + (total - moves) * posterSize.pipGap + moves * posterSize.pipSide * 2;
  // The marks take whatever the steps leave, so one row holds an ordinary workout; a long one wraps at full size.
  const share = Math.floor((width - (posterSize.side + posterSize.trailSide) * 2 - steps) / moves);
  const size = share >= posterSize.liveMarkLeast ? Math.min(posterSize.liveMark, share) : posterSize.liveMark;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${done} of ${total} sets done. Now on move ${session.ex + 1} of ${session.items.length}.`} style={s.marks}>
      {session.items.map((entry, ex) => {
        const logged = entry.sets.map((_, set) => logKey(entry, set) in session.log);
        return (
          <View key={entry.key} style={k.row}>
            <MoveDisc exerciseId={entry.exerciseId} size={size} on={ex === session.ex} tick={logged.every(Boolean)} />
            <View style={s.pips}>
              {logged.map((is, set) => <Pip key={set} wide={pip} rise={12 + set * 7} state={is ? 'done' : ex === session.ex && set === session.set ? 'now' : 'open'} delay={(ex * 3 + set) * 45} />)}
            </View>
          </View>
        );
      })}
    </View>
  );
}
function Pip({ wide, rise, state, delay }: { wide: number; rise: number; state: 'done' | 'now' | 'open'; delay: number }) {
  const near = useCloser(true, delay);
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: ((1 - near.value) * rise) / 2 }, { scaleY: 0.2 + near.value * 0.8 }] }));
  const fill = state === 'done' ? c.leaf : state === 'now' ? c.blue : c.white;
  return <Reanimated.View style={[{ width: wide, height: rise, borderRadius: wide / 2, backgroundColor: fill, borderWidth: state === 'open' ? 2 : 0, borderColor: c.soft }, grow]} />;
}

function DonePoster({ record }: { record: HistoryRecord }) {
  const { act } = useDemo();
  const stage = useStageHeight(false);
  return (
    <Poster area="Pull" replay="done" stage={stage}
      words={<><Txt role="hero" heading>You did it!</Txt><Txt role="strong">{`${record.title}, ${plural(record.minutes, 'minute')}`}</Txt></>}
      figure={<StepUp size={stage}><SunFace size={stage * 0.96} mood="happy" /></StepUp>}
      button={<Btn label="See today’s workout" onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} testID="t09-see-today" />} />
  );
}

/** The sun itself, with a face: happy when something is finished, asleep on a rest day. */
export function SunFace({ size, mood, style }: { size: number; mood: 'happy' | 'asleep'; style?: StyleProp<ViewStyle> }) {
  const open = useCloser(true, 140);
  const wake = useAnimatedStyle(() => ({ transform: [{ rotate: `${(open.value - 1) * 45}deg` }, { scale: 0.82 + open.value * 0.18 }] }));
  const asleep = mood === 'asleep';
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{ width: size, height: size }, style]}>
      <Reanimated.View style={[k.absolute, wake]}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          {Array.from({ length: 14 }, (_, index) => <Path key={index} d={index % 2 ? 'M100 23 L100 13' : 'M100 23 L100 6'} stroke={c.sun} strokeWidth={13} strokeLinecap="round" transform={`rotate(${(index * 360) / 14} 100 100)`} />)}
        </Svg>
      </Reanimated.View>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Circle cx={100} cy={100} r={66} fill={c.sun} />
        <Ellipse cx={66} cy={116} rx={10} ry={7} fill={facePaint.cheek} /><Ellipse cx={134} cy={116} rx={10} ry={7} fill={facePaint.cheek} />
        <Path d={asleep ? 'M68 96 C72 104 84 104 88 96 M112 96 C116 104 128 104 132 96' : 'M68 98 C72 88 84 88 88 98 M112 98 C116 88 128 88 132 98'} stroke={c.ink} strokeWidth={5.5} strokeLinecap="round" fill="none" />
        {asleep ? <Path d="M92 122 C96 127 104 127 108 122" stroke={c.ink} strokeWidth={5.5} strokeLinecap="round" fill="none" /> : <Path d="M80 114 L120 114 C118 136 82 136 80 114 Z" fill={facePaint.mouth} stroke={c.ink} strokeWidth={5} strokeLinejoin="round" />}
      </Svg>
    </View>
  );
}

/* ---------------- short on time ---------------- */

function ShortOnTime({ workout }: { workout: Workout }) {
  const { state, act } = useDemo();
  const { scale } = useScale09();
  const short = workout.minutes <= 20;
  // Only the change that shortened today can be put back; after another edit the workout itself is the place to change it.
  const canReturn = short && !!state.undo && state.undo.full.minutes > 20;
  const long = short ? state.undo?.full.minutes ?? 35 : workout.minutes;
  return (
    <View style={[s.choice, scale >= 1.4 && s.choiceStack]}>
      <View style={scale >= 1.4 ? undefined : k.fill}>
        <Txt role="heading" heading>Short on time?</Txt>
        <Txt live>{short ? 'Three big moves today. The rest can wait.' : 'Make it 20 and keep the big moves.'}</Txt>
      </View>
      <View style={s.suns} accessibilityRole="radiogroup">
        <TimeSun minutes={long} on={!short} disabled={short && !canReturn} onPress={() => { if (canReturn) act({ type: 'undo' }); }} testID="t09-long" />
        <TimeSun minutes={20} on={short} onPress={() => act({ type: 'shorten' })} testID="t09-short" />
      </View>
    </View>
  );
}
function TimeSun({ minutes, on, disabled, onPress, testID }: { minutes: number; on: boolean; disabled?: boolean; onPress: () => void; testID: string }) {
  const { narrow } = useStage();
  const { of } = useScale09();
  const size = (narrow ? choiceSize.small : choiceSize.big) * Math.min(1.25, of('title'));
  const near = useCloser(on);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + near.value * 0.2 }] }));
  return (
    <Press role="radio" checked={on} disabled={disabled} label={`${minutes} minutes`} onPress={onPress} testID={testID}>
      <Reanimated.View style={[s.sunDisc, { width: size, height: size }, swell]}>
        <Svg width={size} height={size} style={k.absolute}><Path d={scallop(size / 2)} fill={on ? c.sun : c.sunWash} /></Svg>
        <Txt role="title" style={{ lineHeight: size * 0.29 }}>{minutes}</Txt>
        <Txt role="label">min</Txt>
        {on ? <View style={s.choiceTick}><Tick size={30} /></View> : null}
      </Reanimated.View>
    </Press>
  );
}

/* ---------------- the group's sun ---------------- */

function GroupSun({ done }: { done: boolean }) {
  const { act } = useDemo();
  const { width, narrow } = useStage();
  const { scale } = useScale09();
  const [who, setWho] = useState<string>('juniper');
  const [cheers, setCheers] = useState<Record<string, number>>({});
  const [ref, arrived] = useArrived(0.2);
  const members = GROUP.people.map((person) => (person.id === 'you' ? { ...person, done: person.done + (done ? 1 : 0),
    note: done ? 'That’s your week complete!' : 'One more to go. Today would do it!' } : person));
  const total = members.reduce((sum, person) => sum + person.done, 0);
  const chosen = members.find((person) => person.id === who) ?? members[0];
  // One beam per workout, kept together by person, so choosing a face brings that person's beams forward.
  const beams = [...members.flatMap((person) => Array.from({ length: person.done }, () => person.id)), ...Array.from({ length: Math.max(0, GROUP.goal - total) }, () => '')];
  const sun = (narrow ? groupSize.sunSmall : groupSize.sun) * Math.min(groupSize.sunGrow, scale);
  const reach = sun / 2 + groupSize.beamGap + groupSize.litBeam + 8;
  const inner = width - size09.gutter * 2;
  const oneRow = scale < groupSize.large;
  const cell = oneRow ? Math.min(groupSize.faceCell, inner / 5) : Math.floor(inner / (scale < groupSize.twoAcross ? 3 : 2));
  const beat = cheers[chosen.id] ?? 0;
  const first = chosen.id === 'you';
  return (
    <View style={s.group} ref={ref}>
      <Curve width={width} edge="top" />
      <View style={s.groupBody}>
        <Txt role="title" heading color={c.white} align="center">{GROUP.name}</Txt>
        <Txt color={c.white} align="center">{`Every workout adds a beam.${narrow ? '\n' : ' '}${GROUP.goal - total > 0 ? `${GROUP.goal - total} to go!` : 'The sun is full!'}`}</Txt>
        <View accessible accessibilityRole="image" accessibilityLabel={`${total} of ${GROUP.goal} workouts done together this week`} style={{ width: reach * 2, height: reach * 2 }}>
          {beams.map((owner, index) => <GroupBeam key={index} index={index} count={beams.length} lit={!!owner} near={owner === who} go={arrived} sun={sun} reach={reach} />)}
          <Bump beat={beat ? `${who}${beat}` : ''} style={[k.absolute, { left: reach - sun / 2, top: reach - sun / 2 }]}>
            <View style={[s.groupSun, { width: sun, height: sun, borderRadius: sun / 2 }]}>
              <Txt role="number">{total}</Txt>
              <Txt role="label" align="center" style={{ maxWidth: sun * 0.86 }}>{oneRow ? `of ${GROUP.goal} done` : `of ${GROUP.goal}`}</Txt>
            </View>
          </Bump>
        </View>
        <View style={[s.people, !oneRow && s.peopleRows]}>
          {members.map((person, index) => (
            <View key={person.id} style={{ width: cell, marginTop: oneRow ? groupSize.arc * (1 - ((index - 2) / 2) ** 2) : 0 }}>
              <Press onPress={() => setWho(person.id)} selected={person.id === who} label={`${person.name}, ${person.done} of ${person.goal} workouts`} testID={`t09-person-${person.id}`} style={s.person}>
                <Person id={person.id} done={person.done} goal={person.goal} on={person.id === who} beat={cheers[person.id] ?? 0} size={(oneRow ? cell : groupSize.faceLarge) - 4} />
                <Txt role="label" lines={1} color={c.white}>{person.name}</Txt>
              </Press>
            </View>
          ))}
        </View>
        <View style={s.bubble}>
          {oneRow ? <BubbleTip x={inner / 2 + (members.indexOf(chosen) - 2) * cell} /> : null}
          <Txt role="heading" live>{chosen.note}</Txt>
          <Txt>{`${first ? 'You have' : `${chosen.name} has`} done ${chosen.done} of ${plural(chosen.goal, 'workout')} this week.`}</Txt>
          <View style={[s.bubbleFoot, !oneRow && s.bubbleFootStack]}>
            {first ? <Btn small tone="sun" label={done ? 'See your week' : 'Go to today’s workout'} onPress={() => act(done ? { type: 'tab', to: 'progress' } : { type: 'choose', workoutId: 'full' })} />
              : <Btn small tone="sun" icon="heart" label={beat ? 'Cheer again' : `Cheer for ${chosen.name}`} onPress={() => setCheers((old) => ({ ...old, [chosen.id]: (old[chosen.id] ?? 0) + 1 }))} testID="t09-cheer" />}
            {beat && !first ? <Txt role="strong" live color={c.leafDeep}>{`${chosen.name} will feel that!`}</Txt> : null}
          </View>
        </View>
      </View>
      <Curve width={width} edge="bottom" />
    </View>
  );
}
/** The rounded top or bottom of the blue hill. */
function Curve({ width, edge }: { width: number; edge: 'top' | 'bottom' }) {
  const { cap } = groupSize;
  return (
    <Svg pointerEvents="none" width={width} height={cap}>
      <Path d={edge === 'top' ? `M0 ${cap} L0 ${cap * 0.8} C${width * 0.28} ${-cap * 0.26} ${width * 0.72} ${-cap * 0.26} ${width} ${cap * 0.8} L${width} ${cap} Z`
        : `M0 0 L${width} 0 L${width} ${cap * 0.2} C${width * 0.7} ${cap * 1.25} ${width * 0.3} ${cap * 1.25} 0 ${cap * 0.2} Z`} fill={c.blue} />
    </Svg>
  );
}
function GroupBeam({ index, count, lit, near, go, sun, reach }: { index: number; count: number; lit: boolean; near: boolean; go: boolean; sun: number; reach: number }) {
  const grown = useCloser(go, 80 + index * 55);
  const forward = useCloser(near);
  const length = lit ? groupSize.litBeam : groupSize.dimBeam;
  const from = sun / 2 + groupSize.beamGap;
  const turn = (index * 360) / count;
  const move = useAnimatedStyle(() => {
    const size = (0.15 + grown.value * 0.85) * (1 + forward.value * 0.22);
    return { transform: [{ rotate: `${turn}deg` }, { translateY: -(from + (length * size) / 2) }, { scaleY: size }, { scaleX: 1 + forward.value * 0.35 }] };
  });
  return <Reanimated.View style={[s.beam, lit ? s.beamLit : s.beamDim, { width: groupSize.beamWide, height: length, left: reach - groupSize.beamWide / 2, top: reach - length / 2 }, move]} />;
}
function BubbleTip({ x }: { x: number }) {
  const { reduce } = useStage();
  const at = useSharedValue(x);
  useEffect(() => { at.value = reduce ? x : withSpring(x, spring09.closer); }, [x, reduce, at]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: at.value }, { rotate: '45deg' }] }));
  return <Reanimated.View pointerEvents="none" style={[s.bubbleTip, move]} />;
}

/** One person: a small face inside a ring with one piece per planned workout. A cheer makes them beam. */
function Person({ id, done, goal, on, beat, size }: { id: string; done: number; goal: number; on: boolean; beat: number; size: number }) {
  const { reduce } = useStage();
  const near = useCloser(on);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 0.86 + near.value * 0.16 }] }));
  const mid = size / 2;
  const radius = mid - 3;
  const around = 2 * Math.PI * radius;
  const gap = goal > 1 ? 9 : 0;
  const piece = around / goal - gap;
  return (
    <Reanimated.View style={[{ width: size, height: size }, swell]}>
      <Svg width={size} height={size} style={k.absolute}>
        {Array.from({ length: goal }, (_, index) => (
          <Circle key={index} cx={mid} cy={mid} r={radius} fill="none" stroke={index < done ? c.sun : c.sky} strokeWidth={index < done ? 6 : 2.5} strokeLinecap="round"
            strokeDasharray={`${piece} ${around - piece}`} transform={`rotate(${-90 + ((index + 0.12) * 360) / goal} ${mid} ${mid})`} />
        ))}
      </Svg>
      <View style={[k.absolute, { left: groupSize.faceInset, top: groupSize.faceInset }]}><Bump beat={beat}><Face id={id} size={size - groupSize.faceInset * 2} happy={beat > 0} /></Bump></View>
      {done >= goal ? <View style={s.personTick}><Tick size={22} /></View> : null}
      {beat > 0 && !reduce ? <Hearts key={beat} size={size} /> : null}
    </Reanimated.View>
  );
}
export function Face({ id, size, happy }: { id: string; size: number; happy?: boolean }) {
  const look = people[id];
  const hat = look.style === 'hat';
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs><ClipPath id={`t09-face-${id}`}><Circle cx={32} cy={32} r={32} /></ClipPath></Defs>
      <G clipPath={`url(#t09-face-${id})`}>
        <Rect width={64} height={64} fill={look.back} />
        {look.style === 'long' || hat ? <Rect x={15} y={18} width={34} height={36} rx={14} fill={look.hair} /> : null}
        {look.style === 'bun' ? <Circle cx={32} cy={9} r={7.5} fill={look.hair} /> : null}
        <Rect x={26} y={42} width={12} height={12} rx={4} fill={look.skin} />
        <Ellipse cx={32} cy={66} rx={24} ry={15} fill={look.top} />
        <Ellipse cx={32} cy={32} rx={15} ry={17} fill={look.skin} />
        <Path d={HAIR_FRONT[look.style]} fill={look.hair} />
        {hat ? <><Path d="M20 23 C20 8 44 8 44 23 Z" fill={facePaint.hat} /><Rect x={20} y={19} width={24} height={4.5} fill={facePaint.band} /><Ellipse cx={32} cy={24} rx={23} ry={4.2} fill={facePaint.hat} /></> : null}
        <Circle cx={22.5} cy={38} r={2.6} fill={facePaint.cheek} opacity={0.75} /><Circle cx={41.5} cy={38} r={2.6} fill={facePaint.cheek} opacity={0.75} />
        {happy ? <Path d="M23.5 33.5 C24.5 30 28 30 29 33.5 M35 33.5 C36 30 39.5 30 40.5 33.5" stroke={facePaint.ink} strokeWidth={2.2} strokeLinecap="round" fill="none" /> : <><Circle cx={26.3} cy={32.5} r={2.1} fill={facePaint.ink} /><Circle cx={37.7} cy={32.5} r={2.1} fill={facePaint.ink} /></>}
        {look.glasses ? <Path d="M20.8 32.5 A5.4 5.4 0 1 0 31.6 32.5 A5.4 5.4 0 1 0 20.8 32.5 M32.4 32.5 A5.4 5.4 0 1 0 43.2 32.5 A5.4 5.4 0 1 0 32.4 32.5" stroke={facePaint.ink} strokeWidth={1.7} fill="none" /> : null}
        {happy ? <Path d="M26 39 L38 39 C37.5 46.5 26.5 46.5 26 39 Z" fill={facePaint.mouth} /> : <Path d="M27 40 C29 43.4 35 43.4 37 40" stroke={facePaint.ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />}
      </G>
    </Svg>
  );
}
const HEARTS = [-64, -36, -10, 16, 44, 70] as const;
/** A handful of hearts jump out and are gone. */
function Hearts({ size }: { size: number }) {
  const out = useSharedValue(0);
  useEffect(() => { out.value = withTiming(1, { duration: 950, easing: Easing.out(Easing.cubic) }); }, [out]);
  return <View pointerEvents="none" style={[k.absolute, { left: size / 2 - 13, top: size / 2 - 13 }]}>{HEARTS.map((angle, index) => <Heart key={angle} out={out} angle={angle} far={size * (index % 2 ? 0.95 : 1.25)} />)}</View>;
}
function Heart({ out, angle, far }: { out: SharedValue<number>; angle: number; far: number }) {
  const turn = (angle * Math.PI) / 180;
  const move = useAnimatedStyle(() => {
    const at = out.value;
    return { opacity: at > 0.96 ? 0 : 1, transform: [{ translateX: Math.sin(turn) * far * at }, { translateY: -Math.cos(turn) * far * at }, { scale: at < 0.3 ? at * 4 : Math.max(0, 1.2 * (1 - (at - 0.3) / 0.7)) }, { rotate: `${angle * 0.4}deg` }] };
  });
  return <Reanimated.View style={[s.heart, move]}><Svg width={26} height={26} viewBox="0 0 24 24"><Path d="M12 21 C4 14.6 2 11 2 7.8 C2 4.8 4.3 2.7 7 2.7 C9 2.7 11 3.8 12 5.8 C13 3.8 15 2.7 17 2.7 C19.7 2.7 22 4.8 22 7.8 C22 11 20 14.6 12 21 Z" fill={facePaint.cheek} stroke={c.white} strokeWidth={1.6} /></Svg></Reanimated.View>;
}

/* ---------------- snacks and next up ---------------- */

function Snacks() {
  const { state, act } = useDemo();
  const { width } = useStage();
  const { scale } = useScale09();
  const stacked = scale >= 1.4;
  const size = stacked ? Math.min(230, width - 80) : (width - 32 - biteSize.gap) / 2;
  const badge = biteSize.badge * Math.min(1.5, scale);
  return (
    <View>
      <View style={s.space} />
      <View style={s.sectionHead}><Txt role="title" heading>Exercise snacks</Txt><Txt>A tiny boost, any time today.</Txt></View>
      <View style={[s.bites, stacked && s.bitesStack]}>
        {(['snack-legs', 'snack-wall'] as const).map((id, index) => {
          const snack = state.workouts[id];
          return (
            <Closer key={id} from={0.6} lift={40} delay={index * 130} style={{ width: stacked ? width - size09.gutter * 2 : size, marginTop: stacked ? 0 : index * biteSize.drop }}>
              <Press onPress={() => act({ type: 'choose', workoutId: id })} label={`${snack.name}, ${plural(snack.minutes, 'minute')}. ${snack.note}`} hint="Shows what is in it first" testID={`t09-${id}`} style={s.bite}>
                <View>
                  <Scene exerciseId={snack.items[0].exerciseId} width={size} height={size} radius={size / 2} />
                  <View style={[s.biteBadge, index ? s.biteRight : s.biteLeft, { width: badge, height: badge, borderRadius: badge / 2 }]}><Txt role="heading" color={c.sun} style={{ lineHeight: badge * 0.4 }}>{snack.minutes}</Txt><Txt role="tab" color={c.white} style={{ lineHeight: badge * 0.28 }}>min</Txt></View>
                </View>
                <Txt role="heading" align="center">{snack.name}</Txt>
              </Press>
            </Closer>
          );
        })}
      </View>
    </View>
  );
}

function NextUp() {
  const { state, act } = useDemo();
  const { narrow } = useStage();
  const { scale } = useScale09();
  const [next] = UPCOMING;
  const workout = state.workouts[next.workoutId];
  const lead = EXERCISES[workout.items[0].exerciseId];
  const tone = areaTone[lead.area];
  const large = scale >= 1.4;
  const disc = narrow ? biteSize.nextNarrow : biteSize.next;
  return (
    <View>
      <View style={s.space} />
      <View style={s.sectionHead}><Txt role="title" heading>Next up</Txt></View>
      <Closer from={0.86}>
        <Press onPress={() => { act({ type: 'day', id: workout.dayId }); act({ type: 'tab', to: 'plan' }); }} label={`${next.when}: ${workout.name}, ${plural(workout.minutes, 'minute')}`} hint="Opens it in your plan" testID="t09-next"
          style={[s.next, large && s.nextStack, { backgroundColor: tone.wash }]}>
          <View style={[s.nextDisc, { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: tone.shape }]}>
            <Pose exerciseId={lead.id} size={disc - 4} />
          </View>
          <View style={large ? undefined : k.fill}>
            <Txt role="label" color={tone.deep}>{`${next.when}, Oct ${next.date}`}</Txt>
            <Txt role="heading">{workout.name}</Txt>
            <Txt>{narrow ? plural(workout.minutes, 'minute') : `${plural(workout.minutes, 'minute')}, ${plural(workout.items.length, 'move')}`}</Txt>
          </View>
          {narrow || large ? null : <Icon name="chevron-right" size={size09.icon} color={c.ink} />}
        </Press>
      </Closer>
    </View>
  );
}
