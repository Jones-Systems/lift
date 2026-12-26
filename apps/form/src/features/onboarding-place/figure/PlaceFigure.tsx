// The person in the place, moving: a fit, capable adult seen from the side, facing right. The canvas is
// FIGURE_CANVAS times `size`; its floor line is at FIGURE_CANVAS.floor, and `placeFigure` stands it on any floor.
import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useReduceMotion } from '../../shared/motionProvider';
import type { ClipId, InjuryArea, Place, Prop, Support } from '../model';
import { mix, paletteAt, type Palette } from '../paletteTokens';
import { Timed, useStage } from '../scene/stage';
import { FAR_LEG, farArm, NEAR_LEG, nearArm, nearHand, tonesOf, TRUNK, type BodyPiece } from './bodyArt';
import { movementOf, type Movement } from './clips';
import { FIGURE_CANVAS, timing } from './figureTokens';
import { CUP, HELD, lineArt } from './gearArt';
import { useBody } from './motion';
import { Blink, Coming, Edge, Glow, Held, Limb, Line, Shadow, Station, useLinger } from './pieces';
import { BOARD, ROW } from './solve';
import { STACK, stationArt } from './stationArt';
import { Still } from './Still';

export { FIGURE_CANVAS, placeFigure } from './figureTokens';
export { stillPoseOf } from './clips';

export type PlaceFigureProps = {
  clip: ClipId; prop?: Prop; support?: Support;
  /** Where the person is; what they sit on, press against or fix a band to belongs there. */
  place?: Place | null;
  /** Height in points of a standing adult; the canvas is larger. */
  size: number;
  /** false holds the clearest still pose, as one light picture. Reduce Motion always holds it too. */
  playing?: boolean;
  /** Warm glow on these areas (used while choosing what to go easy on). */
  glow?: readonly InjuryArea[];
  label?: string;
};

const NONE: readonly InjuryArea[] = [];

/** The scene's stage, or null when the figure is shown on its own. */
function useStageMaybe(): ReturnType<typeof useStage> | null {
  try { return useStage(); } catch { return null; }
}

export const PlaceFigure = memo(function PlaceFigure({ clip, prop = 'none', support = 'none', place = null, size, playing = true, glow = NONE, label }: PlaceFigureProps) {
  const stage = useStageMaybe();
  const reduce = useReduceMotion();
  const calm = reduce || (stage?.calm ?? false);
  const movement = useMemo(() => movementOf(clip, prop, support, place), [clip, prop, support, place]);
  const frame = useBody(movement, playing && !calm, calm);
  const unit = size / BOARD.stand;
  const draw = (p: Palette) => (playing ? <Person frame={frame} movement={movement} prop={prop} palette={p} unit={unit} calm={calm} /> : <Still movement={movement} prop={prop} palette={p} size={size} />);
  // The glow stays outside the cross-fade, so it holds steady while the hour changes.
  const now = stage?.light.to ?? paletteAt(10.6);
  const warmth = (layer: 'behind' | 'body') => <Glow frame={frame} areas={glow} layer={layer} palette={now} unit={unit} calm={calm || !playing} />;
  return (
    <View pointerEvents="none" style={{ width: FIGURE_CANVAS.width * size, height: FIGURE_CANVAS.height * size }}
      accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}
      accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'} aria-hidden={label ? undefined : true}>
      {warmth('behind')}
      {stage ? <Timed>{draw}</Timed> : draw(now)}
      {warmth('body')}
    </View>
  );
});

type Kit = { key: string; prop: Prop; movement: Movement };

