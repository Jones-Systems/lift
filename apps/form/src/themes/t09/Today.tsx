// T9 Clear Access: Today. The week is the sun's path, today's workout is one big poster you can start from, and the group
// fills a sun together. Whatever is chosen swells toward you; nothing readable waits for a movement.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { smooth } from '../t09t10core/curve';
import { EXERCISES, GROUP, TODAY_ID, UPCOMING, WEEK, type Area, type Day, type HistoryRecord, type PlanItem, type Workout } from '../t09t10core/data';
import { useArrived, useStage } from '../t09t10core/stage';
import { elapsedSeconds, isShort, itemText, longMinutes, logKey, plural, repsText, sessionCounts, kgText, useDemo, useNow, workoutSets, type Session } from '../t09t10core/store';
import { AaButton, Btn, Bump, Closer, Figure, Icon, Press, Scene, Tick, Txt, useCloser, useScale09, useTopShade, type IconName } from './kit';
import { areaTone, c, k, size09, spring09, type09, type Role09 } from './kit.tokens';
import { Pose } from './Swap';
import { biteSize, choiceSize, groupSize, peopleTone, posterSize, s, weekSize, weekTone } from './Today.tokens';

/** The full workout finished today, if there is one. Snacks do not count as today's workout. */
export const doneToday = (history: readonly HistoryRecord[]): HistoryRecord | undefined => history.find((record) => record.date === TODAY_ID && !record.snack);

export function TodayScreen() {
  const { state } = useDemo();
  const { top } = useStage();
  const { onScroll, shade } = useTopShade(c.day);
  const done = doneToday(state.history);
  return (
    <View style={k.fill}>
      <ScrollView style={k.fill} contentContainerStyle={[s.page, { paddingTop: top }]} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32} testID="t09-today">
        <Greeting done={!!done} />
        <TodayWeek />
        {state.session ? <LivePoster session={state.session} /> : done ? <DonePoster record={done} /> : <PlanPoster workout={state.workouts.full} />}
        {state.session || done ? null : <ShortOnTime workout={state.workouts.full} />}
        <GroupSun done={!!done} />
        <Snacks />
        <NextUp />
      </ScrollView>
      {shade}
    </View>
  );
}

/** Where words are large for the phone, the greeting is one short line, so Start stays on the first screen. */
function useBrief(): boolean {
  const { narrow } = useStage();
  const { scale, large } = useScale09();
  return large || (narrow && scale > 1.1);
}
function Greeting({ done }: { done: boolean }) {
  const { narrow } = useStage();
  const brief = useBrief();
  return (
    <View style={s.greeting}>
      <View style={k.fill}>
        <Txt role={narrow ? 'title' : 'hero'} heading>{done ? brief && narrow ? 'Well done' : 'Well done today' : brief ? 'Hello' : 'Good morning'}</Txt>
        {brief ? null : <Txt role="strong" color={c.soft}>Wednesday, October 7</Txt>}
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
  const { of } = useScale09();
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
            {isToday ? <Circle cx={disc / 2} cy={disc / 2} r={disc / 2 - 2} fill={c.sun} stroke={ring && on ? c.ink : 'none'} strokeWidth={4} />
              : <Circle cx={disc / 2} cy={disc / 2} r={disc / 2 - 2.5} fill={tone.fill} stroke={ring && on ? c.ink : kind === 'rest' ? 'none' : tone.edge} strokeWidth={ring && on ? 4 : 3.4} />}
          </Svg>
          <Txt role="heading" color={isToday ? c.ink : tone.ink} style={{ fontSize: number, lineHeight: number * 1.2 }}>{day.date}</Txt>
          {icon ? <View style={[s.weekBadge, { backgroundColor: kind === 'done' ? c.leaf : c.blue }]}><Icon name={icon} size={weekSize.badge - 4} color={c.white} /></View> : null}
        </Reanimated.View>
        <Txt role="label" lines={1} align="center" color={on || isToday ? c.ink : c.soft} style={{ width: cell + weekSize.labelBleed * 2, marginHorizontal: -weekSize.labelBleed, fontSize: Math.min(type09.label.fontSize * of('label'), (cell / (isToday ? 5 : 3)) * weekSize.labelFit) }}>{isToday ? 'Today' : day.label}</Txt>
      </Press>
    </View>
  );
}

/* ---------------- the poster ---------------- */

