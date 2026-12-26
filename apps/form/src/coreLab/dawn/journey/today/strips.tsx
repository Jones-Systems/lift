import { ScrollView, StyleSheet, View } from 'react-native';
import type { Move, Plan } from '../../../contract';
import { unbroken } from '../../../kit';
import { useStudioFontScale } from '../../../typeScale';
import { countOf, snackIdeas, targetsOf, type Ahead } from '../model';
import { Rise, Tap } from '../motion';
import { useDawn } from '../state';
import { d, light, theme, Txt, useGutter } from '../ui';
import { HalfSun, Hill } from './HalfSun';
import { KeyFigure } from './KeyFigure';

const inPlan = (move: Move) => {
  const reps = targetsOf(move).map(set => set.reps);
  return `${countOf(move.sets, 'set')} of ${Math.min(...reps) === Math.max(...reps) ? reps[0] : `${Math.min(...reps)} to ${Math.max(...reps)}`}`;
};

/** Today's movements side by side, each in front of its own sunrise. Three fit without scrolling. */
export function PlanStrip({ plan, width, open }: { plan: Plan; width: number; open(move: Move): void }) {
  const scale = Math.min(useStudioFontScale(), 1.7);
  const each = Math.max(d.today.chip * scale, width / (plan.moves.length <= 3 ? plan.moves.length : 3.3));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.still}>
      <View style={s.strip}>
        {/* Back to front: figures come up from behind the hill, and the words sit on it. */}
        <View pointerEvents="none" style={s.rising}>
          {plan.moves.map((move, i) => (
            <Rise key={move.id} index={i + 1} tilt={i % 2 ? 3 : -3} distance={d.today.hill} style={{ width: each }}>
              <HalfSun index={i} height={d.today.hill} ground="none" />
              <View style={s.standing}><KeyFigure move={move} size={d.today.figure} /></View>
            </Rise>
          ))}
        </View>
        <View style={s.hill}><Hill stretches={plan.moves.length} /></View>
        {plan.moves.map((move, i) => (
          <Tap key={move.id} accessibilityLabel={`${move.name}, ${inPlan(move)} reps`} accessibilityHint="Shows how it goes"
            onPress={() => open(move)} style={[s.chip, { width: each }]}>
            <Txt role="small" center style={s.chipName}>{move.name}</Txt>
            <Txt role="small" tone="muted" center>{inPlan(move)}</Txt>
          </Tap>
        ))}
      </View>
    </ScrollView>
  );
}

export const shortDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** The next workouts, sideways. */
export function ComingUp({ open, action = 'Shows what is in it' }: { open(item: Ahead): void; action?: string }) {
  const { upcoming } = useDawn();
  const gutter = useGutter();
  const scale = Math.min(useStudioFontScale(), 1.4);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.still} contentContainerStyle={[s.cards, { paddingHorizontal: gutter }]}>
      {upcoming.map((item, i) => {
        const lead = item.plan.moves[0];
        return (
          <Rise key={item.key} index={i} tilt={i % 2 ? 1.5 : -1.5}>
            <Tap accessibilityLabel={`${shortDate(item.date)}, ${item.plan.name}, ${item.plan.minutes} min`} accessibilityHint={action} onPress={() => open(item)}
              style={[s.card, d.cut[(['a', 'b', 'c'] as const)[i % 3]], { width: d.today.card * scale }]}>
              <View style={s.cardArt}>
                <HalfSun index={i + 1} height={d.today.cardArt} ground="wide" />
                {lead && <KeyFigure move={lead} size={d.today.cardArt - d.gap.xs} />}
              </View>
              <View style={s.cardWords}>
                <Txt role="small" tone="action" style={s.chipName}>{shortDate(item.date)}</Txt>
                <Txt role="strong">{item.plan.name}</Txt>
                <Txt role="small" tone="muted">{`${item.plan.minutes} min · ${countOf(item.plan.moves.length, 'exercise')}`}</Txt>
              </View>
            </Tap>
          </Rise>
        );
      })}
    </ScrollView>
  );
}

/** Short breaks as round windows. */
export function SnackWindows({ chosen, open }: { chosen?: string; open(id: string): void }) {
  const gutter = useGutter();
  const scale = Math.min(useStudioFontScale(), 1.6);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.still} contentContainerStyle={[s.windows, { paddingHorizontal: gutter }]}>
      {snackIdeas.map((idea, i) => (
        <Rise key={idea.id} index={i} tilt={i % 2 ? 3 : -3}>
          <Tap accessibilityLabel={`${idea.name}, ${idea.rounds.toLowerCase()}`} accessibilityState={chosen === undefined ? undefined : { selected: chosen === idea.id }}
            onPress={() => open(idea.id)} style={[s.window, { width: (d.today.porthole + d.gap.lg) * scale }]}>
            <View style={[s.hole, { backgroundColor: i % 2 ? light.sky : light.butter }, chosen === idea.id && s.holeOn]}>
              <View style={s.holeSun}><HalfSun index={i} height={d.today.porthole} ground="wide" /></View>
              <KeyFigure movement={idea.movement} size={d.today.porthole - d.gap.lg} />
            </View>
            <Txt role="small" center style={s.chipName}>{unbroken(idea.name)}</Txt>
          </Tap>
        </Rise>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  // A sideways strip is only as tall as what it holds.
  still: { flexGrow: 0 },
  strip: { flexDirection: 'row', overflow: 'hidden' },
  rising: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row' },
  standing: { alignItems: 'center' },
  hill: { position: 'absolute', left: 0, right: 0, top: d.today.hill - d.gap.md, bottom: 0 },
  chip: { paddingTop: d.today.hill, paddingBottom: d.gap.md, paddingHorizontal: d.gap.xs },
  chipName: { fontFamily: theme.bold },
  cards: { gap: d.gap.md, paddingVertical: d.gap.sm },
  card: { backgroundColor: theme.card, overflow: 'hidden' },
  cardArt: { alignItems: 'center', backgroundColor: light.cream },
  cardWords: { paddingHorizontal: d.gap.lg, paddingTop: d.gap.sm, paddingBottom: d.gap.lg },
  windows: { gap: d.gap.xs, paddingVertical: d.gap.sm },
  window: { alignItems: 'center', gap: d.gap.xs },
  hole: { width: d.today.porthole, height: d.today.porthole, borderRadius: d.round.full, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  holeOn: { borderWidth: d.gap.xs, borderColor: light.sunDeep },
  holeSun: { ...StyleSheet.absoluteFill },
});
