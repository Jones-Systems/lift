import { createContext, useContext } from 'react';
import { useTextScale } from '../variants/a/theme';
import { k, light, type Look } from './library.tokens';

/** The app hands its own colors to the library through this. Without it the library uses its own light ones. */
export const LookContext = createContext<Look>(light);
export const useLook = () => useContext(LookContext);
/** True when the words are large enough that things have to stack. */
export const useRoomy = () => useTextScale().fontScale > k.roomy;
