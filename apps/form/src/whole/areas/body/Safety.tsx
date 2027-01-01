// The safety questions, what it means when workouts wait, and how they open again. Only what someone was told opens them.
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, sayDay, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import type { Facts, Params } from '../../core/types';
import { limitIds, limits, limitWord, sayLimit, sayPlace, yourPlace, type LimitId, type LimitWord } from '../../core/care';
import { Arrive, Button, Chip, Chips, Field, Note, Page, Row, Rows, Section, SheetBody, Stack, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { changeSpot, cleared, keep, keptOf, leaving, putAway, seen, settle, type Said } from './plan';
import { signById, topicById, topics, waitsFor } from './signs';

export function Safety() { const { s } = useForm(); return s.profile.onHold ? <Waiting /> : <Questions />; }

function Questions() {
  const { s, go, back, set, change } = useForm(), kept = keptOf(s), [picked, setPicked] = useState<string[]>(kept.answers ?? []), [cleared, setCleared] = useState<string[]>(kept.answers ?? []), [none, setNone] = useState(!kept.answers?.length), waits = waitsFor(picked, cleared), joint = picked.includes('joint') && !kept.answers?.includes('joint');
  const pick = (id: string) => { setNone(false); setCleared(cleared.filter((x) => x !== id)); setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]); };
  const save = () => {
    const put = { answers: picked, answered: TODAY };
    if (waits.length) { set((f) => putAway(keep(f, put), { from: 'answers', items: waits }, Date.now())); return; }
    if (joint) { set((f) => keep(f, put)); back(); go('sore', { feel: 'hurts' }); return; }
    back(); change('Your answers are saved.', (f) => keep(f, put));
  };
  return <Page testID="safety" title="Safety questions" footer={<Button testID="save-safety" disabled={!picked.length && !none} label={waits.length ? 'Save and wait' : joint ? 'Next, show us where' : none ? 'Nothing applies to me' : 'Save'} onPress={save} />}>
    <Stack gap="s24"><Txt tone="soft">{`Tap anything that’s true for you. Some answers mean it’s safest to ask a doctor before you train. ${kept.answered ? `You last answered ${sayDay(kept.answered).toLowerCase()}.` : 'You answered these when you started.'}`}</Txt>
      <Rows label="Safety questions">{topics.map((x) => { const on = picked.includes(x.id); return <View key={x.id}><Row role="checkbox" testID={`topic-${x.id}`} title={x.name} sub={x.sub} chosen={on} onPress={() => pick(x.id)} />
        {on && x.waits === 'talked' ? <Arrive><Asked id={x.id} yes={cleared.includes(x.id)} onChange={(yes) => setCleared(yes ? [...cleared, x.id] : cleared.filter((y) => y !== x.id))} /></Arrive> : null}</View>; })}<Row role="checkbox" testID="topic-none" title="None of these" chosen={none} onPress={() => { setNone(true); setPicked([]); setCleared([]); }} /></Rows>
      <Txt role="meta" tone="soft">Your answers stay on this phone. Form doesn’t diagnose anything.</Txt></Stack>
  </Page>;
}
function Asked({ id, yes, onChange }: { id: string; yes: boolean; onChange: (yes: boolean) => void }) {
  return <View style={useStyles().asked}><Txt role="meta">Did a doctor say it’s fine to train with this?</Txt><Chips label="What the doctor said"><Chip role="radio" testID={`told-${id}`} label="Yes, they did" on={yes} onPress={() => onChange(true)} /><Chip role="radio" testID={`not-told-${id}`} label="Not yet" on={!yes} onPress={() => onChange(false)} /></Chips></View>;
}

