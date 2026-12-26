import { StyleSheet } from 'react-native';
import { color } from './tokens';

export const sky = { top: '#F3FAF3', paper: color.paper };
/** How the water becomes paper: clear for most of its height, gone by the bottom edge. */
export const dissolve = [{ at: 0, opacity: 0 }, { at: 0.62, opacity: 0 }, { at: 0.78, opacity: 0.42 }, { at: 0.9, opacity: 0.86 }, { at: 1, opacity: 1 }];
export const vista = StyleSheet.create({
  phone: { width: 402 },
  page: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', backgroundColor: sky.top },
  painting: { position: 'absolute' },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: sky.top },
  cover: { position: 'absolute', top: 0, left: 0 },
});
