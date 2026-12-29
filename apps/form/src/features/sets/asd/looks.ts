// The three visual styles. Every colour, letter size and corner of the ten takes is decided here.
export type Role = 'title' | 'number' | 'head' | 'body' | 'strong' | 'small' | 'smallStrong';
export type Look = {
  id: 'standard' | 'refined' | 'clinical';
  paper: string; lifted: string; quiet: string; quietDown: string; ink: string; soft: string; deep: string; deepDown: string; onDeep: string; wash: string; alert: string; alertWash: string; scrim: string;
  type: Record<Role, readonly [size: number, line: number, family: string]>; corner: number; small: number; edge: number;
};
const read = 'AtkinsonNext400', readStrong = 'AtkinsonNext600', big = 'Bricolage700';
/** One app in three small shifts: the type, the spacing, how much sits on a screen, and the one accent. Always light. */
export const LOOKS: Record<Look['id'], Look> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', lifted: '#ffffff', quiet: '#e4ecee', quietDown: '#d2dfe2', ink: '#193d38', soft: '#48615c', deep: '#0b6957', deepDown: '#084d40', onDeep: '#ffffff', wash: '#d9ebe2', alert: '#8f3c12', alertWash: '#f8e9dd', scrim: '#193d3873',
    type: { title: [31, 36, big], number: [44, 48, big], head: [20, 26, readStrong], body: [17, 25, read], strong: [17, 25, readStrong], small: [16, 22, read], smallStrong: [16, 22, readStrong] }, corner: 26, small: 16, edge: 22,
  },
  refined: {
    id: 'refined', paper: '#faf7f0', lifted: '#fffdf8', quiet: '#ebe8dd', quietDown: '#dedace', ink: '#1f3a35', soft: '#525f58', deep: '#1e4a41', deepDown: '#12352e', onDeep: '#fffdf8', wash: '#e2e6cf', alert: '#85391b', alertWash: '#f5e6da', scrim: '#1f3a3566',
    type: { title: [34, 41, 'AsdNewsreader500'], number: [46, 52, 'AsdNewsreader500'], head: [23, 30, 'AsdNewsreader500'], body: [18, 28, read], strong: [18, 28, readStrong], small: [16, 24, read], smallStrong: [16, 24, readStrong] }, corner: 24, small: 14, edge: 28,
  },
  clinical: {
    id: 'clinical', paper: '#f5f8fa', lifted: '#ffffff', quiet: '#e0e9ef', quietDown: '#cedbe4', ink: '#1d2f3d', soft: '#4b6070', deep: '#23608f', deepDown: '#184768', onDeep: '#ffffff', wash: '#d5e6f3', alert: '#93401a', alertWash: '#f7e8de', scrim: '#1d2f3d73',
    type: { title: [27, 32, big], number: [42, 46, big], head: [18, 24, readStrong], body: [16, 23, read], strong: [16, 23, readStrong], small: [16, 22, read], smallStrong: [16, 22, readStrong] }, corner: 22, small: 14, edge: 18,
  },
};
/** The refined take's title letter, under the Open Font License beside it. */
export const FONTS = { AsdNewsreader400: require('./fonts/Newsreader400.ttf'), AsdNewsreader500: require('./fonts/Newsreader500.ttf') };
