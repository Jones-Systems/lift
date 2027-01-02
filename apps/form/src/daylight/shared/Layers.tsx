// Keeps opened screens as they were left, so going back finds the same scroll and the same open rows. Every frame can build on it.
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { screens } from '../../whole/areas';
import { useForm } from '../../whole/core/store';
import type { Route } from '../../whole/core/types';
import { Arrive } from '../../whole/kit';
import { SpotContext, type Spot } from '../../whole/place';

export const Screen = ({ route }: { route: Route }) => { const { Component } = screens[route.name]; return <Component p={route.p} />; };

/** One screen on top of another. `arrive` draws how a new one comes in. */
export function Layers({ routes, showing, spot, cover, arrive, rootBack }: {
  routes: readonly Route[]; showing: boolean; /** Full-screen moments: the first one arrives too. */ cover?: boolean;
  /** Space the frame needs at the top and bottom. */ spot: Pick<Spot, 'top' | 'bottom' | 'place'>; arrive?: (body: ReactNode, route: Route) => ReactNode;
  /** The first screen has somewhere to go back to, such as one that is not in the tab bar. */ rootBack?: boolean;
}) {
  const { s } = useForm(), clear = !s.nav.sheet && !s.nav.coach, first = useRef(routes[0]?.key);
  return <View style={[StyleSheet.absoluteFill, !showing && styles.gone]}>{routes.map((route, i) => {
    const last = i === routes.length - 1, body = <SpotContext.Provider value={{ ...spot, showing: showing && last && (clear || !!cover), canBack: i > 0 || !!cover || !!rootBack }}><Screen route={route} /></SpotContext.Provider>;
    const come = arrive ?? ((inside: ReactNode) => <Arrive side={cover ? 0 : 28} rise={cover ? 28 : 0} style={StyleSheet.absoluteFill}>{inside}</Arrive>);
    return <View key={route.key} style={[StyleSheet.absoluteFill, !last && styles.gone]}>{route.key === first.current && !cover ? body : come(body, route)}</View>;
  })}</View>;
}
/** What lies under a sheet or a full-screen moment stays visible but can't be reached. */
export function Behind({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return <View style={StyleSheet.absoluteFill} pointerEvents={hidden ? 'none' : 'box-none'} aria-hidden={hidden} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}>{children}</View>;
}
const styles = StyleSheet.create({ gone: { display: 'none' } });
