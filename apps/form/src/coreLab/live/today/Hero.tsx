import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { plural } from '../../../features/training/model';
import { AthleteGrip, workoutGrip } from '../../athlete/grip';
import type { Direction, SceneProps } from '../../contract';
import { s as dawn } from '../../dawn/common';
import { Type } from '../../kit';
import { figures, print, useColumn } from '../../pace/print';
import { load, type Summary, type Workout } from './summary';

type HeroProps = { design: Direction; summary: Summary };

function previewGrip(move?: Workout['moves'][number]) {
  return move ? workoutGrip(move.movement ?? null, move.exerciseId, move.name, move.targetKg) : 'standard';
}

function Trail({ workout, design: { theme } }: { workout: Workout; design: Direction }) {
  const [expanded, expand] = useState(false);
  const logged = workout.logged !== undefined;
  const rows = logged ? workout.moves.filter(move => move.recorded.length) : workout.moves;
  const labels = [workout.metric, ...workout.facts];
  if (!rows.length) return <Type theme={theme} style={s.center}>{workout.metric}</Type>;
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded}
        accessibilityLabel={labels.join(', ') + (logged ? '' : '. Planned exercises')}
        onPress={() => expand(value => !value)} style={({ pressed }) => [s.toggle, pressed && s.pressed]}>
        <View style={[s.facts, s.centerFacts]}>
          {labels.map(label => <Type key={label} theme={theme} color={theme.action} style={s.trailLabel}>{label}</Type>)}
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color={theme.action} size={19} />
      </Pressable>
      {expanded && rows.map((move, index) => (
        <View key={move.id} style={s.trailRow}>
          <View style={s.stem}>
            {index < rows.length - 1 && <View style={[s.line, { backgroundColor: theme.line }]} />}
            <View style={[s.leaf, { backgroundColor: theme.action }]} />
          </View>
          <View style={s.trailDetail}>
            <Type theme={theme} role="strong">{move.name}</Type>
            {logged ? [...move.recorded].sort((a, b) => a.setNumber - b.setNumber).map(set => (
              <Type key={set.id} theme={theme} color={theme.muted}>
                {`Set ${set.setNumber}   ${plural(set.reps, 'rep', 'reps')}${load(set.weightKg, workout.loadUnit)}`}
              </Type>
            )) : <Type theme={theme} color={theme.muted}>{move.target}</Type>}
          </View>
        </View>
      ))}
    </View>
  );
}

