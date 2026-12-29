// What the flow asks of the 3D person. The flow owns the words; this folder owns the body, its light and its clothes.
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * `rise`: standing up from a dining chair, arms forward. `balance`: one foot lifted behind, beside a kitchen counter.
 * `reach`: both arms raised. `stand`: quiet standing. `hinge`, `press`, `row`, `heel`, `carry`: movements in the plan.
 */
export type PersonMove = 'stand' | 'rise' | 'balance' | 'reach' | 'hinge' | 'press' | 'row' | 'heel' | 'carry' | 'curl';

/** What the answers say is there, so the picture never shows something else than the words. */
export type Scene = Readonly<{
  /** What the person rises from. Left out: a dining chair. */ seat?: 'cushion' | 'bed' | 'box';
  /** What is beside or in front of the person. Left out: a kitchen counter. */ support?: 'wall' | 'rail' | 'table';
  /** Arms stop at shoulder height instead of going overhead. */ low?: boolean;
}>;

export type PersonProps = Readonly<{
  scene?: Scene;
  /** Whether dumbbells are held. Left out, each movement decides. */ load?: boolean;
  move: PersonMove;
  /** `play` repeats the movement slowly; `still` holds `at` (0 start, 1 the far end), gliding there when `at` changes. */
  mode: 'play' | 'still';
  at?: number;
  /** `deep` stands in a dark quiet room, `paper` in a light one. The canvas itself is transparent. */
  tone: 'deep' | 'paper';
  /** The easier version of a check-in: hands on the chair's armrests, or fingertips on the counter. */
  easier?: boolean;
  /** Which of the adults to show. */
  person?: 'one' | 'two' | 'three';
  /** People can turn the figure by dragging it sideways. */
  turnable?: boolean;
  /** Larger brings the person closer. 1 fits the whole movement. */
  zoom?: number;
  /** Look at this height in metres instead of the middle of the movement. */
  focusY?: number;
  /** Moves the person right by this share of the view's width. */
  shift?: number;
  reduceMotion?: boolean;
  label: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}>;
