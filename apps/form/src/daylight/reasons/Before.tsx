// Small pages around a workout: an easy start, the numbers of the set someone is on, what home shows, and the shared sign-in by itself.
import { useState } from 'react';
import { View } from 'react-native';
import type { Moment } from '../../sign-in';
import { shows } from '../../whole/areas/account/Settings';
import { warmMinutes, warmOver, warmUpFor } from '../../whole/areas/workout/moves';
import { helpFor } from '../../whole/core/care';
import { cuesFor, nameOf, setDraft, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { SignIn } from '../../whole/SignIn';
import { Stand } from './Goals';
import { Inside, Pill, Pills } from './parts';
import { Band, Mark, Pile } from './Pile';
import { SetSliders } from './sliders';
import { at } from './tokens';
import { mainFor } from './why';

/** A few minutes with no weight, for the parts today asks most of. Anything they can’t do is never in it. */
export function WarmUp() {
  const { s, set, back } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [list] = useState(() => warmUpFor(s, s.live?.moves ?? [])), [i, setI] = useState(0), now = list[i], first = s.live?.moves[s.live.at], over = () => { set(warmOver); back(); };
  if (!now || !first) return <Stand testID="warm-up" out="Close" onLeave={back}><Txt role="exerciseTitle" accessibilityRole="header">Walk around for a few minutes</Txt><Txt>That is enough to start with today.</Txt></Stand>;
  const unit = now.id === 'standing-march' ? 'steps' : 'times', help = helpFor(s, now.id);
  return <Stand testID="warm-up" name={`An easy start, ${warmMinutes(list)} min`} tone={mainFor(s, first.id)} move={now.id} out="Skip it" onLeave={over} foot={<View style={styles.foot}><View style={styles.trail}>{list.map((x, n) => <View key={x.id} style={[styles.bead, n <= i && styles.beadOn]} />)}</View><Button testID="warm-next" label={list[i + 1] ? 'Next' : `On to ${nameOf(first.id).toLowerCase()}`} onPress={() => (list[i + 1] ? setI(i + 1) : over())} /></View>}>
    <Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{nameOf(now.id)}</Txt><Txt role={short || roomy ? 'sectionTitle' : 'stat'} digits>{`${now.reps} ${unit}`}</Txt><Txt>{now.why}</Txt>{help ? <Txt>{help}</Txt> : null}<Txt tone="soft">{cuesFor(s, now.id)[0]?.text ?? ''}</Txt></Stand>;
}
/** The workout or its end, opened with nothing there: what is so, and the way on. */
export function NothingOpen({ testID, title, words }: { testID: string; title: string; words: string }) {
  const { s, home, go } = useForm(), held = s.profile.onHold, w = todays(s), ready = w && !w.done && !held, leave = () => home('today');
  return <Stand testID={testID} move={held ? undefined : 'sit-to-stand'} out="Go home" onLeave={leave} foot={held ? <Button testID="nothing-hold" label="What to do" onPress={() => { leave(); go('safety'); }} /> : ready ? <Button testID="nothing-ready" label="See today’s workout" onPress={() => { leave(); go('ready', { id: w.id }); }} /> : undefined}>
    <Txt role="exerciseTitle" accessibilityRole="header">{title}</Txt><Txt>{words}</Txt></Stand>;
}
/** The set someone is on, to change before it is logged. */
export function NowNumbers() {
  const { s, set, back } = useForm(), live = s.live, m = live?.moves[live.at]; if (!live || !m) return <Inside><Txt>No set is open.</Txt></Inside>;
  return <Inside testID="now-numbers" foot={<Button testID="numbers-done" label="Done" onPress={back} />}><Txt tone="soft">{`${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}`}</Txt><SetSliders testID="now" id={m.id} set={live.draft} onChange={(next) => set((f) => setDraft(f, next))} /></Inside>;
}
const PARTS = [{ id: 'group' as const, title: 'Your group', sub: 'Who has started, and a cheer' }, { id: 'short-session' as const, title: 'A short session', sub: 'Five minutes for one of your reasons' }, { id: 'body-week' as const, title: 'Your body this week', sub: 'Which parts have had their sets' }];
export function TodayParts() {
  const { s, set, home } = useForm();
  return <Pile testID="today-parts" title="What home shows" intro="Your reasons and today’s workout always show. The rest is up to you.">
    <Band tone="aqua"><View>{PARTS.map((x, i) => { const on = shows(s.prefs, x.id); return <Mark key={x.id} role="switch" testID={`show-${x.id}`} title={x.title} sub={x.sub} on={on} last={i === PARTS.length - 1} onPress={() => set((f) => ({ ...f, prefs: { ...f.prefs, hide: on ? [...f.prefs.hide, x.id] : f.prefs.hide.filter((y) => y !== x.id) } }))} />; })}</View></Band>
    <Band><Pills><Pill testID="see-home" label="See it" onPress={() => home('today')} /></Pills></Band></Pile>;
}
/** Every moment of signing in, one at a time. */
export function SignInSet() {
  const { mine, home, say } = useForm(), [{ moment }] = mine('signIn', { moment: 'buttons' as Moment });
  return <Pile testID="sign-in-set" title="Sign in to Form"><Band tone="aqua"><SignIn moment={moment} onDone={() => { home('today'); say('You’re in. This is a preview, so nothing was saved.'); }} /></Band></Pile>;
}
const useStyles = makeStyles(({ c }) => ({ foot: { gap: space.s12 }, trail: { flexDirection: 'row', ...at.beadGap }, bead: { flex: 1, ...at.bead, backgroundColor: c.stageDeep }, beadOn: { backgroundColor: c.action } }));
