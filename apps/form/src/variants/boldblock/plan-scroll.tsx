// The Plan's scroll view. When an exercise opens near the bottom, the page moves so the whole of it can be seen, and
// everything around it makes room with some weight behind it.
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { View, type ScrollView, type ViewStyle } from 'react-native';
import Reanimated, { LinearTransition } from 'react-native-reanimated';
import { RevealScroll } from '../session/reveal';
import { useStage } from '../session/stage';
import { M, S } from './tokens';

type Bring = (view: View | null) => void;
const BringContext = createContext<Bring | null>(null);

export function PlanScroll({ children, label, contentStyle, covered }: { children: ReactNode; label: string; contentStyle: ViewStyle; covered: number }) {
  const { reduceMotion } = useStage();
  const frame = useRef<View | null>(null);
  const scroll = useRef<ScrollView | null>(null);
  const offset = useRef(0);
  const bring = useCallback<Bring>((view) => {
    frame.current?.measureInWindow((_x, top, _w, height) => view?.measureInWindow((_vx, y, _vw, tall) => {
      if (y >= top && y + tall <= top + height - covered) return;
      scroll.current?.scrollTo({ y: Math.max(0, offset.current + y - top - S.x4), animated: !reduceMotion });
    }));
  }, [covered, reduceMotion]);
  return (
    <BringContext.Provider value={bring}>
      <View ref={frame} style={FILL}>
        <RevealScroll scrollRef={scroll} accessibilityLabel={label} contentContainerStyle={contentStyle} onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }}>{children}</RevealScroll>
      </View>
    </BringContext.Provider>
  );
}
const FILL = { flex: 1 } as const;

/** Wraps one row or section: it slides to its new place when something above it opens, closes, moves or leaves. */
export function MakesRoom({ children, open = false, style }: { children: ReactNode; open?: boolean; style?: ViewStyle }) {
  const { reduceMotion } = useStage();
  const ref = useRef<View | null>(null);
  const bring = useContext(BringContext);
  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => bring?.(ref.current));
    return () => cancelAnimationFrame(frame);
  }, [open, bring]);
  return <Reanimated.View ref={ref} style={style} layout={reduceMotion ? undefined : LinearTransition.duration(M.slide)}>{children}</Reanimated.View>;
}

/** Keys that stay with an exercise while it moves up and down, also when the same one is in the workout twice. */
export function steadyKeys(ids: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return ids.map((id) => { const count = seen.get(id) ?? 0; seen.set(id, count + 1); return `${id}-${count}`; });
}
