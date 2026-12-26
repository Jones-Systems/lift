// Plan: the week, then the workout as a path of light you travel along. A stop opens in place, and the same stops can be edited.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, runOnJS, scrollTo, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { AREAS, FULL_BODY, MOVE_IDS, movement, UPCOMING, WEEK, type Day, type MoveId, type PlanItem, type SetSpec, type Workout } from '../lab/data';
import { useDevice } from '../lab/device';
import { isLogged, itemSummary, kgStep, loggedCount, minutesFor, repStep, setCount, setId, setText, weightText, type Session } from '../lab/model';
import { whole, type Entry } from '../lab/progress';
import { RevealScroll, useReveal } from '../lab/reveal';
import { Figure } from './figure';
import { Give, Quiet, Roll, RoundBtn, spring, Swing, Txt } from './kit';
import { Breath, MiniRing, Pool, WeekArc } from './light';
import { light } from './light.tokens';
import { dateTint, path, plan as s } from './plan.tokens';
import { dock, dockRoom } from './shell.tokens';
import { c } from './tokens';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Keeps a number with its word, and a range in one piece, when a line wraps. */
const tight = (text: string) => text.replace(/ /g, '\u00a0').replace(/–/g, '\u2060–\u2060');
/** The movements themselves are listed right below, so they are not counted here. */
const factsOf = (items: readonly PlanItem[]) => [`${minutesFor(items)} minutes`, count(setCount(items), 'set')].map(tight).join(', ');
/** The same, but free to break before "each" and after a comma, so the largest text never runs off the edge. */
const loose = (text: string) => tight(text).replace(/\u00a0each/g, ' each').replace(/,\u00a0/g, ', ');
const sameItems = (a: readonly PlanItem[], b: readonly PlanItem[]) => JSON.stringify(a.map((it) => [it.move, it.sets])) === JSON.stringify(b.map((it) => [it.move, it.sets]));

/** What was really recorded on one day. Several workouts are added together, and sets of the same movement sit side by side. */
export type Recorded = { id: string; title: string; times: number; items: PlanItem[]; minutes: number; sets: number; kg: number };
export function recordedOn(history: readonly Entry[], day: Day): Recorded | null {
  const list = history.filter((entry) => entry.kind === 'workout' && entry.ago === TODAY_DATE - day.date);
  if (list.length === 0) return null;
  const items: PlanItem[] = [];
  // History is newest first; a day reads in the order it happened.
  [...list].reverse().forEach((entry) => entry.moves.forEach(({ move, sets }) => {
    const had = items.find((it) => it.move === move);
    if (had) had.sets = [...had.sets, ...sets]; else items.push({ key: `done-${move}`, move, sets: [...sets] });
  }));
  const sum = (of: (entry: Entry) => number) => list.reduce((n, entry) => n + of(entry), 0);
  return {
    id: list[0].id, title: list.every((entry) => entry.title === list[0].title) ? list[0].title : 'Today’s workouts', times: list.length, items,
    minutes: sum((entry) => entry.minutes), sets: sum((entry) => entry.sets), kg: sum((entry) => entry.kg),
  };
}
const TODAY_DATE = WEEK.find((d) => d.kind === 'today')?.date ?? 7;
export const doneWords = (day: Day, times: number) => `${day.kind === 'today' ? 'Done for today' : `Done on ${day.long}`}${times > 1 ? `, ${times} workouts` : ''}`;
const recordFacts = (r: Recorded) => [count(r.minutes, 'minute'), count(r.sets, 'set'), ...(r.kg > 0 ? [`${whole(r.kg)} kg lifted`] : [])].map(tight).join(', ');

