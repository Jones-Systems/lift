// Editing the workout itself: move, leave out, bring back. Every row travels from where it was to where it now is.
import { Pressable, StyleSheet, View } from 'react-native';
import { variant, type PatternId } from './model';
import type { Edits, orderedItems } from './plan-logic';
import { P } from './plan-tokens';
import { Travel } from './Split';
import { size as Z, space as S } from './tokens';
import { Button, Changed, IconButton, T, useUi } from './ui';

type Item = ReturnType<typeof orderedItems>[number];
export function EditWorkout({ items, edits, onEdits, changed, onUndo }: { items: readonly Item[]; edits: Edits; onEdits: (next: Edits, say: string) => void; changed: string | null; onUndo: () => void }) {
  const { scale, stacked } = useUi(), high = stacked ? P.editRowTall * Math.min(scale, 1.7) / 1.3 : P.editRow * scale, kept = items.filter((i) => !i.out), out = items.filter((i) => i.out);
  const place = (p: PatternId) => { const i = kept.findIndex((x) => x.pattern === p); return i >= 0 ? i : kept.length + 1 + out.findIndex((x) => x.pattern === p); };
  const move = (p: PatternId, by: 1 | -1) => {
    const ids = kept.map((x) => x.pattern), i = ids.indexOf(p), j = i + by; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    onEdits({ ...edits, order: [...ids, ...out.map((x) => x.pattern)] }, `${variant(items.find((x) => x.pattern === p)!.variant).name} is ${j === 0 ? 'first' : j === ids.length - 1 ? 'last' : `number ${j + 1}`} now.`);
  };
  const flip = (p: PatternId, gone: boolean) => onEdits({ ...edits, order: items.map((x) => x.pattern), [p]: { ...edits[p], out: gone } }, `${variant(items.find((x) => x.pattern === p)!.variant).name} is ${gone ? 'left out' : 'back in'}.`);
  return (
    <View style={s.wrap}>
      <View style={[s.note, { minHeight: Z.target }]}>{changed ? <Changed text={changed} onUndo={onUndo} /> : <T role="small" tone="soft">You’re freshest at the start. Leave out what you don’t want.</T>}</View>
      <View style={{ height: high * (items.length + (out.length ? 1 : 0)) }}>
        {items.map((x) => {
          const v = variant(x.variant), i = kept.indexOf(x);
          return (
            <Travel key={x.pattern} to={place(x.pattern) * high}>
              <View style={[stacked ? s.tall : s.row, { height: high }]} testID={`why-edit-${x.pattern}`}>
                <View style={stacked ? null : s.fill}><T role="strong" numberOfLines={stacked ? 1 : 2} tone={x.out ? 'soft' : 'ink'}>{v.name}</T>{stacked ? null : <T role="small" tone="soft">{x.out ? 'Left out' : `About ${x.minutes} minutes`}</T>}</View>
                <View style={s.buttons}>{x.out ? <Button kind="second" label="Bring back" onPress={() => flip(x.pattern, false)} testID={`why-back-${x.pattern}`} /> : (
                  <>
                    <IconButton icon="chevron-up" label={`Move ${v.name} up`} disabled={i === 0} onPress={() => move(x.pattern, -1)} testID={`why-up-${x.pattern}`} />
                    <IconButton icon="chevron-down" label={`Move ${v.name} down`} disabled={i === kept.length - 1} onPress={() => move(x.pattern, 1)} testID={`why-down-${x.pattern}`} />
                    <Pressable testID={`why-drop-${x.pattern}`} accessibilityRole="button" accessibilityLabel={`Leave out ${v.name}`} accessibilityState={{ disabled: kept.length === 1 }} disabled={kept.length === 1} onPress={() => flip(x.pattern, true)} style={({ pressed }) => [s.drop, (pressed || kept.length === 1) && s.dim]}><T role="smallStrong" style={s.underline}>Leave out</T></Pressable>
                  </>
                )}</View>
              </View>
            </Travel>
          );
        })}
        {out.length ? <Travel to={kept.length * high}><View style={[s.row, s.low, { height: high }]}><T role="heading">Left out</T></View></Travel> : null}
      </View>
    </View>
  );
}
const s = StyleSheet.create({ wrap: { gap: S.s }, note: { paddingHorizontal: Z.gutter, justifyContent: 'center' }, row: { flexDirection: 'row', alignItems: 'center', paddingLeft: Z.gutter, paddingRight: S.m }, tall: { paddingLeft: Z.gutter, paddingRight: S.m, justifyContent: 'center' }, buttons: { flexDirection: 'row', alignItems: 'center' }, low: { alignItems: 'flex-end', paddingBottom: S.s }, fill: { flex: 1 }, drop: { minHeight: Z.target, paddingHorizontal: S.s, justifyContent: 'center' }, dim: { opacity: P.faint }, underline: { textDecorationLine: 'underline' } });
