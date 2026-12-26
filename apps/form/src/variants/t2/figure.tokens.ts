import { StyleSheet } from 'react-native';
import { c } from './tokens';

/** A lit figure whose bands of light leave thin exposures behind them, like one long photograph of a movement. */
export const figure = {
  near: { skin: '#F4D2B8', skinShade: '#D9AE93', shirt: '#F9FBF3', shirtShade: '#C6D0BF', trousers: '#8B9C8D', trousersShade: '#5F7063', shoe: c.lime, sole: c.ink },
  far: { skin: '#B08D7A', skinShade: '#94735F', shirt: '#A9B4A4', shirtShade: '#8D9988', trousers: '#53625A', trousersShade: '#43504A', shoe: '#93B54C', sole: '#A9B4A4' },
  hair: '#4B3B5C', hairLight: '#6B5880', ear: '#DDB298', brow: '#4B3B5C',
  light: c.lime, trailHot: c.limeLight,
  /** Exposures behind the figure: how far back in the loop each one is, newest first, two per layer. */
  exposures: [[0.02, 0.041], [0.064, 0.089], [0.116, 0.145], [0.176, 0.21]] as const,
  exposureOpacity: [0.9, 0.66, 0.42, 0.22] as const, exposureWidth: 1.9, glowWidth: 8, glowOpacity: 0.16,
  /** Total joint travel, in rig units, at which an exposure is fully lit. Standing still leaves no smear. */
  litAt: 90,
  iron: c.peach, ironShade: '#D98C63', ironCore: '#6E4530', bar: '#E9EEE2',
  lowRise: 0.2,
  /** Below this size a trail would only be noise. */
  trailFrom: 96,
  /** After-images of a finished set, in steps to either side, farthest first. */
  burst: [-4, 4, -3, 3, -2, 2, -1, 1] as const, burstMs: 1100,
} as const;

export const figureStyles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  burst: { right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  flung: { position: 'absolute' },
});
