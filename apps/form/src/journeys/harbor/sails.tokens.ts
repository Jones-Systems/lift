import { StyleSheet } from 'react-native';

/** One boat is one set. Its sail is as tall as the reps, on one scale everywhere, so any two boats compare. */
export const rig = {
  width: 34, hull: 9, base: 11, perRep: 2.3, most: 16, practice: 20, small: 0.72, gap: 8, name: 22,
  hullPath: 'M2 .5H32L27.5 8Q27 9 26 9H8Q7 9 6.5 8Z',
  /** Hull sits this far into the water line. */
  dip: 5, line: 1.8, wave: 5, crest: 9,
  burgee: 'M0 0L11 3.5L0 7Z',
};
export const pigment = {
  sail: '#5FA699', jib: '#A9D2C6', fresh: '#F2935C', freshJib: '#FFC79E', hull: '#17403A', mast: '#17403A',
  water: '#A9D2C6', next: '#A9BFB7', flag: '#D9583B',
  /** One sail colour for each movement when the whole fleet is out together. */
  fleet: [['#FFF6E2', '#F3E4C4'], ['#F2935C', '#FFC79E'], ['#F5C55F', '#FBE0A2'], ['#E46F55', '#F6B09F'], ['#8FD0C2', '#C5E8DF'], ['#F7A9A0', '#FBD3CD']],
} as const;
export const hoist = {
  sail: { from: { transform: [{ scaleY: 0.05 }] }, to: { transform: [{ scaleY: 1 }] } },
  settle: { '0%': { transform: [{ rotate: '0deg' }] }, '30%': { transform: [{ rotate: '-5deg' }] },
    '62%': { transform: [{ rotate: '3deg' }] }, '100%': { transform: [{ rotate: '0deg' }] } },
  flutter: { from: { transform: [{ scaleX: 1 }] }, to: { transform: [{ scaleX: 0.7 }] } },
};
export const beat = { hoist: 760, settle: 1500, stagger: 110, flutter: 520, after: 260 };
export const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: rig.gap, rowGap: 10 },
  boat: { alignItems: 'center', justifyContent: 'flex-end' },
  water: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  number: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  mast: { transformOrigin: 'bottom' },
  flag: { position: 'absolute', transformOrigin: 'left' },
});
