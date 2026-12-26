// The moment between Send and “On its way”: the letter slips into its envelope, the ladybug settles on the envelope's edge, and the two
// cross to the studio as one piece. It starts exactly where the letter and the ladybug were on the step before, so nothing seems to
// change hands, and it ends exactly where the scene's own envelope takes over.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { motionEasing, timingConfig } from '../../shared/motion';
import type { BugPlace } from '../friendly/BugFlight';
import { Ladybug, LADYBUG_RATIO } from '../friendly/Ladybug';
import { friendly } from '../friendly/tokens';
import { LetterStill } from './CheckStep';
import type { Rect } from './MiniScreen';
import type { NoteDraft } from './noteModel';
import { journey, sendOff } from './outcome-tokens';
import { report } from './report-tokens';

const l = report.letter;
const K = journey.courier;
const { ms } = sendOff;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };

/** How things stood when Send was pressed, in points from the page's corner. */
export type Departure = Readonly<{
  letter: Rect;
  bug: BugPlace;
  /** Height of the hill the button stood on. */
  hill: number;
}>;
/** Where the envelope lands (the middle of its foot, and its width), and the lowest it can be seen before that. */
export type Landing = Readonly<{ x: number; y: number; w: number; foot: number }>;

/** The envelope's way over: the box of the open one, the closed one inside it, and the curve its middle takes. */
function wayOver(letter: Rect, to: Landing) {
  const w = letter.w + 2 * l.wing;
  const whole = letter.h + l.flap + l.pocket;
  const closed = Math.min(whole, w * K.ratio);
  const hinge = Math.max(0, Math.min(whole - closed, Math.max(l.flap + sendOff.reach, to.foot - (letter.y - l.flap) - closed)));
  const h = hinge + closed;
  const start = { x: letter.x + letter.w / 2, y: letter.y - l.flap + hinge + closed / 2 };
  const end = { x: to.x, y: to.y - (to.w * K.ratio) / 2 };
  const bend = { x: start.x + (end.x - start.x) * 0.45, y: Math.min(start.y, end.y) - sendOff.arc };
  return { w, h, mouth: whole - l.pocket - l.pocketUp, closed, hinge, start, end, bend, small: Math.log(to.w / w) };
}
const along = (a: number, b: number, c: number, u: number) => { 'worklet'; const q = 1 - u; return q * q * a + 2 * q * u * b + u * u * c; };

/** Both pieces keep the same clock, so they stay together. */
function useCrossing() {
  const go = useSharedValue(0);
  useEffect(() => {
    go.value = withDelay(ms.goAt, withTiming(1, timingConfig(ms.go, false, Easing.bezier(0.45, 0, 0.3, 1))));
    return () => cancelAnimation(go);
  }, [go]);
  return go;
}

