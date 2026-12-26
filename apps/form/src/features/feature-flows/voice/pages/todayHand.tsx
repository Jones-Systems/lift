// Today's exercises as a hand of paper cards. They are dealt in, sit fanned on the tray, and close up when one
// leaves: the card folds down and tucks behind the others, then the rest spread into the room it left. Putting it
// back deals it in again. A narrow column lays them two by two; large text lays them one under another.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { PaperFigure } from '../../../shared/illustration';
import { fadeTiming, motionEasing, timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv } from '../../kit';
import { Target } from '../contract';
import { MOVES, targets, type Block } from '../model';
import { lettering, t } from '../tokens';
import { Turn } from '../turn';
import { today } from './today.tokens';
import { decor } from './todayParts';

const h = today.hand;
const m = today.motion;

type Slot = Readonly<{ x: number; y: number; w: number; h: number; tilt: number; covered: number }>;
type Mode = 'fan' | 'pairs' | 'list';

/** Where each card lies for this many cards. `tall` holds measured heights, so a card grows with its words in any typeface or size. */
function layOut(ids: readonly string[], width: number, mode: Mode, tall: Readonly<Record<string, number>>): readonly Slot[] {
  const count = ids.length;
  if (mode === 'list') {
    let y = 0;
    return ids.map((id, index) => {
      const height = tall[id] ?? h.height;
      const slot = { x: 0, y, w: width, h: height, tilt: index % 2 ? h.listTilt : -h.listTilt, covered: 0 };
      y += height + h.listGap;
      return slot;
    });
  }
  const tallest = ids.reduce<number>((most, id) => Math.max(most, tall[id] ?? 0), mode === 'pairs' ? h.pairHeight : h.height);
  if (mode === 'pairs') {
    const w = (width - h.pairGap) / 2;
    return ids.map((_id, index) => ({
      x: (index % 2) * (w + h.pairGap), y: Math.floor(index / 2) * (tallest + h.pairGap), w, h: tallest,
      tilt: (index % 2 ? 1 : -1) * h.pairTilt, covered: 0,
    }));
  }
  const open = count > 0 ? Math.min(h.pairMax, (width - (count - 1) * h.openGap) / count) : width;
  const w = Math.max(h.fanWidth, open);
  const step = count > 1 ? Math.min(w + h.openGap, (width - w) / (count - 1)) : 0;
  const start = (width - (w + step * (count - 1))) / 2;
  return ids.map((_id, index) => {
    const side = index - (count - 1) / 2;
    return { x: start + index * step, y: Math.abs(side) ** 2 * h.fanDrop, w, h: tallest, tilt: side * h.fanTilt, covered: index < count - 1 ? Math.max(0, w - step) : 0 };
  });
}

export function useHand(blocks: readonly Block[], width: number) {
  const { compact, large, fontScale } = useFlowEnv();
  const mode: Mode = large ? 'list' : compact || fontScale > h.fanMaxScale ? 'pairs' : 'fan';
  const [seen, setSeen] = useState(blocks);
  const [leaving, setLeaving] = useState<readonly Block[]>([]);
  const [tall, setTall] = useState<Readonly<Record<string, number>>>({});
  // A block that has just been taken out stays for one fold, so the change is seen and the coach's mark has somewhere to land.
  if (seen !== blocks) {
    const now = new Set(blocks.map((block) => block.id));
    setSeen(blocks);
    setLeaving([...leaving, ...seen].filter((block, index, all) => !now.has(block.id) && all.findIndex((other) => other.id === block.id) === index));
  }
  useEffect(() => {
    if (!leaving.length) return undefined;
    const id = setTimeout(() => setLeaving([]), m.tuck);
    return () => clearTimeout(id);
  }, [leaving]);
  const measure = useCallback((id: string, height: number) => setTall((now) => (Math.abs((now[id] ?? 0) - height) < 1 ? now : { ...now, [id]: height })), []);
  const slots = layOut(blocks.map((block) => block.id), width, mode, tall);
  const height = slots.reduce((most, slot) => Math.max(most, slot.y + slot.h), 0);
  return { mode, slots, leaving, measure, height };
}

export function Hand({ blocks, hand, current, finished }: { blocks: readonly Block[]; hand: ReturnType<typeof useHand>; current: string | null; finished: boolean }) {
  const { mode, slots, leaving, measure, height } = hand;
  const cards = [...blocks.map((block, index) => ({ block, index, slot: slots[index] })), ...leaving.map((block) => ({ block, index: -1, slot: null }))];
  return (
    <View style={{ height }}>
      {cards.map(({ block, index, slot }) => (
        <HandCard key={block.id} block={block} index={index} slot={slot} mode={mode} current={current === block.id} finished={finished} onMeasure={measure} />
      ))}
    </View>
  );
}

const ORDER = ['squat', 'push', 'hinge', 'chair'];

