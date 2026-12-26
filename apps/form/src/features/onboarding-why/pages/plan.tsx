// The first plan, with the reason for every line of it. One big mark per movement on a single thread; tapping one
// folds down everything about it.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { PaperFigure } from '../../shared/illustration';
import { Chip, PaperButton, T, useBook, useSpringTo } from '../kit';
import { areasPhrase, buildPlan, DAY_KEYS, DAY_NAMES, defaults, planReasons, type Answers, type DayKey, type FirstPlan, type Gear, type MoveId, type PlanMove, type PlanSet } from '../model';
import { Sticker } from '../stickers';
import { cut, cuts, geo, move as motion, paint, sp } from '../tokens';
import { Question } from './questions';
import type { PageProps } from './index';

/* ---------------- swaps ---------------- */

type Other = Readonly<{ unit: PlanSet['unit']; amount: number; loaded?: boolean; needs?: readonly Gear[]; held?: string; cues: readonly [string, string] }>;
/** What each alternative asks for, so a swapped movement still shows its own sets and cues. */
const OTHERS: Readonly<Record<string, Other>> = {
  'Sit to stand from a higher seat': { unit: 'reps', amount: 10, cues: ['Add a cushion, so there’s less of a climb.', 'Stand tall, then sit back slowly.'] },
  'Wall sit': { unit: 'seconds', amount: 20, cues: ['Back flat on the wall, feet a step away.', 'Slide down only as far as feels fine.'] },
  'Glute bridge': { unit: 'reps', amount: 10, cues: ['Lie on your back, knees bent, feet flat.', 'Push the floor away and lift your hips.'] },
  'Hip hinge to a wall': { unit: 'reps', amount: 10, cues: ['Stand a small step in front of a wall.', 'Send your hips back until they touch it.'] },
  'Wall push-up': { unit: 'reps', amount: 8, cues: ['Hands on the wall at chest height.', 'Bend your elbows slowly, press away.'] },
  'Floor press': { unit: 'reps', amount: 8, loaded: true, needs: ['dumbbells', 'kettlebell'], cues: ['Lie on your back, knees bent.', 'Press up, then lower until your arm rests on the floor.'] },
  'Band row': { unit: 'reps', amount: 10, needs: ['bands'], held: 'with a band', cues: ['Loop the band around something solid.', 'Pull your elbows back, return slowly.'] },
  'Seated row': { unit: 'reps', amount: 10, needs: ['machines'], held: 'a light setting', cues: ['Sit tall, feet planted.', 'Pull to your ribs, return slowly.'] },
  'Towel row on a closed door': { unit: 'reps', amount: 10, cues: ['Shut the door fully, and check it opens away from you.', 'Pull your elbows back, return slowly.'] },
  'Shoulder blade squeeze': { unit: 'reps', amount: 10, cues: ['Stand tall, arms by your sides.', 'Squeeze your shoulder blades together, then let go slowly.'] },
  'Sit to stand': { unit: 'reps', amount: 10, cues: ['Lean forward, push the floor away.', 'Sit back down slowly.'] },
  'Marching on the spot': { unit: 'steps', amount: 20, cues: ['Fingertips on the counter if you like.', 'Lift each knee only as high as feels fine.'] },
  'Suitcase hold, standing still': { unit: 'seconds', amount: 20, loaded: true, needs: ['dumbbells', 'kettlebell'], cues: ['One weight at your side, stand tall.', 'Swap hands halfway.'] },
  'One-bag carry': { unit: 'steps', amount: 30, loaded: true, cues: ['One bag, and stand as if you had two.', 'Swap hands halfway.'] },
  'Heel-to-toe stand': { unit: 'seconds', amount: 20, cues: ['One foot in front of the other, fingertips on the counter.', 'Swap feet halfway.'] },
  'Side steps along the counter': { unit: 'steps', amount: 20, cues: ['Face the counter, hands resting on it.', 'Small steps one way, then back.'] },
  'Seated heel raise': { unit: 'reps', amount: 12, cues: ['Sit tall, feet flat.', 'Lift your heels, pause, lower slowly.'] },
  'Toe raise': { unit: 'reps', amount: 12, cues: ['Stand with your back to a wall.', 'Lift your toes, then lower them slowly.'] },
};

