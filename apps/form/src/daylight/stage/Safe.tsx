// Staying safe: the questions before training, what it means when workouts wait, what is hard, and when to get help. What is
// hard is acted out, one thing at a time, and the answer changes who stands on the stage.
import { useState } from 'react';
import { View } from 'react-native';
import { limitIds, limits, limitWord, sayLimit, sayPlace, yourPlace, type LimitId, type LimitWord } from '../../whole/core/care';
import { addDays, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { useAllSigns } from '../../whole/areas/body/Help';
import { changeSpot, cleared, keep, keptOf, leaving, putAway, seen, settle, type Said } from '../../whole/areas/body/plan';
import { signById, signs, topicById, topics, urgencyTitle, waitsFor, wholeBody, type Sign, type Urgency } from '../../whole/areas/body/signs';
import { LIMITS } from '../../whole/first/why/model';
import { Button, Buttons, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Choice, Choices, Doors, Say, Steps } from './bits';
import { Board, Part } from './Board';
import { Lineup, Words } from './parts';
import type { Scene } from './scene';
import { turnTo } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front }, SIT: Scene = { id: 'sit-to-stand', pose: 'settles', title: 'Sit down first' };
export function Safety() { const { s } = useForm(); return s.profile.onHold ? <Waiting /> : <Questions />; }
function Questions() {
  const { s, go, back, set, change } = useForm(), kept = keptOf(s), [picked, setPicked] = useState<string[]>(kept.answers ?? []), [told, setTold] = useState<string[]>(kept.answers ?? []), [none, setNone] = useState(!kept.answers?.length), waits = waitsFor(picked, told), joint = picked.includes('joint') && !kept.answers?.includes('joint');
  const pick = (id: string) => { setNone(false); setTold(told.filter((x) => x !== id)); setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]); };
  const save = () => {
    const put = { answers: picked, answered: TODAY };
    if (waits.length) { set((f) => putAway(keep(f, put), { from: 'answers', items: waits }, Date.now())); return; }
    if (joint) { set((f) => keep(f, put)); back(); go('sore', { feel: 'hurts' }); return; }
    back(); change('Your answers are saved.', (f) => keep(f, put));
  };
  return <Board testID="safety" start="half" title="Is any of this true for you?" line={kept.answered ? `You last answered on ${longDay(kept.answered)}, ${shortDate(kept.answered)}.` : undefined} scene={{ ...STAND, title: 'Before you train', line: 'Some answers mean a doctor should say yes first.' }} foot={<Button testID="save-safety" disabled={!picked.length && !none} label={waits.length ? 'Save and wait' : joint ? 'Next, show us where' : none ? 'Nothing applies to me' : 'Save'} onPress={save} />}>
    <Choices label="Safety questions">{topics.map((x) => { const on = picked.includes(x.id); return <View key={x.id}><Choice many testID={`topic-${x.id}`} title={x.name} sub={x.sub} on={on} onPress={() => pick(x.id)} />
      {on && x.waits === 'talked' ? <View><Txt role="meta">Did a doctor say it’s fine to train with this?</Txt><Words label="What the doctor said" testID={`told-${x.id}`} options={[{ id: 'yes', label: 'Yes, they did' }, { id: 'no', label: 'Not yet' }]} value={told.includes(x.id) ? 'yes' : 'no'} onChange={(y) => setTold(y === 'yes' ? [...told, x.id] : told.filter((z) => z !== x.id))} /></View> : null}</View>; })}
      <Choice many testID="topic-none" title="None of these" on={none} onPress={() => { setNone(true); setPicked([]); setTold([]); }} /></Choices>
    <Txt role="meta" tone="soft">Your answers stay on this phone. Form doesn’t diagnose anything.</Txt>
  </Board>;
}
/** Why workouts wait, what to ask, and what stays open. */
function Waiting() {
  const { s, go, home } = useForm(), { hold } = keptOf(s), monday = addDays(TODAY, 5), week = s.workouts.filter((w) => !w.done && w.date >= monday && w.date < addDays(monday, 7)), urgent = hold?.from === 'sign' ? signById(hold.items[0]) : undefined;
  const said = (hold ? [] : keptOf(s).sore.filter((x) => x.feel === 'wait').map((x) => `I’ve had trouble with my ${sayPlace(x).replace('your ', '')}, and it may be getting worse.`)).concat((hold?.items ?? []).map((x) => topicById(x)?.mine ?? (signById(x) ? `I stopped because of this: ${signById(x)!.name.toLowerCase()}.` : '')).filter(Boolean));
  return <Board testID="hold" start="half" title="See someone first" line={hold?.said === 'not-yet' ? 'They said not yet, so your workouts stay closed. Nothing is lost.' : hold?.said === 'unclear' ? 'No clear answer yet. It’s fine to ask again.' : 'It’s safest to talk to a doctor before you train. Your plan is kept just as it is.'} scene={{ ...SIT, title: 'Your plan is waiting' }} foot={<Button testID="been-seen" label="I’ve been seen" onPress={() => go('seen')} />}>
    {urgent ? <Doors list={[{ id: 'hold-help', title: 'Is it happening now?', sub: 'See what to do', care: true, onPress: () => go('get-help', { sign: urgent.id }) }]} /> : null}
    <Part title="Show them this" testID="note"><Txt>{`I’d like to do strength training ${week.length > 1 ? `${week.length} days a week` : 'each week'}${week.length ? `, up to ${Math.max(...week.map((w) => w.minutes))} minutes at a time` : ''}, starting light.`}</Txt>{(said.length ? said : ['One of my health answers said to check first.']).map((x) => <Txt key={x} role="bodyStrong">{x}</Txt>)}<Steps of={['Is it all right for me to train?', 'Is there anything I should leave out, or keep light?', 'What should make me stop and call you?']} /></Part>
    <Part title="Still open for you"><Doors list={[{ id: 'hold-plan', title: 'Your week', sub: 'Look through it, or change the days', onPress: () => home('plan') }, { id: 'hold-library', title: 'Movements', sub: 'See how each one is done', onPress: () => go('library') }, { id: 'hold-learn', title: 'Learn', sub: 'Short reads', onPress: () => go('learn') }]} /><Txt role="meta" tone="soft">This stays until you tell us you’ve been seen, even if you feel better.</Txt></Part>
  </Board>;
}

