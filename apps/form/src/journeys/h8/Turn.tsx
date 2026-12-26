import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { AppContext, useApp, useTheme, type App, type Turn as Kind } from './app';
import { base, themes } from './theme.tokens';
import { gradient } from './parts/paint';

type Leaf = { id: string; children: ReactNode; app: App | null };
/** Degrees a page travels: just past upright, so it leaves the eye before it lands. */
const LIFT = -104;

/**
 * Turns from one page to the next about the spine. The new page is live from the
 * first frame, so a tap is never held up; the old one is only a picture leaving.
 */
export function Turner({ id, kind, book, children }: { id: string; kind: Kind; /** Turn as paper whichever version is showing. */ book?: boolean; children: ReactNode }) {
  const app = useApp();
  const theme = useTheme(), motion = book ? themes.composed.motion : theme.motion, composed = book || theme.composed;
  const seen = useRef<Leaf>({ id, children, app });
  const [leaving, leave] = useState<(Leaf & { kind: Kind; soft: boolean }) | null>(null);
  const t = useSharedValue(1);
  let out = leaving;
  if (seen.current.id !== id) {
    out = kind === 'none' ? null : { ...seen.current, app: { ...seen.current.app!, current: false }, kind, soft: app.calm };
    t.value = 0;
  }
  useEffect(() => {
    if (seen.current.id === id) { seen.current = { id, children, app }; return; }
    seen.current = { id, children, app };
    leave(out);
    if (!out) { t.value = 1; return; }
    const done = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(leave)(null); };
    t.value = 0;
    if (app.calm) t.value = withTiming(1, { duration: 180, reduceMotion: ReduceMotion.Never }, done);
    else if (composed || kind === 'slip') t.value = withTiming(1, { duration: kind === 'slip' ? motion.turn * 0.55 : motion.turn, easing: Easing.bezier(...motion.curve), reduceMotion: ReduceMotion.Never }, done);
    else t.value = withSpring(1, { stiffness: 210, damping: 24, mass: 1, reduceMotion: ReduceMotion.Never }, done);
  });
  const way = out?.kind ?? 'none', soft = !!out?.soft;
  const back = way === 'back';
  const page = <Page key={id} role={back ? 'over' : 'under'} way={way} soft={soft} t={t} composed={composed} app={app}>{children}</Page>;
  const old = out && <Page key={out.id} role={back ? 'under' : 'over'} way={way} soft={soft} t={t} composed={composed} leaving app={out.app!}>{out.children}</Page>;
  return <View style={[base.fill, base.clip]}>{back ? [old, page] : [page, old]}</View>;
}

function Page({ role, way, soft, t, composed, leaving, app, children }: {
  role: 'over' | 'under'; way: Kind; soft: boolean; t: { value: number }; composed: boolean; leaving?: boolean; app: App; children: ReactNode;
}) {
  const moving = useAnimatedStyle(() => {
    const v = t.value;
    if (way === 'none') return { opacity: 1, transform: [] };
    if (soft) return { opacity: leaving ? 1 - v : 1, transform: [] };
    if (way === 'slip') return { opacity: leaving ? 1 - Math.min(1, v * 1.8) : 1, transform: [{ translateX: leaving ? -18 * v : 26 * (1 - v) }] };
    if (way === 'rise') return { opacity: leaving ? 1 - Math.min(1, v * 1.5) : 1, transform: [{ translateY: leaving ? 0 : 44 * (1 - v) }] };
    if (composed) {
      if (role === 'under') return { opacity: 1, transform: [] };
      const lift = way === 'back' ? 1 - v : v;
      return { opacity: lift > 0.96 ? 0 : 1, transform: [{ perspective: 1500 }, { rotateY: LIFT * lift + 'deg' }] };
    }
    const side = way === 'back' ? -1 : 1;
    return leaving ? { opacity: 1 - Math.min(1, v * 1.4), transform: [{ translateX: -60 * side * v }, { scale: 1 - 0.05 * v }] }
      : { opacity: 1, transform: [{ translateX: 70 * side * (1 - v) }, { scale: 0.96 + 0.04 * v }] };
  });
  const shade = useAnimatedStyle(() => {
    if (way === 'none' || way === 'slip' || way === 'rise' || soft || !composed) return { opacity: 0 };
    const lift = way === 'back' ? 1 - t.value : t.value;
    return { opacity: role === 'over' ? Math.min(1, lift * 1.5) : 1 - lift };
  });
  const turning = composed && (way === 'turn' || way === 'back') && !soft;
  return <Reanimated.View pointerEvents={leaving ? 'none' : 'auto'} aria-hidden={leaving} accessibilityElementsHidden={leaving}
    importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}
    style={[base.cover, { transformOrigin: 'left center' }, moving]}>
    <AppContext.Provider value={app}>{children}</AppContext.Provider>
    {turning && <Reanimated.View style={[base.cover, { pointerEvents: 'none', zIndex: 30 }, shade,
      gradient(role === 'over' ? 'linear-gradient(90deg, #2B1D1308 0%, #2B1D1300 30%, #2B1D1340 100%)' : 'linear-gradient(90deg, #2B1D1366 0%, #2B1D1322 60%, #2B1D1308 100%)')]} />}
  </Reanimated.View>;
}
