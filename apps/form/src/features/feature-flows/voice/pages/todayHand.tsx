// Today's exercises, side by side: a picture of the movement, its name and its sets. The first is the largest. When one
// is taken out it sinks away and the others take up the room; putting it back brings it in again. A narrow screen has
// two rows of two, large text has one under another.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, motionEasing, timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { typeStyles } from '../../../../variants/a/theme';
import { useFlowEnv } from '../../kit';
import { PersonStill } from '../body/PersonStill';
import { Target } from '../contract';
import { loadWords, MOVES, targets, type Block, type MoveId } from '../model';
import { lettering } from '../tokens';
import { Turn } from '../turn';
import { Glyph, Say } from '../ui';
import { today } from './today.tokens';
import { guessEm, MoveName, SetBars } from './todayParts';

const r = today.row;
const m = today.motion;
type Mode = 'row' | 'pairs' | 'list';
/** In a row, `tall` is how high the figure itself stands and `left` and `drop` set its feet on the floor at the column's edge. */
type Slot = Readonly<{ x: number; y: number; w: number; art: number; tall: number; left: number; drop: number }>;
const FLAT = { tall: 0, left: 0, drop: 0 };
/** Points the longest word of an exercise's name takes, by exercise. */
type Need = Readonly<Record<string, number>>;

/** Side by side as long as every name fits its column whole, the first one larger if it can be. Null: it does not fit. */
function leadFor(ids: readonly string[], width: number, need: Need): number | null {
  return r.leads.find((lead) => {
    const one = (width - r.gap * (ids.length - 1)) / (ids.length - 1 + lead);
    return ids.every((id, index) => (index ? one : one * lead) > need[id]);
  }) ?? null;
}
/** What is left for a picture beside the longest word. */
const artBeside = (ids: readonly string[], room: number, most: number, need: Need) => Math.min(most, room - r.textGap - Math.max(0, ...ids.map((id) => need[id])) - 1);

function layOut(ids: readonly string[], moves: readonly MoveId[], width: number, mode: Mode, tall: Readonly<Record<string, number>>, need: Need, listNeed: Need): { slots: readonly Slot[]; height: number } {
  if (mode === 'list') {
    let y = 0;
    const room = artBeside(ids, width, r.listArt, listNeed);
    const art = room < r.artLeast ? 0 : room;
    const slots = ids.map((id) => { const slot = { ...FLAT, x: 0, y, w: width, art }; y += (tall[id] ?? r.listHeight) + r.listGap; return slot; });
    return { slots, height: Math.max(0, y - r.listGap) };
  }
  if (mode === 'pairs') {
    const w = (width - r.pairGap) / 2;
    const art = artBeside(ids, w, r.pairArt, need);
    const high = ids.reduce<number>((most, id) => Math.max(most, tall[id] ?? 0), r.pairHeight);
    return {
      slots: ids.map((_id, index) => ({ x: (index % 2) * (w + r.pairGap), y: Math.floor(index / 2) * (high + r.pairGap), w, art, ...FLAT })),
      height: Math.max(0, Math.ceil(ids.length / 2) * (high + r.pairGap) - r.pairGap),
    };
  }
  const lead = leadFor(ids, width, need) ?? 1;
  const one = (width - r.gap * (ids.length - 1)) / (ids.length - 1 + lead);
  // As large as its column allows. A wide figure may lean a little into the gap beside it, never over the page's edge.
  const figures = ids.map((_id, index) => {
    const w = index ? one : one * lead;
    const [from, to, head, feet] = today.body[moves[index]];
    const lean = ids.length > 1 ? r.gap * r.spill : 0;
    const art = Math.min(r.artMost, w * r.art, (w + lean) / (to - from));
    const over = index === ids.length - 1 ? Math.max(0, art * (to - from) - w) : 0;
    return { w, art, tall: art * (feet - head), left: -art * from - over, drop: -art * (1 - feet) };
  });
  const top = Math.max(0, ...figures.map((figure) => figure.tall));
  let x = 0;
  // Everyone stands on the same floor, however large they are drawn.
  const slots = figures.map((figure) => {
    const slot = { ...figure, x, y: top - figure.tall };
    x += figure.w + r.gap;
    return slot;
  });
  return { slots, height: ids.reduce<number>((most, id, index) => Math.max(most, slots[index].y + (tall[id] ?? 0)), 0) || (ids.length ? r.height : 0) };
}

