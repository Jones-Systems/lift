// History: every entry, newest first, along one wandering trail. Workouts are big stops and snacks are small ones, so a
// three minute snack has its own place beside a full session. A tap opens the workout page; the list itself stays short.
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { motionDuration } from '../shared/motion';
import { L, t } from '../shared/tokens';
import { selectionHaptic, Txt } from '../shared/ui';
import { chartOpacity, chartSize } from './charttokens';
import { dateOf, longDate, periodFor, plural, offsetOf, sessionsIn, sessionsText, timeText, totalsOf, weightText, type CountedSession, type SessionKind, type TrainingLog, type Unit } from './model';
import { Arrive, Chip, NewAccount, UnitSwitch, useChartTheme, useSeen, type HistoryFocus } from './parts';

const size = chartSize.trail;
const PAGE = 24;
type Kind = 'all' | SessionKind;
const KIND_LABEL: Record<Kind, string> = { all: 'All', workout: 'Workouts', snack: 'Snacks' };

export function HistoryTrail({ log, unit, onUnit, focus, onFocus, onBack, onStart, onOpen }: {
  log: TrainingLog; unit: Unit; onUnit: (unit: Unit) => void; focus: HistoryFocus; onFocus: (focus: HistoryFocus) => void; onBack: () => void; onStart: () => void; onOpen: (id: string) => void;
}) {
  const theme = useChartTheme();
  const [kind, setKind] = useState<Kind>('all');
  const [limit, setLimit] = useState(PAGE);
  const first = log.sessions[0]?.day ?? log.today;
  const { start, end } = focus ?? { start: first, end: log.today };
  const entries = useMemo(() => sessionsIn(log, start, end).filter(({ session }) => kind === 'all' || session.kind === kind).reverse(), [log, start, end, kind]);
  const totals = useMemo(() => totalsOf(entries), [entries]);
  const shown = entries.slice(0, limit);
  const years = Array.from({ length: dateOf(log.today).year - dateOf(first).year + 1 }, (_, index) => dateOf(log.today).year - index);
  const pick = (next: HistoryFocus) => { setLimit(PAGE); onFocus(next); };
  return (
    <>
      <View style={s.top}>
        <Pressable testID="pc-history-back" accessibilityRole="button" accessibilityLabel="Back to Progress" onPress={onBack} style={({ pressed }) => [s.back, pressed && s.pressed]}>
          <Icon name="chevron-left" size={L.icon.notice} color={t.color.action} /><Txt role="bodyStrong" tone="action">Progress</Txt>
        </Pressable>
        <UnitSwitch unit={unit} onUnit={onUnit} />
      </View>
      {!log.sessions.length ? <NewAccount onStart={onStart} line="Every workout and every snack will leave a stop on your trail." /> : (
        <>
          <View style={s.head}>
            <Txt role="pageTitle" accessibilityRole="header">{focus ? focus.title : 'History'}</Txt>
            <Txt tone="secondary" testID="pc-history-counts">{entries.length ? `${sessionsText(totals)} · ${timeText(totals.minutes)}${totals.pounds ? ` · ${weightText(totals.pounds, unit)}` : ''}` : 'Nothing here with this filter.'}</Txt>
            <View accessibilityRole="radiogroup" accessibilityLabel="Kind of entry" style={s.kinds}>
              {(Object.keys(KIND_LABEL) as Kind[]).map((value) => <Chip key={value} testID={`pc-kind-${value}`} label={KIND_LABEL[value]} dot={value === 'all' ? undefined : theme.kind[value]} on={kind === value} onPress={() => { setKind(value); setLimit(PAGE); }} />)}
            </View>
            {years.length > 1 || focus ? (
              <View accessibilityRole="radiogroup" accessibilityLabel="When" style={s.kinds}>
                <Chip quiet testID="pc-when-all" label="Any time" on={!focus} onPress={() => pick(null)} />
                {focus && !/^\d{4}$/.test(focus.title) ? <Chip quiet testID="pc-when-focus" label={focus.title} on onPress={() => pick(null)} /> : null}
                {years.map((year) => {
                  const period = periodFor(log, 'year', dateOf(log.today).year - year);
                  return <Chip quiet key={year} testID={`pc-when-${year}`} label={period.title} on={focus?.title === period.title} onPress={() => pick({ start: period.start, end: period.end, title: period.title })} />;
                })}
              </View>
            ) : null}
          </View>
          <View testID="pc-trail" style={s.trail}>
            {shown.map((entry, index) => {
              const month = periodFor(log, 'month', offsetOf(log, 'month', entry.session.day)).title;
              const before = shown[index - 1];
              const fresh = !before || periodFor(log, 'month', offsetOf(log, 'month', before.session.day)).title !== month;
              return (
                <View key={entry.session.id}>
                  {fresh ? <View style={s.month}><TrailPiece index={index} continues={index > 0} plain /><Txt role="sectionTitle" accessibilityRole="header" style={s.monthName}>{month}</Txt></View> : null}
                  <Stop entry={entry} index={index} last={index === entries.length - 1} onPress={() => { selectionHaptic(); onOpen(entry.session.id); }} />
                </View>
              );
            })}
          </View>
          {entries.length > limit ? (
            <Pressable testID="pc-earlier" accessibilityRole="button" onPress={() => setLimit(limit + PAGE)} style={({ pressed }) => [s.earlier, pressed && s.pressed]}>
              <Txt role="bodyStrong" tone="action">{`Keep walking back · ${plural(entries.length - limit, 'more entry', 'more entries')}`}</Txt>
            </Pressable>
          ) : null}
        </>
      )}
    </>
  );
}

