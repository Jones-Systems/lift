import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import type { Move, Plan, Profile, ScreenProps } from '../contract';
import { Action, DockEdge, Pair, Type, useScrollEdge } from '../kit';
import { Glide } from '../Glide';
import { count, joined } from '../moveText';
import { Sheet } from '../Sheet';
import { useStudioFontScale } from '../typeScale';
import { inPlaceOf, isValid, limits, sameMoves, withMoves } from './model';
import { Picker } from './Picker';
import { Folding, Row, type Item, type Way } from './Row';

const asItems = (moves: readonly Move[]): Item[] => moves.map((move, key) => ({ key, move }));

/**
 * Changes the workout itself: its exercises, their order, sets, reps and weights. Everything stays a draft until Save,
 * and leaving with changes asks first. `original` is the workout that the settings plan.
 */
export function WorkoutEditor({ design, reduced, back, profile, plan, original, save }: ScreenProps & {
  profile: Profile; plan: Plan; original: Plan;
  /** Called with a workout that can be done. The same workout as before may come back unchanged. */ save(moves: Move[]): void;
}) {
  const { theme, Scene } = design;
  const { width, height } = useWindowDimensions();
  const scale = useStudioFontScale(), large = scale > 1.3;
  const [items, setItems] = useState(() => asItems(plan.moves));
  const keys = useRef(plan.moves.length);
  const [open, setOpen] = useState<number>();
  const [lifted, lift] = useState<number>();
  const [picking, pick] = useState<Item | 'new'>();
  const [undo, setUndo] = useState<{ said: string; run(items: Item[]): Item[] }>();
  const [folding, fold] = useState<{ item: Item; top: number; id: number }>();
  const [asking, ask] = useState(false);
  const [said, say] = useState('');
  const scroll = useRef<ScrollView>(null);
  const edge = useScrollEdge();

  const moves = items.map(item => item.move);
  const draft = withMoves(original, moves);
  const changed = !sameMoves(moves, plan.moves);
  const gutter = width < 365 || large ? 16 : 22;
  const { unit } = profile;

  const tell = (message: string) => {
    say(message);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  };
  const change = (key: number, move: Move, fresh?: boolean) =>
    setItems(old => old.map(item => item.key === key ? { ...item, move, fresh: fresh ?? item.fresh } : item));
  const shift = (index: number, way: Way) => {
    const to = way === 'up' ? index - 1 : index + 1;
    if (to < 0 || to >= items.length) return;
    const next = items.slice();
    [next[index], next[to]] = [next[to], next[index]];
    lift(items[index].key);
    setItems(next);
    tell(`${items[index].move.name} is now number ${to + 1} of ${items.length}.`);
  };
  const remove = (item: Item, top: number) => {
    if (items.length === 1) return;
    const at = items.indexOf(item);
    setItems(items.filter(({ key }) => key !== item.key));
    setOpen(undefined);
    if (!reduced) fold({ item, top, id: keys.current++ });
    setUndo({
      said: `${item.move.name} removed`,
      run: now => [...now.slice(0, at), { ...item, fresh: true }, ...now.slice(at)],
    });
  };
  const choose = (move: Move) => {
    if (picking === 'new') {
      const key = keys.current++;
      setItems([...items, { key, move, fresh: true }]);
      setOpen(key);
      tell(`${move.name} added.`);
      requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: !reduced }));
    } else if (picking) {
      change(picking.key, inPlaceOf(picking.move, move), true);
      tell(`${picking.move.name} changed for ${move.name}.`);
    }
    // What was removed may now be back, or there may be no room left for it.
    setUndo(undefined);
    pick(undefined);
  };
  const reset = () => {
    const before = items;
    setItems(original.moves.map(move => ({
      key: before.find(item => item.move.id === move.id)?.key ?? keys.current++, move, fresh: !moves.some(({ id }) => id === move.id),
    })));
    setOpen(undefined);
    setUndo({ said: 'Back to the original plan', run: () => before });
  };
  const submit = () => { if (isValid(moves)) save(moves); };
  const leave = () => { if (changed) ask(true); else back(); };

  return (
    <View style={s.page} testID="studio-editor">
      <ScrollView ref={scroll} style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" {...edge.scrollProps}>
        <View style={[s.head, { paddingHorizontal: gutter }]}>
          <Type theme={theme} role="display" style={s.title}>Edit workout</Type>
          <View accessibilityLiveRegion="polite" style={s.facts}>
            <Type theme={theme} role="strong">{plan.name}</Type>
            <Type theme={theme} color={theme.muted}>
              {[count(items.length, 'exercise'), count(draft.total, 'set'), `${draft.minutes} min`].map(joined).join('   ')}
            </Type>
          </View>
        </View>
        {height > 600 && !large && <Scene kind="plan" height={84} reduced={reduced} />}
        <View style={{ paddingHorizontal: gutter }}>
          <Type theme={theme} role="caption" color={theme.muted} style={s.hint}>Tap an exercise to change it.</Type>
          <View>
            {folding && <Folding key={folding.id} {...folding} theme={theme} unit={unit} done={() => fold(undefined)} />}
            {items.map((item, index) => (
              <Row key={item.key} item={item} index={index} total={items.length} theme={theme} unit={unit}
                stacked={large || (width < 365 && scale > 1.15)}
                open={open === item.key} lifted={lifted === item.key}
                toggle={() => { haptic('selection'); lift(undefined); setOpen(open === item.key ? undefined : item.key); }}
                change={move => change(item.key, move)} shift={way => shift(index, way)} swap={() => pick(item)}
                remove={top => remove(item, top)} />
            ))}
          </View>
          <Glide style={[s.more, { backgroundColor: theme.paper }]}>
            <Action theme={theme} kind="quiet" icon="plus" label="Add exercise" disabled={items.length >= limits.moves}
              hint={items.length >= limits.moves ? `A workout can hold ${limits.moves} exercises.` : undefined} onPress={() => pick('new')} />
            {!sameMoves(moves, original.moves) && (
              <Action theme={theme} kind="quiet" icon="rotate-ccw" label="Back to the original plan" onPress={reset} />
            )}
          </Glide>
        </View>
      </ScrollView>
      <View style={[s.dock, { paddingHorizontal: gutter }]}>
        <DockEdge theme={theme} beneath={edge.beneath} />
        {undo && (
          <View accessibilityLiveRegion="polite" testID="edit-undo" style={s.undo}>
            <Icon name="undo-2" size={18} color={theme.muted} />
            <Type theme={theme} style={s.fill}>{undo.said}</Type>
            <Action theme={theme} kind="quiet" label="Undo" onPress={() => { setItems(undo.run); setUndo(undefined); }} />
          </View>
        )}
        <Pair stacked={large}>
          <Action theme={theme} kind="tonal" label="Cancel" onPress={leave} fill={!large} />
          <Action theme={theme} label="Save" onPress={submit} fill={!large} testID="edit-save" />
        </Pair>
      </View>
      <View style={s.spoken} accessibilityLiveRegion="polite" pointerEvents="none"><Type theme={theme}>{said}</Type></View>
      {picking && (
        <Picker theme={theme} profile={profile} moves={moves} old={picking === 'new' ? undefined : picking.move}
          pick={choose} close={() => pick(undefined)} />
      )}
      {asking && (
        <Sheet theme={theme} title="Keep your changes?" onClose={() => ask(false)} testID="edit-leave" footer={(
          <>
            <Action theme={theme} label="Save changes" onPress={submit} />
            <Action theme={theme} kind="outline" label="Discard changes" onPress={back} />
            <Action theme={theme} kind="quiet" label="Keep editing" onPress={() => ask(false)} />
          </>
        )}>
          <Type theme={theme}>You changed this workout and have not saved it yet.</Type>
        </Sheet>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: v3.space.s12 },
  head: { paddingTop: v3.space.s14, paddingBottom: v3.space.s4, gap: v3.space.s4 },
  title: { fontSize: v3.typeSize.pt30, lineHeight: v3.leading.pt35, letterSpacing: v3.tracking.tight80 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: v3.space.s12 },
  hint: { paddingTop: v3.space.s4 },
  more: { alignItems: 'flex-start', marginLeft: -v3.space.s16, paddingTop: v3.space.s4 },
  dock: { paddingTop: v3.space.s8, paddingBottom: v3.space.s12, gap: v3.space.s4 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, marginRight: -v3.space.s16 },
  spoken: { position: 'absolute', width: v3.size.pt1, height: v3.size.pt1, overflow: 'hidden' },
});