function PaceSpread({ workout, design: { theme, Scene }, width, large, scene }: {
  workout: Workout; design: Direction; width: number; large: boolean; scene: SceneProps;
}) {
  const [selected, select] = useState<string>();
  const { moves, metric } = workout;
  const selectedIndex = moves.findIndex(move => move.id === selected);
  const index = selectedIndex >= 0 ? selectedIndex : workout.next;
  const move = moves[index];
  const position = `Preview ${index + 1} of ${moves.length}`;
  const [number, ...unit] = metric.split(' ');
  const size = Math.min(116, width * 0.28, width * 0.52 / number.length);
  const step = (by: number) => select(moves[(index + by + moves.length) % moves.length].id);
  return (
    <>
      <View style={[s.spread, large && s.stacked]}>
        <View style={[s.stat, large && s.wide]}>
          <Text accessibilityLabel={metric} style={{ fontFamily: theme.bold, fontSize: v3.typeSize.pt18, color: theme.ink }}>
            <Text maxFontSizeMultiplier={1.25} style={[s.number, { fontSize: size, lineHeight: size * 1.08 }]}>{number}</Text>
            {` ${unit.join(' ')}`}
          </Text>
        </View>
        <View style={!large && s.fill}>
          <AthleteGrip.Provider value={previewGrip(move)}>
            <Scene {...scene} height={large ? 144 : Math.min(228, Math.round(width * 0.54))} movement={move?.movement ?? 'stand'} />
          </AthleteGrip.Provider>
        </View>
      </View>
      {move && (
        <View style={[s.preview, large && s.stacked]}>
          <View accessible accessibilityLiveRegion="polite" style={s.info}
            accessibilityLabel={move.movement === 'calf'
              ? `${position}. ${move.name}. ${move.target}. Both hands rest lightly on a fixed rail as the heels rise.`
              : undefined}>
            <Text style={print.detail}>{position}</Text>
            <Text style={print.strong}>{move.name}</Text>
            <Text style={print.detail}>{move.target}</Text>
          </View>
          {moves.length > 1 && (
            <View style={print.row}>
              {[-1, 1].map(by => (
                <Pressable key={by} accessibilityRole="button" accessibilityLabel={by > 0 ? 'Next exercise' : 'Previous exercise'}
                  onPress={() => step(by)} style={({ pressed }) => [s.step, { borderColor: theme.ink }, pressed && print.pressed]}>
                  <Icon name={by > 0 ? 'chevron-right' : 'chevron-left'} size={24} color={theme.ink} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    </>
  );
}

export function Hero({ design, summary }: HeroProps) {
  const { Scene, theme } = design;
  const { eyebrow, title, firstPlan, workout, note } = summary;
  const { width, onLayout, large } = useColumn();
  const { height } = useWindowDimensions();
  const reduced = useReduceMotion();
  const grove = theme.id === 'grove', pace = theme.id === 'pace';
  const next = workout?.moves[workout.next];
  const scene: SceneProps = {
    kind: workout ? 'today' : firstPlan || !title ? 'plan' : 'progress',
    height: Math.round(Math.min(width * (grove ? 0.68 : 0.69), height * (large || height < 630 ? 0.24 : 0.365))),
    movement: next?.movement ?? (grove && next ? 'stand' : undefined), count: workout?.logged, total: workout?.total, reduced,
  };
  const art = !pace && (
    <AthleteGrip.Provider value={previewGrip(next)}>
      <Scene {...scene} />
    </AthleteGrip.Provider>
  );
  const heading: StyleProp<TextStyle> = grove ? [s.groveTitle, width < 323 && s.groveSmall] : pace ? print.title
    : [dawn.heading, (large || width < 317) && dawn.smallHeading];
  return (
    <View onLayout={onLayout} style={s.hero}>
      {theme.id === 'dawn' && art}
      {!!title && (
        <View style={s.copy}>
          {!!eyebrow && (
            <Type theme={theme} style={grove ? s.groveStatus : { fontFamily: theme.bold }} color={grove ? theme.muted : theme.action}>
              {eyebrow}
            </Type>
          )}
          <Text accessibilityRole="header" testID={firstPlan ? 'a-first-plan-title' : undefined}
            style={[heading, { color: theme.ink, fontFamily: theme.display }]}>{title}</Text>
          {workout && grove && <Trail workout={workout} design={design} />}
          {workout && pace && workout.facts.length > 0 && (
            <View style={s.facts}>{workout.facts.map(label => <Text key={label} style={print.detail}>{label}</Text>)}</View>
          )}
          {workout && theme.id === 'dawn' && (
            <View style={s.facts}>
              {[workout.metric, ...workout.facts].map((label, index) => (
                <View key={label} style={s.fact}>
                  <Icon name={index === 1 ? 'dumbbell' : index === 0 && workout.logged === undefined ? 'clock' : 'list-checks'}
                    color={theme.muted} size={19} />
                  <Type theme={theme} color={theme.muted} style={s.shrink}>{label}</Type>
                </View>
              ))}
            </View>
          )}
          {theme.id === 'dawn' && workout?.logged !== undefined && next &&
            <Text style={dawn.detail}>{`Next up · ${next.name}`}</Text>}
          {!!note && <Text testID={firstPlan ? 'a-first-plan-body' : undefined}
            style={[s.note, { fontFamily: theme.body, color: theme.muted }, grove && s.center]}>{note}</Text>}
        </View>
      )}
      {grove && art}
      {pace && (workout ? <PaceSpread design={design} workout={workout} scene={scene} width={width} large={large} />
        : <Scene {...scene} height={180} />)}
    </View>
  );
}

const s = StyleSheet.create({
  hero: { gap: v3.space.s8 },
  copy: { paddingHorizontal: v3.space.s16, gap: v3.space.s6 },
  center: { textAlign: 'center' },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: v3.alpha.a65 },
  note: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s16, rowGap: v3.space.s5 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s5, maxWidth: '100%' },
  groveTitle: { textAlign: 'center', fontSize: v3.typeSize.pt36, lineHeight: v3.leading.pt40, letterSpacing: v3.tracking.tight130 },
  groveSmall: { fontSize: v3.typeSize.pt31, lineHeight: v3.leading.pt35, letterSpacing: v3.tracking.tight80 },
  groveStatus: { textAlign: 'center', fontFamily: v3.font.textSemibold },
  toggle: { minHeight: v3.size.pt48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s6, paddingVertical: v3.space.s6 },
  centerFacts: { justifyContent: 'center', flexShrink: 1 },
  trailLabel: { fontFamily: v3.font.textSemibold, textAlign: 'center' },
  trailRow: { flexDirection: 'row', gap: v3.space.s12, marginHorizontal: v3.space.s8 },
  stem: { width: v3.size.pt20, alignItems: 'center' },
  line: { position: 'absolute', top: v3.offset.pt12, bottom: -v3.offset.pt12, width: v3.size.pt2 },
  leaf: { marginTop: v3.space.s6, width: v3.size.pt16, height: v3.size.pt13, borderTopLeftRadius: v3.radius.r13, borderBottomRightRadius: v3.radius.r13 },
  trailDetail: { flex: 1, gap: v3.space.s2, paddingBottom: v3.space.s16 },
  spread: { flexDirection: 'row', alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  stat: { width: `${v3.percent.p37}%` as const, paddingLeft: v3.space.s16 },
  wide: { width: '100%', paddingRight: v3.space.s16 },
  number: { fontFamily: figures, letterSpacing: v3.tracking.tight300, fontVariant: ['tabular-nums'] },
  preview: { flexDirection: 'row', gap: v3.space.s12, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: v3.space.s16 },
  info: { flexShrink: 1, gap: v3.space.s2 },
  step: { width: v3.size.pt48, height: v3.size.pt48, alignItems: 'center', justifyContent: 'center', borderWidth: v3.stroke.outline, borderRadius: v3.radius.r24 },
});