/** Why workouts wait, what to ask, and what stays open. */
function Waiting() {
  const { s, go, home } = useForm(), styles = useStyles(), { hold } = keptOf(s), monday = addDays(TODAY, 5), week = s.workouts.filter((w) => !w.done && w.date >= monday && w.date < addDays(monday, 7)), said = (hold ? [] : keptOf(s).sore.filter((x) => x.feel === 'wait').map((x) => `I’ve had trouble with my ${sayPlace(x).replace('your ', '')}, and it may be getting worse.`)).concat((hold?.items ?? []).map((x) => topicById(x)?.mine ?? (signById(x) ? `I stopped because of this: ${signById(x)!.name.toLowerCase()}.` : '')).filter(Boolean)), urgent = hold?.from === 'sign' ? signById(hold.items[0]) : undefined;
  return <Page testID="hold" title="See someone first" footer={<Button testID="been-seen" label="I’ve been seen" onPress={() => go('seen')} />}>
    <Stack gap="s24"><Txt>{hold?.said === 'not-yet' ? 'They said not yet, so your workouts stay closed. Nothing is lost.' : hold?.said === 'unclear' ? 'You didn’t get a clear answer. It’s fine to ask again, with the questions below.' : 'Something you told us means it’s safest to talk to a doctor before you train. Your plan is kept just as it is.'}</Txt>
      {urgent ? <Rows><Row icon="shield-alert" tone="stop" testID="hold-help" title="Is it happening now?" sub="See what to do" onPress={() => go('get-help', { sign: urgent.id })} /></Rows> : null}</Stack>
    <Section title="Show them this"><View testID="note" style={styles.paper}>
      <Txt>{`I’d like to do strength training ${week.length > 1 ? `${week.length} days a week` : 'each week'}${week.length ? `, up to ${Math.max(...week.map((w) => w.minutes))} minutes at a time` : ''}, starting light.`}</Txt>
      {said.length ? said.map((x) => <Txt key={x} role="bodyStrong">{x}</Txt>) : <Txt role="bodyStrong">One of my health answers said to check first.</Txt>}
      <Stack gap="s8">{['Is it all right for me to train?', 'Is there anything I should leave out, or keep light?', 'What should make me stop and call you?'].map((x, i) => <View key={x} style={styles.ask}><Txt role="bodyStrong" tone="action" digits>{i + 1}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}</Stack></View></Section>
    <Section title="Still open for you"><Rows><Row icon="calendar-days" title="Your plan" sub="Look through it, or change the days" onPress={() => home('plan')} /><Row icon="dumbbell" title="Movements" sub="See how each one is done" onPress={() => go('library')} /><Row icon="book-open" title="Learn" sub="Short reads" onPress={() => go('learn')} /></Rows></Section>
    <Txt role="meta" tone="soft">This stays until you tell us you’ve been seen, even if you feel better.</Txt>
  </Page>;
}

const told: readonly [Said, string, string][] = [['go', 'Go ahead', 'Workouts open again'], ['limits', 'Go ahead, but leave some things out', 'Pick them below'], ['not-yet', 'Not yet', 'Workouts stay closed, and nothing is lost'], ['unclear', 'I didn’t get a clear answer', 'Workouts stay closed, and you can ask again']];
/** What they were told, for everything or for one sore spot. */
export function Seen({ p }: { p: Params }) {
  const { s, back, home, set, change } = useForm(), [said, setSaid] = useState<Said | null>(null), [out, setOut] = useState<string[]>([]), spot = keptOf(s).sore.find((x) => x.id === p.spot), opens = said === 'go' || said === 'limits';
  const save = () => {
    if (!said) return; back();
    if (spot) {
      const again = (f: Facts) => changeSpot({ ...f, profile: leaving(f.profile, out) }, spot.id, opens ? cleared(spot) : { ask: addDays(TODAY, 7), log: [{ date: TODAY, word: said === 'not-yet' ? 'Seen. They said not yet' : 'Seen. No clear answer' }, ...spot.log] });
      change(opens ? `Good. Movements for ${yourPlace(spot)} come back, lighter first.` : `We’ll keep leaving ${yourPlace(spot)} alone.`, again); return;
    }
    if (opens) { home('today'); set((f) => seen(f, said, out)); } else set((f) => seen(f, said));
  };
  return <SheetBody testID="seen" footer={<Button testID="save-seen" label={!said ? 'Pick one first' : spot ? 'Save' : opens ? 'Open my workouts' : 'Keep them closed'} disabled={!said || (said === 'limits' && !out.length)} onPress={save} />}>
    <Txt tone="soft">{spot ? `About ${yourPlace(spot)}.` : 'We go by what they told you.'}</Txt>
    <Rows>{told.map(([id, name, sub]) => <Row key={id} role="radio" testID={`said-${id}`} title={name} sub={sub} chosen={said === id} onPress={() => setSaid(id)} />)}</Rows>
    {said === 'limits' ? <Arrive><Section title="What should your plan leave out?"><Chips label="Leave out">{limitIds.map((x) => <Chip key={x} role="checkbox" testID={`leave-${x}`} label={limits[x].name} on={out.includes(x)} onPress={() => setOut(out.includes(x) ? out.filter((y) => y !== x) : [...out, x])} />)}</Chips></Section></Arrive> : null}
    {opens && !spot ? <Note icon="info">Your first workout back is lighter.</Note> : null}
  </SheetBody>;
}

const words: readonly [LimitWord, string][] = [['cant', 'I can’t'], ['help', 'I can with help'], ['rather', 'I’d rather not']];
const wordFor = (x?: LimitWord | null) => words.find(([id]) => id === x)?.[1];
/** What is hard, in the same three answers as set-up. Each one says what it does to the plan. */
export function Limits() {
  const { s, back, change } = useForm(), styles = useStyles(), [profile, setProfile] = useState(s.profile), [open, setOpen] = useState<LimitId | null>(null), [avoid, setAvoid] = useState(keptOf(s).avoid), draft = { profile }, same = limitIds.every((x) => limitWord(draft, x) === limitWord(s, x)) && avoid === keptOf(s).avoid;
  const effect = (x: LimitId) => { const word = limitWord(draft, x); return word === 'cant' ? 'Left out of your plan. We swap in something else.' : word === 'help' ? `Kept, with ${limits[x].help}.` : word === 'rather' ? 'Swapped and not suggested. You can still choose it yourself.' : 'Pick one, or leave it if it’s fine.'; };
  const save = () => { const fresh = limitIds.filter((x) => limitWord(draft, x) === 'rather' && limitWord(s, x) !== 'rather'); back(); change('Your plan fits that now.', (f) => settle(keep({ ...f, profile: { ...f.profile, limits: profile.limits, helped: profile.helped, rather: profile.rather } }, { avoid: avoid.trim() }), fresh)); };
  return <SheetBody testID="limits" footer={<Button testID="save-limits" label="Save" disabled={same} onPress={save} />}>
    <Txt tone="soft">Tap anything that’s hard for you. Your plan works around it.</Txt>
    <Rows>{limitIds.map((x) => <View key={x}><Row testID={`limit-${x}`} title={limits[x].name} sub={wordFor(limitWord(draft, x))} open={open === x} onPress={() => setOpen(open === x ? null : x)} />
      {open === x ? <View style={styles.asked}><Chips label={limits[x].name}>{words.map(([id, name]) => <Chip key={id} role="radio" testID={`limit-${x}-${id}`} label={name} on={limitWord(draft, x) === id} onPress={() => setProfile(sayLimit(profile, x, limitWord(draft, x) === id ? null : id))} />)}</Chips><Txt role="meta" tone="soft">{effect(x)}</Txt></View> : null}</View>)}</Rows>
    <Field label="Has a doctor or therapist told you to avoid anything?" testID="avoid" multiline value={avoid} onChangeText={setAvoid} placeholder="In your own words" />
    {avoid.trim() ? <Txt role="meta" tone="soft">Form can’t check your plan against this. Skip anything that goes against it.</Txt> : null}
  </SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({ asked: { gap: space.s8, paddingLeft: space.s16, paddingBottom: space.s16 }, paper: { backgroundColor: c.stage, borderRadius: size.card, padding: space.s20, gap: space.s16 }, ask: { flexDirection: 'row', gap: space.s12 }, grow: { flex: 1 } }));
