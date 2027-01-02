// When something needs care first: the health questions, waiting for a doctor, what they said, and when the app itself is in trouble.
// The rules and every word about safety come from the shared app. Only what someone was told opens workouts again.
import { useState } from 'react';
import { View } from 'react-native';
import { accountOf, sendAll, useAccount, waiting } from '../../whole/areas/account/facts';
import { changeSpot, cleared as clearedSpot, keep, keptOf, leaving, putAway, seen, type Said } from '../../whole/areas/body/plan';
import { signById, topicById, topics, waitsFor } from '../../whole/areas/body/signs';
import { limitIds, limits, sayPlace, yourPlace } from '../../whole/core/care';
import { addDays, sayDay, TODAY } from '../../whole/core/dates';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { wash } from '../shared/tokens';
import { DoneLog } from './Around';
import { Bank, Choices } from './controls';
import { Page, Part } from './page';
import { low, Sentence, type Bit } from './say';
import { k } from './tokens';

export function Safety() { const { s } = useForm(); return s.profile.onHold ? <Hold /> : <Questions />; }
function Questions() {
  const { s, go, back, set, change } = useForm(), styles = useStyles(), kept = keptOf(s), [picked, setPicked] = useState<string[]>(kept.answers ?? []), [fine, setFine] = useState<string[]>(kept.answers ?? []), [none, setNone] = useState(!kept.answers?.length), waits = waitsFor(picked, fine), joint = picked.includes('joint') && !kept.answers?.includes('joint');
  const pick = (id: string) => { setFine(fine.filter((x) => x !== id)); if (id === 'none') { setNone(true); setPicked([]); return; } const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]; setPicked(next); setNone(false); };
  const save = () => {
    const put = { answers: picked, answered: TODAY };
    if (waits.length) { set((f) => putAway(keep(f, put), { from: 'answers', items: waits }, Date.now())); return; }
    if (joint) { set((f) => keep(f, put)); back(); go('sore', { feel: 'hurts' }); return; }
    back(); change('Your answers are saved.', (f) => keep(f, put));
  };
  return <Page testID="safety" title="Before I train" action={<Button testID="save-safety" disabled={!picked.length && !none} label={waits.length ? 'Save and wait' : joint ? 'Next, show where' : 'Save'} onPress={save} />}>
    <Sentence bits={[none ? 'None of these is true for me.' : picked.length ? `${picked.length === 1 ? 'One of these is' : `${picked.length} of these are`} true for me.` : 'What is true for me?']} />
    <Txt>{`Some answers mean it’s safest to ask a doctor before you train.${kept.answered ? ` You last answered ${low(sayDay(kept.answered))}.` : ''}`}</Txt>
    <View><Choices many label="Safety questions" list={[{ id: 'none', text: 'None of these', on: none }]} onPick={pick} />{topics.map((x) => { const on = picked.includes(x.id), yes = fine.includes(x.id); return <View key={x.id} style={styles.hair}><Choices many label={x.name} list={[{ id: x.id, text: x.name, sub: x.sub, on }]} onPick={pick} />
      {on && x.waits === 'talked' ? <Arrive fast rise={8} style={styles.told}><Sentence role="sectionTitle" bits={[yes ? 'A doctor said I can train with this.' : 'A doctor hasn’t said I can train with this.']} /><Bank small one label="What the doctor said" testID={`told-${x.id}`} list={[{ id: 'yes', text: 'they said I can', on: yes }, { id: 'no', text: 'not yet', on: !yes }]} onPick={(to) => setFine(to === 'yes' ? [...fine.filter((y) => y !== x.id), x.id] : fine.filter((y) => y !== x.id))} /></Arrive> : null}</View>; })}</View>
    <Txt tone="soft">Your answers stay on this phone. Form doesn’t diagnose anything.</Txt>
  </Page>;
}
/** Why workouts wait, what to ask, and what stays open. */
function Hold() {
  const { s, go, home } = useForm(), styles = useStyles(), { hold } = keptOf(s), monday = addDays(TODAY, 5), week = s.workouts.filter((w) => !w.done && w.date >= monday && w.date < addDays(monday, 7)), urgent = hold?.from === 'sign' ? signById(hold.items[0]) : undefined;
  const mine = (hold ? [] : keptOf(s).sore.filter((x) => x.feel === 'wait').map((x) => `I’ve had trouble with my ${sayPlace(x).replace('your ', '')}, and it may be getting worse.`)).concat((hold?.items ?? []).map((x) => topicById(x)?.mine ?? (signById(x) ? `I stopped because of this: ${signById(x)!.name.toLowerCase()}.` : '')).filter(Boolean));
  return <Page testID="hold" title="See someone first" action={<Button testID="been-seen" label="I’ve been seen" onPress={() => go('seen')} />}>
    <Sentence bits={['My workouts wait until I’ve seen a doctor.']} />
    <Txt>{hold?.said === 'not-yet' ? 'They said not yet, so your workouts stay closed. Nothing is lost.' : hold?.said === 'unclear' ? 'You didn’t get a clear answer. It’s fine to ask again, with the questions below.' : 'Something you told us means it’s safest to talk to a doctor before you train. Your plan is kept just as it is.'}</Txt>
    {urgent ? <Sentence role="sectionTitle" tone="stop" bits={['It is', { id: 'hold-help', text: 'happening now', icon: 'shield-alert', hint: 'See what to do', onPress: () => go('get-help', { sign: urgent.id }) }, '.']} /> : null}
    <Part><Txt role="bodyStrong" tone="soft">Show them this</Txt><View testID="note" style={styles.note}>
      <Txt role="sectionTitle">{`I’d like to do strength training ${week.length > 1 ? `${week.length} days a week` : 'each week'}${week.length ? `, up to ${Math.max(...week.map((w) => w.minutes))} minutes at a time` : ''}, starting light. ${mine.length ? mine.join(' ') : 'One of my health answers said to check first.'}`}</Txt>
      {['Is it all right for me to train?', 'Is there anything I should leave out, or keep light?', 'What should make me stop and call you?'].map((x, i) => <View key={x} style={styles.ask}><Txt role="bodyStrong" tone="action" digits>{i + 1}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}</View></Part>
    <Part><Sentence role="sectionTitle" bits={['Until then I can look at', { id: 'hold-plan', text: 'my plan', onPress: () => home('plan') }, ', see', { id: 'hold-library', text: 'the movements', onPress: () => go('library') }, 'or', { id: 'hold-learn', text: 'read a little', onPress: () => go('learn') }, '.']} /></Part>
    <Txt tone="soft">This stays until you say you’ve been seen, even if you feel better.</Txt>
  </Page>;
}
const TOLD: readonly { id: Said; text: string; sub: string; say: string }[] = [{ id: 'go', text: 'Go ahead', sub: 'Workouts open again', say: 'go ahead' }, { id: 'limits', text: 'Go ahead, but leave some things out', sub: 'Pick them next', say: 'go ahead, but leave some things out' }, { id: 'not-yet', text: 'Not yet', sub: 'Workouts stay closed, and nothing is lost', say: 'not yet' }, { id: 'unclear', text: 'Nothing clear', sub: 'Workouts stay closed, and you can ask again', say: 'nothing clear' }];
/** What they were told, for everything or for one sore spot. */
export function Seen({ p }: { p: Params }) {
  const { s, back, home, set, change } = useForm(), [said, setSaid] = useState<Said | null>(null), [out, setOut] = useState<string[]>([]), spot = keptOf(s).sore.find((x) => x.id === p.spot), opens = said === 'go' || said === 'limits';
  const save = () => {
    if (!said) return; back();
    if (spot) {
      const again = (f: Facts) => changeSpot({ ...f, profile: leaving(f.profile, out) }, spot.id, opens ? clearedSpot(spot) : { ask: addDays(TODAY, 7), log: [{ date: TODAY, word: said === 'not-yet' ? 'Seen. They said not yet' : 'Seen. No clear answer' }, ...spot.log] });
      change(opens ? `Good. Movements for ${yourPlace(spot)} come back, lighter first.` : `We’ll keep leaving ${yourPlace(spot)} alone.`, again); return;
    }
    if (opens) { home('today'); set((f) => seen(f, said, out)); } else set((f) => seen(f, said));
  };
  return <Page testID="seen" title={spot ? `About ${yourPlace(spot)}` : 'I’ve been seen'} action={<Button testID="save-seen" label={!said ? 'Say what they said' : said === 'limits' && !out.length ? 'Say what to leave out' : spot ? 'Save' : opens ? 'Open my workouts' : 'Keep them closed'} disabled={!said || (said === 'limits' && !out.length)} onPress={save} />}>
    <Sentence bits={said ? [`They said ${TOLD.find((x) => x.id === said)!.say}.`] : ['They said what?']} /><Txt>We go by what they told you.</Txt>
    <Choices label="What they said" list={TOLD.map((x) => ({ ...x, on: said === x.id }))} onPick={(id) => setSaid(id as Said)} />
    {said === 'limits' ? <Arrive rise={12} style={styles0.gap}><Sentence role="sectionTitle" bits={[out.length ? 'My plan leaves these out.' : 'My plan should leave out what?']} /><Bank small label="Leave out" testID="leave" list={limitIds.map((x) => ({ id: x, text: limits[x].said, on: out.includes(x) }))} onPick={(x) => setOut(out.includes(x) ? out.filter((y) => y !== x) : [...out, x])} /></Arrive> : null}
    {opens && !spot ? <Txt role="sectionTitle">Your first workout back is lighter.</Txt> : null}
  </Page>;
}

/* ---------------- when the app is in trouble ---------------- */

/** Where someone's workouts are, as one sentence. */
function useKept(): Bit[] {
  const { s, go } = useForm(), a = accountOf(s), { sets } = waiting(s), all = s.sessions.length, see = (text: string): Bit => ({ id: 'kept', text, hint: 'Shows them', onPress: () => go('waiting') });
  if (sets) return [see(plural(sets, 'set')), sets === 1 ? 'is only on this phone.' : 'are only on this phone.']; if (a.offline) return ['There is', see('no internet'), ', and I can still train.'];
  return !all ? ['My first workout will be saved by itself.'] : a.way ? [`My ${plural(all, 'workout')} ${all === 1 ? 'is' : 'are'} safe in my account.`] : ['My workouts are', { id: 'kept', text: 'on this phone only', hint: 'Keep them in an account', onPress: () => go('account') }, '.'];
}
export function Waiting() {
  const { s, set, back, say } = useForm(), [a] = useAccount(), { sessions, live, sets } = waiting(s);
  const send = () => { back(); set(sendAll); say(sets ? `${a.offline ? 'Back online. ' : ''}${plural(sets, 'set')} sent to your account.` : 'You’re back online.'); };
  return <Page testID="waiting" title="Where my sets are" action={a.offline || sets ? <Button kind="quiet" icon="rotate-cw" testID="send" label="Try again now" onPress={send} /> : undefined}>
    <Sentence bits={[sets ? `${plural(sets, 'set')} ${sets === 1 ? 'is' : 'are'} safe on this phone, and not in my account yet.` : a.offline ? 'There is no internet here.' : 'Everything I logged is in my account.']} />
    {a.offline ? <Txt>Keep going: workouts, weights and rest all work without it. Coach and your group wait until you’re back.</Txt> : sets ? <Txt>We couldn’t send these. Form keeps trying.</Txt> : null}
    {live.length && s.live ? <Part><Txt role="bodyStrong" tone="soft">{`${s.live.name}, still open`}</Txt><DoneLog session={{ moves: live }} /></Part> : null}
    {sets ? sessions.map((x) => <Part key={x.id}><Txt role="bodyStrong" tone="soft">{`${x.name}, ${low(sayDay(x.date))}`}</Txt><DoneLog session={x} /></Part>) : null}
  </Page>;
}
export function Trouble() {
  const { s, go } = useForm(), styles = useStyles(), kept = useKept(), [open, setOpen] = useState<string | null>(null), list: { id: string; q: string; a: string; go?: [string, () => void] }[] = [
    { id: 'number', q: 'A number I logged is wrong', a: s.live ? 'In the open workout, tap the set count, and change it there.' : 'Open the workout to see every set.', go: s.live ? ['go back to my workout', () => go('workout')] : ['see past workouts', () => go('history')] },
    { id: 'stuck', q: 'Form is slow or stuck', a: 'Close Form and open it again. An open workout comes back at the same set.' }, { id: 'camera', q: 'The camera won’t start', a: 'Your phone may have it turned off for Form.', go: ['check the camera', () => go('ask-camera')] },
    { id: 'reminders', q: 'I don’t get reminders', a: 'Two things must be on: the reminder itself, and notifications on your phone.', go: ['check notifications', () => go('ask-alerts')] }, { id: 'paid', q: 'I paid, but Plus isn’t on', a: 'We can ask Apple what you have bought.', go: ['find my membership', () => go('restore')] }];
  return <Page testID="trouble" title="Something isn’t working"><Sentence bits={kept} />
    <Part><Sentence role="sectionTitle" bits={['What is wrong?']} /><View>{list.map((x, i) => <View key={x.id} style={i ? styles.hair : undefined}><Tap testID={`trouble-${x.id}`} open={open === x.id} label={x.q} onPress={() => setOpen(open === x.id ? null : x.id)} style={styles.q} down={styles.down}><Txt role="sectionTitle" style={styles.grow}>{x.q}</Txt><Icon name={open === x.id ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>{open === x.id ? <Arrive fast rise={6} style={styles.a}><Txt>{x.a}</Txt>{x.go ? <Sentence role="bodyStrong" bits={['I can', { id: `go-${x.id}`, text: x.go[0], onPress: x.go[1] }, '.']} /> : null}</Arrive> : null}</View>)}</View></Part>
    <Part><Sentence role="sectionTitle" bits={['It’s something else. I can', { id: 'to-tell', text: 'tell you what happened', onPress: () => go('tell-us', { about: 'broken' }) }, '.']} /></Part></Page>;
}
const styles0 = { gap: { gap: space.s16 } };
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, hair: { borderTopWidth: k.hair, borderTopColor: c.line }, told: { gap: space.s12, paddingBottom: space.s16 }, note: { backgroundColor: wash.sand, borderRadius: k.cornerRadius, padding: space.s20, gap: space.s12 }, ask: { flexDirection: 'row', gap: space.s12 },
  q: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: k.rowTight, paddingVertical: space.s8 }, down: { backgroundColor: wash.leafPale }, a: { gap: space.s8, paddingBottom: space.s16 },
}));
