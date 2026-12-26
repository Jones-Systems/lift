// The few things the figure needs: a chair, a wall, a post for the band, a mat. Plain solid shapes, drawn behind.
import { G, Path } from 'react-native-svg';
import { FLOOR, type ClipInfo } from './solve';
import type { wear } from './figuretokens';

type Wear = (typeof wear)[keyof typeof wear];

function bar(x1: number, y1: number, x2: number, y2: number) {
  return `M${x1} ${y1}L${x2} ${y2}`;
}

export function Prop({ prop, x, right, colour, edge, edgeWidth }: { prop: ClipInfo['prop']; x: number; right: number; colour: Wear; edge: string; edgeWidth: number }) {
  const line = (d: string, width: number, fill: string, key: string) => (
    <G key={key}>
      {edgeWidth ? <Path d={d} stroke={edge} strokeWidth={width + edgeWidth * 2} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      <Path d={d} stroke={fill} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>
  );
  const block = (d: string, fill: string, key: string) => <Path key={key} d={d} fill={fill} stroke={edge} strokeWidth={edgeWidth * 2} strokeLinejoin="round" />;
  if (prop === 'chair') {
    const seat = 186, floor = FLOOR - 4;
    return <>
      {line(bar(x + 52, seat, x + 55, floor), 8, colour.woodDeep, 'far-leg')}
      {line(bar(x, 124, x - 2, floor), 9, colour.wood, 'post')}
      {line(bar(x, 124, x, 150), 13, colour.wood, 'back')}
      {line(bar(x + 2, seat, x + 52, seat), 8, colour.wood, 'seat')}
      {line(bar(x + 6, seat - 6, x + 50, seat - 6), 8, colour.cushion, 'cushion')}
    </>;
  }
  if (prop === 'wall') {
    return <>
      {block(`M${x} 34q0 -12 12 -12H${right + 20}V${FLOOR + 6}H${x}Z`, colour.wall, 'wall')}
      {block(`M${x - 4} ${FLOOR - 16}H${right + 20}V${FLOOR + 6}H${x - 4}Z`, colour.wallEdge, 'skirting')}
    </>;
  }
  if (prop === 'post') {
    return <>
      {line(bar(x + 6, 44, x + 6, FLOOR - 4), 12, colour.wood, 'post')}
      {line(bar(x - 6, FLOOR - 2, x + 16, FLOOR - 2), 9, colour.woodDeep, 'foot')}
      {line(bar(x + 1, 86, x + 11, 86), 9, colour.band, 'knot')}
    </>;
  }
  if (prop === 'mat') return line(bar(x + 4, FLOOR + 6, x + 198, FLOOR + 6), 11, colour.mat, 'mat');
  return null;
}
