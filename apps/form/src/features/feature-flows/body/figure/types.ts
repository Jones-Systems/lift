import type { StyleProp, ViewStyle } from 'react-native';
import type { Row } from './poses';

/** Where the tape lies: round the trunk at a height, or round the left thigh or upper arm. See `BANDS` in `views.ts`. */
export type Band = { on: 'trunk' | 'thigh' | 'arm'; at: number };
/** A plain solid beside the figure: a box, or a round bar along `dir`. Metres; x is to the body's left, y up, z forward. */
export type Solid = { kind: 'box' | 'rod'; at: readonly number[]; /** Half sizes. A rod is long along `dir` and round by the second. */ size: readonly number[]; dir?: readonly number[]; color: string; /** 1 takes no light and shade. */ flat?: number };
/**
 * How the body is seen. The camera has no perspective, so a metre is `perMetre` points everywhere, and `focus` (in metres)
 * is drawn at `x`, `y` in points from the top left of the figure's box. Lines laid over the picture are therefore exact.
 */
export type FigureView = { /** SIDE (facing right), FRONT, or anything between, in radians. */ yaw: number; pitch: number; perMetre: number; x: number; y: number; focus: readonly [number, number, number] };
/** What a playing rep shows right now. */
export type LiveBody = { row: Row; ghost: Row | null; /** 0 to 1: how strongly the paler second body shows. */ ghostStrength: number };
export type LiveSource = { get: () => LiveBody; subscribe: (listener: () => void) => () => void; /** The saved picture closest to this moment, for where live 3D cannot run. */ still?: () => StillId };
export type StillId = 'front' | 'side' | 'ready' | 'half' | 'low';
export type FigureProps = {
  /** A pose from `poses.ts`. When it changes, the body moves there by its joints. */ pose?: Row;
  /** Or a rep that plays: the body follows it exactly. */ live?: LiveSource;
  /** Whether the barbell is drawn. */ bar?: boolean;
  view: FigureView; band?: Band | null; solids?: readonly Solid[];
  /** A slow, small breath, for a body that stands and waits. Reduce Motion holds it still. */ breathe?: boolean;
  /** How long a change of pose, view or tape takes. */ glideMs?: number;
  /** The picture used where live 3D cannot run. */ still: StillId;
  /** One plain sentence for assistive tech. Leave it empty when the words beside it already say it. */ label?: string;
  /** Called once, when the body (or the picture in its place) is on screen. */ onReady?: () => void;
  testID?: string; style?: StyleProp<ViewStyle>;
};
