// The name, written on a kit-bag tag: deep green canvas, a brass eyelet and strap, and a cream slip with one ruled line.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';
import { Cord, Cut, Mark, PenProvider } from '../art/pen';
import { block, round, snip } from '../art/shapes';
import { lights } from '../tokens';
import { pick as P } from './choicetokens';

/** The tag is printed cloth and paper: it keeps its own colours in every light. */
const PRINT = lights.sunny.art;

export function NameTag({ children }: { children: ReactNode }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  return (
    <View style={s.tag} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox((now) => (now && now.w === w && now.h === h ? now : { w, h })); }}>
      {box ? <View style={s.back} pointerEvents="none"><Tag w={box.w} h={box.h} /></View> : null}
      <View style={s.slip}>{children}</View>
    </View>
  );
}

function Tag({ w, h }: { w: number; h: number }) {
  const mid = h / 2, eye = P.tagEye, cut = P.tagCut;
  return (
    <Svg width={w + P.strap} height={h} viewBox={`${-P.strap} 0 ${w + P.strap} ${h}`}>
      <PenProvider unit={1}>
        <Cut d={snip([[cut, 2], [w - 2, 2], [w - 2, h - 2], [cut, h - 2], [2, h - cut], [2, cut]], 7)} fill={PRINT.plumDeep}>
          <Mark d={snip([[cut + 3, 8], [w - 8, 8], [w - 8, h - 8], [cut + 3, h - 8], [8, h - cut - 3], [8, cut + 3]], 4)} color={PRINT.plum} thick={1.3} />
        </Cut>
        <Cut bare d={block(P.tagLeft, P.tagInset, w - P.tagLeft - P.tagInset, h - P.tagInset * 2, 4)} fill={PRINT.cream} />
        <Cut d={round(eye, mid, 9)} fill={PRINT.sunDeep}><Mark d={round(eye, mid, 4.6)} color={PRINT.ink} /></Cut>
        <Cord d={`M${eye} ${mid} C${eye - 14} ${mid - 9} 4 ${mid + 22} -30 ${mid + 12}`} color={PRINT.woodDeep} thick={6} />
      </PenProvider>
    </Svg>
  );
}

const s = StyleSheet.create({
  tag: { minHeight: P.tagTall },
  /** The strap runs off the edge of the page. */
  back: { position: 'absolute', top: 0, bottom: 0, left: -P.strap },
  slip: { flex: 1, marginLeft: P.tagLeft, marginRight: P.tagInset, marginVertical: P.tagInset, paddingHorizontal: P.tagPad, paddingVertical: P.tagPad / 2, justifyContent: 'center' },
});
