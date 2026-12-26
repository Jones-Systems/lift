// The quiet opening the figure stands in during the guided first set: a slim arched frame round a pale wall, with a plain
// floor indoors. Outdoors the frame stands straight on the grass.
import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { palettes } from '../tokens';
import { scenery } from './plantokens';

const W = 124;
const H = 112;
const SIDE = 56;
const TOP = 54;
const LEFT = W / 2 - SIDE;
const RIGHT = W / 2 + SIDE;
const FRAME = `M${LEFT} ${H} V${TOP} C${LEFT} ${TOP - 62} ${RIGHT} ${TOP - 62} ${RIGHT} ${TOP} V${H}`;
const FLOOR = 98;
/** Height that keeps the opening in proportion for a given width. */
export const archHeight = (width: number): number => (width * H) / W;

export const Arch = memo(function Arch({ width, outside, clear }: { width: number; outside: boolean; clear: boolean }) {
  const color = palettes[clear ? 'clear' : 'standard'];
  const tones = scenery[clear ? 'clear' : 'standard'];
  return (
    <Svg width={width} height={archHeight(width)} viewBox={`0 0 ${W} ${H}`}>
      <Path d={`${FRAME} Z`} fill={clear ? color.paper : tones.sky} />
      {outside ? null : <Path d={`M${LEFT} ${FLOOR} H${RIGHT} V${H} H${LEFT} Z`} fill={tones.floor} />}
      {outside ? null : <Path d={`M${LEFT} ${FLOOR} H${RIGHT}`} stroke={tones.skirting} strokeWidth={2} />}
      <Path d={FRAME} stroke={color.paper} strokeWidth={3.4} fill="none" />
      <Path d={FRAME} stroke={clear ? color.ink : color.stem} strokeWidth={0.9} fill="none" />
    </Svg>
  );
});
