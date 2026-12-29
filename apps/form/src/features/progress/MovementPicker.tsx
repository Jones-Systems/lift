import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutRectangle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { Trends } from '../../api/domain';
import { Icon } from '../shared/icons';
import { L, t } from '../shared/tokens';
import { ChipChoice, ChipSet, Notice, PlainAction, Spinner, Txt } from '../shared/ui';
import { plural } from '../training/model';
import type { TrendsView } from './useTrends';

const TOP_LIFTS = 6;
type Movement = Trends['exercises'][number];

export function MovementPicker({ movements, order, selected, nameOf, select, view }: {
  movements: Movement[]; order?: string[]; selected?: string; nameOf(id: string): string;
  select(id: string): void; view: TrendsView;
}) {
  const [all, showAll] = useState(false);
  const layouts = useRef(new Map<string, LayoutRectangle>()).current;
  const byId = new Map(movements.map(item => [item.exerciseId, item]));
  const stars = order?.filter(id => byId.has(id)) ?? [];
  const frequent = movements.filter(item => !stars.includes(item.exerciseId));
  const shown = all ? frequent : frequent.filter((item, i) => i < TOP_LIFTS || item.exerciseId === selected);

  function move(id: string, to: number) {
    const from = stars.indexOf(id);
    if (!order || from < 0 || to < 0 || to >= stars.length || from === to) return;
    const next = [...stars];
    next.splice(from, 1);
    next.splice(to, 0, id);
    // A favorite can lose its last logged set. Preserve its position until it returns.
    let i = 0;
    void view.saveFavorites(order.map(key => byId.has(key) ? next[i++]! : key));
  }

  function row(item: Movement, starred: boolean) {
    const id = item.exerciseId, name = nameOf(id);
    return (
      <View style={s.line}>
        <View style={s.name}>
          {selected ? <ChipSet label="Movement"><ChipChoice label={name} selected={selected === id}
            testID={`a-trends-lift-${id}`} onPress={() => select(id)} /></ChipSet>
            : <Txt role="bodyStrong">{name}</Txt>}
          <Txt role="meta" tone="secondary">{plural(item.confirmedSets, 'set', 'sets')}</Txt>
        </View>
        {order ? <Pressable accessibilityRole="button" accessibilityLabel={starred ? `Unstar ${name}` : `Star ${name}`}
          accessibilityState={{ selected: starred, disabled: view.saving }} disabled={view.saving}
          testID={`a-favorite-${id}`} style={s.target}
          onPress={() => void view.saveFavorites(starred ? order.filter(key => key !== id) : [...order, id])}>
          <Icon name="star" filled={starred} color={starred ? t.color.action : t.color.secondary} />
        </Pressable> : null}
      </View>
    );
  }
  return (
    <>
      {view.saving ? <Spinner label="Saving favorites" /> : null}
      {view.saveError ? <Notice kind="info" announce text={view.saveError} /> : null}
      {stars.length ? (
        <View testID="a-favorites">
          <Txt role="bodyStrong">Favorites</Txt>
          {stars.length > 1 ? <Txt role="meta" tone="secondary">Hold and drag the handle to reorder.</Txt> : null}
          {stars.map((id, index) => (
            <Favorite key={id} id={id} name={nameOf(id)} index={index} count={stars.length} busy={view.saving}
              measure={rect => layouts.set(id, rect)} move={to => move(id, to)} drop={dy => {
                const rect = layouts.get(id);
                if (!rect) return;
                const center = rect.y + rect.height / 2 + dy;
                const to = stars.filter(key => {
                  const other = layouts.get(key);
                  return key !== id && other && center > other.y + other.height / 2;
                }).length;
                if (stars.every(key => layouts.has(key))) move(id, to);
              }}>
              {row(byId.get(id)!, true)}
            </Favorite>
          ))}
        </View>
      ) : null}
      {shown.length ? <View>
        {stars.length ? <Txt role="bodyStrong">Most frequent</Txt> : null}
        {shown.map(item => <View key={item.exerciseId} style={s.row}>{row(item, false)}</View>)}
      </View> : null}
      {shown.length < frequent.length ? <PlainAction label={`Show all ${movements.length} movements`} captureId="a-trends-lifts-all"
        chevron="chevron-down" onPress={() => showAll(true)} /> : null}
    </>
  );
}

function Favorite({ id, name, index, count, busy, measure, move, drop, children }: {
  id: string; name: string; index: number; count: number; busy: boolean; measure(rect: LayoutRectangle): void;
  move(to: number): void; drop(dy: number): void; children: React.ReactNode;
}) {
  const offset = useSharedValue(0), dragging = useSharedValue(false);
  const drag = Gesture.Pan().withTestId(`favorite-drag-${id}`).enabled(!busy).activateAfterLongPress(t.motion.sheet)
    .onStart(() => { dragging.value = true; })
    .onUpdate(e => { offset.value = e.translationY; })
    .onEnd((e, success) => { if (success) runOnJS(drop)(e.translationY); })
    .onFinalize(() => { dragging.value = false; offset.value = 0; });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }], zIndex: dragging.value ? 1 : 0,
    backgroundColor: dragging.value ? t.color.selection : t.color.canvas,
  }));
  return (
    <Animated.View style={[s.row, style]} onLayout={e => measure(e.nativeEvent.layout)} testID={`a-pinned-${id}`}>
      <View style={s.line}>
        {count > 1 ? <GestureDetector gesture={drag}>
          <View style={s.target} accessible={false}><Icon name="grip-vertical" color={t.color.secondary} /></View>
        </GestureDetector> : null}
        {children}
      </View>
      {count > 1 ? <View style={s.actions}>
        {index > 0 ? <PlainAction label="Move up" accessibilityLabel={`Move up, ${name}`} disabled={busy}
          onPress={() => move(index - 1)} chevron={null} /> : null}
        {index < count - 1 ? <PlainAction label="Move down" accessibilityLabel={`Move down, ${name}`} disabled={busy}
          onPress={() => move(index + 1)} chevron={null} /> : null}
      </View> : null}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  row: { paddingVertical: t.space.s8, borderBottomColor: t.color.line, borderBottomWidth: t.stroke.divider },
  line: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexShrink: 1, gap: t.space.s4 },
  name: { flex: 1, gap: t.space.s4 },
  target: { width: L.cue.handleTarget, minHeight: L.cue.handleTarget, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s16 },
});