export function Plan() {
  const { state, act, reduceMotion } = useApp();
  const { width, bottom, large } = useDevice();
  const [open, setOpen] = useState<number | null>(state.launch === 'open' || state.launch === 'edit' ? 0 : null);
  const [editing, setEditing] = useState(state.launch === 'edit');
  const { session } = state;
  const day = WEEK.find((d) => d.id === state.day) ?? WEEK[2];
  const isToday = day.kind === 'today';
  const live = isToday ? session : null;
  // A finished day shows what was recorded, not what was planned.
  const record = live ? null : recordedOn(state.history, day);
  const items = record?.items ?? (isToday ? live?.items ?? state.workout.items : day.workout?.items ?? []);
  const title = record?.title ?? (isToday ? live?.title ?? state.workout.title : day.workout?.title ?? '');
  const edit = editing && isToday && !record;
  const when = live ? 'Under way now' : record ? doneWords(day, record.times) : isToday ? 'Today' : `${day.long}, coming up`;
  const { page, scroller, rows, folds, bringUp } = useRowScroll();
  // An address that opens the first row shows it the way a tap would.
  useEffect(() => {
    if (state.launch !== 'open') return undefined;
    const frame = requestAnimationFrame(() => bringUp(0, null));
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);
  const toggle = (i: number) => { if (open === i) setOpen(null); else bringUp(i, open, () => setOpen(i)); };

  return (
    <View ref={page} style={s.page}>
      <RevealScroll reduceMotion={reduceMotion} testID="t2-plan" {...scroller} contentContainerStyle={{ paddingBottom: dockRoom + bottom + tail }}>
        <Swing from="left" style={s.head}><Txt kind="title" accessibilityRole="header">Your week</Txt></Swing>
        <View style={s.week}><WeekArc width={large ? width : width - 12} day={state.day} doneToday={recordedOn(state.history, WEEK[2]) !== null} onPick={(id) => { setOpen(null); setEditing(false); act({ type: 'day', day: id }); }} /></View>

        {day.workout === null ? <RestDay long={day.long} /> : (
          <>
            <Swing key={day.id} from="left" order={1} style={s.title}>
              <Txt kind="strong" tone={c.lime}>{when}</Txt>
              <View style={s.titleTop}>
                <Txt kind="title" accessibilityRole="header" style={s.facts}>{title}</Txt>
                {isToday && !edit && !record ? <RoundBtn testID="t2-plan-go" icon="play" fill={c.lime} tone={c.onLime} label={live ? 'Carry on with your workout' : 'Go to today’s workout'} style={large ? undefined : s.go} onPress={() => act({ type: 'go', to: 'workout' })} /> : null}
              </View>
              {record ? (
                <View style={s.recorded}>
                  {large ? null : <Txt tone={c.soft}>{recordFacts(record)}</Txt>}
                  <Quiet testID="t2-plan-history" icon="check" label="See it in your history" tone={c.onLime} style={s.bright} onPress={() => act({ type: 'open-entry', id: record.id })} />
                  {large ? <Txt tone={c.soft}>{recordFacts(record)}</Txt> : null}
                </View>
              ) : (
                <View style={large ? s.titleFlow : s.titleRow}>
                  <Txt tone={c.soft} style={s.facts}>{live ? `${loggedCount(live)} of ${setCount(items)} sets done` : factsOf(items)}</Txt>
                  {isToday ? (
                    <Quiet testID={edit ? 't2-edit-done' : 't2-edit'} icon={edit ? 'check' : 'pencil'} label={edit ? 'Done' : 'Edit workout'} tone={edit ? c.onLime : c.ink} style={edit ? s.bright : undefined}
                      onPress={() => { setEditing(!edit); if (!edit) setOpen(open ?? firstOpen(items, live)); }} />
                  ) : null}
                </View>
              )}
            </Swing>
            {edit ? <Tools session={live} /> : null}
            {isToday || record ? null : <Txt tone={c.soft} style={s.note}>You can change this one on {day.long}.</Txt>}
            <View key={`path-${day.id}`} style={record ? undefined : s.path}>
              {items.map((it, i) => (
                <Stop key={it.key} item={it} index={i} before={i > 0 && open !== i - 1} after={i < items.length - 1 && open !== i + 1} count={items.length} open={open === i} editing={edit} readOnly={!isToday || record !== null} session={live}
                  allDone={record !== null} rows={rows} folds={folds} onToggle={() => toggle(i)} onMoved={setOpen} />
              ))}
            </View>
            {edit ? <AddMovement disabled={live !== null} at={items.length} onAdded={setOpen} /> : null}
          </>
        )}

        {/* Starts just past the dock, so the fold falls between the path and what comes after it. */}
        <View style={{ marginTop: day.workout === null || edit ? 0 : dock.above - dock.lift + Math.max(bottom, dock.lift) }}>
          <Swing from="left" style={s.aheadHead}><Txt kind="title" accessibilityRole="header">Coming up</Txt></Swing>
          {UPCOMING.map((entry, i) => <Ahead key={entry.id} entry={entry} index={i} />)}
        </View>
      </RevealScroll>
    </View>
  );
}
/** One clock for a row folding shut and the page moving with it. */
const FOLD = { duration: 400, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never } as const;
type Folds = { current: Record<number, SharedValue<number>> };
type Rows = { current: Record<number, View | null> };
/**
 * Opening a row brings its name up to the top of the page, so the figure, the steps and every set are on screen at once.
 * The page moves on the same clock as any row folding above it, so the name you tapped travels in one straight line.
 */
function useRowScroll() {
  const { reduceMotion } = useApp();
  const page = useRef<View>(null);
  const rows: Rows = useRef({});
  const folds: Folds = useRef({});
  const offset = useRef(0);
  const aim = useRef<number | null>(null);
  const view = useAnimatedRef<ScrollView>();
  const at = useSharedValue(0);
  useAnimatedReaction(() => at.value, (y, was) => { if (was !== null && y !== was) scrollTo(view, 0, y, false); });
  const scroller = useMemo(() => ({
    scrollRef: { get current() { return view.current; }, set current(node: ScrollView | null) { if (node) view(node); } },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = event.nativeEvent.contentOffset.y; },
    // A thumb on the page always wins.
    onScrollBeginDrag: () => cancelAnimation(at),
  }), [view, at]);
  const steer = () => {
    const to = aim.current;
    aim.current = null;
    if (to === null) return;
    if (reduceMotion) { view.current?.scrollTo({ y: to, animated: false }); return; }
    at.value = offset.current;
    at.value = withTiming(to, FOLD);
  };
  // Starts in the same pass that starts the fold.
  useEffect(steer);
  const bringUp = (i: number, folding: number | null, then: () => void = steer) => {
    const row = rows.current[i];
    if (!row || !page.current) { then(); return; }
    page.current.measureInWindow((_x, top) => row.measureInWindow((_y, y) => {
      const above = folding !== null && folding < i ? folds.current[folding]?.value ?? 0 : 0;
      aim.current = Math.max(0, offset.current + y - top - above - path.under);
      then();
    }));
  };
  return { page, rows, folds, scroller, bringUp };
}
const tail = 28;
const firstOpen = (items: readonly PlanItem[], session: Session | null): number => {
  const at = session ? items.findIndex((it, item) => it.sets.some((_, set) => !isLogged(session, { item, set }))) : 0;
  return Math.max(0, at);
};

