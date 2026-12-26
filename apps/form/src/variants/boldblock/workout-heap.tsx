// The heap: one block for every logged set, in that exercise's shape and colour. It is the workout, made visible.
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { cubicBezier } from 'react-native-reanimated';
import type { Logged } from '../session/model';
import { useStage } from '../session/stage';
import { Drop } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M } from './tokens';
import { LEAN, W } from './workout.tokens';

export type HeapPlan = { base: number; rows: number; size: number; width: number; height: number; spots: { x: number; y: number }[] };
/** How much a block sinks between the two it rests on, as part of its size. */
const NEST = 0.12;

/** A pile with `base` blocks at the foot and one fewer on each row above. Places depend on the total, so nothing shuffles as it grows. */
export function heapPlan(total: number, room: { width: number; height: number; size: number }): HeapPlan {
  const count = Math.max(1, total);
  let base = 1;
  while ((base * (base + 1)) / 2 < count) base += 1;
  let left = count;
  let rows = 0;
  while (left > 0) { left -= base - rows; rows += 1; }
  const size = Math.min(room.size, room.width / base, room.height / (1 + (rows - 1) * (1 - NEST)));
  const height = size * (1 + (rows - 1) * (1 - NEST));
  const spots: HeapPlan['spots'] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let at = 0; at < base - row && spots.length < count; at += 1) spots.push({ x: (at + row / 2) * size, y: height - size - row * size * (1 - NEST) });
  }
  return { base, rows, size, width: base * size, height, spots };
}

const land = cubicBezier(...M.overshoot);
/** A small jump when something heavy lands nearby, or when someone gives it a poke. */
export function Hop({ children, delay = 0, by = W.rest.thud, times = 1, when }: { children: ReactNode; delay?: number; by?: number; times?: number; when: boolean }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View style={[{ transformOrigin: 'bottom' }, !reduceMotion && when && {
      animationName: { '0%': { transform: [{ translateY: 0 }, { scaleY: 0.86 }] }, '40%': { transform: [{ translateY: -by }, { scaleY: 1.05 }] }, '100%': { transform: [{ translateY: 0 }, { scaleY: 1 }] } },
      animationDuration: W.rest.thudMs, animationDelay: delay, animationTimingFunction: land, animationIterationCount: times,
    }]}>{children}</Reanimated.View>
  );
}

/** A darker patch of ground under the pile, so it sits on something. */
export function Mat() {
  const T = W.mat;
  return <View pointerEvents="none" style={{ position: 'absolute', left: -T.out, right: -T.out, bottom: -T.drop, height: T.height, borderRadius: T.height, backgroundColor: C.dune }} />;
}

/** Blocks can be poked, just because. It changes nothing, so it is left out of the reading order. */
function Poke({ children }: { children: ReactNode }) {
  const [pokes, setPokes] = useState(0);
  return (
    <Pressable accessible={false} focusable={false} tabIndex={-1} onPress={() => setPokes((count) => count + 1)}>
      <Hop key={pokes} when={pokes > 0}>{children}</Hop>
    </Pressable>
  );
}

/** The logged blocks. `fresh` is the one landing now; the others jump a little when it hits. */
export function Heap({ logged, plan, fresh = false, from = W.rest.fall }: { logged: readonly Logged[]; plan: HeapPlan; fresh?: boolean; from?: number }) {
  const newest = logged.length - 1;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: plan.width, height: plan.height }}>
      <Mat />
      {logged.map((set, index) => {
        const spot = plan.spots[index];
        if (!spot) return null;
        const block = blockFor(set.move);
        const lean = LEAN[index % LEAN.length];
        const shape = <View style={{ transform: [{ rotate: `${lean}deg` }] }}><Shape name={block.shape} size={plan.size} fill={block.fill} /></View>;
        const distance = Math.abs(spot.x - (plan.spots[newest]?.x ?? 0)) / plan.size;
        return (
          <View key={`${set.move}:${set.set}`} style={{ position: 'absolute', left: spot.x, top: spot.y }}>
            {fresh && index === newest ? <Drop from={from} tilt={lean * 5}><Poke>{shape}</Poke></Drop>
              : <Hop when={fresh} delay={W.rest.thudAt + distance * 35} by={W.rest.thud / (1.6 + distance)}><Poke>{shape}</Poke></Hop>}
          </View>
        );
      })}
    </View>
  );
}
