import { StyleSheet } from 'react-native';
import type { Joint } from '../../features/shared/figure/rig';
import { c } from './tokens';

/** A lit figure whose bands of light leave thin exposures behind them, like one long photograph of a movement. */
export const figure = {
  near: { skin: '#EBC6AA', skinShade: '#CDA085', shirt: '#F4F6EE', shirtShade: '#BFC9B9', trousers: '#87978A', trousersShade: '#5A6A5F', shoe: '#C4CCBE', sole: c.ink },
  far: { skin: '#BA957F', skinShade: '#977662', shirt: '#A3AE9F', shirtShade: '#879382', trousers: '#4F5D55', trousersShade: '#404C46', shoe: '#858F82', sole: '#A3AE9F' },
  hair: '#453D39', hairLight: '#8A8079', grey: '#B3ACA4', brow: '#4A413C', eye: '#2B2624', crease: '#B4866C',
  light: c.lime, trailHot: c.limeLight, templeGlow: 0.2,
  /** Exposures behind the figure: how far back in the loop each one is, newest first, two per layer. */
  exposures: [[0.02, 0.041], [0.064, 0.089], [0.116, 0.145], [0.176, 0.21]] as const,
  exposureOpacity: [0.9, 0.66, 0.42, 0.22] as const, exposureWidth: 1.9, glowWidth: 8, glowOpacity: 0.16,
  /** Total joint travel, in rig units, at which an exposure is fully lit. Standing still leaves no smear. */
  litAt: 90,
  iron: '#3D4540', ironFace: '#525B55', ironCore: '#232826', edge: c.peach, bar: '#B4BDB1',
  /** The peach edge of a plate, in rig units: fine when large, heavier in a mark so the weight still shows. */
  edgeFine: 1.7, edgeBold: 3.6, boldBelow: 100,
  lowRise: 0.2,
  /** Below this size a trail would only be noise. */
  trailFrom: 96,
  /** A finished set leaves a few thin lines of light, in steps to either side, that drift apart and fade. */
  drift: [-2, 2, -1, 1] as const, driftMs: 1300, driftReach: 0.11, driftOpacity: 0.8,
  /** The finish: up onto the toes and down again, arms opening slowly, with the light left at five points on the way. */
  opened: { spine: -5, neck: -8, shoulderNear: -46, elbowNear: 8, wristNear: 0, shoulderFar: 104, elbowFar: 12, wristFar: -14 } as Partial<Record<Joint, number>>,
  riseMs: 1900, holdMs: 700, settleMs: 1500, heel: -17,
  waymarks: [0.1, 0.3, 0.5, 0.7, 0.88] as const, waymarkOpacity: [0.2, 0.3, 0.42, 0.56, 0.72] as const,
} as const;

export const figureStyles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  behind: { right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  drifting: { position: 'absolute' },
});