function RestDay({ long }: { long: string }) {
  return (
    <Swing key={long} from="right" style={s.rest}>
      <Breath size={360} tone={c.aqua} strength={0.36} style={s.restPool} />
      <Txt kind="title" center>{long} is a rest day</Txt>
      <Txt center tone={c.soft}>Your muscles rebuild while you rest. Your next workout is below.</Txt>
    </Swing>
  );
}

/* ---------------- one stop on the path ---------------- */

type StopProps = {
  item: PlanItem; index: number; before: boolean; after: boolean; count: number; open: boolean; editing: boolean; readOnly: boolean; session: Session | null; allDone: boolean; rows: Rows; folds: Folds;
  onToggle: () => void; onMoved: (to: number) => void;
};
function Stop({ item, index, before, after, count: total, open, editing, readOnly, session, allDone, rows, folds, onToggle, onMoved }: StopProps) {
  const { reduceMotion } = useApp();
  const { short, large } = useDevice();
  const m = movement(item.move);
  const sum = itemSummary(item);
  const done = allDone ? item.sets.length : session ? item.sets.filter((_, set) => isLogged(session, { item: index, set })).length : 0;
  const wave = short ? path.waveShort : path.wave;
  const x = (i: number) => 16 + (large ? 0 : wave[((i % wave.length) + wave.length) % wave.length]) + path.node / 2;
  const here = session !== null && session.phase !== 'done' && session.at.item === index;
  // The stop on the path shrinks away as its big version grows below it, and the words slide over to make room.
  const p = useSharedValue(open ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? (open ? 1 : 0) : withSpring(open ? 1 : 0, spring('swing')); }, [open, reduceMotion, p]);
  const room = x(index) + path.node / 2 + 14;
  // The page needs to know how much a folding row still takes up.
  const fold = useSharedValue(0);
  useEffect(() => { const known = folds.current; known[index] = fold; return () => { if (known[index] === fold) delete known[index]; }; }, [folds, fold, index]);
  const node = useAnimatedStyle(() => ({ height: large ? Math.max(0, path.node * (1 - p.value)) : path.node, width: Math.max(0, path.node * (1 - p.value)), marginLeft: large ? 0 : Math.max(0, x0 + (1 - p.value) * (room - path.node - 14 - x0)), opacity: Math.max(0, 1 - p.value * 1.6), transform: [{ scale: 1 - p.value * 0.5 }] }));
  // The name grows by scale, so it never re-wraps on the way.
  const name = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (large ? 0 : 0.24) * p.value }, { translateY: large ? 0 : -3 * p.value }] }));
  const said = `${sum.sets}, ${sum.reps}, ${sum.weight}`;
  const mark = (
    <Reanimated.View style={[s.node, node]}>
      <View style={[s.node, { width: path.node, height: path.node }]}>
        <Turn><MiniRing size={path.node} total={item.sets.length} done={done} unlit={here ? c.limeDeep : undefined} /></Turn>
        <View style={[s.disc, { width: path.disc, height: path.disc }]}><View aria-hidden><Figure move={item.move} size={path.disc - 6} mode="still" weight={item.sets.some((set) => set.kg > 0)} /></View></View>
      </View>
    </Reanimated.View>
  );
  const chevron = <View style={[s.chevron, open && s.chevronOpen, open && large && s.chevronCorner]}><Icon name={open ? 'chevron-up' : editing ? 'pencil' : 'chevron-down'} size={20} color={open ? c.ink : c.soft} /></View>;
  return (
    <View>
      <View ref={(view) => { rows.current[index] = view; }} style={s.row}>
        {large ? null : <PathLine x={x} index={index} before={before} after={after} open={open} lit={allDone || (session !== null && done === item.sets.length)} />}
        <Swing from={index % 2 ? 'below' : 'left'} order={Math.min(index, 5)}>
          <Pressable testID={`t2-stop-${index}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${m.name}. ${said}${done ? `. ${done} done` : ''}${here ? '. You are here' : ''}`} accessibilityHint={open ? 'Closes it' : editing ? 'Opens it to change' : 'Opens how to do it and every set'}
            onPress={onToggle} style={large ? s.rowTall : [s.rowPress, { minHeight: path.row }]}>
            {large ? <View style={[s.rowTop, open && s.rowTopOpen]}>{mark}{chevron}</View> : mark}
            <View style={large ? open && s.rowWordsOpen : s.rowWords}>
              <Reanimated.View style={[s.nameGrow, name]}><Txt kind="strong">{m.name}</Txt></Reanimated.View>
              <Txt kind="small" tone={c.soft}>{tight(sum.sets)} · {tight(sum.reps)}</Txt>
              <Txt kind="small" tone={sum.weight === 'Bodyweight' ? c.soft : c.peach}>{loose(sum.weight)}{here ? <Txt kind="smallStrong" tone={c.lime}>{`   ${tight('You are here')}`}</Txt> : null}</Txt>
            </View>
            {large ? null : chevron}
          </Pressable>
        </Swing>
      </View>
      <Unfold open={open} fold={fold}>
        {editing ? <EditBody item={item} index={index} total={total} session={session} onMoved={onMoved} /> : <LookBody item={item} index={index} readOnly={readOnly} session={session} allDone={allDone} />}
      </Unfold>
    </View>
  );
}
const x0 = 6;

