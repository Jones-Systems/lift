import { StyleSheet } from 'react-native';
import { c } from './tokens';

/** Paper colours used only by the scenery. */
export const paper = {
  hillFar: '#CBDBC6', hillBack: '#B7CCAE', cutFar: '#A9C2A2', cutNear: '#93B28C', shade: '#22302A1F', edge: '#27584B59', edgeStrong: '#27584B',
  stem: c.leaf, bud: '#A9BE9F', face: c.page, medal: '#E3EADB',
} as const;

export const art = {
  /** The week strip. */
  week: { pad: 10, wide: 82, height: 82, today: { width: 38, height: 42 }, grow: 1.35 },
  /** How far the cut edge of a window sits inside its box. */
  cut: 3,
  sunShare: 0.31,
  cloudDrift: 12,
  /** Fine lines: plate edges, outlines and the cuts on the hills. */
  hairline: 1.2, contour: 6, contourWide: 9,
  /** Leaves shorter than this show only their midrib. */
  veined: 20, berry: 3.2, lean: 1.6,
  /** The pen line round a portrait: its length in the drawing's units and how much wider than the portrait it is. */
  ring: { length: 400, room: 1.16 },
  unfold: 460,
} as const;

export const artStyles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  free: { position: 'absolute' },
  clip: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  sky: { overflow: 'hidden' },
  week: { flexDirection: 'row' },
  day: { alignItems: 'center', paddingTop: 7, minHeight: 82 },
  dayNumber: { height: 40, alignItems: 'center', justifyContent: 'center' },
  dayNumberLarge: { height: 58 },
  dayMark: { height: 17, alignItems: 'center', justifyContent: 'flex-end' },
  rooted: { transformOrigin: 'bottom' },
  picked: { position: 'absolute', left: 0, top: 0 },
  unfold: { overflow: 'hidden' },
  unfoldInner: { position: 'absolute', left: 0, right: 0, top: 0 },
  edge: { marginBottom: -1 },
});
