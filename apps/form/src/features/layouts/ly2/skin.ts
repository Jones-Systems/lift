// How the versions are dressed. All ten are the same app: Open Mat's cream paper, deep-green ink, one green accent and its quiet mint,
// with a serif for titles and more air. Versions 1 to 7 share `paper`; 8, 9 and 10 each shift one thing and stay light.
import { skin as app } from '../../../variants/d/tokens';
import type { Look } from './person/types';

export type Skin = Readonly<{
  id: 'paper' | 'mint' | 'white' | 'cream'; /** Page, a second page tone, and a tone for things on top of it. */ page: string; page2: string; lift: string;
  ink: string; soft: string; /** The one accent, its lower edge, and words on it. */ deep: string; lip: string; onDeep: string; /** Words that can be tapped. */ link: string; hair: string;
  title: string; italic: string; read: string; text: string; strong: string; look: Look;
}>;

/** The app's 3D person in calm training clothes: an oatmeal top and slate-blue shorts. */
const person: Look = {
  skin: '#cd987a', hair: '#43332f', top: '#e9e0cd', shorts: '#5f7f8c', shoe: '#8b9698', shade: '#a08a86', rim: '#fff6e6', shadow: '#1d4a55', shadowStrength: 0.2, mark: app.action, guide: app.action,
};
export const paper: Skin = {
  id: 'paper', page: app.paper, page2: app.quiet, lift: '#ffffff', ink: app.ink, soft: app.soft, deep: app.action, lip: app.actionLip, onDeep: app.onAction, link: app.action, hair: '#c9dfd6',
  title: 'Newsreader400', italic: 'NewsreaderItalic', read: 'NewsreaderText', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', look: person,
};
/** One calm mint across the whole screen, white for what stands on it, and answers in italics. */
export const mint: Skin = { ...paper, id: 'mint', page: '#d9ede5', page2: '#ffffff', lift: '#ffffff', soft: '#41605a', link: '#0a5f4c', hair: '#a9cbbf', look: { ...person, top: '#f6f1e6', shorts: '#4f7482', shadowStrength: 0.24 } };
/** White paper and nothing on it but words: choices are marked by the accent and a line, never by a filled shape. */
export const white: Skin = { ...paper, id: 'white', page: '#ffffff', page2: '#ffffff', lift: '#ffffff', hair: '#dbe5e1', title: 'Newsreader300', text: 'AtkinsonNext400', look: { ...person, top: '#dfe5e4', shorts: '#8096a0', shoe: '#9aa5a8', shade: '#a99a98', shadowStrength: 0.16 } };
/** The app's cream over the whole screen for the moment of a question, the question itself very large. */
export const cream: Skin = { ...paper, id: 'cream', page: '#fbeed3', page2: '#fffaf0', lift: '#ffffff', soft: '#5a5f4e', hair: '#e2d3b2', title: 'Newsreader300', look: { ...person, top: '#ffffff', shorts: '#5f7f8c', shadowStrength: 0.22 } };