/** The ring of sets round a stop turns into place as you reach it, like a dial being set. */
function Turn({ children }: { children: ReactNode }) {
  const { reduceMotion } = useApp();
  const { ref, shown } = useReveal();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withSpring(1, spring('float')); }, [shown, reduceMotion, p]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - p.value) * -200}deg` }] }));
  return <Reanimated.View ref={ref as never} pointerEvents="none" style={[light.fill, turn]}>{children}</Reanimated.View>;
}

/** The winding lane the stops sit on. An open stop lifts off it, so the lane rounds off on either side. Stretched to the row's real height. */
function PathLine({ x, index, before, after, open, lit }: { x: (i: number) => number; index: number; before: boolean; after: boolean; open: boolean; lit: boolean }) {
  if (open) return null;
  const here = x(index);
  const top = (x(index - 1) + here) / 2;
  const foot = (here + x(index + 1)) / 2;
  // Each piece runs on past its own row, so the seams meet edge to edge.
  const into = (here - x(index - 1)) / 4;
  const out = (x(index + 1) - here) / 4;
  const above = before ? `M${top - into * 2} -40L${top} 0C${top + into} 20 ${here} 30 ${here} 50` : `M${here} 50`;
  const d = after ? `${above}C${here} 70 ${foot - out} 80 ${foot} 100L${foot + out * 2} 140` : `${above}l0 0.1`;
  return (
    <View pointerEvents="none" aria-hidden style={s.lane}>
      <Svg width={path.laneWidth} height="100%" viewBox={`0 0 ${path.laneWidth} 100`} preserveAspectRatio="none"><Path d={d} stroke={lit ? c.limeWash : c.lift} strokeWidth={path.line} strokeLinecap="round" fill="none" /></Svg>
    </View>
  );
}

/** Opens in place with momentum: its height follows what is inside, so nothing below ever jumps. `fold` shares that height with the page. */
export function Unfold({ open, fold, children }: { open: boolean; fold?: SharedValue<number>; children: ReactNode }) {
  const { reduceMotion } = useApp();
  const [mounted, setMounted] = useState(open);
  const [tall, setTall] = useState(0);
  const own = useSharedValue(0);
  const height = fold ?? own;
  // A row that arrives already open, such as one just swapped, takes its place at once.
  const settled = useRef(open && fold !== undefined);
  useEffect(() => { if (open) setMounted(true); }, [open]);
  useEffect(() => {
    const drop = () => setMounted(false);
    if (reduceMotion || (open && settled.current)) { height.value = open ? tall : 0; if (tall > 0) settled.current = false; if (!open) drop(); return; }
    if (open) height.value = withSpring(tall, { stiffness: 210, damping: 25, mass: 1, reduceMotion: ReduceMotion.Never });
    else height.value = withTiming(0, fold ? FOLD : { duration: 230, reduceMotion: ReduceMotion.Never }, (ended) => { if (ended) runOnJS(drop)(); });
  }, [open, tall, reduceMotion, height, fold]);
  const box = useAnimatedStyle(() => ({ height: Math.max(0, height.value) }));
  if (!mounted && !open) return null;
  return (
    <Reanimated.View style={[s.clip, box]} pointerEvents={open ? 'auto' : 'none'}>
      <View style={s.measure} onLayout={(event: LayoutChangeEvent) => setTall(Math.round(event.nativeEvent.layout.height))}>{children}</View>
    </Reanimated.View>
  );
}

/* ---------------- looking ---------------- */

function LookBody({ item, index, readOnly, session, allDone }: { item: PlanItem; index: number; readOnly: boolean; session: Session | null; allDone: boolean }) {
  const { width, short, large } = useDevice();
  const m = movement(item.move);
  const beside = !large && width >= 350;
  const size = short ? path.stageShort : path.stage;
  const steps = m.steps.map((step, i) => (
    <Swing key={step} from="right" order={i + 2} style={s.step}><Txt kind="strong" tone={c.lime}>{i + 1}</Txt><Txt style={s.stepText}>{step}</Txt></Swing>
  ));
  const figure = (
    <Grow style={[s.stageFigure, { width: size, height: size }, beside && { marginLeft: short ? -path.pullShort : -path.pull }]}>
      <View style={[s.stageDisc, { width: size, height: size }]}><Pool size={size} tone={c.lime} strength={0.3} /></View>
      <View style={beside && (short ? s.figureInShort : s.figureIn)}><Figure move={item.move} size={size * 0.82} weight={item.sets.some((set) => set.kg > 0)} /></View>
    </Grow>
  );
  return (
    <View style={s.body}>
      {beside ? <View style={s.stage}>{figure}<View style={s.steps}>{steps}</View></View> : <View style={s.stageFlow}>{figure}<View style={s.stepsFlow}>{steps}</View></View>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.lanePad}>
        {item.sets.map((set, i) => {
          const logged = session?.logged[setId({ item: index, set: i })];
          return <SetCapsule key={i} move={item.move} set={logged ?? set} n={i} top={Math.max(...item.sets.map((x) => x.kg))} done={allDone || logged !== undefined} />;
        })}
      </ScrollView>
      <Txt tone={c.soft} style={s.why}>{m.why}</Txt>
      {readOnly ? null : <Swap item={item} index={index} session={session} />}
    </View>
  );
}
/** The stop's big version swells out of the path. */
function Grow({ children, style }: { children: ReactNode; style: object }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0.4);
  useEffect(() => { p.value = reduceMotion ? 1 : withSpring(1, spring('swing')); }, [reduceMotion, p]);
  const grow = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - p.value) * -30 }, { scale: p.value }] }));
  return <Reanimated.View style={[style, grow]}>{children}</Reanimated.View>;
}

/** One set. The heavier it is, the taller its light. */
function SetCapsule({ move, set, n, top, done }: { move: MoveId; set: SetSpec; n: number; top: number; done: boolean }) {
  const { reduceMotion } = useApp();
  const { width, large, textScale } = useDevice();
  const { ref, shown } = useReveal();
  const low = path.capLow * (large ? Math.min(textScale, 1.5) : 1);
  const tall = low + (set.kg > 0 && top > 0 ? path.capRise * (set.kg / top) ** 2 : 0);
  const h = useSharedValue(reduceMotion ? 1 : 0.35);
  useEffect(() => { if (shown) h.value = reduceMotion ? 1 : withDelay(160 + n * 90, withSpring(1, spring('swing'))); }, [shown, reduceMotion, n, h]);
  const rise = useAnimatedStyle(() => ({ height: tall * h.value }));
  const m = movement(move);
  // Three sets always fit side by side.
  const wide = Math.min(path.capsule, (width - path.lane) / 3);
  return (
    <View ref={ref} accessible accessibilityLabel={`Set ${n + 1}: ${setText(move, set)}${done ? ', done' : ''}`} style={[s.capsule, { width: large ? undefined : wide, minWidth: wide, minHeight: tall }]}>
      <Reanimated.View style={[s.capLight, { backgroundColor: done ? c.limeWash : set.kg > 0 ? c.peachWash : c.lift2 }, rise]}>{done || set.kg === 0 ? null : <Pool size={140} tone={c.peach} strength={0.55} style={s.capGlow} />}</Reanimated.View>
      <View style={s.capWords}>
        {done ? <Icon name="check" size={18} color={c.lime} /> : null}
        <Txt kind="number">{set.reps}</Txt>
        <Txt kind="small" tone={c.soft}>{m.timed ? 'seconds' : set.reps === 1 ? 'rep' : 'reps'}</Txt>
        <Txt kind="smallStrong" center tone={set.kg > 0 ? c.peach : c.soft}>{large ? loose(weightText(move, set.kg)) : tight(weightText(move, set.kg))}</Txt>
      </View>
    </View>
  );
}

/** The real alternatives, each with its own figure. */
function Swap({ item, index, session }: { item: PlanItem; index: number; session: Session | null }) {
  const { act } = useApp();
  const { large } = useDevice();
  const [open, setOpen] = useState(false);
  const begun = session !== null && item.sets.some((_, set) => isLogged(session, { item: index, set }));
  if (begun) return <Txt tone={c.soft} style={s.note}>You have already begun this one, so it stays.</Txt>;
  return (
    <View>
      <View style={large ? s.actionTall : s.action}><Quiet testID={`t2-swap-${index}`} icon="repeat" label={open ? 'Keep this one' : 'Swap this movement'} onPress={() => setOpen(!open)} /></View>
      <Unfold open={open}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.swapLane, s.airAbove]}>
          {movement(item.move).swaps.map((id, i) => <Pick key={id} move={id} order={i} testID={`t2-swap-to-${id}`} label={`Swap to ${movement(id).name}`} onPress={() => { setOpen(false); act({ type: 'swap', item: index, move: id }); }} />)}
        </ScrollView>
      </Unfold>
    </View>
  );
}
function Pick({ move, order, label, testID, onPress, size = path.pick }: { move: MoveId; order: number; label: string; testID: string; onPress: () => void; size?: number }) {
  const { large } = useDevice();
  const m = movement(move);
  return (
    <Swing from="right" order={order}>
      <Give testID={testID} label={label} onPress={onPress} style={s.pick}>
        <View style={[s.pickDisc, { width: size, height: size }]}><Pool size={size * 1.2} tone={c.lime} strength={0.3} style={{ position: 'absolute' }} /><Figure move={move} size={size * 0.82} mode="still" weight={m.start.kg > 0} /></View>
        <View style={[s.pickWords, large && { width: size * 2 }]}><Txt kind="strong" center>{m.name}</Txt></View>
      </Give>
    </Swing>
  );
}

/* ---------------- editing ---------------- */

/** Quick changes to the whole workout. What a running workout cannot do is shown as unavailable, with the reason. */
function Tools({ session }: { session: Session | null }) {
  const { state, act } = useApp();
  const heavy = (session?.items ?? state.workout.items).some((it, item) => it.sets.some((set, i) => set.kg > 1 && !(session && isLogged(session, { item, set: i }))));
  const items = session?.items ?? state.workout.items;
  return (
    <Swing from="left">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.toolLane}>
        <Quiet testID="t2-undo" icon="undo-2" label="Undo" disabled={session !== null || state.before === null} onPress={() => act({ type: 'undo-edit' })} />
        <Quiet testID="t2-shorten" icon="timer" label={session ? 'Make it shorter' : 'Make it 20 minutes'} disabled={session ? items.length <= 3 : minutesFor(items) <= 20} onPress={() => act({ type: 'offer', id: 'shorten', now: Date.now() })} />
        <Quiet testID="t2-lighter" icon="weight" label="Make it lighter" disabled={!heavy} onPress={() => act({ type: 'offer', id: 'lighter', now: Date.now() })} />
        <Quiet testID="t2-reset" icon="rotate-ccw" label="Back to the original" disabled={session !== null || sameItems(items, FULL_BODY.items)} onPress={() => act({ type: 'reset-workout' })} />
      </ScrollView>
      {session ? <Txt tone={c.soft} style={s.note}>Your workout is under way, so changes apply to the sets you have left. The order stays as it is until you finish.</Txt> : null}
    </Swing>
  );
}

function EditBody({ item, index, total, session, onMoved }: { item: PlanItem; index: number; total: number; session: Session | null; onMoved: (to: number) => void }) {
  const { act } = useApp();
  const { large } = useDevice();
  const m = movement(item.move);
  const lastLogged = session !== null && isLogged(session, { item: index, set: item.sets.length - 1 });
  const editors = item.sets.map((set, i) => <SetEditor key={i} item={item} index={index} n={i} set={set} logged={session?.logged[setId({ item: index, set: i })]} />);
  const setButtons = (
    <View style={s.setButtons}>
      <RoundBtn testID="t2-add-set" icon="plus" tone={c.lime} label="Add a set" disabled={item.sets.length >= 6} onPress={() => act({ type: 'add-set', item: index })} />
      <RoundBtn testID="t2-remove-set" icon="minus" label="Remove the last set" disabled={item.sets.length <= 1 || lastLogged} onPress={() => act({ type: 'remove-set', item: index })} />
    </View>
  );
  return (
    <View style={s.body}>
      {large ? <View style={s.stepsFlow}>{editors}{setButtons}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.lanePad, { alignItems: 'stretch' }]}>{editors}{setButtons}</ScrollView>}
      <View style={large ? s.actionTall : s.moves}>
        <Quiet testID="t2-earlier" icon="chevron-up" label="Earlier" hint={`Does ${m.name} earlier`} disabled={session !== null || index === 0} onPress={() => { act({ type: 'move-item', item: index, by: -1 }); onMoved(index - 1); }} />
        <Quiet testID="t2-later" icon="chevron-down" label="Later" hint={`Does ${m.name} later`} disabled={session !== null || index === total - 1} onPress={() => { act({ type: 'move-item', item: index, by: 1 }); onMoved(index + 1); }} />
        <RoundBtn testID="t2-remove" icon="trash-2" label={`Remove ${m.name}`} disabled={session !== null || total <= 1} onPress={() => { act({ type: 'remove-item', item: index }); onMoved(Math.min(index, total - 2)); }} />
      </View>
      <Swap item={item} index={index} session={session} />
    </View>
  );
}

function SetEditor({ item, index, n, set, logged }: { item: PlanItem; index: number; n: number; set: SetSpec; logged?: SetSpec }) {
  const { act } = useApp();
  const { large } = useDevice();
  const m = movement(item.move);
  const shown = logged ?? set;
  const change = (patch: Partial<SetSpec>) => act({ type: 'edit-set', item: index, set: n, patch });
  const unit = m.timed ? 'seconds' : 'reps';
  return (
    <Swing from={large ? 'left' : 'right'} order={n} style={[s.editor, logged && s.editorDone, large ? undefined : { width: path.editor }]}>
      <Txt kind="strong" tone={logged ? c.lime : c.soft} style={s.setName}>{logged ? `Set ${n + 1}, done` : `Set ${n + 1}`}</Txt>
      <Stepper value={String(shown.reps)} unit={unit} tone={c.ink} less={`Fewer ${unit} in set ${n + 1}`} more={`More ${unit} in set ${n + 1}`} testID={`t2-set-${n}-reps`} fixed={!!logged} atLow={shown.reps <= 1}
        onStep={(by) => change({ reps: repStep(item.move, set.reps, by) })} />
      <Stepper value={shown.kg === 0 ? '' : String(shown.kg)} unit={shown.kg === 0 ? 'Bodyweight' : m.each ? 'kg each' : 'kg'} tone={c.peach} less={`Lighter in set ${n + 1}`} more={`Heavier in set ${n + 1}`} testID={`t2-set-${n}-kg`} fixed={!!logged} atLow={shown.kg <= 0}
        onStep={(by) => change({ kg: kgStep(set.kg, by) })} />
    </Swing>
  );
}
function Stepper({ value, unit, tone, less, more, testID, fixed, atLow, onStep }: { value: string; unit: string; tone: string; less: string; more: string; testID: string; fixed: boolean; atLow: boolean; onStep: (by: -1 | 1) => void }) {
  return (
    <View style={s.stepper}>
      <RoundBtn testID={`${testID}-less`} icon="minus" label={less} disabled={fixed || atLow} onPress={() => onStep(-1)} />
      <View style={s.stepperMid} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value} ${unit}`.trim()}>
        {value ? <Roll value={value} tone={tone} /> : null}
        <Txt kind="small" tone={value ? c.soft : c.ink} center>{unit}</Txt>
      </View>
      <RoundBtn testID={`${testID}-more`} icon="plus" label={more} disabled={fixed} onPress={() => onStep(1)} />
    </View>
  );
}

