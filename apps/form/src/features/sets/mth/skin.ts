import { createContext, useContext } from 'react';
import { skins, type Skin } from './tokens';

export const SkinContext = createContext<Skin>(skins.standard);
export const useSkin = (): Skin => useContext(SkinContext);
