import { StyleSheet } from 'react-native';
import { color } from './tokens';

export const course = {
  height: 50, water: 32, buoy: 13, dot: 3.2, passed: 4, boat: 23, tight: 9, end: 11, wave: 1.7, crest: 7,
  /** Relative room for an exercise and for one set. */
  roomBuoy: 30, roomSet: 14, roomEnd: 24,
  line: 2, edge: 1.5, sail: 1100, tiny: 5,
};
export const paint = {
  ahead: '#123D3540', done: color.action, buoy: '#FFFEFA', edge: '#7D9A90', here: '#F2935C', hereEdge: '#C75F2A',
  jib: '#FFC79E', sun: '#F7B25E', ring: '#F2935C55', check: 'm-5 .4 3.4 3.4 6.8-7',
};
export const s = StyleSheet.create({
  course: { height: course.height, marginTop: 2 },
  boat: { position: 'absolute', left: 0, top: course.water - course.boat * 0.98 },
  number: { position: 'absolute', width: course.buoy * 2, textAlign: 'center' },
});