function AddMovement({ disabled, at, onAdded }: { disabled: boolean; at: number; onAdded: (index: number) => void }) {
  const { openSheet } = useApp();
  return (
    <View style={s.end}>
      <Quiet testID="t2-add-movement" icon="plus" label="Add a movement" tone={c.lime} disabled={disabled} onPress={() => openSheet({ title: 'Add a movement', testID: 't2-add-sheet', body: <AddSheet onAdded={() => onAdded(at)} /> })} />
    </View>
  );
}
function AddSheet({ onAdded }: { onAdded: () => void }) {
  const { act, closeSheet } = useApp();
  return (
    <View>
      {AREAS.map((area) => (
        <View key={area}>
          <Txt kind="heading" accessibilityRole="header" style={s.addHead}>{area}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.swapLane, s.airSmall]}>
            {MOVE_IDS.filter((id) => movement(id).area === area).map((id, i) => <Pick key={id} move={id} order={i} testID={`t2-add-${id}`} label={`Add ${movement(id).name}`} onPress={() => { act({ type: 'add-item', move: id }); onAdded(); closeSheet(); }} />)}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

/* ---------------- what is ahead ---------------- */

/** A workout still to come: its date as a small moon, and everyone in it as overlapping figures. Opens to show what is in it. */
export function Ahead({ entry, index }: { entry: { id: string; when: string; workout: Workout }; index: number }) {
  const { large, short } = useDevice();
  const [open, setOpen] = useState(false);
  const { workout } = entry;
  const [weekday, , date] = entry.when.replace(',', '').split(' ');
  const facts = [`${minutesFor(workout.items)} minutes`, count(workout.items.length, 'movement')].map(tight).join(', ');
  return (
    <View>
      <Swing from={index % 2 ? 'below' : 'left'} order={index}>
        <Pressable testID={`t2-ahead-${entry.id}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${entry.when}. ${workout.title}, ${facts}`} accessibilityHint={open ? 'Closes it' : 'Shows what is in it'} onPress={() => setOpen(!open)} style={large ? s.aheadFlow : [s.aheadRow, { marginLeft: path.aheadShift[index % 3] * (short ? 0.4 : 1) }]}>
          <View style={[large ? s.dateFlow : s.date, dateTint[index % dateTint.length]]}>
            <Txt kind="smallStrong" tone={c.soft}>{large ? weekday : weekday.slice(0, 3)}</Txt>
            <Txt kind="number">{date}</Txt>
          </View>
          <View style={s.aheadWords}>
            <Txt kind="heading">{workout.title}</Txt>
            <Txt kind="small" tone={c.soft}>{large ? facts : facts.replace('minutes', 'min')}</Txt>
            {large ? null : <View aria-hidden style={s.faces}>{workout.items.map((it, i) => <View key={it.key} style={[s.face, i > 0 && s.faceNext]}><Figure move={it.move} size={path.face} mode="still" /></View>)}</View>}
          </View>
          <View style={[s.chevron, open && s.chevronOpen]}><Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={open ? c.ink : c.soft} /></View>
        </Pressable>
      </Swing>
      <Unfold open={open}>
        <Txt tone={c.soft} style={s.note}>{workout.note}</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.swapLane, s.airAbove]}>
          {workout.items.map((it, i) => {
            const sum = itemSummary(it);
            return (
              <Swing key={it.key} from="right" order={i} style={s.pick}>
                <View style={[s.pickDisc, { width: path.pick, height: path.pick }]}><Pool size={path.pick * 1.2} tone={c.lime} strength={0.26} style={{ position: 'absolute' }} /><Figure move={it.move} size={path.pickFigure} mode="still" weight={it.sets.some((set) => set.kg > 0)} /></View>
                <View style={[s.pickWords, large && { width: path.pick * 2 }]}><Txt kind="strong" center>{movement(it.move).name}</Txt><Txt kind="small" tone={c.soft} center>{tight(sum.sets)}, {tight(sum.reps)}</Txt><Txt kind="small" tone={c.soft} center>{loose(sum.weight)}</Txt></View>
              </Swing>
            );
          })}
        </ScrollView>
      </Unfold>
    </View>
  );
}
