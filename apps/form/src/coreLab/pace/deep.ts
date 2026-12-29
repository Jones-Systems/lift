// Pace while someone trains: the same tokens with the lights down. A file that only shows inside the open workout imports
// `p` from here instead of `./kit`, and wraps nothing: `<Skin deep>` around the workout turns every shared control too.
import { p as day } from './pace.tokens';

export const p = {
  ...day,
  theme: {
    ...day.theme,
    accent: '#f0c9a4', action: '#f2dcc0', onAction: '#1b2a33', ink: '#f6f0e7', muted: '#c3cdd0', card: '#ffffff1a', soft: '#ffffff1f', line: '#ffffff33',
    /** Solid, for sheets. */ paper: '#22394a',
  },
  /** While a set is on. */
  light: ['#1a2f3d', '#24414f', '#3a5158'],
  /** Between sets. */
  dusk: ['#2b3a47', '#54494a', '#7a5a48'],
  color: {
    ...day.color,
    actionPressed: '#dcc3a3',
    sun: '#e0b566', sunBed: '#e0b56640', sunDeep: '#f0d29a',
    coral: '#d98f6e', coralBed: '#d98f6e40', coralDeep: '#f0bda4',
    sky: '#7fb6bc', skyBed: '#7fb6bc40', skyDeep: '#b4dbdf',
    mint: '#a9ba7c', mintBed: '#a9ba7c40', mintDeep: '#d0dcac',
    lilac: '#9aa6cb', lilacBed: '#9aa6cb40', lilacDeep: '#ccd4ec',
    scrim: '#08121999',
  },
} as const;
