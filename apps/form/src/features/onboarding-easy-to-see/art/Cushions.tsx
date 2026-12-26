// A soft stack: one cushion for every thing to go gently with. A new one drops on top and squashes; when one goes, the
// rest settle down onto each other. They get flatter together so the stack always fits, with a warm bottle beside it.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { G } from 'react-native-svg';
import { useLook } from '../look';
import { Hop } from '../parts';
import type { ArtPalette } from '../tokens';
import { stack as S } from './arttokens';
import { At, Cut, Mark, PenProvider } from './pen';
import { block } from './shapes';

type Print = 'plain' | 'stripes' | 'dots' | 'band';
type Cover = Readonly<{ main: keyof ArtPalette; deep: keyof ArtPalette; pop: keyof ArtPalette; print: Print }>;
/** In the order they are handed out, so neighbours in the stack are easy to tell apart. */
const COVERS: readonly Cover[] = [
  { main: 'plum', deep: 'plumDeep', pop: 'cream', print: 'dots' },
  { main: 'sun', deep: 'sunDeep', pop: 'tomato', print: 'stripes' },
  { main: 'leaf', deep: 'leafDeep', pop: 'cream', print: 'band' },
  { main: 'tomato', deep: 'tomatoDeep', pop: 'cream', print: 'stripes' },
  { main: 'skyDeep', deep: 'plumDeep', pop: 'sun', print: 'dots' },
  { main: 'sunDeep', deep: 'tomatoDeep', pop: 'cream', print: 'band' },
  { main: 'sky', deep: 'skyDeep', pop: 'cream', print: 'stripes' },
  { main: 'tomatoDeep', deep: 'woodDeep', pop: 'sun', print: 'dots' },
  { main: 'leafDeep', deep: 'plumDeep', pop: 'cream', print: 'stripes' },
];
const PLAIN: Cover = { main: 'plum', deep: 'plumDeep', pop: 'cream', print: 'plain' };

type Place = Readonly<{ label: string; cover: number; id: string }>;

/** Keeps each cushion's cover while others come and go. */
function restack(before: readonly Place[], labels: readonly string[]): Place[] {
  const next = before.filter((one) => labels.includes(one.label));
  for (const label of labels) {
    if (next.some((one) => one.label === label)) continue;
    const cover = Math.max(0, COVERS.findIndex((_, i) => !next.some((one) => one.cover === i)));
    // The first answer turns the plain cushion into its own.
    next.push({ label, cover, id: before.length === 0 && next.length === 0 ? 'plain' : label });
  }
  return next.slice(0, COVERS.length);
}

/** A cushion lying down, seen from the side: four pinched corners round a fat middle. */
function side(w: number, h: number, cx: number, foot: number): { d: string; under: string } {
  const l = cx - w / 2, r = cx + w / 2, top = foot - h, mid = foot - h / 2;
  const up = top + h * 0.15, down = foot - h * 0.15, nip = Math.min(15, h * 0.17), poke = Math.min(12, h * 0.2);
  return {
    d: `M${l} ${up} C${l + w * 0.2} ${top - h * 0.05} ${r - w * 0.2} ${top - h * 0.05} ${r} ${up} Q${r + poke} ${up - h * 0.05} ${r + poke * 0.6} ${up + nip} Q${r - poke * 0.5} ${mid} ${r + poke * 0.6} ${down - nip} Q${r + poke} ${down + h * 0.05} ${r} ${down} C${r - w * 0.2} ${foot + h * 0.05} ${l + w * 0.2} ${foot + h * 0.05} ${l} ${down} Q${l - poke} ${down + h * 0.05} ${l - poke * 0.6} ${down - nip} Q${l + poke * 0.5} ${mid} ${l - poke * 0.6} ${up + nip} Q${l - poke} ${up - h * 0.05} ${l} ${up} Z`,
    under: `M${l - 14} ${foot - h * 0.34} Q${cx} ${foot - h * 0.12} ${r + 14} ${foot - h * 0.46} V${foot + 9} H${l - 14} Z`,
  };
}

function Printed({ kind, color, top, foot, cx, w }: { kind: Print; color: string; top: number; foot: number; cx: number; w: number }) {
  const h = foot - top, mid = foot - h / 2;
  const at = [-0.32, -0.16, 0, 0.16, 0.32].map((f) => cx + w * f);
  if (kind === 'stripes') return <Mark d={at.map((x) => `M${x - 5} ${top - 6} Q${x + (x - cx) * 0.16 - 5} ${mid} ${x - 5} ${foot + 6}`).join(' ')} color={color} thick={9} />;
  if (kind === 'band') return <Mark d={[-1, 1].map((f) => `M${cx + f * 24} ${top - 6} Q${cx + f * 31} ${mid} ${cx + f * 24} ${foot + 6}`).join(' ')} color={color} thick={15} />;
  if (kind === 'dots') return <Mark d={at.map((x, i) => `M${x} ${mid + (i % 2 ? -h * 0.24 : h * 0.06)} v0.1`).join(' ')} color={color} thick={Math.max(9, h * 0.2)} />;
  return null;
}

