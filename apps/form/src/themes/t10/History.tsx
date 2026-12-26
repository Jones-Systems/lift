// T10 History: every workout and snack as a light on one long thread, newest first. Bigger lights are bigger workouts, so
// the shape of a month can be read at a glance. Opening one shows its moves and every set.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { byMonth, dayLabel, longDate, number } from '../t09t10core/charts';
import { EXERCISES, parseDate, recordKg, recordSets, type HistoryRecord } from '../t09t10core/data';
import { useArrived, useStage } from '../t09t10core/stage';
import { kgText, plural, repsText, useDemo } from '../t09t10core/store';
import { Btn, Figure, Halo, Icon, Press, RoundBtn, Txt, useScale10, useLight } from './kit';
import { areaLight, g, k, size10, sp } from './kit.tokens';
import { chart10, ps } from './Progress.tokens';

type Kind = 'all' | 'workouts' | 'snacks';
const KINDS: readonly { id: Kind; label: string }[] = [{ id: 'all', label: 'Everything' }, { id: 'workouts', label: 'Workouts' }, { id: 'snacks', label: 'Snacks' }];

export function HistoryScreen() {
  const { state } = useDemo();
  const record = state.page === 'record' ? state.history.find((item) => item.id === state.recordId) : undefined;
  // The list stays where it was under an opened entry, so Back returns to the same filter, months and place.
  return <><View style={record ? k.gone : k.fill}><HistoryList /></View>{record ? <Record key={record.id} record={record} /> : null}</>;
}

function HistoryList() {
  const { state, act } = useDemo();
  const { top, bottom } = useStage();
  const [kind, setKind] = useState<Kind>('all');
  const [shown, setShown] = useState(2);
  const months = useMemo(() => byMonth(state.history.filter((record) => kind === 'all' || record.snack === (kind === 'snacks'))), [state.history, kind]);
  return (
    <View style={k.fill}>
      <View style={{ paddingTop: top + 8 }}>
        <View style={ps.head}>
          <RoundBtn icon="arrow-left" label="Back to progress" onPress={() => act({ type: 'tab', to: 'progress' })} />
          <View style={k.fill}><Txt role="title" heading>History</Txt></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: sp.s6 }} contentContainerStyle={ps.chips} accessibilityRole="radiogroup" accessibilityLabel="Show">
          {KINDS.map((item) => (
            <Press key={item.id} role="radio" checked={item.id === kind} label={item.label} onPress={() => setKind(item.id)} style={[ps.chip, { backgroundColor: item.id === kind ? g.veilStrong : g.clear }]}>
              <Txt role="strong" color={item.id === kind ? g.ink : g.soft}>{item.label}</Txt>
            </Press>
          ))}
        </ScrollView>
      </View>
      <ScrollView style={k.fill} contentContainerStyle={{ paddingBottom: size10.dock + bottom + 32 }} showsVerticalScrollIndicator={false}>
        {months.slice(0, shown).map((month) => (
          <View key={month.id}>
            <View style={[ps.month, { paddingLeft: chart10.threadX }]}>
              <Txt role="heading" heading style={{ flexShrink: 1 }}>{month.title}</Txt>
              <Txt role="label" color={g.soft}>{number(month.records.reduce((sum, record) => sum + record.minutes, 0))} min</Txt>
            </View>
            <View>
              <MonthThread />
              {month.records.map((record) => <Entry key={record.id} record={record} />)}
            </View>
          </View>
        ))}
        {shown < months.length ? <View style={[k.center, { marginTop: sp.s20 }]}><Btn small tone="veil" label={`Show ${months[shown].title}`} iconEnd="chevron-down" onPress={() => setShown((count) => count + 1)} /></View> : null}
      </ScrollView>
    </View>
  );
}
function MonthThread() {
  const [ref, arrived] = useArrived(0.02);
  const lit = useLight(arrived, 1100);
  const run = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.05 + lit.value * 0.95 }] }));
  return <View ref={ref} pointerEvents="none" style={k.cover}><Reanimated.View style={[ps.thread, run]} /></View>;
}

