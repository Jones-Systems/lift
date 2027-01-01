// ON4 "Questions first" wears the app's own look: color, lettering and spacing come from the shared Open Mat tokens, so
// onboarding changes when the app does. Only sizes that no other screen needs are added here.
import { t } from '../shared/tokens';

const c = t.color;
export const color = {
  paper: c.canvas, card: c.surface, sunk: '#f1f6f3', ink: c.ink, soft: c.secondary, line: c.line, edge: c.controlBorder,
  accent: c.action, pressed: c.actionPressed, tint: c.selection, onAccent: c.onAction, warn: c.error, warnTint: c.errorSurface, scrim: '#193d3873', clear: c.transparent, press: '#dcebe4',
} as const;

/** Apple's own sheets and alerts, shown as they look on a phone. Never used for Form's parts. */
export const ios = {
  font: 'System', blue: '#007AFF', green: '#34C759', text: '#000000', soft: '#6C6C70', group: '#F2F2F7', card: '#FFFFFF', line: '#C6C6C8', off: '#E9E9EA', alert: '#F9F9F9', health: '#FF2D55',
  radius: 14, row: 12, width: 270, title: 17, body: 13, button: 17, lineTitle: 22, lineBody: 18, lineButton: 22, hit: 44, toggle: 51, toggleH: 31, knob: 27, big: 28, bigLine: 34, heart: 56, grow: 1.35,
} as const;
/** Facebook's own button values, from Meta's published iOS SDK. */
export const meta = { blue: '#1877F2', white: '#FFFFFF', size: 19, line: 24, logo: 24, gap: 10 } as const;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40 } as const;
export const round = { s: t.radius.small, m: t.radius.notice, l: t.radius.message, sheet: t.radius.sheet, button: t.radius.button, full: t.radius.capsule, bar: 3 } as const;
export const size = {
  gutter: 22, header: 48, target: 48, button: 56, field: 56, option: 64, maxWidth: 560, phone: t.layout.viewport.width, phoneHigh: t.layout.viewport.height, safeTop: t.layout.viewport.safeTop, safeBottom: t.layout.viewport.safeBottom,
  progress: 4, mark: 24, line: 1, edge: 1.5, icon: 24, small: 18, mic: 44,
  still: 150, stillSmall: 64, swap: 112, opening: 232, hello: 188, figure: 360, figureWide: 125, spot: 18, tileIcon: 40, trayIcon: 30,
  tick: 11, dial: 60, ruler: 34, needle: 3, knob: 48, wave: 76, bar: 3.5, pitch: 7, bars: 46, barMin: 3, week: 92, day: 44,
  signW: 300, signH: 50, signGap: 12, toggle: 52, toggleH: 32, thumb: 26, popup: 380, kg: 44,
} as const;
export const middle = '50%' as const;
export const see = { off: 0.45, press: 0.72, faint: 0.35, half: 0.55 } as const;

const scaled = (role: 'pageTitle' | 'sectionTitle' | 'stat' | 'body' | 'bodyStrong' | 'button' | 'meta' | 'caption', most: number) => { const r = t.type[role]; return [r.fontSize, r.lineHeight, r.fontFamily, r.letterSpacing, most] as const; };
/** The app's own text roles: [size, line height, family, letter spacing, largest text scale]. */
export const type = {
  hero: scaled('pageTitle', 1.3), title: [29, 34, t.font.display, -0.4, 1.4] as const, number: [44, 50, t.font.display, -0.8, 1.35] as const, heading: [20, 25, t.font.display, -0.2, 1.6] as const,
  body: scaled('body', 2), strong: scaled('bodyStrong', 2), button: scaled('button', 1.6), field: [17, 24, t.font.textRegular, 0, 1.6] as const, spoken: [22, 30, t.font.textRegular, 0, 1.6] as const,
  small: scaled('meta', 2), smallStrong: [15, 21, t.font.textSemibold, 0, 2] as const, tiny: scaled('caption', 1.6),
} as const;
export type Role = keyof typeof type;
export const shadow = { dock: '0 -1px 0 rgba(25, 61, 56, 0.10)', sheet: '0 -12px 40px rgba(25, 61, 56, 0.16)', knob: '0 1px 3px rgba(25, 61, 56, 0.30)' } as const;
export const pace = { quick: t.motion.press, settle: t.motion.confirm, sheet: t.motion.sheet, tick: 80 } as const;
export const spring = { stiffness: 260, damping: 27, mass: 1 } as const;
