// Tokens for the calm look shared by Report a problem and Membership. Each flow stands in one full-screen tone: a deep spruce for
// reporting, where the copied screen is the bright thing in the room, and warm linen for membership. The only decoration is light,
// and it moves to whatever matters now. Nothing here is used by the other feature flows.
// `npm run check:tokens` scans the views and skips token modules, so every visual number lives in one.
import { t } from '../tokens';

export type ToneName = 'deep' | 'linen';

const deep = {
  /** Page, top to bottom. */
  top: '#294b45', foot: '#142c28',
  text: '#f7f1e5', soft: '#dfe8e2', action: '#f5e3bd',
  /** The main button and the words on it. */
  main: '#f5e6c8', mainPressed: '#e6d3ae', onMain: '#1b332f',
  /** Raised and pressed quiet surfaces on the tone. */
  lift: '#3b5e57', liftPressed: '#43645d', edge: '#8fa89f', quietEdge: '#8fa89f',
  off: '#31524c', offText: '#b4c4bb',
  glow: '#e9cf9b', glowOpacity: 0.16,
} as const;

const linen = {
  top: '#f6efe2', foot: '#e5e5d8',
  text: '#1f3733', soft: '#52655e', action: '#155c4f',
  main: '#1d5a4e', mainPressed: '#164539', onMain: '#fffaf0',
  lift: '#fffcf5', liftPressed: '#ece7d8', edge: '#74857b', quietEdge: '#74857b',
  off: '#e3e0d2', offText: '#55645d',
  glow: '#ffffff', glowOpacity: 0.75,
} as const;

export type Tone = { readonly [K in keyof typeof deep]: K extends 'glowOpacity' ? number : string };
export const tones: Readonly<Record<ToneName, Tone>> = { deep, linen };

export const calm = {
  tones,
  color: {
    /** A lit sheet lying on the deep tone, and the words on it. */
    sheet: '#fbf6ea', sheetDeep: '#efe7d6', sheetPressed: '#f1eadb',
    ink: '#1f3733', inkSoft: '#52655e', inkAction: '#155c4f',
    /** Amber for “not yet” and “not sure”, always with words beside it. */
    amber: '#f5cf93', amberInk: '#7a4a12',
    scrim: 'rgba(14, 30, 27, 0.56)',
    clear: 'rgba(0, 0, 0, 0)',
  },
  /** Titles are set in the quieter of the bundled faces. */
  title: {
    large: { fontFamily: 'SchibstedGrotesk_600SemiBold', letterSpacing: -0.5 },
    small: { fontFamily: 'SchibstedGrotesk_600SemiBold', letterSpacing: -0.2 },
    /** The person's own words, read back. */
    letter: { fontFamily: 'SchibstedGrotesk_400Regular', letterSpacing: 0 },
  },
  shadow: {
    sheet: '0 1px 2px rgba(8, 24, 21, 0.18), 0 18px 44px rgba(8, 24, 21, 0.28)',
    lift: '0 1px 2px rgba(31, 55, 51, 0.06), 0 8px 24px rgba(31, 55, 51, 0.08)',
    focus: '0 2px 6px rgba(8, 24, 21, 0.2), 0 24px 60px rgba(8, 24, 21, 0.36)',
  },
  radius: { sheet: 28, control: 18, field: 20, pill: 999, screen: 34, inner: 14 },
  space: { hair: 2, tight: 6, small: 8, near: 12, base: 16, wide: 24, far: 36 },
  page: { top: 20, bottom: 20, headGap: 4, minHead: 48 },
  target: 48,
  button: { minHeight: 56, paddingX: 24, paddingY: 14, gap: 10, press: 0.985 },
  choice: { minHeight: 52, paddingX: 20, paddingY: 12, gap: 10, tick: 20 },
  dock: { paddingTop: 12, paddingBottom: 14, gap: 4, fade: 28 },
  undo: { minHeight: 48, gap: 12, paddingX: 16 },
  opacity: { pressed: 0.7, off: 0, on: 1 },
  /** The light: an oval this many times the page's width, moved with a slow spring that never bounces. */
  light: { size: 1.9, strongest: 1.3, behind: 0.34, spring: { stiffness: 42, damping: 15, mass: 1 }, fadeMs: 900 },
  /** Words that are part of a picture grow with the text up to this much, and the picture makes room. */
  pictureText: 1.4,
  arrive: { ms: 420, step: 60, rise: 10, from: 0.5 },
  /** A group that has to let something else pass first: unseen, though it can already be used, for this long. */
  follow: { waitMs: 130, waitCalmMs: 230, ms: 300 },
  /** One flow taking the place of the other. */
  crossMs: 160,
  /** Rows moving to their new place when one above them opens or goes. */
  settleMs: 240,
  /** The dark fill that slides under the picked name. */
  slide: { stiffness: 260, damping: 30, mass: 1 },
  /** How long a new screen's main action ignores what may be the second half of a double tap. */
  doubleTapMs: 600,
  /** How far apart the two halves of a double tap can land. */
  doubleTapReach: 32,
  border: { none: 0, control: 1.5, focus: 2 },
  divider: t.stroke.divider,
} as const;

/** One opaque color with another laid over it at `share` strength. */
function blend(under: string, over: string, share: number) {
  const part = (color: string, at: number) => parseInt(color.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => Math.round(part(under, at) * (1 - share) + part(over, at) * share).toString(16).padStart(2, '0')).join('')}`;
}

/** Text and background pairs these flows use. Each must meet WCAG AA (4.5:1); the renderer test measures them. */
export const calmTextPairs: readonly { name: string; text: string; background: string }[] = [
  ...(['deep', 'linen'] as const).flatMap((name) => {
    const tone = tones[name];
    return [
      ...(['top', 'foot', 'lift', 'liftPressed'] as const).flatMap((ground) => (['text', 'soft', 'action'] as const).map((text) => ({ name: `${name}: ${text} on ${ground}`, text: tone[text], background: tone[ground] }))),
      { name: `${name}: main button`, text: tone.onMain, background: tone.main },
      { name: `${name}: main button pressed`, text: tone.onMain, background: tone.mainPressed },
      { name: `${name}: unavailable button`, text: tone.offText, background: tone.off },
    ];
  }),
  ...(['sheet', 'sheetDeep', 'sheetPressed'] as const).flatMap((ground) => (['ink', 'inkSoft', 'inkAction', 'amberInk'] as const).map((text) => ({
    name: `${text} on ${ground}`, text: calm.color[text], background: calm.color[ground],
  }))),
  { name: 'amber on a raised card', text: calm.color.amber, background: tones.deep.lift },
  { name: 'amber on deep', text: calm.color.amber, background: tones.deep.top },
  { name: 'amber on the light of Your reports', text: calm.color.amber, background: blend(tones.deep.top, tones.deep.glow, tones.deep.glowOpacity * 0.7) },
  ...(['text', 'soft', 'action'] as const).map((text) => ({ name: `deep: ${text} in the strongest light`, text: tones.deep[text], background: blend(tones.deep.top, tones.deep.glow, tones.deep.glowOpacity * calm.light.strongest) })),
];
