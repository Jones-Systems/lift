// The light of the crew's sky, drawn the same way as on the doors of the directory: a soft halo, and long beams that
// thin out into the sky instead of ending in an edge.
import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { horizon } from './horizon.tokens';

/** Everything here is centered on one point, where the sun is. */
const around = (r: number) => ({ position: 'absolute', left: -r, top: -r }) as const;

/** The sun, or a full moon at night, so it reads as itself however low it stands. */
export function Disc({ r, color, moon }: { r: number; color: string; moon: boolean }) {
  return (
    <View style={around(r)}>
      <Svg width={r * 2} height={r * 2} viewBox="0 0 60 60">
        <Circle cx={30} cy={30} r={30} fill={color} />
        {moon && <G fill={horizon.seas}><Circle cx={21} cy={19} r={7} /><Circle cx={41} cy={14} r={3.5} /><Circle cx={39} cy={35} r={9} /><Circle cx={17} cy={41} r={4.5} /></G>}
      </Svg>
    </View>
  );
}

/** A disc that melts into the sky. `solid` is where it begins to. */
export function Halo({ r, color, solid }: { r: number; color: string; solid: number }) {
  const id = `halo${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <View style={around(r)}>
      <Svg width={r * 2} height={r * 2}>
        <Defs><RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={r} cy={r} r={r}>
          <Stop offset={solid} stopColor={color} stopOpacity={1} /><Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient></Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Beams from `from` out to `reach`, narrow at the sun and `half` wide to either side at their end. */
export function Beams({ angles, from, reach, half, color }: { angles: readonly number[]; from: number; reach: number; half: number; color: string }) {
  const id = `beam${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const start = reach - from;
  return (
    <View style={around(reach)}>
      <Svg width={reach * 2} height={reach * 2}>
        <Defs><RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={reach} cy={reach} r={reach}>
          <Stop offset={from / reach} stopColor={color} stopOpacity={1} /><Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient></Defs>
        {angles.map(angle => (
          <Path key={angle} transform={`rotate(${angle} ${reach} ${reach})`} fill={`url(#${id})`}
            d={`M${reach - half * 0.15} ${start}L${reach - half} 0H${reach + half}L${reach + half * 0.15} ${start}Z`} />
        ))}
      </Svg>
    </View>
  );
}
