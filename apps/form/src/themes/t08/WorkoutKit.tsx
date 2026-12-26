// What to fetch before a workout, worked out from the movements in it and drawn as a small still life.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { EXERCISES, numberText, type ExerciseId } from '../core/library';
import type { PlanItem } from '../core/model';
import { useThemeText } from '../core/useFormApp';
import { blot, c, paint, Reveal, sp, Txt } from './kit';

type Thing = 'dumbbells' | 'mat' | 'wall';

/** Done lying or kneeling, or with the hands on the floor. */
const ON_THE_FLOOR: readonly ExerciseId[] = ['floor-press', 'push-up', 'glute-bridge', 'dead-bug', 'plank'];

/** `10 kg`, or `8 to 14 kg` across several sets. */
function weights(kgs: readonly number[]): string {
  const [low, high] = [Math.min(...kgs), Math.max(...kgs)];
  return low === high ? `${numberText(low)} kg` : `${numberText(low)} to ${numberText(high)} kg`;
}

function thingsFor(items: readonly PlanItem[]): { thing: Thing; words: string }[] {
  const loaded = items.flatMap((item) => item.sets.filter((set) => set.kg > 0).map((set) => ({ kg: set.kg, pair: EXERCISES[item.exerciseId].each })));
  const has = (test: (id: ExerciseId) => boolean) => items.some((item) => item.sets.length > 0 && test(item.exerciseId));
  const kgs = loaded.map((set) => set.kg);
  const several = loaded.some((set) => set.pair) || new Set(kgs).size > 1;
  return [
    ...(kgs.length ? [{ thing: 'dumbbells' as const, words: `${several ? 'Dumbbells' : 'A dumbbell'}, ${weights(kgs)}` }] : []),
    ...(has((id) => ON_THE_FLOOR.includes(id)) ? [{ thing: 'mat' as const, words: 'A mat for the floor' }] : []),
    ...(has((id) => id === 'wall-push-up') ? [{ thing: 'wall' as const, words: 'A clear bit of wall' }]
      : has((id) => id === 'calf-raise') ? [{ thing: 'wall' as const, words: 'A wall nearby, if you like' }] : []),
  ];
}

export function Needs({ items, compact }: { items: readonly PlanItem[]; compact: boolean }) {
  const { large } = useThemeText();
  const things = thingsFor(items);
  const small = compact ? 0.86 : 1;
  if (!things.length) return <Txt role="handSmall">Nothing to fetch, only room to move.</Txt>;
  return (
    <View style={large ? styles.stack : styles.row}>
      <Txt role={compact || large ? 'handSmall' : 'hand'} heading style={large ? null : styles.lead}>You’ll{large ? ' ' : '\n'}need</Txt>
      {things.map(({ thing, words }, i) => (
        <Reveal key={thing} index={i + 2} tilt={i % 2 ? 2 : -2} style={large ? null : styles.fill}>
          <View accessible accessibilityLabel={words} style={large ? styles.line : styles.thing}>
            <Drawing thing={thing} size={76 * small} />
            <Txt role="small" color={c.inkSoft} align={large ? 'left' : 'center'} style={large ? styles.fill : null}>{words}</Txt>
          </View>
        </Reveal>
      ))}
    </View>
  );
}

