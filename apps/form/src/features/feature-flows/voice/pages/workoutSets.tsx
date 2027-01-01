// This exercise's sets, side by side. The next one to do is the white card with the green edge; finished ones keep
// their numbers under a tick; one the coach has changed carries a softer edge and says what it was. Tapping a set opens its reps and weight,
// so what was really done can be put right without asking anyone.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { haptic, timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv } from '../../kit';
import { PersonStill } from '../body/PersonStill';
import { Target, useLanding, useStage } from '../contract';
import { loadWords, MOVES, targets, type Block, type SetItem } from '../model';
import { flow, lettering, voice } from '../tokens';
import { Arrive, Turn, useGlide } from '../turn';
import { Glyph, Pill, Raised, Round, Say, stateOf } from '../ui';
import { firstSeen } from './workoutRest';
import { workout as w } from './workout.tokens';

const c = w.sets;
const EDITOR = 'set-editor';

type Lay = Readonly<{ widths: readonly number[]; lefts: readonly number[]; total: number; scrolls: boolean }>;
/** Glides a card to its new place when its neighbours change size. */
function Place({ left, children, width }: { left: number; width: number; children: ReactNode }) {
  const placed = useGlide(left);
  return <Animated.View style={[{ width }, placed]}>{children}</Animated.View>;
}

/** What the coach changed about a set, against how this page first showed it. */
type Was = Readonly<{ swapped: string | null; kg: string | null; reps: number | null }>;
const SAME: Was = { swapped: null, kg: null, reps: null };
function wasOf(set: SetItem, block: Block): Was {
  const was = firstSeen(set);
  if (set.move !== was.move || set.move !== block.move) return { ...SAME, swapped: MOVES[set.move === was.move ? block.move : was.move].name };
  return was.kg === set.kg && was.reps === set.reps ? SAME : { swapped: null, kg: was.kg === set.kg ? null : loadWords(was.kg), reps: was.reps === set.reps ? null : was.reps };
}

/** The narrowest a card can be with every word of it clear of the edge. */
function leastOf(set: SetItem, block: Block, now: boolean, fontScale: number) {
  const { least } = c;
  // A name is never cut or squeezed against the edge: its longest word decides.
  if (set.move !== block.move) return Math.max(...MOVES[set.move].name.split(' ').map((word) => word.length)) * c.letter * fontScale + least.roomEdged;
  const f = now ? least.now : least.card;
  const was = wasOf(set, block);
  const load = set.kg === null ? f.bodyweight : `${set.kg}`.length * f.kgDigit + f.kg;
  return (now || was !== SAME ? least.roomEdged : least.room) + fontScale * Math.max(set.done ? f.done : f.head, `${set.reps}`.length * f.digit + f.reps, load, was.kg ? least.was : 0);
}

/** Cards fill the row. They draw in as far as their words allow, and only run sideways when that is not enough. */
function lay(sets: readonly SetItem[], block: Block, currentId: string | null, width: number, fontScale: number): Lay {
  const grow = 1 + Math.max(0, fontScale - 1) * c.growWithText;
  // A swapped set needs room for its name, so the finished ones draw in and the whole exercise stays in view.
  const swapped = sets.some((set) => set.move !== block.move);
  const least = sets.map((set) => leastOf(set, block, set.id === currentId, fontScale));
  const natural = sets.map((set, index) => {
    const now = set.id === currentId;
    if (set.move !== block.move) return Math.max(c.swapped * grow, least[index] + c.least.roomy);
    return Math.max(least[index] + (swapped ? 0 : c.least.roomy), (swapped ? c.slim : set.kg === null ? (now ? c.nowWords : c.words) : now ? c.now : c.next) * grow);
  });
  const sum = (list: readonly number[]) => list.reduce((total, value) => total + value, 0);
  const gaps = c.gap * (sets.length - 1);
  const room = width - gaps;
  const [most, fewest] = [sum(natural), sum(least)];
  const scrolls = fewest > room;
  const widths = scrolls ? natural : most <= room ? natural.map((value) => value * (room / most)) : natural.map((value, index) => least[index] + (value - least[index]) * ((room - fewest) / (most - fewest)));
  const lefts = widths.map((_value, index) => sum(widths.slice(0, index)) + c.gap * index);
  return { widths, lefts, total: sum(widths) + gaps, scrolls };
}

/** The light a set gives off as it is logged: bright at once, then gone. */
function useLogged(done: boolean) {
  const reduce = useReduceMotion();
  const lit = useSharedValue(0);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !reduce) { lit.value = c.loggedLight; lit.value = withTiming(0, timingConfig(c.loggedMs, false)); }
    was.current = done;
  }, [done, reduce, lit]);
  return useAnimatedStyle(() => ({ opacity: lit.value }));
}