/** The open envelope with its letter, which closes, shrinks and lands at `to`. */
export function Parcel({ letter, to, draft }: { letter: Rect; to: Landing; draft: NoteDraft }) {
  const go = useCrossing();
  const tuck = useSharedValue(0);
  const close = useSharedValue(0);
  useEffect(() => {
    tuck.value = withTiming(1, timingConfig(ms.tuck, false, Easing.bezier(0.3, 0, 0.3, 1)));
    close.value = withDelay(ms.closeAt, withTiming(1, timingConfig(ms.close, false, motionEasing.inOut)));
    return () => { for (const value of [tuck, close]) cancelAnimation(value); };
  }, [close, tuck]);

  // The open envelope as the step before drew it, and the closed one it becomes, which sits at the foot of the same box.
  const { w, h, mouth, closed, hinge, start, end, bend, small } = wayOver(letter, to);
  const peak = l.flap + sendOff.shoulder;
  const flap = closed * sendOff.flap;
  const mid = w / 2;
  const r = l.corner;
  // The open flap may stand up past the top of that box.
  const room = Math.max(0, peak - hinge);

  const travel = useAnimatedStyle(() => {
    const u = go.value;
    return {
      transform: [
        { translateX: along(start.x, bend.x, end.x, u) - start.x },
        { translateY: along(start.y, bend.y, end.y, u) - start.y },
        // Shrinks about the middle of the closed envelope.
        { translateY: hinge / 2 }, { scale: Math.exp(small * u) }, { translateY: -hinge / 2 },
      ],
    };
  });
  const back = useAnimatedStyle(() => ({ transform: [{ translateY: tuck.value * (hinge - peak) }] }));
  const open = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0, 1 - close.value * 2) }] }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: tuck.value * (hinge + sendOff.sink - l.flap) }] }));
  const front = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - tuck.value) * (mouth - hinge) }] }));
  const shut = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0, close.value * 2 - 1) }] }));
  const lift = useAnimatedStyle(() => ({ opacity: tuck.value }));

  const shoulders = `M0 ${peak} C2 ${l.flap + 38} 8 ${l.flap + 31} 16 ${l.flap + 25} L${mid - 26} 7 C${mid - 10} -2 ${mid + 8} -2 ${mid + 24} 7 L${w - 15} ${l.flap + 26} C${w - 6} ${l.flap + 32} ${w} ${l.flap + 40} ${w} ${l.flap + 48} V${peak + 2} H0 Z`;
  const pocket = `M0 0 C${mid * 0.36} ${l.dip * 0.7} ${mid * 0.7} ${l.dip} ${mid * 0.98} ${l.dip} S${mid * 1.66} ${l.dip * 0.66} ${w} 2 V${closed - r - 2} Q${w} ${closed - 1} ${w - r} ${closed} H${r + 3} Q1 ${closed} 0 ${closed - r} Z`;
  const cover = `M1 0 H${w - 1} C${w - 2} 8 ${w - 8} 16 ${w - 18} 23 L${mid + 30} ${flap - 12} C${mid + 12} ${flap} ${mid - 12} ${flap} ${mid - 30} ${flap - 12} L18 23 C8 16 2 8 1 0 Z`;
  const seal = w * sendOff.seal;
  return (
    <Reanimated.View {...hidden} style={[s.parcel, { left: letter.x - l.wing, top: letter.y - l.flap, width: w, height: h }, travel]}>
      <Reanimated.View style={[s.lift, { top: hinge, height: closed }, lift]} />
      <View style={[s.box, { top: -room }]}><View style={[s.inside, { top: room, height: h }]}>
        <Reanimated.View style={[s.layer, back]}>
          <Reanimated.View style={[s.peak, { height: peak + 2 }, open]}>
            <Svg width={w} height={peak + 2}><Path d={shoulders} fill={report.color.envelopeInside} /></Svg>
          </Reanimated.View>
          <View style={[s.lining, { top: peak }]} />
        </Reanimated.View>
        <Reanimated.View style={[s.sheet, { width: letter.w, height: letter.h }, sheet]}><LetterStill draft={draft} /></Reanimated.View>
        <Reanimated.View style={[s.front, { top: hinge, height: closed }, front]}>
          <Svg width={w} height={closed}><Path d={pocket} fill={report.color.envelope} stroke={friendly.color.cut} strokeWidth={1.5} strokeLinejoin="round" /></Svg>
        </Reanimated.View>
        <Reanimated.View style={[s.cover, { top: hinge, height: flap }, shut]}>
          <Svg width={w} height={flap}>
            <Path d={cover} fill={sendOff.cover} stroke={friendly.color.cut} strokeWidth={2} strokeLinejoin="round" />
            <Circle cx={mid} cy={flap - seal * 1.2} r={seal} fill={friendly.color.coral} />
          </Svg>
        </Reanimated.View>
      </View></View>
    </Reanimated.View>
  );
}

/** The ladybug on the same crossing: up from where it was, down onto the envelope's edge as that closes, and along with it from there. */
export function Rider({ letter, bug, to }: { letter: Rect; bug: BugPlace; to: Landing }) {
  const go = useCrossing();
  const aboard = useSharedValue(0);
  const [facing, setFacing] = useState(bug.facing ?? 'right');
  useEffect(() => {
    setFacing('right');
    aboard.value = withTiming(1, timingConfig(ms.settle, false, Easing.bezier(0.3, 0, 0.35, 1)));
    return () => cancelAnimation(aboard);
  }, [aboard]);
  const { w, closed, start, end, bend, small } = wayOver(letter, to);
  const last = to.w * K.bug;
  const high = bug.size * LADYBUG_RATIO;
  const ride = useAnimatedStyle(() => {
    const u = go.value;
    const on = aboard.value;
    const scale = Math.exp(small * u);
    const edge = { x: along(start.x, bend.x, end.x, u) + w * scale * K.bugX, y: along(start.y, bend.y, end.y, u) - (closed / 2 - w * K.sink * u) * scale };
    const x = bug.x + (edge.x - bug.x) * on;
    const y = bug.y + (edge.y - bug.y) * on - Math.sin(Math.PI * on) * bug.size * 0.5;
    const size = 1 + (last / bug.size - 1) * u;
    // Sized from its feet, which stand on the envelope.
    return { transform: [{ translateX: x - bug.size / 2 }, { translateY: y - high + (high * (1 - size)) / 2 }, { scale: size }] };
  });
  return (
    <Reanimated.View {...hidden} style={[s.rider, { width: bug.size, height: high }, ride]}><Ladybug size={bug.size} mood="fly" facing={facing} /></Reanimated.View>
  );
}

const s = StyleSheet.create({
  parcel: { position: 'absolute', pointerEvents: 'none' },
  rider: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  /** Only what is inside the envelope's outline shows, so the letter never pokes out below it. */
  box: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderBottomLeftRadius: l.corner, borderBottomRightRadius: l.corner },
  inside: { position: 'absolute', left: 0, right: 0 },
  layer: StyleSheet.absoluteFill,
  lift: { position: 'absolute', left: 0, right: 0, borderRadius: l.corner, boxShadow: friendly.shadow.lifted },
  peak: { position: 'absolute', left: 0, right: 0, top: 0, transformOrigin: 'bottom' },
  lining: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: report.color.envelopeInside },
  sheet: { position: 'absolute', left: l.wing, top: l.flap },
  front: { position: 'absolute', left: 0, right: 0 },
  cover: { position: 'absolute', left: 0, right: 0, transformOrigin: 'top' },
});
