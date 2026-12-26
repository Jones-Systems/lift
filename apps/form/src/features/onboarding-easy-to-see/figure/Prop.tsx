// The few things the figure needs: a chair, a wall, a post for the band, a mat. Plain solid shapes, drawn behind.
import { G, Path } from 'react-native-svg';
import { FLOOR, type ClipInfo } from './solve';
import { figureInk, type wear } from './figuretokens';

type Wear = (typeof wear)[keyof typeof wear];

/** Rows of bricks, so the wall reads as a wall. */
const ROW = 23;
const BRICKS = Array.from({ length: 8 }, (_, i) => 43 + i * ROW);

function bar(x1: number, y1: number, x2: number, y2: number) {
  return `M${x1} ${y1}L${x2} ${y2}`;
}

export function Prop({ prop, x, colour, edge, edgeWidth }: { prop: ClipInfo['prop']; x: number; colour: Wear; edge: string; edgeWidth: number }) {
  const line = (d: string, width: number, fill: string, key: string) => (
    <G key={key}>
      {edgeWidth ? <Path d={d} stroke={edge} strokeWidth={width + edgeWidth * 2} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      <Path d={d} stroke={fill} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>
  );
  const block = (d: string, fill: string, key: string) => (
    <G key={key}>
      {edgeWidth ? <Path d={d} fill={edge} stroke={edge} strokeWidth={edgeWidth * 2} strokeLinejoin="round" /> : null}
      <Path d={d} fill={fill} />
    </G>
  );
  if (prop === 'chair') {
    const seat = 186, floor = FLOOR - 4;
    return <>
      {line(bar(x + 52, seat, x + 55, floor), 6, colour.woodDeep, 'far-leg')}
      {line(bar(x, 124, x - 2, floor), 6.5, colour.wood, 'post')}
      {line(bar(x, 124, x, 150), 8.5, colour.wood, 'back')}
      {line(bar(x + 2, seat, x + 52, seat), 6, colour.wood, 'seat')}
      {line(bar(x + 6, seat - 5, x + 50, seat - 5), 7, colour.cushion, 'cushion')}
    </>;
  }
  if (prop === 'wall') {
    return <>
      {block(`M${x} 26q0 -6 6 -6h34q6 0 6 6V${FLOOR + 5}H${x}Z`, colour.wall, 'wall')}
      <Path d={BRICKS.map((y, i) => `M${x + 1} ${y}h44M${x + (i % 2 ? 15 : 30)} ${y}v${ROW}`).join('')} stroke={colour.wallEdge} strokeWidth={figureInk.mortar} fill="none" />
    </>;
  }
  if (prop === 'post') {
    return <>
      {line(bar(x + 6, 44, x + 6, FLOOR - 4), 9, colour.wood, 'post')}
      {line(bar(x - 6, FLOOR - 2, x + 16, FLOOR - 2), 7, colour.woodDeep, 'foot')}
      {line(bar(x + 1, 86, x + 11, 86), 7, colour.band, 'knot')}
    </>;
  }
  if (prop === 'machine') {
    return <>
      {line(`M${x} ${FLOOR - 4}V42H${x + 26}V${FLOOR - 4}`, 6, colour.frame, 'frame')}
      {line(bar(x - 6, FLOOR - 1, x + 29, FLOOR - 1), 6.5, colour.frame, 'base')}
      {line(bar(x, 86, x, 86), 14, colour.stack, 'pulley')}
    </>;
  }
  if (prop === 'mat') return line(bar(x + 4, FLOOR + 5, x + 198, FLOOR + 5), 8, colour.mat, 'mat');
  return null;
}
