// What the figure wears and how the light falls. Every colour of the figure lives here.

/** One word changes the skin; every tone is lit the same way. */
export const SKIN_TONES = { fair: '#d6b09a', light: '#c8a089', medium: '#b98463', brown: '#93603f', deep: '#64402c' } as const;
export type SkinTone = keyof typeof SKIN_TONES;
export const SKIN_TONE: SkinTone = 'light';

export type Look = { skin: string; hair: string; brow: string; tee: string; shorts: string; sock: string; shoe: string; sole: string; iron: string; steel: string; pad: string; frame: string; wood: string; /** The shadow on the floor, and how dark it is. */ shadow: string; shade: number; /** Light from behind that parts the figure from a dark page. */ rim: number };
const PERSON = { hair: '#8b8781', brow: '#6f655d', shoe: '#d9d3c5', sole: '#f0ece2' };
/** On paper: a deep green shirt and charcoal shorts. */
const ON_LIGHT: Look = { ...PERSON, skin: '', tee: '#2f4c44', shorts: '#3b4245', sock: '#4a5053', iron: '#33383b', steel: '#a9aeb0', pad: '#3a4144', frame: '#6b7275', wood: '#8f7355', shadow: '#24332f', shade: 0.42, rim: 0 };
/** On a deep tone the same clothes would vanish, so the shirt turns to oat and the shorts to a soft grey-green. */
const ON_DARK: Look = { ...PERSON, skin: '', shoe: '#aaa598', sole: '#c9c4b7', tee: '#b5ae9b', shorts: '#5f6d69', sock: '#a9a497', iron: '#5b6669', steel: '#c3c8c8', pad: '#5b6669', frame: '#8c9698', wood: '#a58d70', shadow: '#030a09', shade: 0.62, rim: 0.3 };

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
/** How light a page colour is, 0 to 1. Anything but a six-figure hex counts as paper. */
export const lightness = (hex: string): number => (/^#[0-9a-f]{6}$/i.test(hex) ? rgb(hex).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0) : 1);
export function lookOn(background: string, tone: SkinTone = SKIN_TONE): Look {
  return { ...(lightness(background) < 0.4 ? ON_DARK : ON_LIGHT), skin: SKIN_TONES[tone] };
}
