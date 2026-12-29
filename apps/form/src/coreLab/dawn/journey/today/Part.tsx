import Svg, { Circle, Path } from 'react-native-svg';
import { d, Done, useGround } from '../ui';
import { t } from './tokens';

/** How much of a workout or an exercise is done. The ring fills clockwise and gets its tick only when everything is in. */
export function Part({ share, size = d.icon.row }: { share: number; size?: number }) {
  const ground = useGround();
  if (share <= 0 || share >= 1) return <Done size={size} level={share >= 1 ? 1 : 0} />;
  // The least and the most still read as part of a ring.
  const turn = 2 * Math.PI * Math.min(t.part.most, Math.max(t.part.least, share));
  const wide = size * t.part.wide, middle = size / 2, reach = middle - wide / 2;
  const tip = `${middle + reach * Math.sin(turn)} ${middle - reach * Math.cos(turn)}`;
  return (
    <Svg width={size} height={size}>
      <Circle cx={middle} cy={middle} r={reach} fill="none" stroke={ground.track} strokeWidth={wide} />
      <Path d={`M${middle} ${middle - reach}A${reach} ${reach} 0 ${turn > Math.PI ? 1 : 0} 1 ${tip}`} fill="none" stroke={ground.mark} strokeWidth={wide} strokeLinecap="round" />
    </Svg>
  );
}
