/** A figure doing one movement. Drawn by the shared 3D figure; the size comes from the parent. */
export type MovementPlateProps = {
  /** An id from figure/movements.ts. */
  move: string;
  /** `play` repeats the movement; `still` holds its clearest moment. Reduced motion always holds still. */
  mode: 'play' | 'still';
  reduceMotion: boolean;
  /** The tone behind the figure, so it stands in the page and not in a box. */
  background: string;
  label: string;
  /** Called once when no figure can stand here: no 3D on this device, a failed download, or a movement it cannot show. */
  onUnavailable?: () => void;
  testID?: string;
};