/** The alternatives this person can really do: only with what they have, and never one already in the plan. */
function alternatives(item: PlanMove, plan: FirstPlan, a: Answers): string[] {
  const gear = defaults(a).gear;
  const taken = new Set(plan.moves.map((other) => other.name));
  const list = item.id === 'row' ? [...item.swaps, 'Towel row on a closed door', 'Shoulder blade squeeze'] : item.swaps;
  return list.filter((name) => OTHERS[name] && !taken.has(name) && (!OTHERS[name].needs || OTHERS[name].needs.some((need) => gear.includes(need))));
}

export type ShownMove = PlanMove & Readonly<{ held: string | null; swapped: boolean }>;
function show(item: PlanMove, plan: FirstPlan, a: Answers, chosen: string | undefined): ShownMove {
  const other = chosen && alternatives(item, plan, a).includes(chosen) ? OTHERS[chosen] : null;
  if (!other || !chosen) return { ...item, held: item.name === 'Band row' ? 'with a band' : null, swapped: false };
  const kg = other.loaded ? plan.moves.flatMap((entry) => entry.sets).find((set) => set.kg !== null)?.kg ?? null : null;
  const sets = item.sets.map((_, i): PlanSet => ({ unit: other.unit, kg, amount: i === item.sets.length - 1 ? Math.round(other.amount * 0.8) : other.amount }));
  return { ...item, name: chosen, sets, cues: other.cues, figure: null, figureNote: null, held: other.held ?? null, swapped: true,
    softened: item.softened ? `Still kept gentle for your ${areasPhrase(a.areas)}.` : null };
}
/** The plan as it stands, with any swaps made on the plan page. */
export function shownMoves(plan: FirstPlan, a: Answers): ShownMove[] {
  return plan.moves.map((item) => show(item, plan, a, a.swaps[item.id]));
}

const UNIT: Record<PlanSet['unit'], string> = { reps: 'reps', seconds: 'seconds', steps: 'steps' };
function weight(item: ShownMove, set: PlanSet): string { return set.kg !== null ? `${set.kg}\u00a0kg` : item.held ?? 'bodyweight'; }
/** "8, 8, 6 reps, bodyweight": every set, in order. */
export function setsLine(item: ShownMove): string {
  return `${item.sets.map((set) => set.amount).join(', ')} ${UNIT[item.sets[0].unit]}, ${weight(item, item.sets[0])}`;
}

/* ---------------- the page ---------------- */

export function PlanPage({ answers, update }: PageProps) {
  const book = useBook();
  const plan = useMemo(() => buildPlan(answers), [answers]);
  const [open, setOpen] = useState<string | null>(null);
  const moves = shownMoves(plan, answers);
  const reasons = planReasons(answers, plan);
  const clock = reasons.find((reason) => reason.sticker === 'clock');
  const [lead, ...others] = reasons.filter((reason) => reason !== clock);
  const { days } = defaults(answers);
  const stack = book.large || book.small;
  const swap = (id: MoveId, name: string) => update((a) => ({ swaps: { ...a.swaps, [id]: name } }));
  return (
    <>
      <Question title={plan.name} note={`${DAY_KEYS.filter((day) => days.includes(day)).map((day) => DAY_NAMES[day].slice(0, 3)).join(', ')}. ${plan.minutes} minutes, ${plan.moves.length} movements.`} />
      <View style={s.reasons} testID="why-plan-reasons">
        {lead ? <Reason sticker={lead.sticker} text={lead.text} index={0} wide /> : null}
        <View style={stack || others.length < 2 ? s.reasons : s.pair}>
          {others.map((reason, i) => <Reason key={reason.text} sticker={reason.sticker} text={reason.text} index={i + 1} wide={others.length === 1 || stack} />)}
        </View>
      </View>
      <T role="caption" accessibilityRole="header" style={s.section}>Your first workout</T>
      <View>
        {moves.map((item, i) => (
          <MoveRow key={item.id} item={item} index={i} last={i === moves.length - 1} open={open === item.id} onToggle={() => { haptic('selection'); setOpen(open === item.id ? null : item.id); }}
            original={plan.moves[i].name} others={plan.onHold ? null : alternatives(plan.moves[i], plan, answers)} onSwap={(name) => swap(item.id, name)} rest={plan.restSeconds} />
        ))}
        {clock ? <View style={s.clock}><Sticker id="clock" size={sp.s40} /><T role="small" tone="soft" style={s.flex}>{clock.text}</T></View> : null}
      </View>
      {plan.leftOut.length ? (
        <View style={[s.waiting, cut.a, { borderColor: book.easy ? book.ink : paint.clear }]} testID="why-plan-left-out">
          <View style={s.waitingHand}><Sticker id="hand" size={sp.s48} /></View>
          <T role="caption" accessibilityRole="header" style={s.waitingTitle}>Waiting for now</T>
          <T>{[...new Set(plan.leftOut.map((item) => item.reason))].join(' ')}</T>
          {plan.leftOut.map((item) => <View key={item.name} style={s.waitingItem}><View style={[s.waitingDot, { backgroundColor: paint.rust }]} /><T role="strong" style={s.flex}>{item.name}</T></View>)}
        </View>
      ) : null}
      <Upcoming moves={moves} days={DAY_KEYS.filter((day) => days.includes(day))} onHold={plan.onHold} />
    </>
  );
}

