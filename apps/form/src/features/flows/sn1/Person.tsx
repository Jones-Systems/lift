// On a phone build and in tests there is no live 3D person yet. The movement's name and cue carry the screen on their own.
export type PersonProps = {
  move: string; /** Holding dumbbells. */ loaded: boolean; tone: number; /** Parts of the screen that words cover, in points. */ top: number; bottom: number;
  playing: boolean; /** Called when the figure has shown its few repetitions. */ onShown: () => void; /** Shows the far end of the movement while still, for Reduce Motion. */ calm: boolean; visible: boolean; /** Only the tone shows, because there is no room for the person. */ hidden: boolean; label: string; onLive: () => void;
};
export function Person(_: PersonProps) { return null; }