export function Exercises({ blocks, width, now, finished }: { blocks: readonly Block[]; width: number; now: { block: string; set: string } | null; finished: boolean }) {
  const { compact, large, fontScale } = useFlowEnv();
  const [ems, setEms] = useState<Readonly<Record<string, number>>>({});
  const measureName = useCallback((name: string, em: number) => setEms((was) => (Math.abs((was[name] ?? 0) - em) < 0.02 ? was : { ...was, [name]: em })), []);
  const needAt = (points: number): Need => Object.fromEntries(blocks.map((block) => {
    const { name } = MOVES[shownMove(block, now?.block === block.id ? now.set : null)];
    return [block.id, (ems[name] ?? guessEm(name)) * points * Math.max(1, fontScale)];
  }));
  const [need, listNeed] = [needAt(typeStyles.meta.fontSize ?? 0), needAt(typeStyles.bodyStrong.fontSize ?? 0)];
  const ids = blocks.map((block) => block.id);
  const mode: Mode = large ? 'list' : !compact && leadFor(ids, width, need) !== null ? 'row' : artBeside(ids, (width - r.pairGap) / 2, r.pairArt, need) >= r.artLeast ? 'pairs' : 'list';
  const [seen, setSeen] = useState(blocks);
  const [leaving, setLeaving] = useState<readonly Block[]>([]);
  const [tall, setTall] = useState<Readonly<Record<string, number>>>({});
  // One that has just been taken out stays for a moment, so the change is seen happening.
  if (seen !== blocks) {
    const here = new Set(blocks.map((block) => block.id));
    setSeen(blocks);
    // A different day has different exercises: those take the place at once.
    const same = !blocks.length || seen.some((block) => here.has(block.id));
    setLeaving(!same ? [] : [...leaving, ...seen].filter((block, index, all) => !here.has(block.id) && all.findIndex((other) => other.id === block.id) === index));
  }
  useEffect(() => {
    if (!leaving.length) return undefined;
    const id = setTimeout(() => setLeaving([]), m.leave);
    return () => clearTimeout(id);
  }, [leaving]);
  const measure = useCallback((id: string, height: number) => setTall((was) => (Math.abs((was[id] ?? 0) - height) < 1 ? was : { ...was, [id]: height })), []);
  const { slots, height } = layOut(ids, blocks.map((block) => shownMove(block, now?.block === block.id ? now.set : null)), width, mode, tall, need, listNeed);
  return (
    <View style={{ height }}>
      {[...blocks.map((block, index) => ({ block, index, slot: slots[index] })), ...leaving.map((block) => ({ block, index: -1, slot: null }))].map(({ block, index, slot }) => (
        <Exercise key={block.id} block={block} index={index} slot={slot} mode={mode} now={now?.block === block.id ? now.set : null} running={!!now} finished={finished} onMeasure={measure} onName={measureName} />
      ))}
    </View>
  );
}

const shownMove = (block: Block, now: string | null) => (now ? block.sets.find((item) => item.id === now)?.move ?? block.move : block.move);

function amountOf(block: Block, finished: boolean) {
  const total = block.sets.length;
  const done = block.sets.filter((item) => item.done).length;
  if (finished) return !done ? 'Not today' : done < total ? `${done} of ${total} sets` : `${done} ${done === 1 ? 'set' : 'sets'}`;
  if (done === total) return 'Done';
  return done ? `${done} of ${total} done` : `${total} ${total === 1 ? 'set' : 'sets'}`;
}