/** One answer and what it did to the plan, on a scrap of paper with the thing itself sticking out over the edge. */
function Reason({ sticker, text, index, wide }: { sticker: Parameters<typeof Sticker>[0]['id']; text: string; index: number; wide?: boolean }) {
  const book = useBook();
  return (
    <View style={[s.reason, cuts[index % cuts.length], wide ? s.reasonWide : s.reasonHalf, { backgroundColor: SCRAPS[index % SCRAPS.length], borderColor: book.easy ? book.ink : paint.clear }]}>
      <View style={wide ? s.reasonArtWide : s.reasonArt}><Sticker id={sticker} size={wide ? sp.s48 : sp.s40} /></View>
      <T role={wide && index === 0 ? 'strong' : 'small'} style={wide ? s.flex : null}>{text.replace(/ kg/g, '\u00a0kg')}</T>
    </View>
  );
}
const SCRAPS = [paint.plans, paint.works, paint.mist, paint.guidance] as const;

/* ---------------- one movement ---------------- */

const BLOBS = [
  'M32 2C50 1 63 13 62 32S51 63 31 62 1 50 2 31 14 3 32 2Z',
  'M34 3C54 4 61 18 61 36S46 61 28 62 3 48 3 30 14 2 34 3Z',
  'M29 2C47 0 60 10 62 28S55 60 36 62 4 54 2 36 11 4 29 2Z',
] as const;
const BLOB_FILLS = [paint.apricot, paint.plans, paint.mist, paint.works, paint.guidance, paint.rustPale] as const;
const MARK = 64, FIRST_MARK = 88, TRAIL = 20, LANE = 96, THREAD = 600;
const markSize = (index: number) => (index === 0 ? FIRST_MARK : MARK);
const MIDDLE = FIRST_MARK / 2;