const toldList: readonly [Said, string, string][] = [['go', 'Go ahead', 'Workouts open again'], ['limits', 'Go ahead, but leave some things out', 'Pick them below'], ['not-yet', 'Not yet', 'Workouts stay closed, and nothing is lost'], ['unclear', 'I didn’t get a clear answer', 'Workouts stay closed, and you can ask again']];
/** What they were told, for everything or for one sore spot. */
export function Seen({ p }: { p: Params }) {
  const { s, back, home, set, change } = useForm(), [said, setSaid] = useState<Said | null>(null), [out, setOut] = useState<string[]>([]), spot = keptOf(s).sore.find((x) => x.id === p.spot), opens = said === 'go' || said === 'limits', last = said === 'limits' ? LIMITS.find((x) => x.id === out.at(-1)) : undefined;
  const save = () => {
    if (!said) return; back();
    if (spot) { const again = (f: Facts) => changeSpot({ ...f, profile: leaving(f.profile, out) }, spot.id, opens ? cleared(spot) : { ask: addDays(TODAY, 7), log: [{ date: TODAY, word: said === 'not-yet' ? 'Seen. They said not yet' : 'Seen. No clear answer' }, ...spot.log] }); change(opens ? `Good. Movements for ${yourPlace(spot)} come back, lighter first.` : `We’ll keep leaving ${yourPlace(spot)} alone.`, again); return; }
    if (opens) { home('today'); set((f) => seen(f, said, out)); } else set((f) => seen(f, said));
  };
  return <Board testID="seen" start="half" title="What did they say?" line={spot ? `About ${yourPlace(spot)}.` : undefined} scene={last ? { id: last.move, title: 'Left out', line: last.label } : { ...STAND, title: opens ? 'Good to have you back' : 'In their words', line: opens && !spot ? 'Your first workout back is lighter.' : undefined }} foot={<Button testID="save-seen" label={!said ? 'Pick one first' : spot ? 'Save' : opens ? 'Open my workouts' : 'Keep them closed'} disabled={!said || (said === 'limits' && !out.length)} onPress={save} />}>
    <Choices label="What they said">{toldList.map(([id, name, sub]) => <Choice key={id} testID={`said-${id}`} title={name} sub={spot ? undefined : sub} on={said === id} onPress={() => setSaid(id)} />)}</Choices>
    {said === 'limits' ? <Part title="What should your plan leave out?"><Choices label="Leave out">{limitIds.map((x) => <Choice many key={x} testID={`leave-${x}`} title={limits[x].name} on={out.includes(x)} onPress={() => setOut(out.includes(x) ? out.filter((y) => y !== x) : [...out, x])} />)}</Choices></Part> : null}
  </Board>;
}

