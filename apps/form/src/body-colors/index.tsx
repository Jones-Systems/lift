// Two ways to give each part of the body a color, tried inside “The person leads” (Today, one part or the week, Progress, a past workout).
//   v=bars    How much: each part's bar fills toward what this week's workouts ask for.
//   v=tiles   Did I, and when: each part's tile fills on the day it is worked.
import { Platform } from 'react-native';
import { DaylightPage } from '../daylight';
import { open } from '../daylight/open';
import { tone } from '../daylight/open/tokens';
import type { Version } from '../daylight/shared/version';
import { versions } from '../daylight/versions';
import { screens as shared } from '../whole/areas';
import { spotsFrom } from '../whole/core/care';
import { addDays, TODAY } from '../whole/core/dates';
import type { Screens } from '../whole/core/screen';
import type { Facts, Session } from '../whole/core/types';
import { GaveBars, PartPage, ProgressBars, WeekBars } from './Bars';
import { SessionPage } from './Past';
import { Progress } from './Progress';
import { GaveTiles, ProgressTiles, WeekPage, WeekTiles } from './Tiles';
import { Today } from './Today';
import { part } from './tokens';

/** Friday's workout was taken out, so nothing this week is for arms. */
const gap = (f: Facts): Facts => ({ ...f, workouts: f.workouts.map((w) => (w.date === addDays(TODAY, 2) ? { ...w, moves: w.moves.filter((m) => m.id !== 'overhead-press') } : w)) });
/** Everything in this week's plan is done. */
const all = (f: Facts): Facts => { const left = f.workouts.filter((w) => !w.done && w.date <= addDays(TODAY, 4)), did = (i: number) => `s-all-${i}`; return { ...f, workouts: f.workouts.map((w) => { const i = left.indexOf(w); return i < 0 ? w : { ...w, done: did(i) }; }), sessions: [...left.map((w, i): Session => ({ id: did(i), date: addDays(TODAY, -i), name: w.name, minutes: w.minutes, moves: w.moves.map((m) => ({ id: m.id, sets: m.sets })) })), ...f.sessions] }; };
/** Someone who told the app about an old knee and a stiff neck. */
const issues = (f: Facts): Facts => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: spotsFrom(['knee', 'neck'], false) } } });
const more = { gap, all, issues }, week = { ...shared.today.states, ...more };
const page = (name: string, Component: Screens[string]['Component'], states = shared[name].states): Screens => ({ [name]: { ...shared[name], Component, states } });
/** A tab's own home keeps nothing from an address, so Progress reads where to open by itself. */
const see = () => (Platform.OS === 'web' ? new URLSearchParams(window.location.search).get('see') ?? undefined : undefined);
/** The small round pictures of movements stand on the color of their part. */
const before = () => { open.before?.(); Object.assign(tone, { legs: part.legs.soft, hips: part.legs.soft, chest: part.chest.soft, back: part.back.soft, arms: part.arms.soft, middle: part.core.soft }); };

export const bars: Version = { ...open, before, name: 'A color for each body part: how much', line: 'Each part fills a bar toward the sets this week’s workouts ask for.', screens: { ...open.screens,
  ...page('today', (x) => <Today {...x} Week={WeekBars} />, week), ...page('week-body', PartPage, week), ...page('progress', () => <Progress see={see()} Over={ProgressBars} />), ...page('trend', ({ p }) => <Progress fixed={p.id} Over={ProgressBars} />), ...page('session', (x) => <SessionPage {...x} Gave={GaveBars} />) } };
export const tiles: Version = { ...open, before, name: 'A color for each body part: did I, and when', line: 'Each part is a tile that fills on the day it is worked.', screens: { ...open.screens,
  ...page('today', (x) => <Today {...x} Week={WeekTiles} />, week), ...page('week-body', WeekPage, week), ...page('progress', () => <Progress see={see()} Over={ProgressTiles} />), ...page('trend', ({ p }) => <Progress fixed={p.id} Over={ProgressTiles} />), ...page('session', (x) => <SessionPage {...x} Gave={GaveTiles} />) } };
Object.assign(versions, { bars, tiles });
export const BodyColorsPage = DaylightPage;
