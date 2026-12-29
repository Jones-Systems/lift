import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { displayLoad, formatNumber } from '../../../../features/training/model';
import { formatRest } from '../../../../features/training/workoutView';
import type { Profile, Session } from '../../../contract';
import { insightFor, liftedKg } from '../../../demoStore';
import { countOf } from '../model';
import { DawnScroll, Rise, Tap, useReveal } from '../motion';
import { BodyCredit, Turnable } from '../Turnable';
import { useDawn } from '../state';
import { Button, Txt, useGround, useGutter, useLarge } from '../ui';
import { bestOf } from '../workout/best';
import { SetBars } from '../workout/Celebration';
import { waiting } from '../workout/change';
import { PassingLight } from '../workout/Light';
import { SetList } from '../workout/SetList';
import { d, w } from '../workout/tokens';

function Stat({ value, label, spoken }: { value: string; label: string; spoken: string }) {
  return (
    <View accessible accessibilityLabel={spoken} style={useLarge() && s.statLarge}>
      <Txt role="big" figures style={w.type.stat}>{value}</Txt>
      <Txt role="small" tone="muted">{label}</Txt>
    </View>
  );
}

/** Every set of the workout, folded away until it is asked for. */
function EverySet({ session, unit }: { session: Session; unit: Profile['unit'] }) {
  const ground = useGround();
  const [open, setOpen] = useState(false);
  const list = useRef<View>(null);
  const reveal = useReveal();
  return (
    <View style={s.every}>
      <Tap accessibilityLabel="See every set" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={s.unfold} testID="finish-sets">
        <Txt role="strong" tone="action">See every set</Txt>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={ground.action} />
      </Tap>
      {open && <View ref={list} collapsable={false} onLayout={() => reveal(list.current)} style={s.list}><SetList session={session} unit={unit} /></View>}
    </View>
  );
}