function Exercise({ block, index, slot: given, mode, now, running, finished, onMeasure, onName }: {
  block: Block; index: number; slot: Slot | null; mode: Mode; now: string | null; running: boolean; finished: boolean; onMeasure: (id: string, height: number) => void; onName: (name: string, em: number) => void;
}) {
  const reduce = useReduceMotion();
  const last = useRef<Slot>(given ?? { x: 0, y: 0, w: 0, art: 0, ...FLAT });
  if (given) last.current = given;
  const slot = last.current;
  const gone = !given;
  const x = useSharedValue(slot.x);
  const y = useSharedValue(slot.y);
  const size = useSharedValue(slot.art);
  const come = useSharedValue(1);
  const out = useSharedValue(0);
  const ready = useRef(false);
  /** Pictures are drawn at one size and scaled, so they can grow smoothly into more room. */
  const drawn = mode === 'row' ? r.artMost : slot.art;
  useLayoutEffect(() => {
    if (reduce) return;
    come.value = 0;
    come.value = withDelay(Math.max(0, index) * m.enter, withSpring(1, m.soft));
    // Plays once, when the exercise joins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    const still = !ready.current || reduce;
    ready.current = true;
    const to = (value: number) => (still ? value : withDelay(m.head, withSpring(value, m.soft)));
    x.value = to(slot.x);
    y.value = to(slot.y);
    size.value = to(slot.art);
  }, [slot.x, slot.y, slot.art, reduce, x, y, size]);
  useEffect(() => { out.value = withTiming(gone ? 1 : 0, reduce ? fadeTiming(true) : timingConfig(m.leave, false, motionEasing.inOut)); }, [gone, reduce, out]);
  const moving = useAnimatedStyle(() => ({
    opacity: 1 - out.value,
    transform: [{ translateX: x.value }, { translateY: y.value + (1 - come.value) * m.drop + (reduce ? 0 : out.value * m.drop) }, { scale: reduce ? 1 : 1 - out.value * m.shrink }],
  }));
  const grown = useAnimatedStyle(() => ({ transformOrigin: 'left bottom', transform: [{ scale: size.value / (drawn || 1) }] }));
  const move = MOVES[shownMove(block, now)];
  const amount = amountOf(block, finished);
  const complete = block.sets.every((item) => item.done);
  const each = block.sets[0];
  const list = mode === 'list';
  const beside = mode !== 'row';
  const words = (
    <View style={beside ? s.words : null}>
      <MoveName role={list ? 'bodyStrong' : 'meta'} style={lettering.strong} name={move.name} onEm={(em) => onName(move.name, em)} />
      <View style={s.amount}>
        {complete ? <Glyph name="check" size="inline" tone="good" /> : null}
        <Say role="meta" tone={now ? 'accent' : 'soft'} style={s.shrink}>{amount}</Say>
      </View>
      {beside && (running || finished) ? <View style={s.bars}><SetBars sets={block.sets} now={now} /></View> : null}
    </View>
  );
  return (
    <Animated.View pointerEvents="none" style={[s.slot, { width: slot.w, zIndex: gone ? 0 : 1 }, moving]}>
      <Target id={targets.block(block.id)}>
        <View accessible accessibilityLabel={`${move.name}, ${amount}${each ? `, ${each.reps} reps, ${loadWords(each.kg).toLowerCase()}` : ''}${now ? ', you are here' : ''}`} onLayout={(event) => onMeasure(block.id, event.nativeEvent.layout.height)}>
          <Turn face={`${move.id}|${amount}|${now ?? ''}|${mode}`}>
            {beside ? (
              <View style={s.beside}>{slot.art ? <PersonStill move={move.id} size={slot.art} /> : null}{words}</View>
            ) : (
              <View style={s.under}>
                <View style={{ height: slot.tall }}><Animated.View style={[s.art, { width: drawn, height: drawn, left: slot.left, bottom: slot.drop }, grown]}><PersonStill move={move.id} size={drawn} /></Animated.View></View>
                {/* The sets are the floor each figure stands on: one bar for each. */}
                <SetBars sets={block.sets} now={now} />
                {words}
              </View>
            )}
          </Turn>
        </View>
      </Target>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  slot: { position: 'absolute', left: 0, top: 0 },
  shrink: { flexShrink: 1 },
  words: { flex: 1, minWidth: 0 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: r.textGap },
  under: { gap: r.under },
  art: { position: 'absolute' },
  amount: { flexDirection: 'row', alignItems: 'center', gap: today.tight },
  bars: { marginTop: today.sets.top },
});