type Word = LimitWord | 'fine';
const words: readonly { id: Word; label: string }[] = [{ id: 'fine', label: 'It’s fine' }, { id: 'help', label: 'With help' }, { id: 'rather', label: 'I’d rather not' }, { id: 'cant', label: 'I can’t' }];
/** What is hard, one thing at a time, done by someone. Say it's hard and the next person shows what you get instead. */
export function Hard({ word, onWord, at, onAt, title, foot, also, children, testID }: { word: (id: LimitId) => Word; onWord: (id: LimitId, word: Word) => void; at: number; onAt: (i: number) => void; title?: string; foot: React.ReactNode; also?: React.ReactNode; children?: React.ReactNode; testID: string }) {
  const now = LIMITS[at], said = word(now.id as LimitId), swapped = said === 'cant' || said === 'rather', effect = said === 'cant' ? `Left out. You get ${nameOf(now.instead).toLowerCase()}, which ${now.why}.` : said === 'rather' ? `Not suggested. ${nameOf(now.instead)} ${now.why}. You can still choose it yourself.` : said === 'help' ? `Kept, with ${now.help}.` : 'Kept in your plan.';
  return <Board testID={testID} title={now.label} line={title} scene={{ id: swapped ? now.instead : now.move, title: nameOf(swapped ? now.instead : now.move), line: swapped ? 'What you get instead' : said === 'help' ? `With ${now.help}` : `${at + 1} of ${LIMITS.length}` }} acts={{ walk: (by) => onAt((at + by + LIMITS.length) % LIMITS.length) }}
    under={<View style={{ marginHorizontal: size.gutter }}><Words<Word> label={`${now.label}, is it hard?`} testID={`limit-${now.id}`} options={words} value={said} onChange={(w) => onWord(now.id as LimitId, w)} /><Txt role="meta" tone="soft">{effect}</Txt></View>} shelf={<Lineup testID="limit-at" label="What may be hard" ids={LIMITS.map((x) => x.move)} at={at} onPick={onAt} done={(i) => word(LIMITS[i].id as LimitId) !== 'fine'} />} foot={foot} also={also}>{children}</Board>;
}
export function Limits() {
  const { s, back, change } = useForm(), [profile, setProfile] = useState(s.profile), [at, setAt] = useState(() => Math.max(0, LIMITS.findIndex((x) => limitWord(s, x.id as LimitId)))), [avoid, setAvoid] = useState(keptOf(s).avoid), draft = { profile }, same = limitIds.every((x) => limitWord(draft, x) === limitWord(s, x)) && avoid === keptOf(s).avoid, { roomy } = useLook();
  const save = () => { const fresh = limitIds.filter((x) => limitWord(draft, x) === 'rather' && limitWord(s, x) !== 'rather'); back(); change('Your plan fits that now.', (f) => settle(keep({ ...f, profile: { ...f.profile, limits: profile.limits, helped: profile.helped, rather: profile.rather } }, { avoid: avoid.trim() }), fresh)); };
  return <Hard testID="limits" at={at} onAt={setAt} word={(x) => limitWord(draft, x) ?? 'fine'} onWord={(x, w) => setProfile(sayLimit(profile, x, w === 'fine' ? null : w))} foot={<Button testID="save-limits" label="Save" disabled={same} onPress={save} />} also={<Button kind="quiet" testID="limits-next" label="Next one" onPress={() => setAt((at + 1) % LIMITS.length)} />}>
    <Say label="Has a doctor or therapist told you to avoid anything?" testID="avoid" multiline value={avoid} onChange={setAvoid} placeholder="In your own words" sample="No twisting my back" />{avoid.trim() ? <Txt role="meta" tone="soft">Form can’t check your plan against this. Skip anything that goes against it.</Txt> : null}
  </Hard>;
}