function MoveRow({ item, index, last, open, onToggle, original, others, onSwap, rest }: {
  item: ShownMove; index: number; last: boolean; open: boolean; onToggle: () => void; original: string; others: string[] | null; onSwap: (name: string) => void; rest: number;
}) {
  const book = useBook();
  const size = markSize(index);
  const lift = useSpringTo(open ? 1 : 0);
  const nod = useAnimatedStyle(() => ({ transform: [{ rotate: `${lift.value * -3}deg` }, { scale: 1 + lift.value * 0.05 }] }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${lift.value * 180}deg` }] }));
  return (
    <View>
      <Pressable testID={`why-move-${item.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityHint="Shows how to do it, each set and a swap"
        accessibilityLabel={`${item.name}. ${item.everyday}. ${item.sets.length} sets: ${setsLine(item)}`} onPress={onToggle} style={({ pressed }) => [s.head, pressed && s.pressed]}>
        <View style={[s.lane, { paddingLeft: MIDDLE - size / 2 }]}>
          {/* When words are tall the thread runs on behind the mark, so the trail never breaks. */}
          <View style={[s.thread, { left: MIDDLE - 1, top: index === 0 ? '50%' : 0, bottom: last ? '50%' : 0 }]}><Thread height={THREAD} /></View>
          <Reanimated.View style={[{ width: size, height: size }, s.mark, nod]}>
            <Svg width={size} height={size} viewBox="0 0 64 64" style={s.blob}>
              <Path d={BLOBS[index % BLOBS.length]} fill={paint.shadow} transform="translate(0 2)" />
              <Path d={BLOBS[index % BLOBS.length]} fill={BLOB_FILLS[index % BLOB_FILLS.length]} stroke={book.easy ? book.ink : undefined} strokeWidth={2} />
            </Svg>
            <Sticker id={item.sticker} size={size * 0.78} />
          </Reanimated.View>
        </View>
        <View style={s.flex}>
          <T role={index === 0 ? 'title' : 'strong'}>{item.name}</T>
          <T role="small">{item.everyday}</T>
          <T role="small" tone="soft">{setsLine(item)}</T>
        </View>
        <Reanimated.View style={turn}><Svg width={22} height={22} viewBox="0 0 22 22"><Path d="M4 8l7 7 7-7" stroke={book.ink} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></Reanimated.View>
      </Pressable>
      {open ? <Unfolded><Detail item={item} original={original} others={others} onSwap={onSwap} rest={rest} /></Unfolded> : null}
      {last ? null : <View style={s.trail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Thread height={TRAIL} /></View>}
    </View>
  );
}

/** The bookbinder's thread that runs from one movement to the next. */
function Thread({ height }: { height: number }) {
  const book = useBook();
  return <Svg width={2} height={height} viewBox={`0 0 2 ${height}`}><Path d={`M1 0V${height}`} stroke={book.ink} strokeWidth={2} strokeDasharray="3 5" /></Svg>;
}

/** Folds down from the row it belongs to. */
function Unfolded({ children }: { children: ReactNode }) {
  const book = useBook();
  const v = useSharedValue(book.reduce ? 1 : 0);
  useEffect(() => { v.value = book.reduce ? 1 : withSpring(1, motion.flap); }, [book.reduce, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ perspective: motion.perspective }, { rotateX: `${(1 - v.value) * -70}deg` }] }));
  return <Reanimated.View style={[s.panel, cut.c, book.small && s.panelSmall, { borderColor: book.easy ? book.ink : paint.clear }, style]}>{children}</Reanimated.View>;
}

function Detail({ item, original, others, onSwap, rest }: { item: ShownMove; original: string; others: string[] | null; onSwap: (name: string) => void; rest: number }) {
  const book = useBook();
  const [swapping, setSwapping] = useState(false);
  const stack = book.large || book.small;
  return (
    <>
      <T>{item.why}</T>
      {item.softened ? <View style={s.soft}><Sticker id="hand" size={sp.s32} /><T role="strong" style={s.flex}>{item.softened}</T></View> : null}
      <View style={stack ? s.howStack : s.how}>
        <View style={[s.figure, cut.b]}>
          {item.figure ? <PaperFigure movement={item.figure} state={book.reduce ? 'still' : 'demo'} size={FIGURE} decorative /> : <View style={s.noFigure}><Sticker id={item.sticker} size={NO_FIGURE} /><T role="small" align="center">Moving picture coming</T></View>}
        </View>
        <View style={stack ? null : s.flex}>
          {item.cues.map((cue, i) => <View key={cue} style={s.cue}><T role="title" tone="action">{i + 1}</T><T style={s.flex}>{cue}</T></View>)}
        </View>
      </View>
      {item.figure && item.figureNote ? <T role="small" tone="soft">{item.figureNote}</T> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.setsScroll} contentContainerStyle={[s.sets, book.small && s.setsSmall]} accessibilityLabel="Every set">
        {item.sets.map((set, i) => <SetStep key={i} item={item} set={set} index={i} most={Math.max(...item.sets.map((other) => other.amount))} />)}
      </ScrollView>
      <T role="small" tone="soft">{`Rest about ${rest} seconds between sets, or as long as you like.`}</T>
      {others === null ? <T role="small" tone="soft">You can swap movements once you’ve been seen.</T> : !others.length ? null : swapping ? (
        <View style={[s.swap, cut.a]} accessibilityRole="radiogroup" testID={`why-swaps-${item.id}`}>
          <T role="strong">Which suits you better?</T>
          <View style={s.chips}>{[original, ...others].map((name, i) => <Chip key={name} index={i} multi={false} label={name} on={item.name === name} onPress={() => { onSwap(name); setSwapping(false); }} testID={`why-swap-${item.id}-${i}`} />)}</View>
        </View>
      ) : <PaperButton kind="quiet" label={item.swapped ? 'Swap again' : 'Swap this movement'} onPress={() => setSwapping(true)} testID={`why-swap-${item.id}`} />}
    </>
  );
}
const FIGURE = 128, NO_FIGURE = 84;

