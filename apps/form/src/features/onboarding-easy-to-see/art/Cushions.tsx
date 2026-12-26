// A soft stack: one cushion for every thing to go gently with. A new one drops on top and squashes; when one goes, the
// rest settle down onto each other. They get flatter together so the stack always fits, with a warm bottle beside it.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { G } from 'react-native-svg';
import { useLook } from '../look';
import { Hop } from '../parts';
import { stack as S } from './arttokens';
import { At, Cut, Mark, PenProvider } from './pen';
import { COVERS, PLAIN, pillow, Printed } from './pillow';
import { block } from './shapes';

type Place = Readonly<{ label: string; cover: number; id: string }>;

/** Keeps each cushion's cover while others come and go. `all` fixes which cover belongs to which label. */
function restack(before: readonly Place[], labels: readonly string[], all: readonly string[] = []): Place[] {
  const next = before.filter((one) => labels.includes(one.label));
  for (const label of labels) {
    if (next.some((one) => one.label === label)) continue;
    const cover = all.includes(label) ? all.indexOf(label) % COVERS.length : Math.max(0, COVERS.findIndex((_, i) => !next.some((one) => one.cover === i)));
    next.push({ label, cover, id: label });
  }
  return next.slice(0, COVERS.length);
}

function Cushion({ place, index, count, thick, width, height, from }: { place: Place | null; index: number; count: number; thick: number; width: number; height: number; from?: Point }) {
  const { c, still } = useLook();
  const unit = width / S.width;
  const boxHeight = height / unit;
  const lift = index * thick * (1 - S.overlap) * unit;
  // A cushion that was just tapped comes from where it lay; otherwise it drops from above.
  const [origin] = useState(still || !place ? undefined : from);
  const flies = !!origin;
  const x = useSharedValue(origin ? origin.x - S.middle * unit : 0);
  const grow = useSharedValue(flies ? S.small : 1);
  const y = useSharedValue(still || !place ? -lift : origin ? origin.y - height + (S.foot + thick / 2) * unit : -lift - S.drop * unit);
  const squash = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    const fresh = first.current && !!place;
    first.current = false;
    if (still) { y.value = -lift; x.value = 0; grow.value = 1; squash.value = 1; return; }
    if (fresh && flies) {
      x.value = withTiming(0, { duration: S.flyMs });
      grow.value = withTiming(1, { duration: S.flyMs });
      y.value = withSequence(withTiming(-lift - S.arc * unit, { duration: S.flyMs, easing: Easing.out(Easing.quad) }), withSpring(-lift, S.fall));
    } else {
      x.value = withTiming(0, { duration: S.flyMs });
      grow.value = 1;
      y.value = withSpring(-lift, S.fall);
    }
    squash.value = withDelay(fresh ? (flies ? S.flyMs + S.each * 3 : S.each * 5) : index * S.each, withSequence(withTiming(fresh ? S.squash : S.nudge, { duration: 90 }), withSpring(1, S.wobble)));
  }, [count, flies, grow, index, lift, place, squash, still, unit, x, y]);
  // Squash towards the cushion's own foot, not the middle of the box.
  const motion = useAnimatedStyle(() => ({ transform: [
    { translateX: x.value }, { translateY: y.value + (1 - squash.value) * (height / 2) }, { scaleY: squash.value * grow.value }, { scaleX: (1 + (1 - squash.value) * 0.32) * grow.value },
  ] }));
  const cover = place ? COVERS[place.cover] : PLAIN;
  const foot = boxHeight - S.foot;
  const w = S.side * (count > 1 ? S.slim[index] : 1);
  const cx = S.middle + (count > 1 ? S.shift[index] : 0);
  const { d, under } = pillow(w, thick, cx, foot);
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, motion]}>
      <Svg width={width} height={height} viewBox={`0 0 ${S.width} ${boxHeight}`}>
        <G transform={`rotate(${count > 1 ? S.lean[index] * Math.min(1, thick / 40) : 0} ${cx} ${foot - thick / 2})`}>
          <PenProvider unit={unit}>
            <Cut d={d} fill={c.art[cover.main]}>
              <Printed kind={cover.print} color={c.art[cover.pop]} top={foot - thick} foot={foot} cx={cx} w={w} />
              <Mark d={under} color={c.art[cover.deep]} />
              {cover.print === 'stripes' ? null : <Mark d={`M${cx - w * 0.38} ${foot - thick * 0.73} Q${cx - w * 0.33} ${foot - thick * 0.83} ${cx - w * 0.24} ${foot - thick * 0.86}`} color={c.art.cream} thick={Math.min(8, thick * 0.13)} />}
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

type Point = Readonly<{ x: number; y: number }>;

/** `all` lists every label there can be, so each keeps its own cover on every page. `from` says where a label's cushion lay
 *  before it was tapped, in points from this picture's top left. */
export function Cushions({ labels, width, height, all, from }: { labels: readonly string[]; width: number; height: number; all?: readonly string[]; from?: (label: string) => Point | undefined }) {
  const key = labels.join('|');
  const [places, setPlaces] = useState(() => ({ key, list: restack([], labels, all) }));
  let list = places.list;
  if (places.key !== key) {
    list = restack(places.list, labels, all);
    setPlaces({ key, list });
  }
  const count = list.length;
  const room = (height * S.width) / width - S.foot * 2.5;
  const thick = count === 0 ? Math.min(S.plain, room) : Math.min(S.tallest, room / (1 + (count - 1) * (1 - S.overlap)));
  return (
    <View style={{ width, height }} testID={`cushions-${count}`} pointerEvents="none">
      {count === 0
        ? <Cushion key="plain" place={null} index={0} count={0} thick={thick} width={width} height={height} />
        : list.map((place, index) => <Cushion key={place.id} place={place} index={index} count={count} thick={thick} width={width} height={height} from={from?.(place.label)} />)}
      <WarmBottle width={width} height={height} count={count} />
    </View>
  );
}
