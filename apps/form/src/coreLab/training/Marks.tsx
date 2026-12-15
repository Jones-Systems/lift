import { tokens as v3 } from '../../features/shared/editions.tokens';
import { StyleSheet, View } from 'react-native';
import type { Entry, Plan, Theme } from '../contract';

const dawn = v3.dawnArt;
const grove = v3.groveArt;
const rays = [dawn.ember, dawn.gold, dawn.sun, dawn.horizon, dawn.goldDeep];

/**
 * One mark for each planned set, grouped by movement: Dawn fans paper rays
 * over a low horizon, Pace lays slanted lane marks and Grove sets leaves
 * along a trail. The parent carries the progress bar role and value.
 */
export function SetMarks({ theme, plan, entries, short }: {
  theme: Theme; plan: Plan; entries: readonly Entry[]; short: boolean;
}) {
  const total = Math.max(1, plan.total);
  let slot = 0;
  return (
    <View style={[s.track, theme.id === 'dawn' ? s.dawn : theme.id === 'grove' ? s.grove : s.pace, short && s.short]}>
      {theme.id === 'grove' && <View style={[s.trail, { backgroundColor: grove.path }]} />}
      {theme.id === 'dawn' && <View style={[s.horizon, { backgroundColor: theme.line }]} />}
      {plan.moves.map(move => {
        const done = entries.filter(entry => entry.moveId === move.id).length;
        return (
          <View key={move.id} style={[s.group, { flex: move.sets }]}>
            {Array.from({ length: move.sets }, (_, i) => {
              const index = slot++;
              const lit = i < done;
              const next = index === entries.length;
              if (theme.id === 'pace') {
                return <View key={i} style={[s.lane, {
                  backgroundColor: lit ? theme.action : next ? theme.paper : theme.line,
                  borderColor: next ? theme.ink : v3.color.transparent, borderWidth: next ? v3.stroke.outline : 0,
                }]} />;
              }
              if (theme.id === 'grove') {
                return (
                  <View key={i} style={s.cell}>
                    {lit ? <View style={[s.leaf, { backgroundColor: index % 2 ? grove.leaf : theme.action, transform: [{ rotate: index % 2 ? '-18deg' : '14deg' }] }]} />
                      : <View style={[s.pebble, { backgroundColor: next ? theme.paper : grove.stone, borderColor: next ? theme.action : grove.stone }]} />}
                  </View>
                );
              }
              // Rays lean away from the middle and sit lower toward the edges, like light over a horizon.
              const lean = (index + 0.5) / total - 0.5;
              return (
                <View key={i} style={s.cell}>
                  <View style={[s.ray, {
                    backgroundColor: lit ? rays[index % rays.length] : dawn.unlit,
                    borderColor: lit ? rays[index % rays.length] : next ? theme.accent : dawn.unlitEdge,
                    transform: [{ translateY: Math.round(lean * lean * 14) }, { rotate: `${Math.round(lean * 46)}deg` }],
                  }]} />
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  track: { flexDirection: 'row', gap: v3.space.s8, paddingTop: v3.space.s6 },
  short: { paddingTop: v3.space.s2 },
  pace: { height: v3.size.pt16, alignItems: 'flex-end' },
  dawn: { height: v3.size.pt26, alignItems: 'flex-end', paddingBottom: v3.space.s2 },
  grove: { height: v3.size.pt22, alignItems: 'center' },
  group: { flexDirection: 'row', gap: v3.space.s3, alignItems: 'flex-end' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  lane: { flex: 1, height: v3.size.pt8, borderRadius: v3.radius.r1, transform: [{ skewX: '-18deg' }] },
  ray: { width: v3.size.pt9, height: v3.size.pt18, borderWidth: v3.stroke.line, borderTopLeftRadius: v3.radius.r6, borderTopRightRadius: v3.radius.r6, borderBottomLeftRadius: v3.radius.r2, borderBottomRightRadius: v3.radius.r2 },
  horizon: { position: 'absolute', left: 0, right: 0, bottom: 0, height: v3.size.pt1 },
  trail: { position: 'absolute', left: 0, right: 0, top: v3.offset.pt13, height: v3.size.pt2, borderRadius: v3.radius.r1 },
  leaf: { width: v3.size.pt16, height: v3.size.pt12, borderTopLeftRadius: v3.radius.r12, borderBottomRightRadius: v3.radius.r12, borderTopRightRadius: v3.radius.r2, borderBottomLeftRadius: v3.radius.r2, marginBottom: v3.space.s2 },
  pebble: { width: v3.size.pt10, height: v3.size.pt10, borderRadius: v3.radius.r5, borderWidth: v3.stroke.focus, marginBottom: v3.space.s3 },
});