/** One set as a paper step: the more it asks, the taller it stands. */
function SetStep({ item, set, index, most }: { item: ShownMove; set: PlanSet; index: number; most: number }) {
  const book = useBook();
  const up = useSharedValue(book.reduce ? 1 : 0);
  useEffect(() => { up.value = book.reduce ? 1 : withDelay(index * motion.popStep, withSpring(1, motion.pop)); }, [book.reduce, index, up]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.8 + up.value * 0.2 }] }));
  return (
    <View style={s.stepBox} accessible accessibilityLabel={`Set ${index + 1}: ${set.amount} ${UNIT[set.unit]}, ${weight(item, set)}`}>
      <Reanimated.View style={[s.step, cuts[index % cuts.length], book.small && s.stepSmall, { paddingTop: sp.s8 + Math.round((set.amount / most) * sp.s14), backgroundColor: STEP_FILLS[index % STEP_FILLS.length], borderColor: book.easy ? book.ink : paint.clear }, style]}>
        <T role="label">{`Set ${index + 1}`}</T>
        <T role="display">{set.amount}</T>
        <T role="small">{UNIT[set.unit]}</T>
        <T role="label">{weight(item, set)}</T>
      </Reanimated.View>
    </View>
  );
}
const STEP_FILLS = [paint.plans, paint.works, paint.mist] as const;

/* ---------------- what comes next ---------------- */

const DAY_WORD = ['Day one', 'Day two', 'Day three'] as const;
const RIBBONS = [paint.apricot, paint.mist, paint.plans] as const;
const HANG = [sp.s40, sp.s28, sp.s32] as const;

/** The next three workouts, from the days that were chosen. The same movements take turns at going first. */
function nextThree(days: readonly DayKey[], moves: readonly ShownMove[]) {
  return DAY_WORD.map((word, i) => {
    const day = days[i % days.length];
    const before = i > 0 ? days[(i - 1) % days.length] : null;
    const order = moves.map((_, n) => moves[(n + i) % moves.length]);
    const week = Math.floor(i / days.length);
    const when = (name: string) => (week === 0 ? name : week === 1 ? `Next ${name}` : `${name} after`);
    return { word, day: when(DAY_NAMES[day].slice(0, 3)), spoken: when(DAY_NAMES[day]), order,
      lighter: before !== null && days.length > 1 && DAY_KEYS[(DAY_KEYS.indexOf(before) + 1) % DAY_KEYS.length] === day };
  });
}

function Upcoming({ days, moves, onHold }: { days: readonly DayKey[]; moves: readonly ShownMove[]; onHold: boolean }) {
  const book = useBook();
  if (!moves.length) return null;
  return (
    <View style={s.next} testID="why-plan-next">
      <T role="caption" accessibilityRole="header">{onHold ? 'Once you’ve been seen' : 'Your next three workouts'}</T>
      <T role="small" tone="soft">The same movements, starting with a different one each time.</T>
      <View style={book.large ? s.ribbonStack : s.ribbons}>
        {nextThree(days, moves).map((item, i) => <Ribbon key={item.word} index={i} {...item} />)}
      </View>
    </View>
  );
}