function Card({ set, number, now, was, open, height, tight, onPress }: { set: SetItem; number: number; now: boolean; was: Was; open: boolean; height: number; tight: boolean; onPress: () => void }) {
  const changed = was !== SAME;
  const move = MOVES[set.move];
  const { fontScale } = useFlowEnv();
  const tick = useLanding(set.done);
  const glow = useLogged(set.done);
  const label = `Set ${number}, ${move.name}${was.swapped ? ', swapped by your coach' : ''}, ${set.reps} reps${was.reps !== null ? ` instead of ${was.reps}` : ''}, ${loadWords(set.kg)}${was.kg ? ` instead of ${was.kg}` : ''}, ${set.done ? 'done' : now ? 'next to do' : 'to do'}`;
  return (
    <Pressable testID={`voice-set-${number}`} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Lets you change the reps and the weight" {...stateOf({ expanded: open })}
      onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.card, { minHeight: height }, tight && s.cardTight, changed && s.changed, now ? s.now : null, open && !changed && s.open, pressed && s.pressed]}>
      <Animated.View pointerEvents="none" style={[s.logged, glow]} />
        <View style={s.head}>
          <Say role="meta" numberOfLines={1} tone={now ? 'ink' : 'soft'}>{`Set ${number}`}</Say>
          {set.done ? <Animated.View style={tick}><Glyph name="check" size="inline" tone="good" /></Animated.View> : null}
        </View>
        {/* The card stays where it is; only what it says changes. */}
        <Turn face={`${set.move}|${set.reps}|${set.kg}`}><View style={s.what}>
        {was.swapped ? (
          <>
            <PersonStill move={set.move} size={c.still} />
            <Say role="meta" style={s.name}>{move.name}</Say>
            <Say role="meta" tone="soft" style={s.centre}>{`${set.reps} reps`}</Say>
          </>
        ) : (
          <>
            <View style={[s.reps, { gap: w.gap.hair * fontScale }]}>
              <Say role={now ? 'exerciseTitle' : 'sectionTitle'}>{set.reps}</Say>
              <Say role="meta" tone="soft">reps</Say>
            </View>
            <Say role={now ? 'bodyStrong' : 'meta'} tone={now ? 'ink' : 'soft'} style={s.centre}>{loadWords(set.kg)}</Say>
            {was.kg || was.reps !== null ? <Say role="meta" tone="accent" style={s.centre}>{`was ${was.kg ?? was.reps}`}</Say> : null}
          </>
        )}
        </View></Turn>
    </Pressable>
  );
}