function Cushion({ place, index, count, thick, width, height }: { place: Place | null; index: number; count: number; thick: number; width: number; height: number }) {
  const { c, still } = useLook();
  const unit = width / S.width;
  const boxHeight = height / unit;
  const lift = index * thick * (1 - S.overlap) * unit;
  const [opened] = useState(count);
  const y = useSharedValue(still || !place ? -lift : -lift - S.drop * unit);
  const squash = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    const fresh = first.current && opened > 0;
    first.current = false;
    if (still) { y.value = -lift; squash.value = 1; return; }
    y.value = withSpring(-lift, S.fall);
    squash.value = withDelay(fresh ? S.each * 5 : index * S.each, withSequence(withTiming(fresh ? S.squash : S.nudge, { duration: 90 }), withSpring(1, S.wobble)));
  }, [count, index, lift, opened, squash, still, y]);
  // Squash towards the cushion's own foot, not the middle of the box.
  const motion = useAnimatedStyle(() => ({ transform: [
    { translateY: y.value + (1 - squash.value) * (height / 2) }, { scaleY: squash.value }, { scaleX: 1 + (1 - squash.value) * 0.32 },
  ] }));
  const cover = place ? COVERS[place.cover] : PLAIN;
  const foot = boxHeight - S.foot;
  const w = S.side * (count > 1 ? S.slim[index] : 1);
  const cx = S.middle + (count > 1 ? S.shift[index] : 0);
  const { d, under } = side(w, thick, cx, foot);
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, motion]}>
      <Svg width={width} height={height} viewBox={`0 0 ${S.width} ${boxHeight}`}>
        <G transform={`rotate(${count > 1 ? S.lean[index] * Math.min(1, thick / 40) : 0} ${cx} ${foot - thick / 2})`}>
          <PenProvider unit={unit}>
            <Cut d={d} fill={c.art[cover.main]}>
              <Printed kind={cover.print} color={c.art[cover.pop]} top={foot - thick} foot={foot} cx={cx} w={w} />
              <Mark d={under} color={c.art[cover.deep]} />
              <Mark d={`M${cx - w * 0.38} ${foot - thick * 0.73} Q${cx - w * 0.33} ${foot - thick * 0.83} ${cx - w * 0.24} ${foot - thick * 0.86}`} color={c.art.cream} thick={Math.min(8, thick * 0.13)} />
            </Cut>
          </PenProvider>
        </G>
      </Svg>
    </Reanimated.View>
  );
}

/** A hot-water bottle in a knitted cover, leaning on the stack: a sore spot, looked after. */
function WarmBottle({ width, height, count }: { width: number; height: number; count: number }) {
  const { c } = useLook();
  const { art } = c;
  const unit = width / S.width, boxHeight = height / unit;
  const s = (boxHeight * S.bottle.share) / 110;
  return (
    <Hop on={count} lift={S.hop} style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} viewBox={`0 0 ${S.width} ${boxHeight}`}>
        <PenProvider unit={unit}>
          <At x={S.bottle.x} y={boxHeight - S.foot} s={s} turn={S.bottle.tilt}>
            <Cut d={block(-9, -112, 18, 16, 5)} fill={art.skyDeep} />
            <Cut d="M-20 -103 Q0 -108 20 -103 Q24 -97 17 -92 Q11 -86 14 -80 Q32 -76 34 -58 L36 -14 Q36 0 22 0 H-22 Q-36 0 -36 -14 L-34 -58 Q-32 -76 -14 -80 Q-11 -86 -17 -92 Q-24 -97 -20 -103 Z" fill={art.tomato}>
              <Mark d="M20 -120 H50 V10 H12 Q26 -40 20 -120 Z" color={art.tomatoDeep} />
              <Mark d="M-30 -84 Q0 -78 30 -84" color={art.cream} thick={8} />
            </Cut>
            <Mark d="M0 -14 C-30 -34 -24 -56 -11 -56 C-4 -56 0 -50 0 -46 C0 -50 4 -56 11 -56 C24 -56 30 -34 0 -14 Z" color={art.cream} />
          </At>
        </PenProvider>
      </Svg>
    </Hop>
  );
}

export function Cushions({ labels, width, height }: { labels: readonly string[]; width: number; height: number }) {
  const from = labels.join('|');
  const [places, setPlaces] = useState(() => ({ from, list: restack([], labels) }));
  let list = places.list;
  if (places.from !== from) {
    list = restack(places.list, labels);
    setPlaces({ from, list });
  }
  const count = list.length;
  const room = (height * S.width) / width - S.foot * 2.5;
  const thick = count === 0 ? Math.min(S.plain, room) : Math.min(S.tallest, room / (1 + (count - 1) * (1 - S.overlap)));
  return (
    <View style={{ width, height }} testID={`cushions-${count}`} pointerEvents="none">
      {count === 0
        ? <Cushion key="plain" place={null} index={0} count={0} thick={thick} width={width} height={height} />
        : list.map((place, index) => <Cushion key={place.id} place={place} index={index} count={count} thick={thick} width={width} height={height} />)}
      <WarmBottle width={width} height={height} count={count} />
    </View>
  );
}