/** A bookmark hanging from the page, one per workout. */
function Ribbon({ word, day, spoken, order, lighter, index }: ReturnType<typeof nextThree>[number] & { index: number }) {
  const book = useBook();
  const v = useSharedValue(book.reduce ? 0 : 1);
  useEffect(() => { v.value = book.reduce ? 0 : withDelay(index * motion.popStep * 2, withSpring(0, motion.pop)); }, [book.reduce, index, v]);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * (index % 2 ? 3 : -3)}deg` }] }));
  const fill = RIBBONS[index % RIBBONS.length];
  const plain = book.easy || book.large;
  const first = order[0];
  return (
    <Reanimated.View accessible accessibilityLabel={`${word}, ${spoken}. ${first.name} goes first${lighter ? ', and it’s a lighter day' : ''}.`} style={[book.large ? null : s.ribbon, swing]}>
      <View style={[s.ribbonPaper, plain && s.ribbonPlain, { backgroundColor: fill, borderColor: book.easy ? book.ink : paint.clear }]}>
        <T role="small">{word}</T>
        <T role="caption">{day}</T>
        <Sticker id={first.sticker} size={sp.s48} />
        <T role="small" align="center">{`${first.everyday} first`}</T>
        {lighter ? <T role="label" align="center">Lighter day</T> : null}
      </View>
      {plain ? null : <Svg width="100%" height={HANG[index % HANG.length]} viewBox="0 0 100 40" preserveAspectRatio="none"><Path d="M0 -1H100V40L50 14 0 40Z" fill={fill} /></Svg>}
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: geo.dim },
  reasons: { gap: sp.s12 },
  pair: { flexDirection: 'row', gap: sp.s10 },
  reason: { borderWidth: geo.hair, boxShadow: '0 2px 0 #193d381f' },
  reasonWide: { flexDirection: 'row', alignItems: 'center', gap: sp.s10, paddingLeft: sp.s8, paddingRight: sp.s14, paddingVertical: sp.s8, flexGrow: 1 },
  reasonHalf: { flex: 1, paddingLeft: sp.s14, paddingRight: sp.s10, paddingTop: sp.s24, paddingBottom: sp.s8 },
  reasonArtWide: { marginTop: -sp.s20 },
  reasonArt: { position: 'absolute', top: -sp.s16, right: sp.s8 },
  section: { paddingTop: sp.s4 },
  clock: { flexDirection: 'row', alignItems: 'center', gap: sp.s10, paddingTop: sp.s16, paddingLeft: sp.s24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, minHeight: geo.card.minHeight },
  lane: { width: LANE, alignSelf: 'stretch', justifyContent: 'center' },
  thread: { position: 'absolute', width: sp.s2, overflow: 'hidden' },
  mark: { alignItems: 'center', justifyContent: 'center' },
  blob: { position: 'absolute', overflow: 'visible' },
  trail: { height: TRAIL, paddingLeft: MIDDLE - 1 },
  panel: { backgroundColor: paint.white, borderWidth: geo.stroke, padding: sp.s14, gap: sp.s12, marginTop: sp.s10, marginBottom: sp.s6, transformOrigin: 'top', boxShadow: '0 3px 0 #193d381f' },
  panelSmall: { marginHorizontal: -sp.s10, paddingHorizontal: sp.s10 },
  setsSmall: { gap: sp.s6 },
  stepSmall: { paddingHorizontal: sp.s4 },
  soft: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 },
  how: { flexDirection: 'row', gap: sp.s14, alignItems: 'center' },
  howStack: { gap: sp.s10 },
  figure: { backgroundColor: paint.soft, alignItems: 'center', justifyContent: 'center', padding: sp.s6 },
  noFigure: { alignItems: 'center', gap: sp.s4, width: FIGURE, paddingVertical: sp.s8 },
  cue: { flexDirection: 'row', gap: sp.s8, paddingVertical: sp.s4 },
  setsScroll: { marginHorizontal: -sp.s14 },
  sets: { flexDirection: 'row', alignItems: 'flex-end', gap: sp.s8, paddingHorizontal: sp.s14, flexGrow: 1 },
  stepBox: { flexGrow: 1 },
  step: { alignItems: 'center', paddingHorizontal: sp.s8, paddingBottom: sp.s10, borderWidth: geo.hair, transformOrigin: 'bottom' },
  swap: { gap: sp.s8, backgroundColor: paint.guidance, padding: sp.s12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  waiting: { backgroundColor: paint.plans, borderWidth: geo.stroke, padding: sp.s16, gap: sp.s8, marginTop: sp.s20 },
  waitingHand: { position: 'absolute', top: -sp.s20, right: sp.s14 },
  waitingItem: { flexDirection: 'row', gap: sp.s10 },
  waitingDot: { width: sp.s8, height: sp.s8, borderRadius: sp.s4, marginTop: sp.s8 },
  waitingTitle: { paddingRight: sp.s48 },
  next: { paddingTop: sp.s12, gap: sp.s2 },
  ribbons: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.s10, paddingTop: sp.s8 },
  ribbonStack: { gap: sp.s10, paddingTop: sp.s8 },
  ribbon: { flex: 1, transformOrigin: 'top' },
  ribbonPlain: { paddingBottom: sp.s14, borderBottomLeftRadius: sp.s20, borderBottomRightRadius: sp.s28 },
  ribbonPaper: { alignItems: 'center', paddingHorizontal: sp.s8, paddingTop: sp.s12, borderTopLeftRadius: sp.s12, borderTopRightRadius: sp.s8, borderWidth: geo.hair, gap: sp.s2 },
});
