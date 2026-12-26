import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { displayLoad, formatNumber } from '../../../../features/training/model';
import { formatRest } from '../../../../features/training/workoutView';
import type { Profile, Session } from '../../../contract';
import { insightFor, liftedKg } from '../../../demoStore';
import { countOf } from '../model';
import { DawnScroll, Rise, Tap, useCount, useReveal } from '../motion';
import { useDawn } from '../state';
import { Button, theme, Txt, useGutter, useLarge } from '../ui';
import { bestOf } from '../workout/best';
import { Celebration } from '../workout/Celebration';
import { waiting } from '../workout/change';
import { SetList } from '../workout/SetList';
import { d, light, w } from '../workout/tokens';

function Stat({ value, label, spoken }: { value: string; label: string; spoken: string }) {
  return (
    <View accessible accessibilityLabel={spoken} style={useLarge() && s.statLarge}>
      <Txt role="big" style={[w.type.stat, s.figures]}>{value}</Txt>
      <Txt role="small" tone="muted">{label}</Txt>
    </View>
  );
}

/** Every set of the workout, folded away until it is asked for. */
function EverySet({ session, unit }: { session: Session; unit: Profile['unit'] }) {
  const [open, setOpen] = useState(false);
  const list = useRef<View>(null);
  const reveal = useReveal();
  return (
    <View style={s.every}>
      <Tap accessibilityLabel="See every set" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={s.unfold} testID="finish-sets">
        <Txt role="strong" tone="action">See every set</Txt>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.action} />
      </Tap>
      {open && <View ref={list} collapsable={false} onLayout={() => reveal(list.current)} style={s.list}><SetList session={session} unit={unit} /></View>}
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
  const left = waiting(plan);
  // The numbers settle quickly, so nobody reads one that is still on its way.
  const shown = { sets: useCount(sets, !reduced, 600), reps: useCount(reps, !reduced, 600), lifted: useCount(lifted, !reduced, 600), seconds: useCount(seconds, !reduced, 600) };
  const name = profile.name.trim();
  const short = height < 700;
  const minutes = Math.max(1, Math.round(seconds / 60));
  // The person's own best leads. Without a new one, an insight names the movement first, then what improved.
  const best = useMemo(() => bestOf(session, history, profile.unit), [history, profile.unit, session]);
  const [about, better] = insightFor(session, history, profile).split(' · ');
  const [headline, detail] = best ? [best.title, best.detail] : better ? [about, better] : [about, undefined];
  const art = Math.round(Math.max(short && large ? w.finish.leastLarge : w.finish.least, Math.min(w.finish.tallest, height * (short && large ? 0.23 : short ? 0.33 : large ? 0.3 : 0.44))));
  // Where the picture is low the badge would stand on it, so the line below the name says that it is saved.
  const badge = !short && !large;
  const saved = `${plan.name}${badge ? '' : ' saved'}`;
  const tight = short && large;
  const home = <Button label="Done" kind="soft" onPress={go.today} testID="finish-done" />;
  const share = <Button label="Share a win with a group" icon="share" kind="plain" onPress={() => go.groups(session.id)} testID="finish-share" />;
  return (
    <View style={s.page} testID="finish">
      <DawnScroll contentContainerStyle={s.content}>
        <Celebration session={session} height={art} lead={best?.sets} />
        {badge && (
          <View style={[s.saved, { paddingHorizontal: gutter }]}>
            <View style={s.badge}><Icon name="check" size={18} color={theme.action} /><Txt role="small" style={{ fontFamily: theme.bold }}>Workout saved</Txt></View>
          </View>
        )}
        <View style={[s.body, short && s.bodyShort, { paddingHorizontal: gutter }]}>
          <View>
            <Txt role={large ? 'title' : short ? 'big' : 'huge'} header>{`${partial || left ? 'Nice work' : 'You did it'}${name ? `, ${name}` : ''}.`}</Txt>
            <Txt role={short ? 'body' : 'lead'} tone="muted">{`${saved}${partial ? `, ${sets} of ${countOf(plan.total, 'set')}.` : left || !badge ? '.' : ''}${left ? ` ${left}` : ''}`}</Txt>
          </View>
          <Rise index={1}>
            <View style={[s.best, d.cut.a, short && s.bestShort]}>
              <Icon name="sparkles" size={24} color={theme.accent} />
              <View style={s.words}>
                <Txt role={best && !large ? 'title' : 'strong'}>{headline}</Txt>
                {!!detail && <Txt>{detail}</Txt>}
              </View>
            </View>
          </Rise>
          <View style={s.stats}>
            <Stat value={String(Math.round(shown.sets))} label={sets === 1 ? 'set' : 'sets'} spoken={countOf(sets, 'set')} />
            <Stat value={String(Math.round(shown.reps))} label={reps === 1 ? 'rep' : 'reps'} spoken={countOf(reps, 'rep')} />
            {kg > 0 && <Stat value={`${formatNumber(Math.round(shown.lifted))} ${profile.unit}`} label="lifted" spoken={`${formatNumber(lifted)} ${profile.unit} lifted`} />}
            <Stat value={formatRest(Math.round(shown.seconds) * 1000)} label="active time" spoken={`${countOf(minutes, 'minute')} active time`} />
          </View>
          <View style={s.more}>
            {partial && resumable(session) && <Button label="Resume workout" kind="soft" icon="play" onPress={() => go.start(session)} testID="finish-resume" />}
            <EverySet session={session} unit={profile.unit} />
            {/* Larger text needs the room for the words, so only the main choices stay fixed below. */}
            {tight && home}
            {large && share}
          </View>
        </View>
      </DawnScroll>
      <View style={[s.dock, { paddingHorizontal: gutter }]}>
        <View style={[s.pair, large && s.column]}>
          {!tight && home}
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
  badge: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, backgroundColor: theme.card, borderRadius: d.round.md, paddingHorizontal: d.gap.md, paddingVertical: d.gap.xs },
  body: { ...w.hill, flexGrow: 1, justifyContent: 'space-evenly', gap: d.gap.md, marginTop: -w.finish.overlap, backgroundColor: theme.paper, paddingTop: d.gap.md, paddingBottom: d.gap.sm },
  bodyShort: { gap: d.gap.sm, paddingTop: d.gap.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: d.gap.md, rowGap: d.gap.xs },
  column: { flexDirection: 'column' },
  statLarge: { flexBasis: '45%' },
  figures: { fontVariant: ['tabular-nums'] },
  best: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, backgroundColor: light.butter, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md },
  bestShort: { paddingVertical: d.gap.sm },
  words: { flex: 1 },
  more: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: d.gap.sm, rowGap: d.gap.xs },
  every: { flexGrow: 1, flexShrink: 1 },
  unfold: { minHeight: d.touch, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, paddingRight: d.gap.md },
  list: { gap: d.gap.md, paddingTop: d.gap.sm, paddingBottom: d.gap.md },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.xs, gap: d.gap.xs },
  pair: { flexDirection: 'row', gap: d.gap.sm },
});
