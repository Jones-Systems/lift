import { StyleSheet } from 'react-native';
import { color } from './tokens';

export const sea = 104;
/** Three bands of water in front of the painting, nearest last. Each repeats, so it can drift without an end. */
export const swells = [
  { fill: '#8CC9BD', opacity: 0.85, top: 0, length: 176, high: 7, ms: 9200, back: false },
  { fill: '#5FA699', opacity: 0.92, top: 26, length: 232, high: 9, ms: 7400, back: true },
  { fill: color.paper, opacity: 1, top: 62, length: 268, high: 11, ms: 6400, back: false },
] as const;
/** A quiet edge where a picture ends and the page begins. */
export const edge = { height: 26, lap: 1 };
export const slide = (length: number, back: boolean) => back
  ? { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: -length }] } }
  : { from: { transform: [{ translateX: -length }] }, to: { transform: [{ translateX: 0 }] } };

export const s = StyleSheet.create({
  swell: { position: 'absolute', left: 0 },
  edge: { position: 'absolute', left: 0, right: 0, bottom: -edge.lap, height: edge.height, overflow: 'hidden' },
});
