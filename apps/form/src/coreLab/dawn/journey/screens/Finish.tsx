import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { displayLoad, formatNumber } from '../../../../features/training/model';
import { formatRest } from '../../../../features/training/workoutView';
import { insightFor, liftedKg } from '../../../demoStore';
import { countOf } from '../model';
import { DawnScroll, Rise, useCount } from '../motion';
import { useDawn } from '../state';
import { Button, theme, Txt, useGutter, useLarge } from '../ui';
import { Celebration } from '../workout/Celebration';
import { d, light, w } from '../workout/tokens';

// Everyday things and roughly what they weigh in kilograms, lightest first.
const weighs: readonly [kg: number, name: string][] = [
  [10, 'a car tire'], [40, 'a baby hippo'], [100, 'a giant panda'], [190, 'a lion'], [320, 'a grand piano'], [500, 'a horse'], [1000, 'a small car'],
];
const heavierThan = (kg: number) => [...weighs].reverse().find(([weight]) => kg >= weight)?.[1];

function Stat({ value, label, spoken }: { value: string; label: string; spoken: string }) {
  return (
    <View accessible accessibilityLabel={spoken} style={useLarge() && s.statLarge}>
      <Txt role="big" style={[w.type.stat, s.figures]}>{value}</Txt>
      <Txt role="small" tone="muted">{label}</Txt>
    </View>
  );
}

/** The saved workout, celebrated. Then a clear way into the history, home, or on to the group. */
export function Finish() {
  const { history, focus, profile, reduced, resumable, go } = useDawn();
  const { height } = useWindowDimensions();
  const gutter = useGutter();
  const large = useLarge();
  const session = history.find(item => item.id === focus) ?? history[0];
  const { entries, plan, seconds } = session;
  const sets = entries.length;
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const kg = liftedKg(session);
  const lifted = displayLoad(kg, profile.unit);
  const partial = sets < plan.total;
  // The numbers climb while the rays open.
  const shown = { sets: useCount(sets, !reduced, 1500), reps: useCount(reps, !reduced, 1700), lifted: useCount(lifted, !reduced, 1900), seconds: useCount(seconds, !reduced, 1700) };
  const name = profile.name.trim();
  const short = height < 700;
  const minutes = Math.max(1, Math.round(seconds / 60));
  const like = heavierThan(kg);
  // Insights name the movement first, then say what improved.
  const [about, better] = insightFor(session, history, profile).split(' · ');
  const art = Math.round(Math.max(w.finish.least, Math.min(w.finish.tallest, height * (short ? 0.35 : partial ? 0.43 : 0.5))));
  const carryOn = partial && resumable(session) && <Button label="Resume workout" kind="sun" icon="play" onPress={() => go.start(session)} testID="finish-resume" />;
  const share = <Button label="Share a win with a group" icon="share" kind="plain" onPress={() => go.groups(session.id)} testID="finish-share" />;
  return (
    <View style={s.page} testID="finish">
      <DawnScroll contentContainerStyle={s.content}>
        <Celebration session={session} height={art} />
        <View style={[s.saved, short && s.savedShort, { paddingHorizontal: gutter }]}>
          <View style={s.badge}><Icon name="check" size={18} color={theme.action} /><Txt role="small" style={{ fontFamily: theme.bold }}>Workout saved</Txt></View>
        </View>
        <View style={[s.body, short && s.bodyShort, { paddingHorizontal: gutter }]}>
          <View>
            <Txt role={short || large ? 'big' : 'huge'} header>{`${partial ? 'Nice work' : 'You did it'}${name ? `, ${name}` : ''}.`}</Txt>
            <Txt role="lead" tone="muted">{partial ? `${plan.name}, ${sets} of ${countOf(plan.total, 'set')}` : plan.name}</Txt>
          </View>
          <View style={s.stats}>
            <Stat value={String(Math.round(shown.sets))} label={sets === 1 ? 'set' : 'sets'} spoken={countOf(sets, 'set')} />
            <Stat value={String(Math.round(shown.reps))} label={reps === 1 ? 'rep' : 'reps'} spoken={countOf(reps, 'rep')} />
            {kg > 0 && <Stat value={`${formatNumber(Math.round(shown.lifted))} ${profile.unit}`} label="lifted" spoken={`${formatNumber(lifted)} ${profile.unit} lifted`} />}
            <Stat value={formatRest(Math.round(shown.seconds) * 1000)} label="active time" spoken={`${countOf(minutes, 'minute')} active time`} />
          </View>
          <Rise index={2}>
            <View style={[s.insight, d.cut.a, short && s.plain]}>
              <Icon name="sparkles" size={22} color={theme.accent} />
              <View style={s.words}>
                {better && <Txt role="small" tone="muted">{about}</Txt>}
                <Txt role="strong">{better ?? about}</Txt>
                {like && !(short && partial) && <Txt role="small">{`All told, you lifted more than ${like}.`}</Txt>}
              </View>
            </View>
          </Rise>
          {/* Larger text needs the room for the words, so only the two main choices stay fixed below. */}
          {large && <View>{carryOn}{share}</View>}
        </View>
      </DawnScroll>
      <View style={[s.dock, { paddingHorizontal: gutter }]}>
        {!large && carryOn}
        <View style={[s.pair, large && s.column]}>
          <Button label="Done" kind="soft" onPress={go.today} testID="finish-done" />
          <Button label="See it in your history" onPress={() => go.history(session.id)} testID="finish-history" wide={!large} />
        </View>
        {!large && share}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: theme.paper },
  content: { flexGrow: 1 },
  saved: { position: 'absolute', left: 0, top: d.gap.sm },
  savedShort: { top: d.gap.xs },
  badge: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, backgroundColor: theme.card, borderRadius: d.round.md, paddingHorizontal: d.gap.md, paddingVertical: d.gap.xs },
  body: { ...w.hill, flexGrow: 1, justifyContent: 'space-evenly', gap: d.gap.md, marginTop: -w.finish.overlap, backgroundColor: theme.paper, paddingTop: d.gap.md, paddingBottom: d.gap.sm },
  bodyShort: { gap: d.gap.sm, paddingTop: d.gap.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: d.gap.md, rowGap: d.gap.xs },
  column: { flexDirection: 'column' },
  statLarge: { flexBasis: '45%' },
  figures: { fontVariant: ['tabular-nums'] },
  insight: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, backgroundColor: light.butter, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md },
  plain: { backgroundColor: theme.paper, paddingHorizontal: 0, paddingVertical: d.gap.xs },
  words: { flex: 1, gap: d.gap.hair },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.xs, gap: d.gap.xs },
  pair: { flexDirection: 'row', gap: d.gap.sm },
});