const swayAt = (index: number) => size.column / 2 + Math.sin(index * 1.15) * size.sway;

/** The stretch of trail beside one row. It bends from the row above to the row below, whatever the row's height. */
function TrailPiece({ index, continues = true, ends, plain, children }: { index: number; continues?: boolean; ends?: boolean; plain?: boolean; children?: ReactNode }) {
  const theme = useChartTheme();
  const [height, setHeight] = useState(0);
  const from = (swayAt(index - 1) + swayAt(index)) / 2;
  const to = plain ? from : (swayAt(index) + swayAt(index + 1)) / 2;
  const middle = plain ? from : swayAt(index);
  const half = Math.min(height / 2, t.space.s32);
  const down = `C${middle} ${half + (height - half) / 2} ${to} ${half + (height - half) / 2} ${to} ${height}`;
  return (
    <View style={s.rail} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {height ? (
        <Svg width={size.column} height={height} style={StyleSheet.absoluteFill}>
          {continues || !plain ? <Path d={`${index === 0 ? `M${middle} ${half}` : `M${from} 0 C${from} ${half / 2} ${middle} ${half / 2} ${middle} ${half}`} ${ends ? '' : down}`} stroke={theme.matEdge} strokeWidth={size.line} strokeLinecap="round" fill="none" opacity={continues ? 1 : 0} /> : null}
        </Svg>
      ) : null}
      {children ? <View style={[s.stop, { left: middle, top: half }]}>{children}</View> : null}
    </View>
  );
}

function Stop({ entry, index, last, onPress }: { entry: CountedSession; index: number; last: boolean; onPress: () => void }) {
  const theme = useChartTheme();
  const [ref, seen] = useSeen();
  const { session, sets } = entry;
  const snack = session.kind === 'snack';
  const mark = snack ? size.snack : size.workout;
  const facts = [longDate(session.day), timeText(session.minutes), plural(sets.length, 'set')].join(' · ');
  const wait = Math.min(index % PAGE, motionDuration.staggerMaxSteps) * motionDuration.staggerRow;
  return (
    <View ref={ref} style={s.row}>
      <TrailPiece index={index} ends={last}>
        <Arrive kind="drop" play={seen} delay={wait}>
          <View style={{ width: mark, height: mark, borderRadius: mark, marginLeft: -mark / 2, marginTop: -mark / 2, backgroundColor: theme.kind[session.kind] }} />
        </Arrive>
      </TrailPiece>
      <Pressable testID={`pc-entry-${session.id}`} accessibilityRole="button" onPress={onPress}
        accessibilityLabel={`${session.name}, ${snack ? 'snack' : 'workout'}, ${facts}`} style={({ pressed }) => [s.entry, pressed && s.pressed]}>
        <View style={s.words}>
          <Txt role={snack ? 'body' : 'bodyStrong'}>{session.name}</Txt>
          <Txt role="meta" tone="secondary">{facts}</Txt>
        </View>
        <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: L.frame.navHeight, paddingHorizontal: L.frame.gutter },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: chartSize.target, gap: t.space.s4, marginLeft: -t.space.s4 },
  pressed: { opacity: chartOpacity.pressed },
  head: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s12, gap: t.space.s4 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s4, marginTop: t.space.s8 },
  trail: { paddingRight: L.frame.gutter, paddingLeft: t.space.s8, paddingTop: t.space.s12 },
  month: { flexDirection: 'row' },
  monthName: { flex: 1, paddingTop: t.space.s20, paddingBottom: t.space.s8 },
  row: { flexDirection: 'row' },
  rail: { width: size.column },
  stop: { position: 'absolute' },
  entry: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: chartSize.target, paddingVertical: t.space.s8 },
  words: { flex: 1 },
  earlier: { minHeight: chartSize.target, justifyContent: 'center', paddingLeft: size.column + t.space.s8, paddingRight: L.frame.gutter },
});
