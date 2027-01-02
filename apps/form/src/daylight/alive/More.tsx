// Your own page: how many workouts so far, what it is all for, and every other place, each group of them on its own tone.
import { useState } from 'react';
import { View } from 'react-native';
import { movements } from '../../movements/data/movements';
import { useAccount, wayName } from '../../whole/areas/account/facts';
import { textName } from '../../whole/areas/account/Settings';
import { friendsOf, movedToday, myGroups, peopleStart } from '../../whole/areas/people/groups';
import { keepOf } from '../../whole/areas/snacks/keep';
import { clock } from '../../whole/areas/today/changes';
import { soreNames } from '../../whole/core/care';
import { shortDate } from '../../whole/core/dates';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { REASONS, reasonOf, type ReasonId } from '../../whole/paywall/reasons';
import { reasonsIn, withReasons } from '../shared/training/life';
import { Band, Scroll } from './alive';
import { Lead } from './Lead';
import { Line } from './Lines';
import { sayMember } from './Member';
import { sizes } from './tokens';
import { join } from './say';
import { Act, Head, Pad } from './words';

const sayWhy = (list: readonly ReasonId[]) => join(list.map((x) => reasonOf(x).echo));
/** Picking keeps the order. "Not sure yet" stands alone. */
export const pickReason = (list: readonly ReasonId[], id: ReasonId): ReasonId[] => (list.includes(id) ? list.filter((x) => x !== id) : id === 'unsure' ? ['unsure'] : [...list.filter((x) => x !== 'unsure'), id]);
export function More(_: { p: Params }) {
  const { s, go, mine } = useForm(), styles = useStyles(), [a] = useAccount(), [people] = mine('people', peopleStart), r = keepOf(s), sore = soreNames(s), { profile, prefs } = s, why = reasonsIn(s), begun = s.sessions[s.sessions.length - 1], group = myGroups(people)[0], moved = group ? friendsOf(people, group).filter(movedToday).length : 0;
  const sky = profile.onHold ? 'Your workouts are on hold' : sore.length ? `Going easy on: ${sore.join(', ')}` : 'Sore spots, and what’s hard for you';
  return <Scroll testID="more"><Lead tone="sun" title={profile.name || 'You'} number={s.sessions.length || undefined} unit={begun ? `${s.sessions.length === 1 ? 'workout' : 'workouts'} since ${shortDate(begun.date)}` : undefined} line={begun ? undefined : 'Your first workout is waiting on Today.'}>
      <Tap testID="change-reasons" label={`What it’s for: ${sayWhy(why)}. Change it`} onPress={() => go('reasons')} style={styles.why}><Icon name="heart" tone="action" /><Txt role="bodyStrong" tone="action" style={styles.grow}>{!why.length || why[0] === 'unsure' ? 'What is it all for?' : `For ${sayWhy(why)}`}</Txt><Icon name="pencil" tone="action" box={size.iconSmall} /></Tap></Lead>
    <Band id="train" first><Pad tight><Head>Train</Head><View><Line testID="more-library" icon="dumbbell" title="Every movement" right={`${movements.length}`} onPress={() => go('library')} /><Line testID="more-snacks" icon="timer" title="A few minutes" sub="Pick a muscle and how long" onPress={() => go('snacks')} /><Line testID="more-goals" icon="target" title="Goals in real life" onPress={() => go('goals')} /><Line testID="more-learn" icon="book-open" title="Learn" onPress={() => go('learn')} /></View></Pad></Band>
    <Band id="group" tone="aqua"><Pad tight><Head>Together</Head><View>{group ? <Line testID="more-group" icon="users-round" title={group.name} sub={moved ? `${moved} active today` : undefined} onPress={() => go('group', { id: group.id })} /> : <Line testID="more-group" icon="users-round" title="Start or join a group" onPress={() => go('find-group')} />}{group ? <Line testID="more-find" icon="plus" title="Another group" onPress={() => go('find-group')} /> : null}<Line testID="more-trainer" icon="clipboard-list" title="Trainer or therapist" onPress={() => go('trainer')} /></View></Pad></Band>
    <Band id="body"><Pad tight><Head>You</Head><View><Line testID="more-body" icon="heart" title="Body and health" sub={sky} onPress={() => go('body')} /><Line testID="more-coach" icon="message-circle" title="What Coach knows about you" onPress={() => go('about-you')} /><Line testID="more-reminders" icon="bell" title="Reminders" sub={r.workout ? `Workout days at ${clock(r.workoutAt)}` : r.snack ? `Short sessions at ${clock(r.snackAt)}` : 'Off'} onPress={() => go('reminders')} /></View></Pad></Band>
    <Band id="form" tone="leaf"><Pad tight><Head>Form</Head><View><Line testID="more-membership" icon="star" title="Form Plus" sub={sayMember(a.plus)} onPress={() => go('membership')} /><Line testID="more-settings" icon="settings" title="Settings" sub={`${textName(prefs.text)} text, ${profile.units === 'kg' ? 'kilograms' : 'pounds'}`} onPress={() => go('settings')} /><Line testID="more-account" icon="user-round" title="Account" sub={a.way ? `Signed in with ${wayName[a.way]}` : 'Not signed in. Your workouts are only on this phone'} onPress={() => go('account')} /><Line testID="more-help" icon="circle-question-mark" title="Help" onPress={() => go('help')} />{a.old === 'soon' ? <Line testID="more-update" icon="refresh-cw" title="A newer Form is ready" onPress={() => go('old-version')} /> : null}</View></Pad></Band>
  </Scroll>;
}
/** One reason as a wide line. The order they were picked in shows. */
export function Why({ id, list, onPick }: { id: ReasonId; list: readonly ReasonId[]; onPick: (id: ReasonId) => void }) {
  const styles = useStyles(), r = reasonOf(id), at = list.indexOf(id), on = at >= 0;
  return <Tap role="checkbox" chosen={on} testID={`reason-${id}`} label={`${r.title}. ${r.detail}${on ? `. Picked ${at + 1}` : ''}`} onPress={() => onPick(id)} style={[styles.reason, on && styles.reasonOn]}><View style={styles.grow}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{r.title}</Txt><Txt role="meta" tone={on ? 'onAction' : 'soft'}>{r.detail}</Txt></View>{on ? id === 'unsure' ? <Icon name="check" tone="onAction" /> : <Txt role="sectionTitle" tone="onAction" digits>{at + 1}</Txt> : <Icon name="plus" tone="action" />}</Tap>;
}
export function Reasons(_: { p: Params }) {
  const { s, back, change } = useForm(), [list, setList] = useState<readonly ReasonId[]>(() => [...reasonsIn(s)]), styles = useStyles();
  return <SheetBody testID="reasons-sheet" footer={<Act testID="reasons-done" label="Done" disabled={!list.length} onPress={() => { back(); if (list.join() !== reasonsIn(s).join()) change(`You train for ${sayWhy(list)}.`, (f) => withReasons(f, list)); }} />}><Txt tone="soft">{`Pick as many as you like. The first one leads. ${plural(list.length, 'reason')} so far.`}</Txt><View style={styles.out}>{REASONS.map((r) => <Why key={r.id} id={r.id} list={list} onPick={(id) => setList(pickReason(list, id))} />)}</View></SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, why: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, out: { marginHorizontal: -size.gutter }, reason: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: sizes.row.minHeight, paddingHorizontal: size.gutter, paddingVertical: space.s12, borderBottomWidth: sizes.hair, borderBottomColor: c.line }, reasonOn: { backgroundColor: c.action } }));
