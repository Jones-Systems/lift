import { weightOf } from './data/sample';
import { beginLive, initialState, reduce, slot, type State } from './data/state';
import type { Look } from './theme.tokens';

/** Every screen has a name and its own address: ?journey=h8&look=composed&screen=today */
export const screens = {
  choose: 'Choosing a version', today: 'Today', 'today-active': 'Today, during a workout',
  confirm: 'Confirm the workout', set: 'Working set', rest: 'Rest', pause: 'Paused', finish: 'Finish',
  movement: 'One movement', progress: 'Progress', history: 'History', entry: 'An earlier page',
  plan: 'Plan', 'edit-workout': 'Edit workout', arrange: 'Arranging Today', settings: 'Settings', coach: 'Coach',
} as const;
export type ScreenId = keyof typeof screens;
export type Params = { move?: string; entry?: string; workout?: string; date?: string };
export type Route = { screen: ScreenId; params?: Params; key: string };
export type TabId = 'today' | 'confirm' | 'plan' | 'progress';
export const tabFor: Partial<Record<ScreenId, TabId>> = { today: 'today', 'today-active': 'today', confirm: 'confirm', plan: 'plan', progress: 'progress', history: 'progress', entry: 'progress' };

let serial = 0;
export const route = (screen: ScreenId, params?: Params): Route => ({ screen, params, key: screen + '#' + (serial += 1) });
export const screenName = (look: Look, screen: ScreenId) => (look === 'composed' ? 'Muted: ' : 'Friendly: ') + screens[screen];

/** Builds the sample moment an address asks for. The same numbers appear in both versions. */
export function open(query: URLSearchParams | null): { state: State; route: Route } {
  const wanted = query?.get('screen') ?? 'today';
  const screen = (wanted in screens ? wanted : 'today') as ScreenId;
  let state = initialState();
  state.settings = { ...state.settings, look: query?.get('look') === 'friendly' ? 'friendly' : 'composed',
    detail: query?.get('detail') === 'advanced' ? 'advanced' : 'basic',
    textSize: query?.get('text') === 'largest' ? 'largest' : query?.get('text') === 'large' ? 'large' : 'standard',
    calm: query?.get('motion') === 'calm' };
  const many = { 'today-active': 4, set: 4, rest: 4, pause: 4, finish: 99 }[screen as string];
  if (many) {
    let live = beginLive(state.plan.full);
    live.startedAt = Date.now() - (screen === 'finish' ? 36 * 60_000 : 13 * 60_000 + 24_000);
    live.workout.moves.flatMap((m, i) => m.sets.map((set, k) => ({ i, k, set }))).slice(0, many)
      .forEach(({ i, k, set }) => { live.logged[slot(i, k)] = { ...set, effort: 2 }; live.last = slot(i, k); });
    live.at = many === 99 ? { move: 4, set: 1 } : { move: 1, set: 1 };
    if (screen === 'rest') live.rest = { startedAt: Date.now() - 12_000, seconds: 90 };
    if (screen === 'pause') live.pausedAt = Date.now();
    state = { ...state, live };
    if (screen === 'finish') state = reduce(state, { type: 'finish' });
  }
  const params: Params = { move: query?.get('move') ?? undefined, entry: query?.get('entry') ?? undefined,
    workout: query?.get('workout') ?? undefined, date: query?.get('date') ?? undefined };
  return { state, route: route(screen, params) };
}
export const lifted = weightOf;
