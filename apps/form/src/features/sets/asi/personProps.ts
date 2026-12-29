export type FirstMove = 'squat' | 'calf-raise' | 'reverse-lunge';
export type PersonProps = { move: FirstMove; /** Points at the top and foot that words cover. */ top: number; bottom: number; calm: boolean; label: string };