function Stepper({ name, value, unit, less, more, onLess, onMore }: { name: string; value: string; unit: string; less: boolean; more: boolean; onLess: () => void; onMore: () => void }) {
  return (
    <View style={s.stepper}>
      <Round icon="minus" label={name === 'weight' ? 'Less weight' : `Fewer ${name}`} testID={`voice-set-less-${name}`} disabled={!less} onPress={onLess} />
      <View style={s.amount} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value} ${unit}`}>
        <Turn face={value}><Say role="sectionTitle" style={s.centre}>{value}</Say></Turn>
        <Say role="meta" tone="soft" style={s.centre}>{unit}</Say>
      </View>
      <Round icon="plus" label={`More ${name}`} testID={`voice-set-more-${name}`} disabled={!more} onPress={onMore} />
    </View>
  );
}

/** The reps and weight of one set, with large steps. */
function Editor({ set, number, onEdit, onNotDone, onClose }: { set: SetItem; number: number; onEdit: (next: Partial<SetItem>) => void; onNotDone: () => void; onClose: () => void }) {
  const e = w.editor;
  const { compact, large } = useFlowEnv();
  const { kg, reps } = set;
  return (
    <Arrive>
      <Raised style={s.editor}>
        <View style={s.editorHead}>
          <Say role="bodyStrong" style={s.fill}>{`Set ${number}, ${MOVES[set.move].name}`}</Say>
          <Round icon="check" label={`Finish changing set ${number}`} testID="voice-set-close" onPress={onClose} />
        </View>
        <View style={[s.steppers, (compact || large) && s.stacked]}>
          <Stepper name="reps" value={`${reps}`} unit={reps === 1 ? 'rep' : 'reps'} less={reps > e.least} more={reps < e.most} onLess={() => onEdit({ reps: reps - 1 })} onMore={() => onEdit({ reps: reps + 1 })} />
          {kg === null ? <Say role="body" tone="soft" style={s.bodyweight}>Bodyweight, so nothing to load.</Say> : (
            <Stepper name="weight" value={`${kg}`} unit="kg" less={kg > e.stepKg} more={kg < e.mostKg} onLess={() => onEdit({ kg: kg - e.stepKg })} onMore={() => onEdit({ kg: kg + e.stepKg })} />
          )}
        </View>
        {set.done ? <Pill label="I didn’t do this one" icon="undo-2" testID="voice-set-not-done" onPress={onNotDone} style={s.notDone} /> : null}
      </Raised>
    </Arrive>
  );
}

export function SetRow({ block, currentId, width, onEdit, onNotDone }: {
  block: Block; currentId: string | null; width: number; onEdit: (id: string, next: Partial<SetItem>) => void; onNotDone: (id: string) => void;
}) {
  const { fontScale, gutter, height: tall } = useFlowEnv();
  const scroller = useRef<ScrollView>(null);
  const reduce = useReduceMotion();
  const { working, looking, covered, reveal, toTop } = useStage();
  const [editing, setEditing] = useState<string | null>(null);
  // The steps open under the sets, and the page moves up when they would land behind the bottom row.
  useEffect(() => {
    if (!editing) return undefined;
    const id = setTimeout(() => reveal(EDITOR), 60);
    return () => clearTimeout(id);
  }, [editing, reveal]);
  // Once they are closed, the clock and the exercise come back into view. When the coach closed them, that waits until it has gone.
  const steps = editing !== null;
  const opened = useRef(false);
  useEffect(() => {
    if (steps) opened.current = true;
    else if (opened.current && !covered) { opened.current = false; toTop(); }
  }, [steps, covered, toTop]);
  // Logging a set, or taking one back, is done with changing it.
  useEffect(() => { setEditing(null); }, [currentId]);
  const plan = lay(block.sets, block, currentId, width, fontScale);
  const height = tall < w.shortBelow ? c.heightShort : tall < w.tallFrom ? c.height : c.heightTall;
  const { scrolls } = plan;
  // While the coach works, the row shows the sets it is looking at; otherwise the one whose turn it is.
  const first = (test: (id: string) => boolean) => block.sets.findIndex((set) => test(targets.set(set.id)));
  const seen = Math.max(first((id) => id === working), first((id) => looking.includes(id)));
  const held = useRef(-1);
  if (seen >= 0) held.current = seen; else if (!covered) held.current = -1;
  const lead = held.current >= 0 ? held.current : Math.max(0, block.sets.findIndex((set) => set.id === currentId));
  const start = Math.min(Math.max(0, plan.total - width), plan.lefts[lead]);
  useEffect(() => { if (scrolls) scroller.current?.scrollTo({ x: start, animated: !reduce }); }, [scrolls, start, reduce]);
  useEffect(() => { if (covered) setEditing(null); }, [covered]);
  const index = block.sets.findIndex((set) => set.id === editing);
  const row = (
    <View style={s.row}>
      {block.sets.map((set, at) => (
        <Arrive key={set.id} index={at}>
          <Place left={plan.lefts[at]} width={plan.widths[at]}>
            <Target id={targets.set(set.id)} radius={c.radius}>
              <Card set={set} number={at + 1} now={set.id === currentId} was={wasOf(set, block)} open={editing === set.id} height={height} tight={tall < w.shortBelow} onPress={() => setEditing(editing === set.id ? null : set.id)} />
            </Target>
          </Place>
        </Arrive>
      ))}
    </View>
  );
  return (
    <View style={s.all}>
      {scrolls ? (
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, marginVertical: -c.room }}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingVertical: c.room }}>{row}</ScrollView>
      ) : row}
      {index >= 0 ? (
        <Target id={EDITOR}><Editor key={editing} set={block.sets[index]} number={index + 1} onEdit={(next) => onEdit(block.sets[index].id, next)} onClose={() => setEditing(null)}
          onNotDone={() => { onNotDone(block.sets[index].id); setEditing(null); }} /></Target>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: w.gap.pageCompact },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: c.gap },
  card: { alignItems: 'center', justifyContent: 'center', gap: w.gap.tiny, paddingHorizontal: c.padX, paddingVertical: c.padY, borderRadius: c.radius, borderCurve: 'continuous', borderWidth: c.edge, borderColor: w.color.clear, backgroundColor: w.color.card },
  cardTight: { paddingVertical: c.padYShort },
  logged: { ...StyleSheet.absoluteFill, borderRadius: c.radius - c.edge, backgroundColor: w.color.done },
  now: { borderColor: w.color.now, backgroundColor: w.color.cardNow, boxShadow: w.shadow.now },
  changed: { borderColor: w.color.changed },
  open: { borderColor: w.color.markSeen },
  pressed: { opacity: flow.opacity.pressed },
  head: { flexDirection: 'row', alignItems: 'center', gap: w.gap.tiny },
  what: { alignItems: 'center', gap: w.gap.tiny },
  centre: { textAlign: 'center' },
  name: { textAlign: 'center', ...lettering.strong },
  reps: { flexDirection: 'row', alignItems: 'baseline' },
  editor: { borderRadius: w.editor.radius, padding: w.editor.padding, gap: w.editor.gap },
  editorHead: { flexDirection: 'row', alignItems: 'center', gap: w.gap.tight },
  fill: { flex: 1 },
  steppers: { flexDirection: 'row', gap: w.gap.page },
  stacked: { flexDirection: 'column', gap: w.gap.tight },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amount: { flex: 1 },
  bodyweight: { flex: 1, alignSelf: 'center' },
  notDone: { alignSelf: 'flex-start' },
});
