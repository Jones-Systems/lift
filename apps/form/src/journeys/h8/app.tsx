import { createContext, useContext, useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import type { Action, State } from './data/state';
import { lettering, roles, textScale, type Lettering, type Role, type RoleSpec } from './lettering.tokens';
import type { Params, Route, ScreenId } from './routes';
import { part, themes, type Look, type Theme } from './theme.tokens';

/** How a change of page moves. `turn` is for a new page, `slip` for a neighbour, `rise` for something laid on top. */
export type Turn = 'turn' | 'back' | 'slip' | 'rise' | 'none';
export type App = {
  state: State; send(action: Action): void;
  route: Route; go(screen: ScreenId, params?: Params, turn?: Turn): void; back(): void; canBack: boolean; turn: Turn;
  /** Turns to the same page in the other version. For comparing. */
  flip(look?: Look): void;
  /** True when movement should be calm: the system setting or the person's own. */
  calm: boolean;
  /** Remembers how far each page was scrolled, so a flip lands in the same place. */
  scroll: Map<string, number>;
  /** False on the page that is on its way out: it should stop timers and ignore touches. */
  current: boolean;
};
export const AppContext = createContext<App | null>(null);
export function useApp(): App {
  const app = useContext(AppContext);
  if (!app) throw new Error('H8 screens need the H8 app around them');
  return app;
}
export type Ready = Theme & { type: Lettering; roles: Record<Role, RoleSpec>; scale: number };
export function useTheme(): Ready {
  const { settings } = useApp().state;
  const theme = themes[settings.look];
  const name = settings.lettering === 'match' ? (theme.composed ? 'formal' : 'casual') : settings.lettering;
  return { ...theme, lettering: name, type: lettering[name], roles: roles[name], scale: textScale[settings.textSize] };
}
/** True when the page is small for the chosen text size, so rows should stack and extras step aside. */
export function useTight(): boolean {
  const { scale } = useTheme();
  return Math.min(useWindowDimensions().width, part.phone.maxWidth) / scale < 330;
}
/** A clock that ticks only while someone is looking at it. */
export function useNow(every = 1000, on = true): number {
  const { current } = useApp();
  const [now, set] = useState(() => Date.now());
  useEffect(() => {
    if (!on || !current) return undefined;
    set(Date.now());
    const id = setInterval(() => set(Date.now()), every);
    return () => clearInterval(id);
  }, [every, on, current]);
  return now;
}
export const clock = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
