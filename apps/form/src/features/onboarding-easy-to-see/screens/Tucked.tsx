// The moves that rest, put to bed: their names on the pillow, a patchwork blanket in the picked cushions' covers pulled
// up over them, and the moon out. They are asleep, not gone.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G } from 'react-native-svg';
import { Cut, Mark, PenProvider } from '../art/pen';
import { type Cover, Fabric } from '../art/pillow';
import { block, round, snip } from '../art/shapes';
import { Thing } from '../art/Thing';
import { Say, useLook } from '../look';
import { Settle } from '../parts';
import { lights, measure as M } from '../tokens';
import { pick as P } from './choicetokens';

/** Bed linen is printed: it keeps its own colours in every light, so the names on it stay readable. */
const LINEN = lights.sunny.art;

function Bed({ w, h }: { w: number; h: number }) {
  const { art } = useLook().c;
  const top = P.bedTop * 0.45;
  return (
    <Svg width={w} height={h}>
      <PenProvider unit={1}>
        <Cut d={snip([[14, top + 12, 24], [w * 0.5, top - 10, 60], [w - 14, top + 12, 24], [w - 14, h - 16], [14, h - 16]], 6)} fill={art.wood}>
          <Mark d={`M0 ${top + 30} H${w} M0 ${h * 0.62} H${w}`} color={art.woodDeep} thick={5} />
        </Cut>
        {[13, w - 13].map((x) => <Cut key={x} d={block(x - 9, top + 6, 18, h - top - 8, 7)} fill={art.woodDeep} />)}
        {[13, w - 13].map((x) => <Cut key={`k${x}`} d={round(x, top, 12)} fill={art.sunDeep} />)}
      </PenProvider>
    </Svg>
  );
}

function Blanket({ w, h, covers }: { w: number; h: number; covers: readonly Cover[] }) {
  const { art } = useLook().c;
  const patches = covers.length === 1 ? [covers[0], covers[0], covers[0]] : covers;
  const each = w / patches.length;
  const wave = `M4 16 Q${w * 0.14} 4 ${w * 0.28} 13 T${w * 0.54} 11 T${w * 0.8} 12 T${w - 4} 10`;
  return (
    <Svg width={w} height={h}>
      <PenProvider unit={1}>
        <Cut d={`${wave} L${w - 1} ${h - 14} Q${w - 2} ${h - 3} ${w - 14} ${h - 3} H14 Q2 ${h - 3} 1 ${h - 14} Z`} fill={art[patches[0].main]}>
          {patches.map((cover, i) => (
            <G key={i} transform={`translate(${i * each} 0)`}>
              <Mark d={`M0 0 H${w} V${h} H0 Z`} color={art[i % 2 && covers.length === 1 ? cover.deep : cover.main]} />
              {i % 2 && covers.length === 1 ? null : <Fabric kind={cover.print} color={art[cover.pop]} w={each} h={h} />}
            </G>
          ))}
          <Mark d={`M0 ${h - 13} H${w} V${h} H0 Z`} color={art.shade} />
        </Cut>
        <Cut d={`${wave} L${w - 3} 28 Q${w * 0.8} 36 ${w * 0.62} 30 T${w * 0.3} 32 T3 32 Z`} fill={art.cream} />
      </PenProvider>
    </Svg>
  );
}

export function Tucked({ names, covers }: { names: readonly string[]; covers: readonly Cover[] }) {
  const { c } = useLook();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  return (
    <View style={s.bed} testID="ets-tucked" onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox((now) => (now && now.w === w && now.h === h ? now : { w, h })); }}>
      {box ? <View style={StyleSheet.absoluteFill} pointerEvents="none"><Bed w={box.w} h={box.h} /></View> : null}
      <View style={s.moon} pointerEvents="none"><Thing name="moon" size={P.moon} /></View>
      <View style={s.names}>
        {names.map((name, i) => (
          <Settle key={name} index={i} from={1.12} style={[s.name, { backgroundColor: LINEN.cream, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ rotate: P.bedTilt[i % P.bedTilt.length] }] }]}>
            <Say role="strong" color={LINEN.ink} align="center">{name}</Say>
          </Settle>
        ))}
      </View>
      {box ? <View style={s.blanket} pointerEvents="none"><Blanket w={box.w} h={P.blanket} covers={covers} /></View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  bed: { paddingTop: P.bedTop, paddingBottom: P.blanket - P.bedTuck },
  moon: { position: 'absolute', top: -P.moon * 0.3, right: P.moon },
  names: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-end', columnGap: M.tight, rowGap: M.tight, paddingHorizontal: P.bedPad * 2 },
  name: { borderRadius: P.bedTagRadius, paddingHorizontal: P.bedPad, paddingTop: M.tight, paddingBottom: P.bedTuck, maxWidth: '100%' },
  blanket: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
