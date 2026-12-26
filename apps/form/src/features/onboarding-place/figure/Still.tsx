// The person holding one clear moment of a movement, as a single still picture: no animated views and nothing to
// keep running, so a whole list of them costs very little.
import { memo, useId, useMemo, type ReactNode } from 'react';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import type { Prop } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { EDGE, FAR_LEG, farArm, NEAR_LEG, nearArm, nearHand, tonesOf, TRUNK, type BodyPiece } from './bodyArt';
import type { Movement } from './clips';
import { FIGURE_CANVAS } from './figureTokens';
import { CUP, HELD, LINE, lineArt, type GearArt } from './gearArt';
import { BOARD, frameOf, PIVOTS, ROW } from './solve';
import { STACK, stationArt } from './stationArt';

export const Still = memo(function Still({ movement, prop, palette: p, size }: { movement: Movement; prop: Prop; palette: Palette; size: number }) {
  const id = `q${useId().replace(/[^a-zA-Z0-9]/g, '')}${p.skyTop.slice(1)}`;
  const tones = useMemo(() => tonesOf(p), [p]);
  const f = useMemo(() => {
    const { clip, hold, anchor } = movement;
    return frameOf(clip.keys[clip.stillIndex], hold, anchor ? anchor[0] : 0, anchor ? BOARD.floor - anchor[1] : 0);
  }, [movement]);
  const { station, anchor, hold, cup } = movement;
  const firm = p.look === 'clear' ? mix(p.ink, p.wood, 0.25) : null;
  const ride = (key: string, row: number, child: ReactNode) => (
    <G key={key} transform={`translate(${f[row * 3]} ${f[row * 3 + 1]}) rotate(${f[row * 3 + 2]}) translate(${-PIVOTS[row][0]} ${-PIVOTS[row][1]})`}>{child}</G>
  );
  const body = (pieces: readonly BodyPiece[]) => <>
    {firm ? pieces.map((o) => ride(`${o.key}-edge`, o.row, <Path d={o.art.shape} fill={firm} stroke={firm} strokeWidth={EDGE * 2} strokeLinejoin="round" />)) : null}
    {pieces.map((o) => ride(o.key, o.row, o.art.draw(tones[o.side], `${id}${o.key}`)))}
  </>;
  const thing = (art: GearArt, row: number) => ride(`thing${row}`, row, art.draw(p, `${id}h${row}`));
  const line = (away: boolean) => {
    const row = away ? ROW.lineF : ROW.lineN;
    const length = f[ROW.lengths * 3 + (away ? 1 : 0)];
    return <G transform={`translate(${f[row * 3]} ${f[row * 3 + 1]}) rotate(${f[row * 3 + 2]}) scale(${length / LINE} 1)`}>{lineArt(prop === 'cable', away).draw(p, id)}</G>;
  };
  const held = (where: 'far' | 'middle' | 'near' | 'top') => {
    if (cup) return where === 'near' ? thing(CUP, ROW.propN) : null;
    if (!movement.grip || prop === 'none') return null;
    if (anchor) {
      if (where !== 'far' && where !== 'near') return null;
      const away = where === 'far';
      return <>{prop === 'cable' && away ? thing(STACK, ROW.stack) : null}{line(away)}{prop === 'cable' ? thing(HELD.cable[where], away ? ROW.propF : ROW.propN) : null}</>;
    }
    if (prop === 'band' || prop === 'cable') return null;
    const near = prop === 'barbell' ? 'top' : hold === 'chest' ? 'middle' : 'near';
    if (where === near) return thing(HELD[prop].near, ROW.propN);
    return where === 'far' && (prop === 'barbell' || hold === 'each') ? thing(HELD[prop].far, ROW.propF) : null;
  };
  const away = farArm(movement.grip);
  const shade = ROW.shadow * 3;
  return (
    <Svg width={FIGURE_CANVAS.width * size} height={FIGURE_CANVAS.height * size} viewBox={`0 0 ${BOARD.w} ${BOARD.h}`}>
      <Ellipse cx={f[shade]} cy={BOARD.floor} rx={f[shade + 1] / 2} ry={6} fill={p.shadow} opacity={0.2} />
      {station ? <G transform={`translate(${station.x} ${BOARD.floor})`}>{stationArt(station.kind, station.up, station.flip, station.tied).draw(p, `${id}s`)}</G> : null}
      {body(away.slice(0, 2))}{held('far')}{body(away.slice(2))}
      {body(FAR_LEG)}{body(NEAR_LEG)}{body(TRUNK)}
      {held('middle')}{body(nearArm)}{held('near')}{body([nearHand(movement.grip || cup)])}{held('top')}
    </Svg>
  );
});