const Person = memo(function Person({ frame, movement, prop, palette, unit, calm }: {
  frame: SharedValue<number[]>; movement: Movement; prop: Prop; palette: Palette; unit: number; calm: boolean;
}) {
  const tones = useMemo(() => tonesOf(palette), [palette]);
  const { station, cup } = movement;
  const grip = movement.grip;
  const kit = useMemo<Kit | null>(() => (cup ? { key: 'cup', prop: 'none', movement } : grip && prop !== 'none' ? { key: `${prop}:${movement.hold}:${movement.anchor ? 'line' : ''}`, prop, movement } : null), [prop, movement, grip, cup]);
  const stand = useMemo(() => (station ? { key: `${station.kind}:${station.x}:${station.up}`, station } : null), [station]);
  const kits = useLinger(kit, timing.leave);
  const stands = useLinger(stand, timing.leave);
  const firm = palette.look === 'clear' ? mix(palette.ink, palette.wood, 0.25) : null;
  const limb = (piece: BodyPiece) => <Limb key={piece.key} frame={frame} row={piece.row} art={piece.art} tones={tones[piece.side]} unit={unit} />;
  const edges = (pieces: readonly BodyPiece[]) => (firm ? pieces.map((o) => <Edge key={`${o.key}-edge`} frame={frame} row={o.row} art={o.art} color={firm} unit={unit} />) : null);
  const away = farArm(grip);
  const held = (where: 'far' | 'middle' | 'near' | 'top') => kits.map(({ item, leaving }) => (
    <Coming key={item.key} leaving={leaving} calm={calm} first={false}><HeldThings kit={item} where={where} frame={frame} palette={palette} unit={unit} /></Coming>
  ));
  return (
    <View style={StyleSheet.absoluteFill}>
      <Shadow frame={frame} palette={palette} unit={unit} />
      {stands.map(({ item, leaving }) => (
        <Coming key={item.key} leaving={leaving} calm={calm} first={false} lift={-6 * unit}>
          <Station art={stationArt(item.station.kind, item.station.up, item.station.flip, item.station.tied)} x={item.station.x} palette={palette} unit={unit} />
        </Coming>
      ))}
      {edges(away)}
      {away.slice(0, 2).map(limb)}
      {held('far')}
      {limb(away[2])}
      {edges(FAR_LEG)}
      {FAR_LEG.map(limb)}
      {edges(NEAR_LEG)}
      {NEAR_LEG.map(limb)}
      {edges(TRUNK)}
      {TRUNK.map(limb)}
      <Blink frame={frame} tones={tones.near} unit={unit} calm={calm} />
      {held('middle')}
      {edges(nearArm)}
      {nearArm.map(limb)}
      {held('near')}
      {edges([nearHand(grip || cup)])}
      {limb(nearHand(grip || cup))}
      {held('top')}
    </View>
  );
});

/** Which part of the held things belongs at this depth. */
function HeldThings({ kit, where, frame, palette, unit }: { kit: Kit; where: 'far' | 'middle' | 'near' | 'top'; frame: SharedValue<number[]>; palette: Palette; unit: number }) {
  const { prop, movement } = kit;
  const { hold } = movement;
  if (movement.cup) return where === 'near' ? <Held frame={frame} row={ROW.propN} art={CUP} palette={palette} unit={unit} /> : null;
  if (prop === 'none') return null;
  if (movement.anchor) {
    if (where !== 'far' && where !== 'near') return null;
    const away = where === 'far';
    return <>
      {prop === 'cable' && away ? <Held frame={frame} row={ROW.stack} art={STACK} palette={palette} unit={unit} /> : null}
      <Line frame={frame} away={away} art={lineArt(prop === 'cable', away)} palette={palette} unit={unit} />
      {prop === 'cable' ? <Held frame={frame} row={away ? ROW.propF : ROW.propN} art={HELD.cable[where]} palette={palette} unit={unit} /> : null}
    </>;
  }
  if (prop === 'band' || prop === 'cable') return null;
  const art = HELD[prop];
  const piece = (row: number, side: 'near' | 'far') => <Held frame={frame} row={row} art={art[side]} palette={palette} unit={unit} />;
  if (prop === 'barbell') return where === 'far' ? piece(ROW.propF, 'far') : where === 'top' ? piece(ROW.propN, 'near') : null;
  if (hold === 'each') return where === 'far' ? piece(ROW.propF, 'far') : where === 'near' ? piece(ROW.propN, 'near') : null;
  return where === (hold === 'chest' ? 'middle' : 'near') ? piece(ROW.propN, 'near') : null;
}
