import { StyleSheet } from 'react-native';
import { sea } from './swell.tokens';

export const crossing = {
  painting: 1.42, look: 0.12, lap: 58, boat: 82, hull: 34, start: 0.8, home: 0.09,
  /** Seconds of rest left when the lighthouse starts calling the boat in. */
  near: 5, flock: [40, 130], beam: 210, moored: 7, small: 15, tick: 1000,
} as const;
export const beams = 'M0 0L-150 -34V30ZM0 0L150 -30V34Z';
export const call = { from: { opacity: 0.2, transform: [{ rotate: '-7deg' }] }, to: { opacity: 0.8, transform: [{ rotate: '7deg' }] } };
export const bob = { from: { transform: [{ translateY: -2 }] }, to: { transform: [{ translateY: 3 }] } };
export const tempo = { bob: 1900, call: 900 };

export const s = StyleSheet.create({
  view: { flexGrow: 1 },
  sea: { position: 'absolute', left: 0, right: 0, bottom: 0, height: sea, overflow: 'hidden' },
  boat: { position: 'absolute', left: 0, alignItems: 'center' },
  tag: { textAlign: 'center' },
  mirror: { transform: [{ scaleX: -1 }] },
  lamp: { position: 'absolute' },
});
