// How the person is dressed and lit. Colours only read the pose, so nothing here can change a movement.
import { bodyPalette } from './tokens';

export type Look = Readonly<Record<'skin' | 'lip' | 'hair' | 'hairDark' | 'brow' | 'eyeWhite' | 'iris' | 'lash' | 'shirt' | 'trousers' | 'shoe' | 'sole' | 'shadeTint' | 'rim' | 'shadow' | 'steel' | 'handle' | 'plate' | 'plateInner' | 'bench', string>> & { readonly shade: number };
export const LOOK: Look = bodyPalette;
