// The one drawn object in this design: a stack of paper with exactly one edge for each review in the first study.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { S, SIZE, TYPE } from './tokens';
import { Label, useGrow, useLook } from './ui';

/** The first study, lying on the reviews it was read from: 137 edges of paper, one for each, and the page on top. */
export function Stack({ room, bare }: { room: number; /** The edges alone, without the page on top. */ bare?: boolean }) {
  const { palette: c } = useLook(), [w, setW] = useState(0), t = useGrow(`stack${w > 0}`, 1500), small = room < 250 && !bare;
  const gap = small ? SIZE.stackGapSmall : SIZE.stackGap, laid = Math.round(REVIEWS * t), tall = REVIEWS * gap, leaf = Math.max(0, (room - tall) * PAGE_DEPTH), side = S.s14, k = small ? 0.8 : 1;
  const edges = useMemo(() => {
    const tones = ['', '', ''];
    for (let i = 0; i < REVIEWS && w; i += 1) { const l = side + jitter(i) * 5, r = w - side - jitter(i + 400) * 5, y = room - 2 - i * gap; tones[i === REVIEWS - 1 ? 2 : i % 5 === 3 ? 1 : i % 2 ? 0 : 1] += i < laid ? `M${l.toFixed(1)} ${y.toFixed(2)}H${r.toFixed(1)}` : ''; }
    return tones;
  }, [w, laid, room, gap, side]);
  return (
    <View style={{ height: room }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w ? (
        <Svg width={w} height={room} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="sources-edge" gradientUnits="userSpaceOnUse" x1={0} y1={room - tall} x2={0} y2={room}><Stop offset="0" stopColor={c.pick} stopOpacity={1} /><Stop offset="0.35" stopColor={c.pick} stopOpacity={0.94} /><Stop offset="1" stopColor={c.pick} stopOpacity={0.7} /></LinearGradient>
            <LinearGradient id="sources-between" gradientUnits="userSpaceOnUse" x1={0} y1={room - tall} x2={0} y2={room}><Stop offset="0" stopColor={c.mark} stopOpacity={0.85} /><Stop offset="1" stopColor={c.mark} stopOpacity={0.5} /></LinearGradient>
          </Defs>
          <Rect x={side + 3} y={room - laid * gap} width={Math.max(0, w - side * 2 - 6)} height={laid * gap} fill="url(#sources-between)" />
          {edges.map((d, i) => (d ? <Path key={i} d={d} stroke="url(#sources-edge)" strokeOpacity={i === 0 ? 0.55 : 1} strokeWidth={gap * (i === 0 ? 0.55 : 0.78)} /> : null))}
        </Svg>
      ) : null}
      {w && !bare ? (
        <View style={[s.leaf, { left: side, right: side, height: leaf, bottom: 1 + laid * gap, backgroundColor: c.pick, borderColor: c.markQuiet, transform: [{ perspective: SIZE.perspective }, { rotateX: `${SIZE.pageTilt}deg` }] }]}>
          <Label role="heading" color={c.onPick} style={{ fontSize: TYPE.title.size * k, lineHeight: TYPE.title.line * k }}>What strength training changed in healthy adults</Label>
          <View style={[s.leafRule, { backgroundColor: c.mark }]} />
          {small || leaf < LINE_FROM ? null : <Label role="tick" color={c.onPickSoft} style={{ fontSize: TYPE.lead.size, lineHeight: TYPE.lead.line }}>Strength, power, balance and walking speed all improved.</Label>}
        </View>
      ) : null}
    </View>
  );
}
const REVIEWS = 137;
/** The page is seen at a slant, so it is drawn longer than the room it takes. */
const PAGE_DEPTH = 1.3;
/** The page's second line only stands where it has room, never over the edges below. */
const LINE_FROM = 200;
const jitter = (n: number) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };

const s = StyleSheet.create({
  leaf: { position: 'absolute', transformOrigin: 'bottom', borderTopLeftRadius: S.s6, borderTopRightRadius: S.s6, borderWidth: S.hair, paddingHorizontal: S.s24, paddingTop: S.s20, gap: S.s10 }, leafRule: { height: SIZE.stroke, width: S.s48 },
});
