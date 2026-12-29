// What a page may ask of the moving figure. The live body is web only (index.web.tsx); every other place gets a calm,
// empty stand-in with the same size and the same words for a screen reader (index.tsx).
import header from '../../../../assets/figure/figure.json';

export type FigureMove = 'sit-to-stand' | 'squat' | 'hinge' | 'push-up' | 'row' | 'press' | 'calf-raise' | 'lunge' | 'carry';

export type MoveFigureProps = {
  move: FigureMove;
  /** In points. The width is whatever the parent gives. */ height: number;
  /** False holds the figure still at the most telling moment of the movement. */ playing: boolean;
  /** A tap on the figure that was not a drag. */ onToggle?: () => void;
  /** The page behind the figure: `light` for paper, `deep` for the deep green. */ tone?: 'light' | 'deep';
  /** For people who asked for less motion: always a still, and changes happen at once. */ calm?: boolean;
  /** What a screen reader says for the figure. */ label: string;
};

/** The credit the model's licence asks for. Any page that shows the figure must show it. */
export const FIGURE_CREDIT: string = header.attribution;
