// The list behind the exercise button: favorites first, in the order their owner chose, then everything else with the
// most done first. A star adds a favorite; press and hold a favorite to move it.
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { t } from '../shared/tokens';
import { selectionHaptic, Txt } from '../shared/ui';
import { chartOpacity, chartSize } from './charttokens';
import { AREAS, EVERYTHING, inOrder, sameFilter, type Done, type Filter, type TrainingLog } from './model';
import { Chip, useChartTheme } from './parts';
import { Star } from './Star';

const HOLD_MS = 260;
type Carried = { id: string; from: number; dy: number };

/** Where a carried row would land, given how far it has moved. */
export const landing = (from: number, dy: number, rowHeight: number, count: number) => Math.max(0, Math.min(count - 1, from + Math.round(dy / Math.max(rowHeight, 1))));
export function moved(list: readonly string[], from: number, to: number): string[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function ExerciseList({ log, filter, favorites, onFavorites, onPick }: {
  log: TrainingLog; filter: Filter; favorites: readonly string[]; onFavorites: (next: string[]) => void; onPick: (filter: Filter) => void;
}) {
  const theme = useChartTheme();
  const { starred, rest } = inOrder(log, favorites);
  const [carried, setCarried] = useState<Carried | null>(null);
  const [rowHeight, setRowHeight] = useState<number>(chartSize.sheet.row);
  // A long press must not also count as a tap when the finger lifts.
  const justMoved = useRef(false);
  const list = useRef<View | null>(null);
  const holding = useRef(false);
  holding.current = !!carried;
  useEffect(() => {
    // On the web the browser would start scrolling the sheet under a carried row, so it is told not to.
    if (Platform.OS !== 'web') return undefined;
    const node = list.current as unknown as HTMLElement | null;
    const still = (event: Event) => { if (holding.current) event.preventDefault(); };
    const noMenu = (event: Event) => event.preventDefault();
    node?.addEventListener?.('touchmove', still, { passive: false });
    node?.addEventListener?.('contextmenu', noMenu);
    return () => { node?.removeEventListener?.('touchmove', still); node?.removeEventListener?.('contextmenu', noMenu); };
  }, [starred.length > 0]);
  const order = starred.map(({ exercise }) => exercise.id);
  const over = carried ? landing(carried.from, carried.dy, rowHeight, order.length) : -1;
  const star = (id: string) => { selectionHaptic(); onFavorites(favorites.includes(id) ? favorites.filter((own) => own !== id) : [...favorites, id]); };
  const move = (from: number, to: number) => { if (to >= 0 && to < order.length && to !== from) { selectionHaptic(); onFavorites(moved(order, from, to)); } };
  const row = ({ exercise, times }: Done, index: number | null) => {
    const on = sameFilter(filter, { kind: 'exercise', id: exercise.id });
    const isStarred = index !== null;
    return (
      <View style={[s.row, on && s.rowOn]}>
        <Pressable testID={`pc-exercise-${exercise.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
          accessibilityActions={isStarred ? [{ name: 'activate' }, { name: 'up', label: 'Move up' }, { name: 'down', label: 'Move down' }] : undefined}
          onAccessibilityAction={isStarred ? ({ nativeEvent }) => (nativeEvent.actionName === 'up' ? move(index, index - 1) : nativeEvent.actionName === 'down' ? move(index, index + 1) : onPick({ kind: 'exercise', id: exercise.id })) : undefined}
          onPress={() => { if (!justMoved.current) onPick({ kind: 'exercise', id: exercise.id }); }} style={({ pressed }) => [s.pick, pressed && s.pressed]}>
          <View style={[s.dot, { backgroundColor: theme.area[exercise.area] }]} />
          <Txt role={isStarred ? 'bodyStrong' : 'body'} style={s.name}>{exercise.name}</Txt>
          <Txt role="meta" tone="secondary">{times === 1 ? 'once' : `${times} times`}</Txt>
        </Pressable>
        <Pressable testID={`pc-star-${exercise.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: isStarred }} accessibilityLabel={`${exercise.name}, favorite`} onPress={() => star(exercise.id)}
          style={({ pressed }) => [s.star, pressed && s.pressed]}><Star on={isStarred} size={chartSize.sheet.star} /></Pressable>
      </View>
    );
  };
  return (
    <View testID="pc-exercise-list" accessibilityRole="radiogroup" accessibilityLabel="Exercises" style={s.sheet}>
      <View style={s.areas}>
        <Chip quiet testID="pc-exercise-all" label="All exercises" on={filter.kind === 'all'} onPress={() => onPick(EVERYTHING)} />
        {AREAS.filter(({ id }) => [...starred, ...rest].some(({ exercise }) => exercise.area === id)).map(({ id, label }) => (
          <Chip quiet key={id} testID={`pc-area-${id}`} label={label} dot={theme.area[id]} on={sameFilter(filter, { kind: 'area', area: id })} onPress={() => onPick({ kind: 'area', area: id })} />
        ))}
      </View>
      {starred.length ? (
        <View>
          <Txt role="bodyStrong" accessibilityRole="header" style={s.heading}>Favorites</Txt>
          {starred.length > 1 ? <Txt role="meta" tone="secondary">Press and hold to move one.</Txt> : null}
          <View ref={list} testID="pc-favorites">
            {starred.map((done, index) => {
              const id = done.exercise.id;
              const lifted = carried?.id === id;
              const shift = !carried || lifted ? 0 : index > carried.from && index <= over ? -rowHeight : index < carried.from && index >= over ? rowHeight : 0;
              const drag = Gesture.Pan().activateAfterLongPress(HOLD_MS).runOnJS(true)
                .onStart(() => { justMoved.current = true; selectionHaptic(); setCarried({ id, from: index, dy: 0 }); })
                .onUpdate(({ translationY }) => setCarried({ id, from: index, dy: translationY }))
                .onEnd(({ translationY }) => move(index, landing(index, translationY, rowHeight, order.length)))
                .onFinalize(() => { setCarried(null); setTimeout(() => { justMoved.current = false; }, 0); });
              return (
                <GestureDetector key={id} gesture={drag}>
                  <View onLayout={index === 0 ? ({ nativeEvent }) => setRowHeight(nativeEvent.layout.height) : undefined}
                    style={[s.movable, { transform: [{ translateY: lifted ? carried.dy : shift }] }, lifted && s.lifted]}>
                    {row(done, index)}
                  </View>
                </GestureDetector>
              );
            })}
          </View>
        </View>
      ) : null}
      <Txt role="bodyStrong" accessibilityRole="header" style={s.heading}>{starred.length ? 'Everything else, most done first' : 'Most done first'}</Txt>
      {starred.length ? null : <Txt role="meta" tone="secondary">Star the ones you care about to keep them at the top.</Txt>}
      {rest.map((done) => <View key={done.exercise.id}>{row(done, null)}</View>)}
    </View>
  );
}

const s = StyleSheet.create({
  sheet: { paddingBottom: t.space.s24 },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s4 },
  heading: { paddingTop: t.space.s24 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: t.radius.message },
  rowOn: { backgroundColor: t.color.selection },
  pick: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: t.space.s12, minHeight: chartSize.sheet.row, paddingLeft: t.space.s8 },
  dot: { width: chartSize.dot.medium, height: chartSize.dot.medium, borderRadius: chartSize.dot.medium },
  name: { flexGrow: 1, flexShrink: 1 },
  star: { minWidth: chartSize.target, minHeight: chartSize.target, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: chartOpacity.pressed },
  movable: { userSelect: 'none', backgroundColor: t.color.surface, borderRadius: t.radius.message },
  lifted: { zIndex: 1, backgroundColor: t.color.selection },
});