/** Text heights at the current text size, so a poster can plan its room before it is drawn. */
function useTextRoom() {
  const { of } = useScale09();
  const { width } = useStage();
  const line = (role: Role09) => type09[role].lineHeight * of(role);
  /** About how tall `text` is inside the poster, wrapping included. */
  const block = (text: string, role: Role09) => line(role) * Math.ceil((text.length * type09[role].fontSize * of(role) * posterSize.letter) / (width - posterSize.side * 2 - 40));
  return { line, block };
}
/** How tall the figure's stage can be so that the poster and its button end just above the tab bar. Larger words take their room from the picture first. */
function useStageHeight(words: number, foot: number): number {
  const { height, top, bottom, compact, narrow } = useStage();
  const { scale, large } = useScale09();
  const { line } = useTextRoom();
  const brief = useBrief();
  const week = scale >= weekSize.scrollFrom ? weekSize.large : narrow ? weekSize.narrow : weekSize.regular;
  const above = Math.max(size09.target, line(narrow ? 'title' : 'hero') + (brief ? 0 : line('strong'))) + week.disc + week.arc + line('label');
  const button = Math.max(size09.big, line('button') + 24) + size09.lip - posterSize.overlap;
  const free = height - top - bottom - (compact ? size09.tabCompact : size09.tab) - above - words - foot - posterSize.footPad - button - (compact ? 14 : 20) - (large || compact ? posterSize.peekSmall : posterSize.peek);
  return Math.round(Math.min(posterSize.maxStage, Math.max(compact ? posterSize.minStageCompact : posterSize.minStage, free)));
}

/** Sky, hill, words, a figure on its stage, a row of marks, and one big button over the lower edge. */
function Poster({ area, replay, stage, tuck = 0, sunless, words, figure, badge, foot, button }: {
  area: Area; replay: string; stage: number;
  /** On a small phone the picture moves up beside the words by this much. */
  tuck?: number;
  /** The figure is the sun itself. */
  sunless?: boolean;
  words: ReactNode; figure: ReactNode; badge?: ReactNode; foot?: ReactNode; button: ReactNode;
}) {
  const { width, compact } = useStage();
  const wide = width - posterSize.side * 2;
  const tone = areaTone[area];
  const sun = stage * posterSize.sunShare;
  const crest = stage * 0.1;
  const ground = crest + posterSize.ground;
  const middle = wide * (tuck ? posterSize.figureXTuck : posterSize.figureX);
  return (
    <View>
      <View style={[s.poster, { backgroundColor: tone.wash, paddingTop: compact ? 14 : 20 }]}>
        <View style={s.posterWords}>{words}</View>
        <View style={{ height: stage, marginTop: -tuck }}>
          {sunless ? null : <View key={replay} pointerEvents="none" style={[k.absolute, { left: middle - sun / 2, bottom: stage * 0.06 }]}><RisingSun size={sun} color={tone.shape} /></View>}
          <Svg pointerEvents="none" width={wide} height={ground} style={[k.absolute, { left: 0, top: stage - crest }]}>
            <Ellipse cx={wide * 0.08} cy={crest + ground * 0.6} rx={wide * 0.62} ry={crest * 0.9 + ground * 0.6} fill={tone.shape} opacity={0.5} />
            <Ellipse cx={wide * 0.54} cy={crest + wide * 0.62} rx={wide * 0.98} ry={crest * 0.86 + wide * 0.62} fill={c.white} />
          </Svg>
          <View pointerEvents="none" style={[k.absolute, { left: middle - stage / 2, bottom: 0 }]}>{figure}</View>
          {badge}
        </View>
        <View style={s.posterFoot}>{foot}</View>
      </View>
      <View style={s.start}>{button}</View>
    </View>
  );
}
/** The sun climbs into place and its light opens around it in two soft rings. */
export function RisingSun({ size, color, delay = 40 }: { size: number; color: string; delay?: number }) {
  const rise = useCloser(true, delay);
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * size * 0.5 }, { scale: 0.7 + rise.value * 0.3 }] }));
  const open = useAnimatedStyle(() => ({ transform: [{ scale: 0.6 + rise.value * 0.4 }] }));
  const box = size * posterSize.lightOuter;
  return (
    <Reanimated.View style={[{ width: size, height: size }, up]}>
      <Reanimated.View style={[k.absolute, { left: (size - box) / 2, top: (size - box) / 2 }, open]}><SunLight box={box} size={size} color={color} /></Reanimated.View>
      <Svg width={size} height={size}><Circle cx={size / 2} cy={size / 2} r={size / 2} fill={color} /></Svg>
    </Reanimated.View>
  );
}
const SunLight = ({ box, size, color }: { box: number; size: number; color: string }) => (
  <Svg width={box} height={box}>
    <Circle cx={box / 2} cy={box / 2} r={box / 2} fill={color} opacity={posterSize.lightFar} />
    <Circle cx={box / 2} cy={box / 2} r={(size * posterSize.lightInner) / 2} fill={color} opacity={posterSize.lightNear} />
  </Svg>
);
/** Steps up from the ground toward you. */
function StepUp({ size, children }: { size: number; children: ReactNode }) {
  const near = useCloser(true, 80);
  const move = useAnimatedStyle(() => { const scale = 0.8 + near.value * 0.2; return { transform: [{ translateY: ((1 - scale) * size) / 2 }, { scale }] }; });
  return <Reanimated.View style={move}>{children}</Reanimated.View>;
}
function MinutesBadge({ value, unit, stage }: { value: string | number; unit: string; stage: number }) {
  const { compact } = useStage();
  const { scale, of } = useScale09();
  const size = Math.min(stage * 0.94, (compact ? posterSize.badgeSmall : posterSize.badge) * Math.min(1.3, scale));
  return (
    <Closer from={0.86} lift={0} delay={120} style={[k.absolute, { left: compact ? 14 : 20, top: (stage - size) * 0.3 }]}>
      <View style={[s.badge, k.absolute, { width: size, height: size, borderRadius: size / 2 }]}>
        <Bump beat={value}><Txt role="title" align="center" style={{ lineHeight: size * 0.36 }}>{value}</Txt></Bump>
        <Txt role={compact ? 'label' : 'strong'} align="center" lines={1} style={{ fontSize: Math.min(type09[compact ? 'label' : 'strong'].fontSize * of(compact ? 'label' : 'strong'), (size / unit.length) * 1.5) }}>{unit}</Txt>
      </View>
    </Closer>
  );
}