function HandCard({ block, index, slot: given, mode, current, finished, onMeasure }: {
  block: Block; index: number; slot: Slot | null; mode: Mode; current: boolean; finished: boolean; onMeasure: (id: string, height: number) => void;
}) {
  const reduce = useReduceMotion();
  const last = useRef<Slot | null>(given);
  if (given) last.current = given;
  const slot = given ?? last.current ?? layOut([block.id], 0, mode, {})[0];
  const gone = !given;
  const x = useSharedValue(slot.x);
  const y = useSharedValue(slot.y);
  const w = useSharedValue(slot.w);
  const tilt = useSharedValue(slot.tilt);
  const dealt = useSharedValue(1);
  const out = useSharedValue(0);
  const lift = useSharedValue(current ? 1 : 0);
  const ready = useRef(false);
  /** Holds the small figure at the deepest point of the movement, where one exercise looks different from another. */
  const pose = useSharedValue<number>(h.pose);
  useLayoutEffect(() => {
    if (reduce) return;
    dealt.value = 0;
    dealt.value = withDelay(Math.max(0, index) * m.deal, withSpring(1, m.spring));
    // Dealt once, when the card joins the hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    const first = !ready.current;
    ready.current = true;
    if (first || reduce) { x.value = slot.x; y.value = slot.y; w.value = slot.w; tilt.value = slot.tilt; return; }
    // The card that is leaving gets a head start, so it is seen folding before the others close up.
    // Changing rows is a longer trip, so it settles without swinging past the edge.
    const travel = mode === 'fan' ? m.spring : m.soft;
    x.value = withDelay(m.head, withSpring(slot.x, travel));
    y.value = withDelay(m.head, withSpring(slot.y, travel));
    w.value = withDelay(m.head, withSpring(slot.w, m.soft));
    tilt.value = withDelay(m.head, withSpring(slot.tilt, m.spring));
  }, [slot.x, slot.y, slot.w, slot.tilt, mode, reduce, x, y, w, tilt]);
  useEffect(() => { out.value = gone ? withTiming(1, reduce ? fadeTiming(true) : timingConfig(m.tuck, false, motionEasing.inOut)) : withTiming(0, fadeTiming(reduce)); }, [gone, reduce, out]);
  useEffect(() => { lift.value = reduce ? (current ? 1 : 0) : withSpring(current ? 1 : 0, m.hop); }, [current, reduce, lift]);
  const moving = useAnimatedStyle(() => ({
    width: w.value,
    opacity: reduce ? 1 - out.value : Math.min(1, (1 - out.value) * 4),
    transformOrigin: 'bottom',
    transform: [
      { translateX: x.value },
      { translateY: y.value - lift.value * h.raise + (1 - dealt.value) * m.dealFrom + (reduce ? 0 : out.value * m.tuckDrop) },
      { perspective: 700 },
      { rotate: `${tilt.value + (1 - dealt.value) * m.dealTilt + (reduce ? 0 : out.value * m.tuckTilt)}deg` },
      { rotateX: `${reduce ? 0 : out.value * m.tuckTurn}deg` },
    ],
  }));
  /** The figure grows into the room a wider card gives it. */
  const grown = useAnimatedStyle(() => ({ transformOrigin: 'bottom', transform: [{ scale: mode === 'fan' ? 1 + Math.max(0, w.value - h.fanWidth) / h.fanWidth * h.grow : 1 }] }));
  const move = MOVES[block.move];
  const total = block.sets.length;
  const done = block.sets.filter((item) => item.done).length;
  const complete = finished ? done > 0 : done === total;
  const partial = done > 0 && done < total;
  const progress = partial ? `${done} of ${total}` : `${total} sets`;
  const list = mode === 'list';
  const disc = h.discs[Math.max(0, ORDER.indexOf(block.id)) % h.discs.length];
  const name = <T role="meta" style={[lettering.strong, s.name]}>{move.name}</T>;
  const amount = <T role="meta" tone="secondary" style={list ? null : s.centred}>{progress}</T>;
  return (
    <Animated.View style={[s.slot, { zIndex: gone ? 0 : index + 1 }, moving]} pointerEvents="none">
      <Target id={targets.block(block.id)} radius={h.radius}>
        <Turn face={`${block.move}|${progress}`}>
          <View accessible accessibilityLabel={`${move.name}, ${progress}${partial ? ' sets done' : complete ? ' done' : ''}`} style={[s.card, list ? null : { minHeight: slot.h, paddingRight: h.padX + slot.covered }, current && s.cardNow]}>
            <View style={list ? s.row : s.column} onLayout={(event) => onMeasure(block.id, event.nativeEvent.layout.height + (h.padTop + h.ring) * 2)}>
              <Animated.View style={[s.art, grown]}>
                <View style={[s.disc, { backgroundColor: disc }]} />
                <PaperFigure movement={move.movement} state="demo" progress={pose} size={list ? h.listFigure : h.figure} />
              </Animated.View>
              {list ? <View style={s.words}><T role="bodyStrong">{move.name}</T>{amount}</View> : <>{name}{amount}</>}
            </View>
          </View>
        </Turn>
        {complete ? <View style={[s.tick, { right: h.tickInset + slot.covered }]} {...decor}><Icon name="check" size="inline" color={today.week.doneInk} /></View> : null}
      </Target>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  slot: { position: 'absolute', left: 0, top: 0 },
  card: {
    borderRadius: h.radius, borderCurve: 'continuous', backgroundColor: h.fill, boxShadow: h.shadow, justifyContent: 'center', paddingVertical: h.padTop,
    paddingHorizontal: h.padX, borderWidth: h.ring, borderColor: h.fill,
  },
  cardNow: { borderColor: today.week.now },
  column: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, padding: h.listPad },
  art: { alignItems: 'center', justifyContent: 'center' },
  disc: { position: 'absolute', width: h.disc, height: h.disc, borderRadius: h.disc },
  words: { flex: 1, minWidth: 0 },
  name: { textAlign: 'center' },
  centred: { textAlign: 'center' },
  tick: {
    position: 'absolute', top: h.tickInset, width: h.tick, height: h.tick, borderRadius: h.tick, alignItems: 'center', justifyContent: 'center',
    backgroundColor: today.week.done,
  },
});
