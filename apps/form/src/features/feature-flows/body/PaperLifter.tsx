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
  skin: t.color.art.skin, shirt: body.figure.shirt, trousers: t.color.art.trousers, shoe: t.color.art.shoe,
};
const CUT_EDGE = 1.6;

type Detail = { d: string; fill?: string; stroke?: string; width?: number; opacity?: number };
const seam = (d: string): Detail => ({ d, stroke: body.figure.seam, width: body.figure.seamWidth, opacity: body.figure.seamOpacity });
/** Drawn on top of a card, in the card's own rest position, so every detail folds with its card. */
const DETAILS: Readonly<Record<string, readonly Detail[]>> = {
  head: [
    { d: 'M11.6 -75 C8.5 -76.8 5 -76.4 3.4 -73.8 C2.6 -71.6 1.6 -70 -0.6 -69.8 C-2.4 -69.6 -2.8 -66.8 -2.6 -64.6 C-3.4 -62 -4 -60 -5.6 -59.4 C-14.6 -61.6 -13.6 -82.4 0.5 -82 C7.4 -81.8 11.2 -79 11.6 -75 Z', fill: body.figure.hair },
    { d: 'M-1.6 -69.4 C0.8 -70 1.9 -68 1.2 -66.2 C0.6 -64.8 -1 -64.6 -1.6 -65.8 C-2 -67 -2 -68.4 -1.6 -69.4 Z', fill: body.figure.ear },
  ],
  torso: [seam('M-4.6 -58.6 C-2 -55.6 3 -55.4 6.6 -58.2')],
  upperArmNear: [seam('M-5.2 -19.8 L5.5 -19.8')],
  thighNear: [seam('M1.5 4 L1 38')],
  shinNear: [seam('M-0.5 48 L-0.5 78')],
};

/** One card with its tailoring. Limbs on the far side sit in a little shade, so near and far never read as one. */
export function PaperCard({ index, tone }: { index: number; tone?: Partial<Record<PaperTone, string>> }) {
  const card = RIG_PARTS[index];
  return (
    <>
      <Path d={card.path} fill={tone?.[card.tone] ?? TONE[card.tone]} />
      {card.side === 'far' ? <Path d={card.path} fill={body.figure.far} opacity={body.figure.farOpacity} /> : null}
      <Path d={card.path} fill="none" stroke={t.color.surface} strokeWidth={CUT_EDGE} strokeLinejoin="round" />
      {DETAILS[card.id]?.map((detail) => (
        <Path key={detail.d} d={detail.d} fill={detail.fill ?? 'none'} stroke={detail.stroke} strokeWidth={detail.width} opacity={detail.opacity} strokeLinecap="round" />
      ))}
    </>
  );
}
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
            {ghost ? <Path d={card.path} fill={ghost} stroke={ghost} strokeWidth={CUT_EDGE} strokeLinejoin="round" /> : <PaperCard index={index} />}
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