/** The saved workout, celebrated. Then a clear way into the history, home, or on to the group. */
export function Finish() {
  const { history, focus, profile, resumable, go, stopping } = useDawn();
  const { height } = useWindowDimensions();
  const gutter = useGutter();
  const ground = useGround();
  const large = useLarge();
  const session = history.find(item => item.id === focus) ?? history[0];
  const { entries, plan, seconds } = session;
  const sets = entries.length;
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const kg = liftedKg(session);
  const lifted = displayLoad(kg, profile.unit);
  const partial = sets < plan.total;
  const left = waiting(plan);
  const name = profile.name.trim();
  const short = height < 700;
  const minutes = Math.max(1, Math.round(seconds / 60));
  // The person's own best leads. Without a new one, an insight names the movement first, then what improved.
  const best = useMemo(() => bestOf(session, history, profile.unit), [history, profile.unit, session]);
  const [about, better] = insightFor(session, history, profile).split(' · ');
  const [headline, detail] = stopping ? [`Rest well${name ? `, ${name}` : ''}`, `${countOf(sets, 'set')} saved. Take the time you need before the next one.`]
    : best ? [best.title, best.detail] : better ? [about, better] : [about, undefined];
  // The same workout the last time it was done, to stand beside today.
  const earlier = history.find(item => item.id !== session.id && item.plan.name === plan.name && (item.savedAt ?? 0) < (session.savedAt ?? Infinity) && item.entries.length === item.plan.total);
  const load = (of: Session) => { const all = liftedKg(of); return all ? `, ${formatNumber(displayLoad(all, profile.unit))} ${profile.unit}` : ''; };
  const lastTime = earlier && `Last time: ${countOf(earlier.entries.reduce((sum, entry) => sum + entry.reps, 0), 'rep')}${load(earlier)}, ${Math.round(earlier.seconds / 60)} min.`;
  const person = Math.round(height * (short || large ? w.finish.personSmall : w.finish.person));
  const [resting, rest] = useState(false);
  const tight = short && large;
  const home = <Button label="Done" kind={stopping ? 'main' : 'soft'} onPress={go.today} testID="finish-done" />;
  const share = !stopping && <Button label="Share with a group" icon="share" kind="plain" onPress={() => go.groups(session.id)} testID="finish-share" />;
  return (
    <View style={s.page} testID="finish">
      {!stopping && <PassingLight delay={300} />}
      <DawnScroll contentContainerStyle={s.content}>
        <View style={[s.top, { paddingHorizontal: gutter }]}>
          {!stopping && <Txt role={short || large ? 'body' : 'lead'} tone="accent">{`${partial || left ? 'Good work' : 'Well done'}${name ? `, ${name}` : ''}.`}</Txt>}
          <Txt role={large ? 'title' : short ? 'big' : 'huge'} header>{`${headline}${headline.endsWith('.') ? '' : '.'}`}</Txt>
          {!!detail && <Txt role={short || large ? 'body' : 'lead'}>{detail}</Txt>}
        </View>
        {!stopping && !(short && large) && (
          <View style={[s.person, { minHeight: person }]}>
            <Turnable move={{ movement: 'cheer', id: 'cheer', name: 'Standing tall' }} playing={!resting} rounds={2} onDone={() => rest(true)} hint={false} label="A person standing tall and breathing out" />
          </View>
        )}
        <View style={[s.body, short && s.bodyShort, { paddingHorizontal: gutter }]}>
          <SetBars session={session} earlier={partial ? undefined : earlier} best={stopping ? undefined : best?.sets} height={short ? w.finish.barsSmall : w.finish.bars} />
          <Rise index={3}><View style={s.best}>
            <View style={s.stats}>
              <Stat value={String(sets)} label={sets === 1 ? 'set' : 'sets'} spoken={countOf(sets, 'set')} />
              <Stat value={String(reps)} label={reps === 1 ? 'rep' : 'reps'} spoken={countOf(reps, 'rep')} />
              {kg > 0 && <Stat value={`${formatNumber(lifted)} ${profile.unit}`} label="lifted" spoken={`${formatNumber(lifted)} ${profile.unit} lifted`} />}
              <Stat value={formatRest(seconds * 1000)} label="active time" spoken={`${countOf(minutes, 'minute')} active time`} />
            </View>
            {!!lastTime && !partial && (
              <View style={s.before}><View style={[s.swatch, { backgroundColor: ground.ring }]} /><Txt role="small" tone="muted" style={s.flex}>{lastTime}</Txt></View>
            )}
            <Txt role="small" tone="muted">{`${plan.name} is saved${partial ? `, ${sets} of ${countOf(plan.total, 'set')}` : ''}.${left ? ` ${left}` : ''}`}</Txt>
          </View></Rise>
          <View style={s.more}>
            {partial && !stopping && resumable(session) && <Button label="Resume workout" kind="soft" icon="play" onPress={() => go.start(session)} testID="finish-resume" />}
            <EverySet session={session} unit={profile.unit} />
            {/* Larger text needs the room for the words, so only the main choices stay fixed below. */}
            {tight && home}
            {large && share}
          </View>
          {!stopping && <BodyCredit />}
        </View>
      </DawnScroll>
      <View style={[s.dock, { paddingHorizontal: gutter }]}>
        <View style={[s.pair, (large || stopping) && s.column]}>
          {!tight && home}
          <Button label="See it in your history" onPress={() => go.history(session.id)} kind={stopping ? 'soft' : 'main'} testID="finish-history" wide={!large && !stopping} />
        </View>
        {!large && share}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  top: { gap: d.gap.xs, paddingTop: d.gap.lg },
  person: { flexGrow: 1 },
  body: { gap: d.gap.lg, paddingTop: d.gap.sm, paddingBottom: d.gap.sm },
  bodyShort: { gap: d.gap.md },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: d.gap.md, rowGap: d.gap.xs },
  column: { flexDirection: 'column' },
  statLarge: { flexBasis: '45%' },
  best: { gap: d.gap.xs },
  before: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  swatch: { width: w.finish.past, height: d.gap.lg, borderRadius: d.gap.hair },
  flex: { flex: 1 },
  more: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: d.gap.sm, rowGap: d.gap.xs },
  every: { flexGrow: 1, flexShrink: 1 },
  unfold: { minHeight: d.touch, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, paddingRight: d.gap.md },
  list: { gap: d.gap.md, paddingTop: d.gap.sm, paddingBottom: d.gap.md },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.xs, gap: d.gap.xs },
  pair: { flexDirection: 'row', gap: d.gap.sm },
});