/* ---------------- when to get help ---------------- */
export function GetHelp({ p }: { p: Params }) { const sign = signById(p.sign); return sign ? <Act sign={sign} done={!!p.now} /> : <Signs />; }
const Call = () => { const { say } = useForm(), styles = useStyles(); return <Tap testID="call" label="Call 911" onPress={() => say('This sample doesn’t place calls.')} style={styles.call}><Txt role="button" tone="onAction">Call 911</Txt></Tap>; };
const nameFor = (x: Sign) => (x.id === 'severe' ? 'Sudden or severe pain' : x.id === 'sharp' ? 'New, sharp pain' : x.name.replace('Wakes me', 'Pain that wakes you'));
function Signs() {
  const { go } = useForm(), some = (of: Urgency) => signs.filter((x) => x.urgency === of && !x.only);
  return <Board testID="get-help" start="half" title="Call 911 now for" scene={{ ...SIT, line: 'Don’t drive yourself. Outside the US, call your local emergency number.' }} stacked foot={<Call />} also={<Button kind="quiet" testID="happening" label="This is happening to me" onPress={() => go('get-help', { sign: 'heart' })} />}>
    <Steps loose tone="stop" of={wholeBody.map((x) => signById(x)!.name)} />
    {([['help', 'Get medical help right away'], ['today', 'See someone today'], ['soon', 'See someone soon']] as const).filter(([of]) => some(of).length).map(([of, title]) => <Part key={of} title={title}><Doors list={some(of).map((x) => ({ id: `help-${x.id}`, title: nameFor(x), onPress: () => go('get-help', { sign: x.id }) }))} /></Part>)}
    <Txt tone="soft">Form can’t tell you what’s wrong. It can leave things out until you know.</Txt>
  </Board>;
}
function Act({ sign, done }: { sign: Sign; done: boolean }) {
  const { s, go, set } = useForm(), list = useAllSigns(), { short, roomy } = useLook(), /** Two buttons at the foot would leave no room for the words. */ tight = short && roomy, all = sign.waits === 'all', held = s.profile.onHold && (done || all), call = sign.urgency === 'now' || sign.urgency === 'help', away = <Button kind="quiet" testID="put-away" label="Put my workouts away" onPress={() => set((f) => putAway(f, { from: 'sign', items: [sign.id] }, Date.now()))} />;
  return <Board testID="help-now" start={tight ? 'full' : 'half'} title={urgencyTitle[sign.urgency]} line={nameFor(sign)} scene={sign.urgency === 'now' ? SIT : { ...SIT, title: 'Rest it' }} foot={<>{call ? <Call /> : null}{all && !held ? (tight ? null : away) : held ? <Button kind="quiet" testID="to-hold" label="What to ask, and what’s open" onPress={() => go('safety')} /> : sign.id === 'fever' ? null : <Button testID="help-where" label="Show us where it is" onPress={() => go('sore')} />}</>}>
    <Steps tone="stop" of={sign.steps} />
    {all ? <Txt tone={held ? 'care' : 'soft'}>{held ? 'Your workouts are put away. They stay that way until you tell us you’ve been seen, even if you feel better. Everything you logged is saved.' : 'If this is you now, put your workouts away. We save what you’ve logged and wait until you’ve been seen.'}</Txt> : sign.id === 'fever' ? null : <Txt tone="soft">We’ll leave that part alone until someone has looked.</Txt>}
    {tight && all && !held ? away : null}{held ? null : <Button kind="plain" label="All the signs" testID="all-signs" onPress={list} />}
  </Board>;
}
const useStyles = makeStyles(({ c }) => ({ call: { minHeight: size.button, borderRadius: size.button / 2, backgroundColor: c.stop, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s20 } }));
