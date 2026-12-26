export type ScreenId = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
export type DirectionId = 'a' | 'b' | 'c' | 'd';
export type VariantProps = {
  initialScreen?: ScreenId;
  initialState?: string;
  showcase?: boolean;
  onScreenChange?: (screen: string) => void;
  /** Names a view that covers the screen, such as a list of movements, or null when none does. */
  onOverlayChange?: (name: string | null) => void;
};
