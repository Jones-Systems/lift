// What the figure can show. Light on purpose: a screen may ask this without loading the figure.
export type FigureMove = string;
/** The movements that have been looked at from several sides and passed the engine's own checks. */
export const FIGURE_MOVES = ['chair-squat', 'dumbbell-squat', 'hip-hinge', 'dumbbell-rdl', 'reverse-lunge', 'calf-raise', 'push-up', 'counter-push-up', 'dumbbell-row', 'overhead-press', 'biceps-curl', 'lateral-raise'] as const;
export const hasFigure = (id: string): boolean => (FIGURE_MOVES as readonly string[]).includes(id);
/** The model's files ask for this line wherever the figure is shown. */
export const FIGURE_CREDIT = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';
