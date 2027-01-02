// You, the way everyone else here has a page: your face, your name, and what is true about you now. Every round mark says how that thing stands, so most of it is read without opening anything.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { movements } from '../../movements/data/movements';
import { limitIds, limitWord, soreSpots, titlePlace } from '../../whole/core/care';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { accountOf, sayPlus, wayName } from '../../whole/areas/account/facts';
import { keptOf } from '../../whole/areas/body/plan';
import { keptOf as learnt } from '../../whole/areas/learn/data';
import { keepOf } from '../../whole/areas/snacks/keep';
import { sayClock } from '../../whole/areas/snacks/pings';
import { Field, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Face } from './Faces';
import { Link, Links, Own, Paper, Part } from './parts';
import { peopleOf, useCrew } from './people';
import { Mark, Marks } from './pieces';
import { face } from './tokens';

/** Your name, changed right where it stands. */
export function Me({ sub }: { sub: string }) {
  const { s, change } = useForm(), styles = useStyles(), { roomy } = useLook(), [edit, setEdit] = useState(false), [words, setWords] = useState(s.profile.name); useEffect(() => setWords(s.profile.name), [s.profile.name]);
  const save = () => { const name = words.trim(); setEdit(false); if (name !== s.profile.name) change(name ? `Your name is now ${name}.` : 'Your name is taken off.', (f) => ({ ...f, profile: { ...f.profile, name } })); };
  return <View style={[styles.me, roomy && styles.tall]}><Face me of={face.big} /><View style={styles.grow}>
    {edit ? <Field hideLabel autoFocus label="Your name" value={words} maxLength={60} autoCapitalize="words" returnKeyType="done" onChangeText={setWords} onBlur={save} onSubmitEditing={save} testID="name" /> : <Tap testID="edit-name" label={s.profile.name ? `${s.profile.name}. Change your name` : 'Add your name'} onPress={() => setEdit(true)} style={styles.name}><Txt role="pageTitle" style={styles.shrink}>{s.profile.name || 'Add your name'}</Txt><Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap>}<Txt tone="soft">{sub}</Txt></View></View>;
}
export function More() {
  const { s, go } = useForm(), { pals, group, alone } = useCrew(), a = accountOf(s), r = keepOf(s), sore = soreSpots(s), hard = limitIds.filter((x) => limitWord(s, x)).length, trainer = peopleOf(s).trainer, goals = learnt(s).goals.length, size = { standard: 'Standard text', medium: 'Large text', large: 'Larger text', largest: 'Largest text' }[s.prefs.text];
  const body = s.profile.onHold ? 'Workouts on hold' : keptOf(s).away ? 'Taking a break' : sore.length ? sore.map(titlePlace).join(', ') : hard ? `${plural(hard, 'thing')} set as hard` : 'Nothing sore';
  return <Paper testID="more" under={<>
    <Part title="To train with"><Marks label="To train with">
      <Mark testID="more-library" pic={s.favorites[0] ?? 'overhead-press'} title="Movements" now={`${movements.length} to look through`} onPress={() => go('library')} />
      <Mark testID="more-snacks" icon="timer" tone="sun" title="Short sessions" now="3 to 5 minutes" onPress={() => go('snacks')} />
      <Mark testID="more-goals" icon="flag" tone="aqua" title="Everyday goals" now={goals ? plural(goals, 'goal') : 'None picked'} onPress={() => go('goals')} />
      <Mark testID="more-learn" icon="book-open" title="Learn" now="Short reads" onPress={() => go('learn')} />
      <Mark testID="more-reminders" icon="bell" tone="sun" title="Reminders" now={r.workout ? sayClock(r.workoutAt) : r.snack ? sayClock(r.snackAt) : 'None on'} onPress={() => go('reminders')} />
      <Mark testID="more-week-body" icon="person-standing" tone="aqua" title="Week by body part" onPress={() => go('week-body')} /></Marks></Part>
    <Part title="With you"><Marks label="With you">
      <Mark testID="more-people" icon="users-round" title={alone ? 'Train with others' : group?.name ?? 'Your group'} now={alone ? 'On your own now' : `${pals.length + 1} people`} onPress={() => go('people')} />
      <Mark testID="more-trainer" icon="user-round" tone="aqua" title="Trainer or therapist" now={trainer.stage === 'on' ? 'Dana' : trainer.stage === 'sent' ? 'Asked' : 'Nobody yet'} onPress={() => go('trainer')} /></Marks></Part>
    <Part title="How Form works"><Marks label="How Form works">
      <Mark testID="more-settings" icon="settings" title="Settings" now={`${size}, ${s.profile.units === 'kg' ? 'kilograms' : 'pounds'}`} onPress={() => go('settings')} />
      <Mark testID="more-membership" icon="star" tone="sun" title="Membership" now={sayPlus(a.plus).replace('’', "'")} fresh={a.plus.kind === 'unpaid'} onPress={() => go('membership')} />
      <Mark testID="more-help" icon="message-circle" tone="aqua" title="Help" now="Answers, or write to us" onPress={() => go('help')} /></Marks></Part>
    {a.old === 'soon' ? <Links><Link testID="more-update" icon="refresh-cw" label="A newer Form is ready" onPress={() => go('old-version')} /></Links> : null}</>}>
    <Own on="more" /><Me sub={a.way ? `Signed in with ${wayName[a.way]}` : 'Only on this phone'} />
    <Marks label="You"><Mark testID="more-body" icon="heart" title="Body and health" now={body} fresh={s.profile.onHold} tone={sore.length || s.profile.onHold ? 'sun' : 'leaf'} onPress={() => go('body')} />
      <Mark testID="more-about" icon="list-checks" tone="aqua" title="What you told us" now="Goals, days and more" onPress={() => go('about-you')} />
      <Mark testID="more-account" icon={a.way ? 'lock' : 'save'} title="Account" now={a.way ? 'Workouts are saved' : 'Sign in to keep them'} onPress={() => go('account')} /></Marks>
  </Paper>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, me: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, tall: { flexDirection: 'column', alignItems: 'flex-start' }, name: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s8 } }));
