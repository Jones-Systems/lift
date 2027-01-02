// The stage's own color over the top of a close view, so nobody's body runs behind the clock and the way out.
import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { SAFE } from '../../daylight/open/tokens';
import { size, useLook } from '../../whole/look';

export function Veil({ color }: { color: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), { width } = useLook(), h = SAFE.top + size.target + size.buttonSmall;
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0 }}>
    <Svg width={width} height={h}><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} /><Stop offset={(SAFE.top + size.target * 0.6) / h} stopColor={color} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs><Rect width={width} height={h} fill={`url(#${id})`} /></Svg></View>;
}
