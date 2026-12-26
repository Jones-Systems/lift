import React, { useEffect, useId, useMemo, useRef } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import type { Family } from '../contract';
import { native } from '../paper/motion';
import { useSeen } from '../paper/seen';
import { useCalm, useSkin } from '../theme';
import type { Skin } from '../theme.tokens';
import { arts, sprigs, table, type ArtName, type Part, type Piece, type Tone } from './learnArt.tokens';
import { k } from './learn.tokens';

export function toneOf(skin: Skin, tone: Tone): string {
  const [kind, family] = tone.split('-') as ['pale' | 'deep', Family | undefined];
  if (family) return skin.papers[family][kind];
  return tone in skin.papers ? skin.papers[tone as Family].sheet : skin[tone as 'page'];
}

function Cuts({ parts }: { parts: Part[] }) {
  const skin = useSkin();
  return <>{parts.map((part, i) => {
    const line = part.stroke && { strokeWidth: part.width, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    return <G key={i}>
      {!part.flat && <Path d={part.d} transform="translate(1.5 2.5)" fill={part.fill ? skin.shade : 'none'} stroke={part.stroke ? skin.shade : undefined} {...line} />}
      <Path d={part.d} fill={part.fill ? toneOf(skin, part.fill) : 'none'} stroke={part.stroke ? toneOf(skin, part.stroke) : undefined} {...line} />
    </G>;
  })}</>;
}
const whole = `0 0 ${table.w} ${table.h}`;
const at = (n: number, of: number) => n / of * 100 + '%';

/** One loose piece. It arrives a little crooked, then settles once. */
function Loose({ piece, seen, late }: { piece: Piece; seen: boolean; late: number }) {
  const calm = useCalm();
  const hang = useRef(new Animated.Value(calm ? 0 : 1)).current;
  useEffect(() => {
    if (calm) { hang.setValue(0); return; }
    if (!seen) return;
    const settle = Animated.spring(hang, { toValue: 0, delay: 60 + late * 45, stiffness: 95, damping: 15, mass: 0.8, useNativeDriver: native, isInteraction: false });
    settle.start();
    return () => settle.stop();
  }, [seen, calm, hang, late]);
  const [x, y] = piece.pin ?? [0, 0];
  const far = piece.swing ?? 0;
  return <Animated.View style={[k.fill, { transformOrigin: `${at(x, table.w)} ${at(y, table.h)}`,
    transform: [{ rotate: hang.interpolate({ inputRange: [-1, 1], outputRange: [-far + 'deg', far + 'deg'] }) }] }]}>
    <Svg width="100%" height="100%" viewBox={whole}><Cuts parts={piece.parts} /></Svg>
  </Animated.View>;
}

/** A cover picture. `sheet` puts it on its own cut-out sheet; without it the picture stands on whatever is behind. */
export function Picture({ name, sheet, style }: { name: ArtName; sheet?: boolean; style: StyleProp<ViewStyle> }) {
  const skin = useSkin();
  const calm = useCalm();
  const id = 'sheet' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const { ref, seen } = useSeen(calm);
  const art = arts[name];
  // Pieces that never move are drawn together, so a cover costs a handful of layers and not a dozen.
  const layers = useMemo(() => {
    const out: (Piece | Part[])[] = [];
    for (const piece of art.pieces) {
      if (piece.ground) continue;
      const last = out[out.length - 1];
      if (piece.swing) out.push(piece);
      else if (Array.isArray(last)) last.push(...piece.parts);
      else out.push([...piece.parts]);
    }
    return out;
  }, [art]);
  return <View ref={ref} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
    {sheet && <Svg style={k.fill} width="100%" height="100%" viewBox={whole}>
      <Defs><ClipPath id={id}><Path d={art.outline} /></ClipPath></Defs>
      <Path d={art.outline} fill={skin.shade} transform="translate(1.5 2.5)" />
      <Path d={art.outline} fill={toneOf(skin, art.sheet)} />
      <G clipPath={`url(#${id})`}><Cuts parts={art.pieces.filter(p => p.ground).flatMap(p => p.parts)} /></G>
    </Svg>}
    {layers.map((layer, i) => Array.isArray(layer)
      ? <View key={i} style={k.fill}><Svg width="100%" height="100%" viewBox={whole}><Cuts parts={layer} /></Svg></View>
      : <Loose key={i} piece={layer} seen={seen} late={i} />)}
  </View>;
}

/** The small leaf beside a section heading, in the article's colour. */
export function Sprig({ index, color, style }: { index: number; color: string; style: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
    <Svg width="100%" height="100%" viewBox="0 0 48 48"><Path d={sprigs[index % sprigs.length]} fill={color} /></Svg>
  </View>;
}
