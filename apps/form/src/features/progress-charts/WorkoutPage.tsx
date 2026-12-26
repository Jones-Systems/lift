// One finished workout, on one screen: the day's stack tipped on its side, then a line per exercise with its sets laid
// out across it. The number in each round stone is the reps; the weight is said once.
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { motionDuration } from '../shared/motion';
import { L, t } from '../shared/tokens';
import { Txt } from '../shared/ui';
import { chartOpacity, chartSize } from './charttokens';
import { exerciseOf, loadText, longDate, plural, setPounds, timeText, weightText, type CountedSet, type TrainingLog, type Unit } from './model';
import { Arrive, UnitSwitch, useChartTheme, useRoomy } from './parts';

const size = chartSize.workout;
type Line = { key: string; name: string; load: string; color: string; reps: number[] };

export function WorkoutPage({ log, id, unit, onUnit, onBack, onOpen, from = 'History' }: {
  log: TrainingLog; id: string; unit: Unit; onUnit: (unit: Unit) => void; onBack: () => void; /** Where Back goes. */ from?: string; onOpen: (id: string) => void;
}) {
  const theme = useChartTheme();
  const roomy = useRoomy();
  const at = log.sessions.findIndex((session) => session.id === id);
  const session = log.sessions[at];
  const sets = useMemo<CountedSet[]>(() => (session?.sets ?? []).map((set) => {
    const exercise = exerciseOf(log, set.exercise);
    return { exercise, set, pounds: setPounds(exercise, set) };
  }), [log, session]);
  if (!session) return null;
  const total = sets.reduce((sum, { pounds }) => sum + pounds, 0);
  const lines: Line[] = [];
  for (const counted of sets) {
    const load = loadText(counted, unit);
    const key = `${counted.exercise.id}:${load}`;
    const known = lines.find((line) => line.key === key);
    if (known) known.reps.push(counted.set.reps);
    else lines.push({ key, name: counted.exercise.name, load, color: theme.area[counted.exercise.area], reps: [counted.set.reps] });
  }
  const [earlier, later] = [log.sessions[at - 1], log.sessions[at + 1]];
  const fact = (value: string, label: string) => <View key={label}><Txt role="sectionTitle">{value}</Txt><Txt role="meta" tone="secondary">{label}</Txt></View>;
  return (
    <View testID="pc-workout">
      <View style={s.top}>
        <Pressable testID="pc-workout-back" accessibilityRole="button" accessibilityLabel={`Back to ${from}`} onPress={onBack} style={({ pressed }) => [s.back, pressed && s.pressed]}>
          <Icon name="chevron-left" size={L.icon.notice} color={t.color.action} /><Txt role="bodyStrong" tone="action">{from}</Txt>
        </Pressable>
        <UnitSwitch unit={unit} onUnit={onUnit} />
      </View>
      <View style={s.page}>
        <View>
          <Txt role="pageTitle" accessibilityRole="header">{session.name}</Txt>
          <Txt tone="secondary">{`${longDate(session.day)}${session.kind === 'snack' ? ' · snack' : ''}`}</Txt>
        </View>
        <View testID="pc-workout-facts" style={s.facts}>
          {[total ? fact(weightText(total, unit), 'lifted') : fact('Body weight', 'no lifted weight'), fact(timeText(session.minutes), 'moving'), fact(String(sets.length), sets.length === 1 ? 'set' : 'sets')]}
        </View>
        {total ? (
          <View accessible accessibilityRole="image" accessibilityLabel={`Each set’s share of ${weightText(total, unit)}`} style={s.ribbon}>
            {sets.map(({ exercise, pounds }, index) => (pounds ? (
              <Arrive key={`${exercise.id}:${index}`} kind="drop" duration={motionDuration.base} delay={index * (motionDuration.staggerRow / 2)} style={[s.slice, { flexGrow: pounds }]}>
                <View style={[s.stone, { backgroundColor: theme.area[exercise.area] }]} />
              </Arrive>
            ) : null))}
          </View>
        ) : null}
        <View>
          {lines.map((line, order) => (
            <View key={line.key} testID="pc-workout-line" accessible accessibilityLabel={`${line.name}, ${line.load}, ${plural(line.reps.length, 'set')}: ${line.reps.join(', ')} reps`} style={[s.line, roomy && s.lineRoomy]}>
              <View style={s.words}><Txt role="bodyStrong">{line.name}</Txt><Txt role="meta" tone="secondary">{line.load}</Txt></View>
              <View style={s.sets}>
                {line.reps.map((reps, index) => (
                  <Arrive key={index} kind="drop" duration={motionDuration.base} delay={(order + index) * motionDuration.stagger} style={[s.set, roomy && s.setRoomy]}>
                    <View style={[StyleSheet.absoluteFill, s.round, { backgroundColor: line.color, opacity: chartOpacity.tint }]} />
                    <Txt role="bodyStrong">{String(reps)}</Txt>
                  </Arrive>
                ))}
              </View>
            </View>
          ))}
          <Txt role="meta" tone="secondary" style={s.key}>Numbers are reps, one stone per set.</Txt>
        </View>
        <View style={s.steps}>
          {earlier ? <Step label="Earlier" testID="pc-workout-earlier" back onPress={() => onOpen(earlier.id)} /> : <View />}
          {later ? <Step label="Later" testID="pc-workout-later" onPress={() => onOpen(later.id)} /> : <View />}
        </View>
      </View>
    </View>
  );
}

function Step({ label, back, onPress, testID }: { label: string; back?: boolean; onPress: () => void; testID: string }) {
  const icon = <Icon name={back ? 'chevron-left' : 'chevron-right'} size={L.icon.inline} color={t.color.action} />;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label} entry`} onPress={onPress} style={({ pressed }) => [s.back, pressed && s.pressed]}>
      {back ? icon : null}<Txt role="bodyStrong" tone="action">{label}</Txt>{back ? null : icon}
    </Pressable>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: L.frame.navHeight, paddingHorizontal: L.frame.gutter },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: chartSize.target, gap: t.space.s4 },
  pressed: { opacity: chartOpacity.pressed },
  page: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s12, gap: t.space.s20 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s32, rowGap: t.space.s8 },
  ribbon: { flexDirection: 'row', height: size.ribbon },
  slice: { flexBasis: 0, minWidth: 0, paddingRight: t.space.s2 },
  stone: { flex: 1, borderRadius: chartSize.stacks.radius },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s12, paddingVertical: t.space.s8 },
  lineRoomy: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { flexShrink: 1 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: size.gap },
  set: { minWidth: size.set, minHeight: size.set, alignItems: 'center', justifyContent: 'center' },
  setRoomy: { padding: t.space.s8, minWidth: chartSize.target },
  round: { borderRadius: size.set },
  key: { paddingTop: t.space.s8 },
  steps: { flexDirection: 'row', justifyContent: 'space-between' },
});
