import { StyleSheet } from 'react-native';
import { c } from './tokens';

/** Paper colours used only by the scenery. */
export const paper = {
  hillFar: '#CBDBC6', hillBack: '#B7CCAE', hillFront: c.sage, shade: '#22302A1F', glow: '#F7DE9F', steam: '#FFFDF7',
  cup: c.page, cupShade: '#E9DFCB', saucer: c.clay, tea: '#B9805A', stem: c.leaf, bud: '#A9BE9F', petal: '#E9B49A',
  skinWarm: '#A87558', skinDeep: '#7A4E38', skinFair: '#D9A583', hairDark: '#33413A', hairGrey: '#B9B4A8', hairRust: '#8A4A2E',
} as const;

export const art = {
  /** The week strip. */
  week: { pad: 10, wide: 82, height: 82, sun: 40, mark: 17 },
  /** How far the cut edge of a window sits inside its box. */
  cut: 3,
  sunShare: 0.42,
  cloudDrift: 12,
  unfold: 460,
  popUp: 46,
  ringRest: 0.35,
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
  picked: { position: 'absolute', left: 0, top: 0 },
  unfold: { overflow: 'hidden' },
  unfoldInner: { position: 'absolute', left: 0, right: 0, top: 0 },
  edge: { marginBottom: -1 },
});
