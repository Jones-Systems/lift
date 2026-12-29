/** The one person of these pages: the app's 3D figure, in a plain long-sleeved top and trousers, with no floor or scenery. */
export type PersonProps = {
  move: 'reverse-lunge' | 'calf-raise';
  /** `show` does the movement twice and then stands still; `stand` only stands; a number holds that moment of it. */
  mode: 'show' | 'stand' | number;
  /** Change it to see the movement again. */ again?: number;
  yaw?: number; pitch?: number; zoom?: number;
  /** Points at the top and bottom that words cover. The person is framed between them. */ top?: number; bottom?: number;
  calm: boolean; label: string;
};
