// The look shared by the ten versions: cool white, deep blue-grey ink and one steel-blue accent, on the app's own type and
// round shapes. The three design versions start from this and change light, material, lettering and how the body is lit.
import { createContext, useContext } from 'react';
import { tone } from './tokens';

export type BodyLook = {
  sky: readonly [string, string]; mat: string; matEdge: string; main: readonly [string, string, string]; help: readonly [string, string, string];
  top: string; trim: string; shorts: string; shoe: string; plate: string; plateInner: string;
};
export type Theme = {
  id: string; page: string; /** The page while resting. */ rest: string; surface: string; sunken: string; ink: string; soft: string; line: string; accent: string; onAccent: string; tint: string;
  title: string; number: string; body: string; strong: string; radius: number; button: number; shadow: string; lift: string; look: BodyLook;
  /** How the plus and minus sit: two round buttons, or one long capsule. */ stepper: 'round' | 'capsule';
};
const look: BodyLook = {
  sky: ['#eef4f8', '#dfe9f0'], mat: '#c3d3df', matEdge: '#a9bdcc', main: ['#8fb4d0', '#4d86ae', '#1f5b87'], help: ['#c3d4e0', '#9db8cb', '#7d9db5'],
  top: tone.topSteel, trim: '#d7e0e7', shorts: '#3d5163', shoe: '#5c6f7f', plate: '#4a5f70', plateInner: '#9fb3c2',
};
export const steel: Theme = {
  id: 'steel', page: '#f4f8fb', rest: '#e3edf4', surface: '#ffffff', sunken: '#e8eff5', ink: '#1c2d3b', soft: '#4d6173', line: '#cfdbe4', accent: '#235f8b', onAccent: '#ffffff', tint: '#dbe8f2',
  title: 'Bricolage700', number: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', radius: 26, button: 29,
  shadow: '0 1px 2px rgba(28,45,59,0.05), 0 8px 24px rgba(28,45,59,0.07)', lift: '0 -10px 34px rgba(28,45,59,0.13)', look, stepper: 'round',
};
export const ThemeContext = createContext<Theme>(steel);
export const useTheme = () => useContext(ThemeContext);
