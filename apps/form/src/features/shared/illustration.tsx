// Illustration and motion renderer seam. Screens render <PaperFigure movement=… /> and nothing else: they
// never import card paths, clip files or a renderer. The default renderer is the Open Mat paper rig
// (react-native-svg + Reanimated, figure/PaperRigSvg.tsx); another renderer (Skia, Rive) is registered
// through IllustrationProvider and draws whatever it supports. Anything it does not support falls back to
// the default, so a missing figure never leaves a hole. Reduce Motion shows the clip's key pose (the rest pose for the
// finish moment) and drops reactions. A demo can be slowed (`tempo`), frozen on its frame (`frozen`) and, held still,
// stepped through its key poses (`pose`).
import { createContext, useContext, useMemo, type ComponentType, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import type { CompiledClip, FigureMovement } from './figure/clip';
import { clipForMovement, clipStandsStill } from './figure/exercises';
import { PaperRigSvg } from './figure/PaperRigSvg';
import { useReduceMotion } from './motionProvider';

export type { FigureMovement } from './figure/clip';
export { figureMovementFor } from './figure/exercises';
export { PAPER_HINGE_SPRING } from './figure/PaperRigSvg';

/** Demo speeds a lifter can choose: the authored speed, then half-speed slow motion for studying form. */
export const FIGURE_TEMPOS = [1, 0.5] as const;
export type FigureTempo = (typeof FIGURE_TEMPOS)[number];

/** Length of one demo loop in milliseconds, so a screen can time "N cycles then still" without reading clip data. */
export function figureCycleMs(movement: FigureMovement): number {
  return clipForMovement(movement).cycleMs;
}

/** Loops a demo of this movement should play when its clip sets a number (the dead bug's loop holds both sides), else null. */
export function figureDemoCycles(movement: FigureMovement): number | null {
  return clipForMovement(movement).demoCycles;
}

/**
 * The movement's key poses for step-through inspection: how many there are, the Reduce Motion key pose (the frame that
 * names the exercise) and the rest pose a loop starts and ends on.
 */
export function figureKeyPoses(movement: FigureMovement): { count: number; keyPose: number; rest: number } {
  const clip = clipForMovement(movement);
  return { count: clip.keys.length, keyPose: clip.keyPoseIndex, rest: clip.stillIndex };
}

/** Whether the finish moment can play from this movement's still pose: true only when it stands on both feet. */
export function figureCanCelebrate(movement: FigureMovement): boolean {
  return clipStandsStill(clipForMovement(movement));
}

export type FigureState = 'still' | 'demo' | 'celebrate';

/** Which still a renderer shows: `rest` (the loop's first key) or `key` (the clip's Reduce Motion key pose). */
export type FigureStillPose = 'rest' | 'key';
/** A one-shot acknowledgment. A change of `key` plays it once; the first key a figure sees never plays. */
export type FigureReaction = { kind: 'nod'; key: number };

export type PoseFigureProps = {
  movement: FigureMovement;
  /** `still` (default) holds the clip's still pose; `demo` loops the exercise; `celebrate` plays the one finish moment. */
  state?: FigureState;
  /** Width in points; height follows the rig's aspect ratio. */
  size: number;
  /** Drives the demo from rep progress (0..1 through one rep) instead of the built-in clock loop. */
  progress?: SharedValue<number>;
  /** Stops the loop on its first pose, for a figure that is off screen or covered. */
  paused?: boolean;
  /** Demo playback rate (1 authored, 0.5 slow motion; see FIGURE_TEMPOS). Changing it keeps the current frame. */
  tempo?: number;
  /** Holds a playing demo on its current frame for inspection; clearing it resumes from that frame. */
  frozen?: boolean;
  /** Step-through inspection: a still figure holds this key pose (0-based, wrapping; see figureKeyPoses). */
  pose?: number;
  /** A small acknowledgment on a still figure. Ignored under Reduce Motion, while paused and while a demo or the finish moment plays. */
  reaction?: FigureReaction;
  /** Hidden from assistive tech unless labelled; the screen's text carries the instruction. */
  decorative?: boolean;
  label?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** What a renderer receives: the request, with Reduce Motion applied, plus the movement's resolved clip. */
export type FigureRendererProps = Omit<PoseFigureProps, 'state' | 'decorative' | 'label' | 'style'> & {
  state: FigureState;
  /** The still a `still` figure holds. PaperFigure picks `key` under Reduce Motion and `rest` otherwise. */
  stillPose: FigureStillPose;
  clip: CompiledClip;
};

export interface IllustrationRenderer {
  id: string;
  supports(movement: FigureMovement, state: FigureState): boolean;
  Figure: ComponentType<FigureRendererProps>;
}

/** The paper rig. It draws every movement: authored clips, or the standing pose where none exists yet. */
export const paperRigRenderer: IllustrationRenderer = {
  id: 'paper-rig-svg',
  supports: () => true,
  Figure: ({ clip, state, stillPose, reaction, size, progress, paused, tempo, frozen, pose, testID }) => (
    <PaperRigSvg clip={clip} state={state} stillPose={stillPose} reaction={reaction} size={size} progress={progress} paused={paused}
      tempo={tempo} frozen={frozen} pose={pose} testID={testID} />
  ),
};

const RendererContext = createContext<readonly IllustrationRenderer[]>([]);

/**
 * Registers renderers for the figures below it, tried in order before the paper rig. Mounted by
 * FoundationProvider (`renderers` prop); nest it to scope a renderer to one subtree.
 */
export function IllustrationProvider({ renderers, children }: { renderers?: readonly IllustrationRenderer[]; children: ReactNode }) {
  const parent = useContext(RendererContext);
  const value = useMemo(() => (renderers?.length ? [...renderers, ...parent] : parent), [renderers, parent]);
  return <RendererContext.Provider value={value}>{children}</RendererContext.Provider>;
}

/** The renderer that will draw a movement in a state: the first registered one that supports it, else the paper rig. */
export function useIllustrationRenderer(movement: FigureMovement, state: FigureState): IllustrationRenderer {
  const registered = useContext(RendererContext);
  return registered.find((renderer) => renderer.supports(movement, state)) ?? paperRigRenderer;
}

/** The one figure component. Decorative unless given a `label`; Reduce Motion holds the clip's key pose. */
export function PaperFigure({ movement, state = 'still', size, progress, paused, tempo, frozen, pose, reaction, decorative, label, testID, style }: PoseFigureProps) {
  const reduceMotion = useReduceMotion();
  const effective: FigureState = reduceMotion ? 'still' : state;
  // Reduce Motion: a figure that would show or play its exercise holds the clip's key pose, the one frame that says what
  // the exercise is. The finish moment keeps the rest pose, so a celebration never freezes mid-exercise.
  const stillPose: FigureStillPose = reduceMotion && state !== 'celebrate' ? 'key' : 'rest';
  const renderer = useIllustrationRenderer(movement, effective);
  const clip = clipForMovement(movement);
  const labelled = !!label && !decorative;
  const a11y = labelled
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
    : { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  const Figure = renderer.Figure;
  return (
    <View testID={testID} style={style} pointerEvents="none" {...a11y}>
      <Figure movement={movement} state={effective} stillPose={stillPose} reaction={reduceMotion ? undefined : reaction} size={size}
        progress={progress} paused={paused} tempo={tempo} frozen={frozen} pose={pose} clip={clip}
        testID={testID ? `${testID}-${renderer.id}` : undefined} />
    </View>
  );
}

/** The engineering spec's name for the same component. */
export const PoseFigure = PaperFigure;
