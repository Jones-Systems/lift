// The paper figure drawn from a solved pose inside someone else's <Svg>, so a scene can put its own lines behind and
// in front of it. Same cards and solver as the shared renderer; the only addition is `useFold`, which moves between two
// solved poses by turning every card on its own pivot. The figure is a flat side view: it can fold, it cannot be turned.
import { useEffect, useRef, useState } from 'react';
import { G, Path } from 'react-native-svg';
import { RIG_PAINT_ORDER, RIG_PARTS, type PaperTone } from '../../shared/figure/rig';
import { useReduceMotion } from '../../shared/motionProvider';
import { t } from '../tokens';
import { body } from './tokens';

const TONE: Record<PaperTone, string> = {
  skin: t.color.art.skin, shirt: t.color.art.shirt, trousers: t.color.art.trousers, shoe: t.color.art.shoe,
};
const CUT_EDGE = 1.6;
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * `solved` is [pivotX, pivotY, rotation] per card (see `solveRig`). `ghost` draws a single-colour paper outline, for a
 * rep shown behind another one.
 */
export function PaperLifter({ solved, ghost, opacity }: { solved: readonly number[]; ghost?: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      {RIG_PAINT_ORDER.map((index) => {
        const card = RIG_PARTS[index];
        const [px, py] = card.pivot;
        return (
          <G key={card.id} transform={`translate(${round(solved[index * 3] - px)} ${round(solved[index * 3 + 1] - py)}) rotate(${round(solved[index * 3 + 2])} ${px} ${py})`}>
            <Path d={card.path} fill={ghost ?? TONE[card.tone]} stroke={ghost ? ghost : t.color.surface} strokeWidth={CUT_EDGE} strokeLinejoin="round" />
          </G>
        );
      })}
    </G>
  );
}

/** Between two solved poses: pivots travel and cards turn together, so the figure folds and never fades. */
export function mixSolved(from: readonly number[], to: readonly number[], amount: number): number[] {
  return to.map((value, index) => from[index] + (value - from[index]) * amount);
}

const ease = (u: number) => 1 - (1 - u) ** 3;

/**
 * Follows `solved`, but when `foldKey` changes it folds from the pose on screen to the new one. Between key changes it
 * passes the pose straight through, so a scrub or a replay is never smoothed or delayed. Reduce Motion: always straight.
 */
export function useFold(solved: readonly number[], foldKey: string | number, durationMs: number = body.motion.foldMs): readonly number[] {
  const reduce = useReduceMotion();
  const shown = useRef(solved);
  const target = useRef(solved);
  target.current = solved;
  const lastKey = useRef(foldKey);
  const from = useRef<readonly number[] | null>(null);
  const [amount, setAmount] = useState(1);
  const keyChanged = lastKey.current !== foldKey;
  if (keyChanged) from.current = reduce ? null : shown.current;
  useEffect(() => {
    if (lastKey.current === foldKey) return undefined;
    lastKey.current = foldKey;
    if (!from.current) return undefined;
    let startedAt: number | null = null;
    setAmount(0);
    let frame = requestAnimationFrame(function tick(now: number) {
      startedAt ??= now;
      const u = Math.min(1, (now - startedAt) / durationMs);
      setAmount(ease(u));
      if (u < 1) frame = requestAnimationFrame(tick);
      else from.current = null;
    });
    return () => { cancelAnimationFrame(frame); from.current = null; };
  }, [foldKey, durationMs]);
  const pose = from.current ? mixSolved(from.current, solved, keyChanged ? 0 : amount) : solved;
  shown.current = pose;
  return pose;
}
