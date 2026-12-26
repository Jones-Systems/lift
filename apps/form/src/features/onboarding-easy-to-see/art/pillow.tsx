// Cushion covers and shapes, shared by the stack, the cushions people tap and the ones put to bed.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg from 'react-native-svg';
import { useLook } from '../look';
import type { ArtPalette } from '../tokens';
import { stack as S } from './arttokens';
import { Cut, Mark, PenProvider } from './pen';

type Print = 'plain' | 'stripes' | 'dots' | 'band';
export type Cover = Readonly<{ main: keyof ArtPalette; deep: keyof ArtPalette; pop: keyof ArtPalette; print: Print }>;
/** Neighbours are easy to tell apart, in the stack and on the page. */
export const COVERS: readonly Cover[] = [
  { main: 'plum', deep: 'plumDeep', pop: 'cream', print: 'dots' },
  { main: 'sun', deep: 'sunDeep', pop: 'tomato', print: 'stripes' },
  { main: 'leaf', deep: 'leafDeep', pop: 'cream', print: 'band' },
  { main: 'tomato', deep: 'tomatoDeep', pop: 'cream', print: 'stripes' },
  { main: 'skyDeep', deep: 'plumDeep', pop: 'sun', print: 'dots' },
  { main: 'sunDeep', deep: 'tomatoDeep', pop: 'cream', print: 'band' },
  { main: 'leafDeep', deep: 'plumDeep', pop: 'sun', print: 'stripes' },
  { main: 'tomatoDeep', deep: 'woodDeep', pop: 'sun', print: 'dots' },
  { main: 'sky', deep: 'skyDeep', pop: 'cream', print: 'stripes' },
];
export const PLAIN: Cover = { main: 'plum', deep: 'plumDeep', pop: 'cream', print: 'plain' };

/** A cushion lying down, seen from the side: four pinched corners round a fat middle. */
export function pillow(w: number, h: number, cx: number, foot: number): { d: string; under: string } {
  const l = cx - w / 2, r = cx + w / 2, top = foot - h, mid = foot - h / 2;
  const up = top + h * 0.15, down = foot - h * 0.15, nip = Math.min(15, h * 0.17), poke = Math.min(12, h * 0.2);
  return {
    d: `M${l} ${up} C${l + w * 0.2} ${top - h * 0.05} ${r - w * 0.2} ${top - h * 0.05} ${r} ${up} Q${r + poke} ${up - h * 0.05} ${r + poke * 0.6} ${up + nip} Q${r - poke * 0.5} ${mid} ${r + poke * 0.6} ${down - nip} Q${r + poke} ${down + h * 0.05} ${r} ${down} C${r - w * 0.2} ${foot + h * 0.05} ${l + w * 0.2} ${foot + h * 0.05} ${l} ${down} Q${l - poke} ${down + h * 0.05} ${l - poke * 0.6} ${down - nip} Q${l + poke * 0.5} ${mid} ${l - poke * 0.6} ${up + nip} Q${l - poke} ${up - h * 0.05} ${l} ${up} Z`,
    under: `M${l - 14} ${foot - h * 0.34} Q${cx} ${foot - h * 0.12} ${r + 14} ${foot - h * 0.46} V${foot + 9} H${l - 14} Z`,
  };
}

/** The print on a cushion in the stack. */
export function Printed({ kind, color, top, foot, cx, w }: { kind: Print; color: string; top: number; foot: number; cx: number; w: number }) {
  const h = foot - top, mid = foot - h / 2;
  const at = [-0.32, -0.16, 0, 0.16, 0.32].map((f) => cx + w * f);
  if (kind === 'stripes') return <Mark d={at.map((x) => `M${x - 5} ${top - 6} Q${x + (x - cx) * 0.16 - 5} ${mid} ${x - 5} ${foot + 6}`).join(' ')} color={color} thick={9} />;
  if (kind === 'band') return <Mark d={[-1, 1].map((f) => `M${cx + f * 24} ${top - 6} Q${cx + f * 31} ${mid} ${cx + f * 24} ${foot + 6}`).join(' ')} color={color} thick={15} />;
  if (kind === 'dots') return <Mark d={at.map((x, i) => `M${x} ${mid + (i % 2 ? -h * 0.24 : h * 0.06)} v0.1`).join(' ')} color={color} thick={Math.max(9, h * 0.2)} />;
  return null;
}

/** The same print, spread evenly over a cushion of any size so it shows all round a label. */
export function Fabric({ kind, color, w, h }: { kind: Print; color: string; w: number; h: number }) {
  const { step, thick } = S.fabric;
  const across = Math.ceil(w / step);
  if (kind === 'stripes') return <Mark d={Array.from({ length: across }, (_, i) => `M${i * step + step / 2} -4 V${h + 4}`).join(' ')} color={color} thick={thick} />;
  if (kind === 'band') return <Mark d={Array.from({ length: Math.ceil((w + h) / step / 1.5) }, (_, i) => `M${i * step * 1.5} -4 L${i * step * 1.5 - h - 8} ${h + 4}`).join(' ')} color={color} thick={thick * 0.75} />;
  if (kind === 'dots') return <Mark d={Array.from({ length: across * 5 }, (_, i) => `M${(i % across) * step + (Math.floor(i / across) % 2 ? step : step / 2)} ${(Math.floor(i / across) * h) / 4} v0.1`).join(' ')} color={color} thick={thick} />;
  return null;
}

/** A cushion that fits itself behind whatever is on it. A flat colour stands in until its size is known. */
export function Pillow({ cover, children, style, chosen }: { cover: Cover; children?: ReactNode; style?: StyleProp<ViewStyle>; chosen?: boolean }) {
  const { c } = useLook();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const fill = chosen ? c.chosen : c.art[cover.main];
  const { d, under } = box ? pillow(box.w - S.fabric.ears * 2, box.h - S.fabric.hem * 2, box.w / 2, box.h - S.fabric.hem) : { d: '', under: '' };
  return (
    <View style={[style, box ? null : { backgroundColor: fill, borderRadius: S.fabric.ears }]}
      onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox((now) => (now && now.w === w && now.h === h ? now : { w, h })); }}>
      {box ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={box.w} height={box.h}>
            <PenProvider unit={1}>
              <Cut d={d} fill={fill}>
                {chosen ? null : <Mark d={under} color={c.art[cover.deep]} />}
                {chosen ? null : <Fabric kind={cover.print} color={c.art[cover.pop]} w={box.w} h={box.h} />}
              </Cut>
            </PenProvider>
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}
