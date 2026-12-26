// Tokens for the friendly look shared by Report a problem and Membership: a bright paper-cut world in Form's
// own colour family (deep green ink and action on warm paper, quiet mint, sunrise gold, ember, clear morning
// blue) with the paper figure's shirt, skin, trousers and mat. No bright red, pink or purple. Everything here belongs to these two flows only; the shared feature-flow tokens stay as they are.
// `npm run check:tokens` scans the views and skips token modules, so every visual number lives in one.
import { t } from '../tokens';

export const friendly = {
  color: {
    /** Page: warm morning light at the top that turns to soft aqua lower down. */
    dawn: '#fffaef',
    day: '#f2f8f5',
    white: '#ffffff',
    /** Rolling paper hills, back to front. The front hill carries the buttons. */
    hillFar: '#e6f1ec',
    hillMid: '#d5e9dc',
    hillNear: '#c5e0cf',
    grass: '#65a581',
    leaf: '#2a7251',
    /** Accents. Soft versions sit behind text; full versions are for artwork. */
    sun: t.color.art.shirt,
    sunSoft: '#ffecca',
    coral: '#d8623f',
    coralDeep: '#a34e37',
    coralSoft: '#ffe7d3',
    skin: t.color.art.skin,
    blue: t.color.art.trousers,
    blueSoft: '#dcebef',
    aqua: '#b8dfe2',
    aquaSoft: t.color.art.mat,
    ink: t.color.ink,
    secondary: '#48645e',
    action: t.color.action,
    onAction: t.color.onAction,
    /** Pale cut edge every paper piece shares. */
    cut: '#fffdf6',
    shade: '#193d381f',
  },
  /** Soft ink-tinted lift: paper resting on paper, never a hard outline. */
  shadow: {
    paper: '0 2px 3px rgba(25, 61, 56, 0.07), 0 8px 20px rgba(25, 61, 56, 0.09)',
    lifted: '0 4px 8px rgba(25, 61, 56, 0.08), 0 18px 36px rgba(25, 61, 56, 0.16)',
  },
  radius: { bubble: 28, piece: 24, pill: 999 },
  space: { gutter: 20, gutterCompact: 16, gap: 12, wide: 20, tight: 8, hair: 4 },
  target: 48,
  /** How long a new screen's main action ignores what may be the second half of a double tap. */
  doubleTapMs: 450,
} as const;

/** Text and background pairs these flows use. Each must meet WCAG AA (4.5:1); the renderer test measures them. */
export const friendlyTextPairs: readonly { name: string; text: string; background: string }[] = (
  ['dawn', 'day', 'white', 'hillFar', 'hillMid', 'hillNear', 'sunSoft', 'coralSoft', 'blueSoft', 'aquaSoft'] as const
).flatMap((surface) => (['ink', 'secondary', 'action'] as const).map((text) => ({
  name: `${text} on ${surface}`, text: friendly.color[text], background: friendly.color[surface],
})));