function Entry({ record }: { record: HistoryRecord }) {
  const { large } = useScale10();
  const { act } = useDemo();
  const [ref, arrived] = useArrived(0.4);
  const lit = useLight(arrived, 520, 80);
  const kg = recordKg(record);
  const color = record.snack ? g.ember : areaLight[EXERCISES[record.items[0].exerciseId].area];
  const size = record.snack ? 12 : 18 + Math.min(18, kg / 95);
  const facts = [`${record.minutes} min`, plural(recordSets(record), 'set'), kg ? `${number(kg)} kg` : 'bodyweight'].join(' · ');
  const glow = useAnimatedStyle(() => ({ opacity: 0.35 + lit.value * 0.65, transform: [{ scale: 0.6 + lit.value * 0.4 }] }));
  return (
    <View ref={ref}>
      <Press onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} label={`${longDate(record.date)}, ${record.title}, ${facts}`} ring={g.clear} radius={24} style={ps.entry}>
        <View style={ps.entryLight}>
          <Reanimated.View style={glow}>
            <Halo size={size * 3} color={color} opacity={0.55} />
            <View style={[k.absolute, { left: size, top: size, width: size, height: size, borderRadius: size / 2, backgroundColor: color }]} />
          </Reanimated.View>
        </View>
        <View style={k.fill}>
          {large ? <Txt role="label" color={g.soft}>{dayLabel(record.date)} {parseDate(record.date).getUTCDate()}</Txt> : null}
          <Txt role="strong">{record.title}</Txt>
          <Txt role="label" color={g.soft}>{facts}</Txt>
        </View>
        {large ? null : <View style={[ps.date, { alignItems: 'flex-end' }]}>
          <Txt role="strong">{parseDate(record.date).getUTCDate()}</Txt><Txt role="label" color={g.soft}>{dayLabel(record.date)}</Txt>
        </View>}
      </Press>
    </View>
  );
}

function Record({ record }: { record: HistoryRecord }) {
  const { act } = useDemo();
  const { top, bottom, width, compact } = useStage();
  const [at, setAt] = useState(0);
  const kg = recordKg(record);
  const shown = record.items[at] ?? record.items[0];
  const size = Math.min(width - 40, compact ? 200 : 260);
  return (
    <ScrollView style={k.fill} contentContainerStyle={{ paddingTop: top + 8, paddingBottom: size10.dock + bottom + 32 }} showsVerticalScrollIndicator={false}>
      <View style={ps.head}>
        <RoundBtn icon="arrow-left" label="Back to history" onPress={() => act({ type: 'page', page: 'history' })} />
        <View style={k.fill}><Txt role="strong" color={g.soft}>{longDate(record.date)}</Txt></View>
      </View>
      <View style={ps.recordFigure}><Figure exerciseId={shown.exerciseId} size={size} /></View>
      <View style={k.gutter}><Txt role="hero" heading align="center">{record.title}</Txt></View>
      <View style={ps.facts}>
        <Txt role="heading">{record.minutes} min</Txt><Txt role="heading">{plural(recordSets(record), 'set')}</Txt><Txt role="heading">{kg ? `${number(kg)} kg` : 'Bodyweight'}</Txt>
      </View>
      {record.items.map((item, index) => {
        const exercise = EXERCISES[item.exerciseId];
        const color = areaLight[exercise.area];
        return (
          <Press key={`${item.exerciseId}:${index}`} selected={index === at} label={`${exercise.name}. Show it`} onPress={() => setAt(index)} ring={g.clear} radius={24} style={ps.move}>
            <View style={{ width: chart10.halo, height: chart10.halo }}>
              <Halo size={56} color={color} opacity={index === at ? 1 : 0.4} />
              <View style={[k.absolute, k.center, k.cover]}><Icon name={index === at ? 'play' : 'check'} size={size10.iconSmall} color={g.ink} /></View>
            </View>
            <View style={k.fill}>
              <Txt role="strong">{exercise.name}</Txt>
              <View style={ps.beads}>
                {item.sets.map((set, order) => (
                  <View key={order} accessible accessibilityLabel={`Set ${order + 1}: ${repsText(exercise, set.reps)}, ${kgText(exercise, set.kg)}`} style={[ps.bead, { backgroundColor: g.veil }]}>
                    <Txt role="label">{set.kg ? `${set.reps} × ${kgText(exercise, set.kg)}` : repsText(exercise, set.reps)}</Txt>
                  </View>
                ))}
              </View>
            </View>
          </Press>
        );
      })}
    </ScrollView>
  );
}
