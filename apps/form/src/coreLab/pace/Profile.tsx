import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import type { Profile as Person } from '../contract';
import { usePace, type Route } from './app';
import { Choice, Head, p, Page, Txt, useLarge } from './kit';
import { DAY, dayName, plural, weekStart } from './model';
import { Tap } from './motion';
import { f } from './profile.tokens';
import { bare, stretchOf, totals } from './progressData';
import { Figures } from './progressMoments';
import { FigureCredit } from './TurnFigure';

/** The goal in the person's own kind of words. */
const hopes: Record<Person['goal'], string> = {
  everyday: 'Getting stronger for everyday things', strength: 'Building real strength',
  balance: 'Feeling steady on your feet', consistency: 'Making movement a habit',
};
const kits: Record<Person['equipment'], string> = { bodyweight: 'just your own bodyweight', dumbbells: 'a pair of dumbbells', gym: 'gym equipment' };

/** Who the plan is for, what they have done so far, and the plan in short. */
export function Profile() {
  const { profile, update, history, week, now, active, go, back } = usePace();
  const large = useLarge();
  const sum = useMemo(() => totals(history, profile.unit), [history, profile.unit]);
  const hours = Math.floor(sum.minutes / 60);
  const monday = weekStart(now);
  const days = Array.from({ length: 7 }, (_, i) => ({ on: profile.days.includes(i), short: dayName(monday + i * DAY + DAY / 2), name: dayName(monday + i * DAY + DAY / 2, 'long') }));
  const chosen = days.filter(day => day.on).map(day => day.name);
  const planned = profile.days.length;
  return (
    <Page testID="pace-profile" style={s.page}>
      <Head back={back} />
      <View style={s.who}>
        <Txt role="hero" header>{profile.name.trim() || 'Your profile'}</Txt>
        {planned > 0 && <Txt color={p.theme.muted}>{!week ? `${plural(planned, 'workout')} planned each week` : week >= planned ? `${plural(week, 'workout')} this week, all your days` : `${week} of ${plural(planned, 'workout')} this week`}</Txt>}
      </View>
      {sum.workouts > 0 && (
        <View style={s.sum}>
          <Figures items={[
            { value: bare(sum.workouts), word: sum.workouts === 1 ? 'workout' : 'workouts' },
            hours ? { value: bare(hours), word: hours === 1 ? 'hour moving' : 'hours moving' } : { value: bare(sum.minutes), word: sum.minutes === 1 ? 'minute moving' : 'minutes moving' },
            ...sum.lifted ? [{ value: bare(sum.lifted), word: `${profile.unit} lifted` }] : [],
          ]} />
          <Txt role="small" color={p.theme.muted}>{`Everything ${stretchOf(history, 'lifetime', now)}`}</Txt>
        </View>
      )}
      <View style={s.about}>
        <Txt role="lead">{hopes[profile.goal]}</Txt>
        <Txt role="detail" color={p.theme.muted}>About {profile.minutes} minutes each time, with {kits[profile.equipment]}.</Txt>
        {large ? chosen.length > 0 && <Txt role="strong">{chosen.join(', ')}</Txt> : <View style={s.days} accessible accessibilityLabel={chosen.length ? `Training days: ${chosen.join(', ')}` : 'No training days chosen yet'}>
          {days.map(day => (
            <View key={day.name} style={s.day}>
              <Txt role="detail" color={day.on ? p.theme.ink : p.theme.muted} style={day.on && s.bold}>{day.short}</Txt>
              <View style={[s.mark, day.on && s.markOn]} />
            </View>
          ))}
        </View>}
      </View>
      <Places stops={[
        ...active ? [] : [['pencil', 'Edit your plan', 'Goal, days, time and kit', 'intake']] as Stop[],
        ['person-standing', 'Body proportions', 'Fit the exercises to you', 'body'],
        ['users-round', 'Groups', 'People to train alongside', 'groups'],
        ['user-round', 'Account', 'Sign in and sample data', 'account'],
      ]} go={go} />
      {active && <Txt role="detail" color={p.theme.muted}>You can edit your plan once your open workout is finished.</Txt>}
      <View style={s.units}>
        <Txt role="strong">Weights in</Txt>
        <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Weights in">
          {([['lb', 'Pounds'], ['kg', 'Kilograms']] as const).map(([unit, word]) => (
            <Choice key={unit} label={word} selected={profile.unit === unit}
              onPress={() => { if (profile.unit !== unit) update({ ...profile, unit }); }} testID={`unit-${unit}`} />
          ))}
        </View>
      </View>
      <Txt role="small" color={p.theme.muted}>This is a preview with sample data. Reloading the page clears anything you change.</Txt>
      <FigureCredit />
    </Page>
  );
}

type Stop = [icon: IconName, title: string, detail: string, to: Route];

/** Places to go from here. */
function Places({ stops, go }: { stops: Stop[]; go(to: Route): void }) {
  return (
    <View style={s.places}>
      {stops.map(([icon, title, detail, to]) => (
        <Tap key={to} label={`${title}. ${detail}`} onPress={() => go(to)} style={s.stop} testID={`profile-${to}`} give={0.985}>
          <Icon name={icon} size={f.icon} color={p.theme.action} />
          <View style={s.words}>
            <Txt role="strong">{title}</Txt>
            <Txt role="detail" color={p.theme.muted}>{detail}</Txt>
          </View>
          <Icon name="chevron-right" size={p.size.iconS} color={p.theme.muted} />
        </Tap>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: p.space.xl },
  who: { marginTop: -p.space.m },
  sum: { gap: p.space.s },
  about: { gap: p.space.xs },
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: p.space.m },
  day: { alignItems: 'center', gap: p.space.xs },
  bold: { fontFamily: p.theme.bold },
  mark: { width: f.markWide, height: f.mark, borderRadius: f.mark, backgroundColor: p.theme.line },
  markOn: { backgroundColor: p.theme.action },
  places: { backgroundColor: p.theme.card, borderRadius: p.radius.xl, paddingHorizontal: p.space.ml, paddingVertical: p.space.s },
  stop: { flexDirection: 'row', alignItems: 'center', gap: p.space.ml, minHeight: f.row, paddingVertical: p.space.xs },
  words: { flex: 1 },
  units: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: p.space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
});
