// T9 History: every workout and snack, newest first, made to scan: the date in a big round mark, the name in bold, and one
// quiet line of facts. Opening one shows each move with its figure and every set.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { byMonth, dayLabel, longDate, number } from '../t09t10core/charts';
import { EXERCISES, parseDate, recordKg, recordSets, type HistoryRecord } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { kgText, plural, repsText, useDemo } from '../t09t10core/store';
import { AaButton, Closer, Figure, Icon, Press, RoundBtn, Scene, Txt, useScale09, useTopShade } from './kit';
import { areaTone, c, k, size09, sp } from './kit.tokens';
import { ps } from './Progress.tokens';

type Kind = 'all' | 'workouts' | 'snacks';
const KINDS: readonly { id: Kind; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'workouts', label: 'Workouts' }, { id: 'snacks', label: 'Snacks' }];
const MONTHS_AT_FIRST = 2;

export function HistoryScreen() {
  const { state } = useDemo();
  const record = state.page === 'record' ? state.history.find((item) => item.id === state.recordId) : undefined;
  // The list stays where it was under an opened entry, so Back returns to the same filter, months and place.
  return <><View style={record ? k.gone : k.fill}><HistoryList /></View>{record ? <Record key={record.id} record={record} /> : null}</>;
}

function HistoryList() {
  const { state, act } = useDemo();
  const { top } = useStage();
  const [kind, setKind] = useState<Kind>('all');
  const [shown, setShown] = useState(MONTHS_AT_FIRST);
  const months = useMemo(() => byMonth(state.history.filter((record) => kind === 'all' || record.snack === (kind === 'snacks'))), [state.history, kind]);
  return (
    <View style={k.fill}>
      <View style={[ps.sticky, { paddingTop: top + 8 }]}>
        <View style={ps.head}>
          <RoundBtn icon="arrow-left" label="Back to progress" onPress={() => act({ type: 'tab', to: 'progress' })} />
          <View style={k.fill}><Txt role="title" heading>History</Txt></View>
          <AaButton />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: sp.s10 }} contentContainerStyle={ps.chips} accessibilityRole="radiogroup" accessibilityLabel="Show">
          {KINDS.map((item) => (
            <Press key={item.id} role="radio" checked={item.id === kind} label={item.label} onPress={() => setKind(item.id)} style={[ps.chip, { backgroundColor: item.id === kind ? c.ink : c.white }]}>
              {item.id === 'all' ? null : <Icon name={item.id === 'snacks' ? 'zap' : 'dumbbell'} size={size09.iconSmall} color={item.id === kind ? c.sun : c.ink} />}
              <Txt role="strong" color={item.id === kind ? c.white : c.ink}>{item.label}</Txt>
            </Press>
          ))}
        </ScrollView>
      </View>
      <ScrollView style={k.fill} contentContainerStyle={ps.content} showsVerticalScrollIndicator={false}>
        {months.slice(0, shown).map((month) => (
          <View key={month.id}>
            <View style={ps.month}>
              <Txt role="heading" heading style={{ flexShrink: 1 }}>{month.title}</Txt>
              <Txt role="label" color={c.soft}>{number(month.records.reduce((sum, record) => sum + record.minutes, 0))} min</Txt>
            </View>
            {month.records.map((record, index) => <Closer key={record.id} delay={Math.min(index, 6) * 35} from={0.95} lift={14}><Entry record={record} /></Closer>)}
          </View>
        ))}
        {shown < months.length ? (
          <View style={[k.gutter, { marginTop: sp.s20 }]}>
            <Press onPress={() => setShown((count) => count + 1)} label="Show earlier months" style={[ps.chip, k.center, { backgroundColor: c.white }]}>
              <Txt role="strong">Show {months[shown].title}</Txt><Icon name="chevron-down" size={size09.iconSmall} color={c.ink} />
            </Press>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Entry({ record }: { record: HistoryRecord }) {
  const { act } = useDemo();
  const { large } = useScale09();
  const kg = recordKg(record);
  const tone = areaTone[EXERCISES[record.items[0].exerciseId].area];
  const facts = [`${record.minutes} min`, plural(recordSets(record), 'set'), kg ? `${number(kg)} kg` : 'bodyweight'];
  return (
    <Press onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} label={`${longDate(record.date)}, ${record.title}, ${facts.join(', ')}`} style={[ps.entry, large && ps.entryLarge]} sink={0.985}>
      <View style={large ? [ps.dateWide, { backgroundColor: record.snack ? c.sunWash : tone.shape }] : record.snack ? [ps.dateSnack, { backgroundColor: c.sunWash }] : [ps.dateDisc, { backgroundColor: tone.shape }]}>
        {record.snack || large ? <Txt role="strong">{dayLabel(record.date)} {parseDate(record.date).getUTCDate()}</Txt> : (
          <><Txt role="label" style={ps.weekday}>{dayLabel(record.date)}</Txt><Txt role="heading">{parseDate(record.date).getUTCDate()}</Txt></>
        )}
      </View>
      <View style={large ? ps.entryWords : k.fill}>
        <View style={[k.row, { gap: sp.s6 }]}>
          {record.snack ? <View style={ps.bolt}><Icon name="zap" size={size09.iconSmall} color="#7A5200" /></View> : null}
          <Txt role="strong" style={{ flexShrink: 1 }}>{record.title}</Txt>
        </View>
        <View style={ps.facts}>{facts.map((fact) => <Txt key={fact} role="label" color={c.soft}>{fact}</Txt>)}</View>
      </View>
      {large ? null : <Icon name="chevron-right" size={size09.icon} color={c.soft} />}
    </Press>
  );
}

function Record({ record }: { record: HistoryRecord }) {
  const { act } = useDemo();
  const { top, width, compact } = useStage();
  const { large } = useScale09();
  const lead = EXERCISES[record.items[0].exerciseId];
  const kg = recordKg(record);
  const poster = compact ? 170 : 220;
  const { onScroll, shade } = useTopShade(areaTone[lead.area].wash);
  return (
    <View style={k.fill}>
    <ScrollView style={k.fill} contentContainerStyle={ps.content} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32}>
      <View style={[ps.recordTop, { backgroundColor: areaTone[lead.area].wash, paddingTop: top + 8 }]}>
        <View style={ps.head}>
          <RoundBtn icon="arrow-left" label="Back to history" onPress={() => act({ type: 'page', page: 'history' })} />
          <View style={k.fill}><Txt role="strong" align="center">{longDate(record.date).replace(/^(\w{3})\w*/, '$1')}</Txt></View>
          <AaButton />
        </View>
        <Scene exerciseId={lead.id} width={width} height={poster} sunX={0.5} />
        <View style={[k.gutter, { marginTop: sp.s12, marginBottom: sp.s12 }]}><Txt role="hero" heading>{record.title}</Txt></View>
        <View style={ps.recordStats}>
          {[['clock', `${record.minutes} minutes`], ['check', plural(recordSets(record), 'set')], ['dumbbell', kg ? `${number(kg)} kg lifted` : 'Bodyweight']].map(([icon, words], index) => (
            <Closer key={words} delay={index * 80} from={0.7}><View style={ps.stat}><Icon name={icon as 'clock'} size={size09.iconSmall} color={c.ink} /><Txt role="strong">{words}</Txt></View></Closer>
          ))}
        </View>
      </View>
      <View style={{ paddingTop: sp.s16 }}>
        {record.items.map((item, index) => {
          const exercise = EXERCISES[item.exerciseId];
          const tone = areaTone[exercise.area];
          return (
            <Closer key={`${item.exerciseId}:${index}`}>
              <View style={[ps.recordMove, large && ps.recordTall]}>
                <View style={[ps.moveDisc, { backgroundColor: tone.shape }]} aria-hidden><Figure exerciseId={item.exerciseId} size={82} playing={false} /></View>
                <View style={large ? ps.entryWords : k.fill}>
                  <Txt role="heading" heading>{exercise.name}</Txt>
                  <View style={[k.wrap, { gap: sp.s6, marginTop: sp.s6 }]}>
                    {item.sets.map((set, at) => (
                      <View key={at} accessible accessibilityLabel={`Set ${at + 1}: ${repsText(exercise, set.reps)}, ${kgText(exercise, set.kg)}`} style={[ps.setToken, { backgroundColor: tone.wash }]}>
                        <Txt role="label" color={tone.deep}>{set.kg ? `${set.reps} × ${kgText(exercise, set.kg)}` : repsText(exercise, set.reps)}</Txt>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </Closer>
          );
        })}
      </View>
    </ScrollView>
    {shade}
    </View>
  );
}
