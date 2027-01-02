// Your own page: what you train for on a warm color, four places people go often, and a short list for everything else.
import { View } from 'react-native';
import { movements } from '../../movements/data/movements';
import { textName } from '../../whole/areas/account/Settings';
import { useAccount, wayName } from '../../whole/areas/account/facts';
import { clock } from '../../whole/areas/today/changes';
import { keepOf } from '../../whole/areas/snacks/keep';
import { soreNames } from '../../whole/core/care';
import { shortDate } from '../../whole/core/dates';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, SheetBody, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useState } from 'react';
import { Answer, Answers } from './asks';
import { sayMember } from './Member';
import { sizes } from './tokens';
import { Top } from './Top';
import { pickReason, REASONS, reasonsIn, sayReasons, withReasons } from './why';

/** One way on: a mark, where it goes, and how things stand there. */
export function Way({ icon, title, sub, care, onPress, testID }: { icon: IconName; title: string; sub?: string; care?: boolean; onPress: () => void; testID: string }) {
  const styles = useStyles(), { roomy } = useLook();
  return <Tap testID={testID} label={sub ? `${title}. ${sub}` : title} onPress={onPress} style={styles.way}>{roomy ? null : <View style={styles.mark}><Icon name={icon} tone={care ? 'care' : 'action'} /></View>}<View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone={care ? 'care' : 'soft'}>{sub}</Txt> : null}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
}
export function More(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [a] = useAccount(), r = keepOf(s), sore = soreNames(s), { profile, prefs } = s, why = reasonsIn(s), first = s.sessions[s.sessions.length - 1];
  const body = profile.onHold ? 'Your workouts are on hold' : sore.length ? `Going easy on: ${sore.join(', ')}` : 'Sore spots, health numbers, what’s hard for you';
  const quick = (icon: IconName, id: string, label: string, spoken: string, to: string) => <Tap key={id} testID={id} label={spoken} onPress={() => go(to)} style={[styles.launch, roomy && styles.launchWide]}><View style={styles.launchMark}><Icon name={icon} tone="onAction" /></View><Txt role="bodyStrong" maxFontSizeMultiplier={roomy ? undefined : 1.3} style={roomy ? undefined : styles.center}>{label}</Txt></Tap>;
  return <Top testID="more" tone="sun" title={profile.name || 'You'} sub={first ? `${plural(s.sessions.length, 'workout')} since ${shortDate(first.date)}` : undefined}
    head={<Tap testID="change-reasons" label={`Training for ${sayReasons(why, 6)}. Change it`} onPress={() => go('reasons')} style={styles.why}><Txt role="sectionTitle" style={styles.grow}>{why[0] === 'unsure' || !why.length ? 'What is it all for?' : <>{'Training for '}<Txt role="sectionTitle" tone="action">{sayReasons(why, 6)}</Txt></>}</Txt><View style={styles.pen}><Icon name="pencil" tone="action" box={size.iconSmall} /></View></Tap>}>
    <View style={[styles.launches, roomy && styles.launchesTall]}>{quick('dumbbell', 'more-library', 'Library', `Every movement. ${movements.length} to look through`, 'library')}{quick('timer', 'more-snacks', '5 minutes', 'Short sessions. Two, three or five minutes', 'snacks')}{quick('users-round', 'more-group', 'Group', 'Your group. See who was active, chat and share', 'people')}{quick('target', 'more-goals', 'Goals', 'Goals. What you want to get easier', 'goals')}</View>
    <View>
      <Way icon="heart" testID="more-body" title="Body and health" sub={body} care={profile.onHold || sore.length > 0} onPress={() => go('body')} /><Way icon="book-open" testID="more-learn" title="Learn" onPress={() => go('learn')} /><Way icon="message-circle" testID="more-coach" title="What Coach knows about you" onPress={() => go('about-you')} />
      <Way icon="bell" testID="more-reminders" title="Reminders" sub={r.workout ? `Workout days at ${clock(r.workoutAt)}` : r.snack ? `Short sessions at ${clock(r.snackAt)}` : 'Off'} onPress={() => go('reminders')} />
      <Way icon="star" testID="more-membership" title="Form Plus" sub={sayMember(a.plus)} care={a.plus.kind === 'unpaid'} onPress={() => go('membership')} /><Way icon="settings" testID="more-settings" title="Settings" sub={`${textName(prefs.text)} text, rest, ${profile.units === 'kg' ? 'kilograms' : 'pounds'}`} onPress={() => go('settings')} />
      <Way icon="user-round" testID="more-account" title="Account" sub={a.way ? `Signed in with ${wayName[a.way]}` : 'Not signed in. Your workouts are only on this phone'} onPress={() => go('account')} /><Way icon="circle-question-mark" testID="more-help" title="Help" onPress={() => go('help')} />
      {a.old === 'soon' ? <Way icon="refresh-cw" testID="more-update" title="A newer Form is ready" sub="Update when it suits you" onPress={() => go('old-version')} /> : null}</View>
  </Top>;
}
/** What it is for can change, like everything else. The first one picked leads. */
export function Reasons(_: { p: Params }) {
  const { s, back, change } = useForm(), [list, setList] = useState(() => [...reasonsIn(s)]);
  return <SheetBody testID="reasons-sheet" footer={<Button testID="reasons-done" label="Done" disabled={!list.length} onPress={() => { back(); if (list.join() !== reasonsIn(s).join()) change(`You train for ${sayReasons(list, 6)}.`, (f) => withReasons(f, list)); }} />}>
    <Txt tone="soft">Pick as many as you like. The first one leads.</Txt>
    <Answers many label="What you want strength for">{REASONS.map((r) => <Answer many key={r.id} testID={`reason-${r.id}`} title={r.title} sub={r.detail} on={list.includes(r.id)} place={r.id === 'unsure' ? undefined : list.indexOf(r.id) + 1 || undefined} onPress={() => setList(pickReason(list, r.id))} />)}</Answers></SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, why: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, pen: { ...sizes.glass, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  launches: { flexDirection: 'row' }, launchesTall: { flexDirection: 'column', gap: space.s12 }, launch: { flex: 1, alignItems: 'center', gap: space.s8 }, launchWide: { flex: undefined, flexDirection: 'row', gap: space.s16 }, launchMark: { ...sizes.launch, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  way: { flexDirection: 'row', alignItems: 'center', gap: space.s16, ...sizes.rowSmall, paddingVertical: space.s4 }, mark: { ...sizes.glass, backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center' },
}));
