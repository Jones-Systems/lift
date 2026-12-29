import type { StyleProp, ViewStyle } from 'react-native';
import type { PoseId, Stance } from './poses';

export type Crop = 'full' | 'tall' | 'upper' | 'head' | 'hips' | 'feet';
/** The body part a line is drawn at. `plumb` runs from the ankle to the ear, for a view from the side. */
export type Guide = 'shoulders' | 'hips' | 'knees' | 'feet' | 'plumb';
export type Look = Readonly<{
  skin: string; hair: string; top: string; shorts: string; shoe: string; /** What light turns into where it does not reach. */ shade: string; rim: string;
  shadow: string; shadowStrength: number; /** The small muscles. */ mark: string; /** Lines and points. */ guide: string;
}>;
export type Spot = readonly [x: number, y: number];
export type Points = Record<'head' | 'ear' | 'shoulderL' | 'shoulderR' | 'hipL' | 'hipR' | 'kneeL' | 'kneeR' | 'footL' | 'footR', Spot>;
export type PersonProps = {
  look: Look; label: string; pose?: PoseId; stance?: Stance;
  /** Degrees round the person: 0 from the front, 90 from the side, 180 from behind. The front is drawn as in a mirror, your left on the left. */ turn?: number;
  crop?: Crop; /** Points at the top and bottom that something else covers. */ top?: number; bottom?: number;
  /** Shows the movement this many times, then stops. `ask` going up shows it again. */ reps?: number; ask?: number;
  /** Holds the movement this far along, 0 at the start and 1 at its far end, for someone who moves it by hand. */ held?: number | null; /** Turned over, so the other leg does the work. */ flip?: boolean;
  /** A double exposure: where the movement begins, faint, behind where it goes. */ echo?: boolean;
  /** Muscle groups to colour, and which side of the body. */ marks?: readonly string[]; markSide?: 'left' | 'right';
  guides?: readonly Guide[]; calm: boolean; onPoints?: (points: Points) => void; style?: StyleProp<ViewStyle>; testID?: string;
};