const HEAD = 'M8.6 25.4C8.6 22.6 10.2 21.6 12.6 21.4L16.6 21.2C19 21.2 20.4 22.4 20.4 24.8L20.6 39.2C20.6 41.8 19.4 43 17 43L12.8 43.2C10.2 43.2 8.8 42 8.8 39.4Z';
function Dumbbell() {
  return (
    <G strokeLinejoin="round" strokeLinecap="round">
      <Path d="M20 29.6C29 28.8 39 29 48.6 29.4L48.6 35C39 35.6 29 35.4 20 34.8Z" fill={c.card} stroke={c.ink} strokeWidth={1.5} />
      <Path d="M28 30.6L26.6 34M33 30.4L31.6 34M38 30.4L36.6 34M43 30.6L41.6 34" stroke={c.pencil} strokeWidth={0.9} />
      {[0, 39.4].map((x) => <G key={x} transform={`translate(${x} 0)`}><Path d={HEAD} fill={c.steel} stroke={c.ink} strokeWidth={1.7} /><Path d="M12 26L12.2 36" stroke={c.card} strokeWidth={1.2} strokeOpacity={0.55} /></G>)}
    </G>
  );
}
const ART: Readonly<Record<Thing, ReactNode>> = {
  dumbbells: (
    <>
      <Path d={blot(66, 30, 6, 0.14)} transform="translate(5 17)" fill={paint.sky.wash} />
      <G transform="translate(17 -9) rotate(11 34 32) scale(0.86)"><Dumbbell /></G>
      <G transform="translate(1 6)"><Dumbbell /></G>
      <Path d="M4 50.6C26 49.6 50 51.4 72 50.2" fill="none" stroke={c.ink} strokeWidth={1.3} strokeLinecap="round" />
    </>
  ),
  mat: (
    <G strokeLinejoin="round" strokeLinecap="round">
      <Path d="M17 16.4C32 14.6 48 14.4 61 15.2C68.4 16.4 71 25 70.4 33C70 41 67 47.6 60 48.6C46 49.8 31 49.8 17.4 49Z" fill={paint.plum.mid} fillOpacity={0.62} stroke={c.ink} strokeWidth={1.7} />
      <Path d="M29 48.6C35 47.4 36.4 40 36.4 32.6C36.4 24 34 17.4 29.4 15.6M52 48.8C58 47.4 59.4 40 59.4 32.4C59.4 23.6 57 16.6 52.4 15" fill="none" stroke={paint.plum.deep} strokeWidth={2.6} strokeOpacity={0.75} />
      <Path d="M17.4 16.2C24.4 16.6 28.4 24 28.2 33C28 42 24 49.2 17 49C10 48.8 6 41.6 6.2 32.6C6.4 23.6 10.6 16 17.4 16.2Z" fill={paint.plum.wash} stroke={c.ink} strokeWidth={1.7} />
      <Path d="M17.4 33C17 30 20.6 29.4 21.2 32.8C21.8 37.4 17 39.8 14.2 36.6C11 32.4 13.4 25.2 18.4 25.6C24 26.4 25.6 34.6 23 40.2" fill="none" stroke={c.ink} strokeWidth={1.3} />
      <Path d="M17 49C13 50.6 8 51.6 3.6 51.4M22 51C40 51.8 56 51.6 71 50.6" fill="none" stroke={c.ink} strokeWidth={1.3} />
      <Path d="M42 44L46 38M45 45L49 39M64 43L67 37" stroke={c.pencil} strokeWidth={1} />
    </G>
  ),
  wall: (
    <G strokeLinejoin="round" strokeLinecap="round" fill="none">
      <Path d="M4 6C13 4 23 5 32 4L32.4 36L4.4 45Z" fill={paint.honey.wash} />
      <Path d="M32 4C45 5 58 3.4 72 5.4L72 47L32.4 36Z" fill={paint.sky.wash} fillOpacity={0.6} />
      <Path d="M32 3.4C32.6 15 31.8 26 32.4 36.4" stroke={c.ink} strokeWidth={1.7} />
      <Path d="M3.6 45.4C13 42 23 39 32.4 36.4C45 40.4 58 43.6 72.4 47.6" stroke={c.ink} strokeWidth={1.7} />
      <Path d="M3.8 40.2C13 37 23 34 32.2 31.6C45 35.4 58 38.6 72.2 42.4" stroke={c.ink} strokeWidth={1.1} />
      <Path d="M8 14L13 8M9 21L17 11M10 28L21 14M14 31L24 18M20 30L27 21" stroke={c.pencil} strokeWidth={1} strokeOpacity={0.7} />
      <Path d="M46 13L60 12.4L60.4 25L46.4 25.4Z" fill={c.card} stroke={c.ink} strokeWidth={1.3} />
      <Path d="M48.4 22.6C51 18 53 19.6 54.4 21C55.6 18.6 57 18.4 58.4 20.6" stroke={paint.sage.deep} strokeWidth={1.2} />
    </G>
  ),
};
function Drawing({ thing, size }: { thing: Thing; size: number }) {
  return <View pointerEvents="none"><Svg width={size} height={size * 0.7} viewBox="0 0 76 53">{ART[thing]}</Svg></View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: sp[6] },
  stack: { gap: sp[10] },
  lead: { marginTop: sp[4], marginRight: sp[4] },
  fill: { flex: 1 },
  thing: { alignItems: 'center', gap: sp[4] },
  line: { flexDirection: 'row', alignItems: 'center', gap: sp[14] },
});
