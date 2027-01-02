// A close-up reaches the very top of the screen. The color behind it comes back there, so the clock is never read across someone's body.
import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSpot } from '../whole/place';
import { fade } from './tokens';

export function ClockFade({ color }: { /** What lies behind the picture. */ color: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), { top } = useSpot();
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[fade.box, { height: top + fade.past }]}><Svg width="100%" height="100%" preserveAspectRatio="none">
    <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} /><Stop offset="0.66" stopColor={color} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg></View>;
}