function PlanPoster({ workout }: { workout: Workout }) {
  const { act } = useDemo();
  const { compact, narrow } = useStage();
  const { scale, large } = useScale09();
  const { line, block } = useTextRoom();
  const role = narrow || scale > 1.1 ? 'title' : 'hero';
  const markSize = compact ? posterSize.markSmall : posterSize.mark;
  // At the largest sizes the count of moves and sets steps aside so that Start stays on the first screen.
  // A small phone also leaves the moves to the next screen, which lists every one before anything begins.
  const brief = compact && large;
  const stage = useStageHeight(block(workout.name, role) + (large ? 0 : line('strong')), brief ? 0 : line('strong') + size09.target + posterSize.markArc);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = workout.items.find((entry) => entry.key === picked) ?? workout.items[0];
  const exercise = EXERCISES[shown.exerciseId];
  return (
    <Poster area={exercise.area} replay={shown.exerciseId} stage={stage}
      words={<>
        <Txt role={role} heading>{workout.name}</Txt>
        {large ? null : <Txt role="strong">{`${plural(workout.items.length, 'move')}, ${plural(workoutSets(workout), 'set')}`}</Txt>}
      </>}
      figure={<StepUp key={shown.exerciseId} size={stage}><Figure exerciseId={shown.exerciseId} size={stage} /></StepUp>}
      badge={<MinutesBadge value={workout.minutes} unit={large ? 'min' : 'minutes'} stage={stage} />}
      foot={brief ? null : <>
        <View style={s.caption}><Txt role="strong" align="center" live>{exercise.name}</Txt></View>
        <MoveMarks items={workout.items} shownKey={shown.key} onPick={setPicked} size={markSize} />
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
        <View key={entry.key} style={{ marginTop: oneRow && mid ? posterSize.markArc * ((index - mid) / mid) ** 2 : 0 }}>
          <Press onPress={() => onPick(entry.key)} selected={entry.key === shownKey} label={`${EXERCISES[entry.exerciseId].name}, ${itemText(entry)}`} hint="Shows this move" testID={`t09-mark-${index}`} style={[s.markPress, { width: fit + posterSize.markGap * 2 }]}>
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
  const { width, compact, narrow } = useStage();
  const { scale, large } = useScale09();
  const { line, block } = useTextRoom();
  const now = useNow(session.pausedAt === null, 5000);
  const entry = session.items[session.ex];
  const exercise = EXERCISES[entry.exerciseId];
  const minutes = Math.max(1, Math.floor(elapsedSeconds(session, now) / 60));
  const status = session.phase === 'done' ? 'Every set is in' : session.pausedAt !== null ? 'Paused' : session.phase === 'rest' ? 'Having a rest' : 'Under way now';
  const target = `${repsText(exercise, session.draft.reps)}, ${kgText(exercise, session.draft.kg)}`;
  // A small phone puts the figure beside the words; the largest text keeps the move, its set and the minutes.
  const beside = compact;
  const role = compact ? 'heading' : exercise.name.length > 17 || scale > 1.1 ? 'title' : 'hero';
  const pill = !compact && !large;
  const mark = narrow ? posterSize.liveMarkSmall : posterSize.liveMark;
  const words = block(exercise.name, role) + line('heading') + (large ? 0 : line('strong')) + (pill ? line('label') + 14 : 0);
  const free = useStageHeight(words, trailRows(session, mark, width) * (mark + 6));
  const stage = beside ? posterSize.stageBeside : free;
  return (
    <Poster area={exercise.area} replay={entry.exerciseId} stage={stage} tuck={beside ? stage - 10 : 0}
      words={<>
        {pill ? <View style={s.posterPill}><View style={s.liveDot} /><Txt role="label" color={c.white}>{status}</Txt></View> : null}
        <Txt role={role} heading>{exercise.name}</Txt>
        <Bump beat={session.beat} style={s.selfStart}><Txt role={beside ? 'title' : 'heading'} live>{`Set ${session.set + 1} of ${entry.sets.length}`}</Txt></Bump>
        {large ? null : <Txt role="strong">{pill || status === 'Under way now' ? target : status}</Txt>}
        {beside ? <Txt role="strong">{`${plural(minutes, 'minute')} so far`}</Txt> : null}
      </>}
      figure={<StepUp key={entry.exerciseId} size={stage}><Figure exerciseId={entry.exerciseId} size={stage} /></StepUp>}
      badge={beside ? null : <MinutesBadge value={large ? minutes : `${minutes} min`} unit={large ? 'min' : 'so far'} stage={stage} />}
      foot={<SessionTrail session={session} size={mark} />}
      button={<Btn label={session.phase === 'done' ? 'Finish up' : 'Keep going'} icon="play" onPress={() => act({ type: 'tab', to: 'workout' })} testID="t09-keep-going" />} />
  );
}
const trailUnit = (sets: number, mark: number) => mark + sets * posterSize.pip + (sets - 1) * posterSize.pipGap + posterSize.unitGap;
/** How many rows the marks and their steps take when they wrap. */
function trailRows(session: Session, mark: number, width: number): number {
  const room = width - (posterSize.side + posterSize.trailSide) * 2;
  let rows = 1;
  let used = 0;
  session.items.forEach((entry) => {
    const unit = trailUnit(entry.sets.length, mark);
    if (used + unit > room) { rows += 1; used = 0; }
    used += unit;
  });
  return rows;
}
/** Large marks for the moves, with their sets as small steps climbing between them. */
function SessionTrail({ session, size }: { session: Session; size: number }) {
  const { scale } = useScale09();
  const { done, total } = sessionCounts(session);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${done} of ${total} sets done. Now on move ${session.ex + 1} of ${session.items.length}.`} style={[s.marks, s.trail]}>
      {session.items.map((entry, ex) => {
        const logged = entry.sets.map((_, set) => logKey(entry, set) in session.log);
        return (
          <View key={entry.key} style={s.trailUnit}>
            <MoveDisc exerciseId={entry.exerciseId} size={size} on={ex === session.ex} tick={logged.every(Boolean)} />
            <View style={s.pips}>
              {logged.map((is, set) => <Pip key={set} rise={posterSize.pipRise + set * posterSize.pipClimb} state={is ? 'done' : ex === session.ex && set === session.set ? 'now' : 'open'} delay={(ex * 3 + set) * 22} />)}
            </View>
          </View>
        );
      })}
      {scale < 1.15 ? <Txt role="strong" style={s.trailWords}>{`${done} of ${total} done`}</Txt> : null}
    </View>
  );
}
function Pip({ rise, state, delay }: { rise: number; state: 'done' | 'now' | 'open'; delay: number }) {
  const near = useCloser(true, delay);
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: ((1 - near.value) * rise) / 4 }, { scaleY: 0.5 + near.value * 0.5 }] }));
  return <Reanimated.View style={[s.pip, state === 'done' ? s.pipDone : state === 'now' ? s.pipNow : null, { height: rise }, grow]} />;
}

function DonePoster({ record }: { record: HistoryRecord }) {
  const { act } = useDemo();
  const { line } = useTextRoom();
  const stage = useStageHeight(line('hero') + line('strong') * 2, 0);
  const lead = EXERCISES[record.items[0].exerciseId];
  return (
    <Poster area={lead.area} replay="done" stage={stage}
      words={<><Txt role="hero" heading>Workout complete</Txt><Txt role="strong">{`${record.title}, ${plural(record.minutes, 'minute')}`}</Txt></>}
      figure={<StepUp size={stage}><Figure exerciseId={lead.id} size={stage} /></StepUp>}
      badge={<Closer from={0.7} delay={260} style={s.doneTick}><Tick size={64} delay={260} /></Closer>}
      button={<Btn label="See today’s workout" onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} testID="t09-see-today" />} />
  );
}

/** The sun as a sign of the day: high with a tick when something is finished, low and quiet on a rest day. */
export function DaySun({ size, done }: { size: number; done: boolean }) {
  const open = useCloser(true, 140);
  const light = useAnimatedStyle(() => ({ transform: [{ scale: 0.7 + open.value * 0.3 }] }));
  const disc = size / posterSize.lightOuter;
  const inset = (size - disc) / 2;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <Reanimated.View style={[k.absolute, light]}><SunLight box={size} size={disc} color={c.sun} /></Reanimated.View>
      <View style={[k.absolute, k.center, s.daySun, { left: inset, top: inset, width: disc, height: disc, borderRadius: disc / 2 }]}>
        {done ? <Tick size={disc * 0.46} delay={220} /> : null}
      </View>
    </View>
  );
}

/* ---------------- short on time ---------------- */

function ShortOnTime({ workout }: { workout: Workout }) {
  const { state, act } = useDemo();
  const { scale } = useScale09();
  const short = !!state.fullToday;
  const long = short ? longMinutes(state) : workout.minutes;
  if (!short && isShort(state)) return null;
  return (
    <View style={[s.choice, scale >= 1.4 && s.choiceStack]}>
      <View style={scale >= 1.4 ? undefined : k.fill}>
        <Txt role="heading" heading>Short on time?</Txt>
        <Txt live>{short ? 'Three big moves today. The rest can wait.' : 'Make it 20 and keep the big moves.'}</Txt>
      </View>
      <View style={s.suns} accessibilityRole="radiogroup">
        <TimeSun minutes={long} on={!short} onPress={() => act({ type: 'lengthen' })} testID="t09-long" />
        <TimeSun minutes={short ? workout.minutes : 20} on={short} onPress={() => act({ type: 'shorten' })} testID="t09-short" />
      </View>
    </View>
  );
}
function TimeSun({ minutes, on, onPress, testID }: { minutes: number; on: boolean; onPress: () => void; testID: string }) {
  const { narrow } = useStage();
  const { of } = useScale09();
  const size = (narrow ? choiceSize.small : choiceSize.big) * Math.min(1.25, of('title'));
  const near = useCloser(on);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 0.9 + near.value * 0.1 }] }));
  return (
    <Press role="radio" checked={on} label={`${minutes} minutes`} onPress={onPress} testID={testID}>
      <Reanimated.View style={[s.sunDisc, { width: size, height: size }, swell]}>
        <Svg width={size} height={size} style={k.absolute}><Circle cx={size / 2} cy={size / 2} r={size / 2 - 1} fill={on ? c.sun : c.sunWash} /></Svg>
        <Txt role="title" style={{ lineHeight: size * 0.29 }}>{minutes}</Txt>
        <Txt role="strong">min</Txt>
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
    note: done ? 'Another one done this week' : 'Today is a good day for the next one' } : person));
  const total = members.reduce((sum, person) => sum + person.done, 0);
  const chosen = members.find((person) => person.id === who) ?? members[0];
  // One beam per workout, kept together by person, so choosing a face brings that person's beams forward.
  const beams = [...members.flatMap((person) => Array.from({ length: person.done }, () => person.id)), ...Array.from({ length: Math.max(0, GROUP.goal - total) }, () => '')];
  const sun = (narrow ? groupSize.sunSmall : groupSize.sun) * Math.min(groupSize.sunGrow, scale);
  const reach = sun / 2 + groupSize.beamGap + groupSize.litBeam + 8;
  const inner = width - size09.gutter * 2;
  const oneRow = scale < groupSize.large;
  const cell = oneRow ? Math.min(groupSize.faceCell, inner / 5) : Math.floor(inner / Math.max(2, Math.min(3, Math.floor(inner / (groupSize.nameWide * scale)))));
  const beat = cheers[chosen.id] ?? 0;
  const first = chosen.id === 'you';
  return (
    <View style={s.group} ref={ref}>
      <Curve width={width} edge="top" />
      <View style={s.groupBody}>
        <Txt role="title" heading color={c.white} align="center">{GROUP.name}</Txt>
        <Txt color={c.white} align="center">{GROUP.goal - total > 0 ? `${GROUP.goal - total} more workouts to reach this week’s goal` : 'You reached this week’s goal together'}</Txt>
        <View accessible accessibilityRole="image" accessibilityLabel={`${total} of ${GROUP.goal} workouts done together this week`} style={{ width: reach * 2, height: reach * 2 }}>
          {beams.map((owner, index) => <GroupBeam key={index} index={index} count={beams.length} lit={!!owner} near={owner === who} go={arrived} sun={sun} reach={reach} />)}
          <Bump beat={Object.values(cheers).reduce((sum, count) => sum + count, 0)} style={[k.absolute, { left: reach - sun / 2, top: reach - sun / 2 }]}>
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
                <Person id={person.id} name={person.name} done={person.done} goal={person.goal} on={person.id === who} beat={cheers[person.id] ?? 0} size={(oneRow ? cell : groupSize.faceLarge) - 4} />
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
              : <Btn small tone="sun" icon="heart" label={beat ? 'Send again' : `Encourage ${chosen.name}`} onPress={() => setCheers((old) => ({ ...old, [chosen.id]: (old[chosen.id] ?? 0) + 1 }))} testID="t09-cheer" />}
            {beat && !first ? <Txt role="strong" live color={c.leafDeep}>{`Sent to ${chosen.name}`}</Txt> : null}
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

/** One person: their initial inside a ring with one piece per planned workout. Encouragement makes them swell. */
function Person({ id, name, done, goal, on, beat, size }: { id: string; name: string; done: number; goal: number; on: boolean; beat: number; size: number }) {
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
      <View style={[k.absolute, { left: groupSize.faceInset, top: groupSize.faceInset }]}><Bump beat={beat}><Initial id={id} name={name} size={size - groupSize.faceInset * 2} /></Bump></View>
      {done >= goal ? <View style={s.personTick}><Tick size={22} /></View> : null}
    </Reanimated.View>
  );
}
/** A person's initial on their own quiet colour. */
function Initial({ id, name, size }: { id: string; name: string; size: number }) {
  return <View style={[k.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: peopleTone[id] }]}><Txt role="heading" style={{ fontSize: size * 0.42, lineHeight: size * 0.54 }}>{name[0]}</Txt></View>;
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
      <View style={s.sectionHead}><Txt role="title" heading>Exercise snacks</Txt><Txt>Two or three minutes, any time today.</Txt></View>
      <View style={[s.bites, stacked && s.bitesStack]}>
        {(['snack-legs', 'snack-wall'] as const).map((id, index) => {
          const snack = state.workouts[id];
          const finished = state.history.some((record) => record.date === TODAY_ID && record.title === snack.name);
          return (
            <Closer key={id} from={0.8} lift={40} delay={index * 130} style={{ width: stacked ? width - size09.gutter * 2 : size, marginTop: stacked ? 0 : index * biteSize.drop }}>
              <Press onPress={() => act({ type: 'choose', workoutId: id })} label={`${snack.name}, ${plural(snack.minutes, 'minute')}. ${finished ? 'Done today' : snack.note}`} hint="Shows what is in it first" testID={`t09-${id}`} style={s.bite}>
                <View>
                  <Scene exerciseId={snack.items[0].exerciseId} width={size} height={size} radius={size / 2} />
                  <View style={[s.biteBadge, index ? s.biteRight : s.biteLeft, { width: badge, height: badge, borderRadius: badge / 2 }]}><Txt role="heading" color={c.sun} style={{ lineHeight: badge * 0.4 }}>{snack.minutes}</Txt><Txt role="label" color={c.white} style={{ lineHeight: badge * 0.28 }}>min</Txt></View>
                </View>
                <Txt role="heading" align="center">{snack.name}</Txt>
                {finished ? <View style={[k.row, s.biteDone]}><Tick size={24} /><Txt role="strong" color={c.leafDeep}>Done today</Txt></View> : null}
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
