// What the 3D person wears, and the light around them. The page's own paper is the backdrop, so no box shows.
export type Look = Readonly<{
  /** The one tone behind the person, and the same tone close behind them. */ tone: string; glow: string;
  skin: string; lip: string; hair: string; face: string; top: string; trim: string; shorts: string; sock: string; shoe: string; sole: string;
  /** What a colour turns into where the light does not reach. */ shadeTint: string; rim: string; /** The shadow on the floor. */ shadow: string; shade: number;
  steel: string; plate: string; plateInner: string; bench: string;
}>;
const clothes = {
  skin: '#c08d6e', lip: '#9a5f4e', hair: '#3a302c', face: '#2b2422', top: '#8fa6a8', trim: '#7d9597', shorts: '#34474d', sock: '#d9ddd9', shoe: '#55666a', sole: '#d9ddd9',
  shadeTint: '#8a8791', steel: '#c3cccd', plate: '#3f5055', plateInner: '#52656a', bench: '#4a5b60', rim: '#ffffff', shadow: '#274148', shade: 0.28,
} as const;
export const lookOn = (paper: string): Look => ({ ...clothes, tone: paper, glow: paper });
