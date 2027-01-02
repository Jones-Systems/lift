// A trainer or therapist someone already knows: a real person, kept apart from Coach. What they suggest is acted out first, next
// to what the plan says now, and nothing happens until it gets a yes.
import { useState } from 'react';
import { View } from 'react-native';
import { peopleStart, proStart, YOU, type Pro } from '../../whole/areas/people/groups';
import { PRO } from '../../whole/areas/people/Trainer';
import { helpFor, mayChoose, whyNot } from '../../whole/core/care';
import { addDays, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, setSets, swapMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Button, Buttons, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Facts as Points, Flip, Say } from './bits';
import { Board, Part } from './Board';
import { SetTable, Words } from './parts';
import { sayOn } from './Past';
import type { Scene } from './scene';
import { turnTo } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front };
type Next = { id: string; sets: SetGoal[]; words: string; update: (f: Facts, w: Workout) => Facts };
type Idea = { id: string; move: string; to?: string; why: string; next: (m: PlannedMove, f: Facts) => Next | null };
/** Two sample suggestions. Each finds its movement in the plan as it is now, so an old one never changes the wrong thing. */
const IDEAS: readonly Idea[] = [
  { id: 'steady', move: 'goblet-squat', why: 'Your last set dropped a rep two weeks in a row. Let’s make 25 feel easy first.', next: (m) => { const sets = m.sets.map(() => ({ reps: 10, load: 25 })); return { id: m.id, sets, words: 'Dana’s squat is in your plan.', update: (f, w) => setSets(f, w.id, m.key, sets) }; } },
  { id: 'bridge', move: 'dumbbell-hinge', to: 'glute-bridge', why: 'Your lower back has worked hard lately. This trains the same hips with no weight.', next: (m, f) => (mayChoose(f, 'glute-bridge') ? { id: 'glute-bridge', sets: Array.from({ length: 2 }, () => ({ reps: 10, load: null })), words: 'Glute bridge instead of Dumbbell deadlift.', update: (x, w) => swapMove(x, w.id, m.key, 'glute-bridge', 'Dana suggested this.') } : null) },
];
const usePro = () => { const { mine } = useForm(), [kept, keep] = mine('people', peopleStart); return { pro: kept.trainer, keep: (next: Partial<Pro>, words?: string) => keep({ trainer: { ...kept.trainer, ...next } }, words) }; };
export function Trainer(_: { p: Params }) { const { pro } = usePro(); return pro.stage === 'on' ? <With /> : <Before />; }
function Sees() {
  const { pro, keep } = usePro();
  return <View><Flip testID="pro-plan" title="Your plan" sub="Needed for suggestions" on={pro.plan} onChange={(plan) => keep({ plan })} /><Flip testID="pro-workouts" title="Your workouts" sub="Every set, with reps and weight" on={pro.workouts} onChange={(workouts) => keep({ workouts })} /><Flip testID="pro-sore" title="What is hard or sore for you" sub="And what you were told to avoid" on={pro.sore} onChange={(sore) => keep({ sore })} /></View>;
}
const never = 'They never see your group chats, your talks with Coach, or your other health answers.';

function Before() {
  const { say } = useForm(), { pro, keep } = usePro(), sent = pro.stage === 'sent';
  return <Board testID="trainer" start="half" title={sent ? 'Send this link to them' : 'Your own trainer or therapist'} line={sent ? 'It works once, for one person. It stops after a week if nobody opens it.' : 'Someone you know follows along and suggests changes. Nothing changes until you say yes.'} scene={{ id: 'goblet-squat', title: sent ? 'Waiting for them' : pro.stage === 'ended' ? `${PRO.name} sees nothing now` : 'A real person', line: pro.stage === 'ended' ? 'Changes you said yes to stay in your plan.' : 'Not Coach, who is an AI' }}
    foot={sent ? <Buttons><Button fill kind="quiet" testID="pro-cancel" label="Cancel it" onPress={() => keep({ stage: 'none' }, 'The link no longer works.')} /><Button fill icon="copy" testID="pro-copy" label="Copy link" onPress={() => say('Link copied (sample).')} /></Buttons> : <Button testID="pro-link" label="Make a private link" disabled={!pro.plan && !pro.workouts && !pro.sore} onPress={() => keep({ stage: 'sent' })} />}>
    {sent ? <View><Txt role="sectionTitle" selectable>form.example/with/alex-5k2p</Txt><Button small kind="plain" testID="pro-opens" label="Preview: Dana opens the link" onPress={() => keep({ stage: 'on', answers: {} })} /></View> : null}
    <Part title="What they can see"><Sees /><Txt role="meta" tone="soft">{never}</Txt></Part>
    <Part title="For how long"><Words label="For how long" testID="pro-months" options={[{ id: '1', label: '1 month' }, { id: '3', label: '3 months' }, { id: 'open', label: 'Until I stop' }]} value={pro.months} onChange={(months) => keep({ months })} /></Part>
    {sent ? null : <Txt tone="soft">Form doesn’t check who they are. Only send the link to someone you know.</Txt>}
  </Board>;
}
function With() {
  const { s, change } = useForm(), { pro, keep } = usePro(), styles = useStyles(), [words, setWords] = useState(''), [side, setSide] = useState<'now' | 'next'>('next');
  const ahead = [...s.workouts].filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date)), ideas = pro.plan ? IDEAS.flatMap((idea) => { const w = ahead.find((x) => x.moves.some((m) => m.id === idea.move)); return !pro.answers[idea.id] && w ? [{ idea, w, m: w.moves.find((m) => m.id === idea.move)! }] : []; }) : [], one = ideas[0], next = one?.idea.next(one.m, s) ?? null, no = one && !next, care = one?.idea.to && next ? helpFor(s, one.idea.to) ?? (whyNot(s, one.idea.to) ? `${whyNot(s, one.idea.to)}. It’s still yours to choose.` : null) : null;
  const until = pro.months === 'open' ? 'Until you stop it' : `Until ${shortDate(addDays(TODAY, pro.months === '1' ? 30 : 90))}`, notes = [{ id: 'n1', from: PRO.name, text: 'Good week. Tell me how the squats feel on Wednesday.', day: addDays(TODAY, -1) }, ...pro.notes], note = (text: string) => [...pro.notes, { id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text }];
  const answer = (id: string, as: 'used' | 'left') => ({ ...pro.answers, [id]: as }), yes = () => { if (!one || !next) return; setSide('next'); change(next.words, (f) => { const after = next.update(f, one.w); return { ...after, areas: { ...after.areas, people: { ...peopleStart, ...after.areas.people, trainer: { ...pro, answers: answer(one.idea.id, 'used') } } } }; }); };
  const shown = one ? (side === 'next' && next ? next.id : one.m.id) : 'goblet-squat', scene: Scene = one ? { id: shown, title: nameOf(shown), line: side === 'next' && next ? `${PRO.name}’s idea` : 'In your plan now' } : { ...STAND, title: PRO.name, line: 'A real person, not Coach' };
  return <Board testID="trainer" start="half" title={one ? `${PRO.name} suggests` : `${PRO.name}, ${PRO.job.toLowerCase()}`} line={one ? `For ${one.w.name}, ${sayOn(one.w.date)}` : pro.plan ? 'Nothing waits for you.' : 'Turn on Your plan to get suggestions.'} scene={scene} under={one && next ? <View style={styles.pad}><Words<'now' | 'next'> label="Compare" testID="compare" options={[{ id: 'now', label: 'Your plan now' }, { id: 'next', label: `${PRO.name}’s idea` }]} value={side} onChange={setSide} /></View> : undefined}
    foot={!one ? undefined : no ? <Button kind="quiet" testID={`tell-${one.idea.id}`} label={`Tell ${PRO.name}`} onPress={() => keep({ answers: answer(one.idea.id, 'left'), notes: note('That one doesn’t suit me right now. Is there another?') })} /> : <Buttons><Button fill kind="quiet" testID={`leave-${one.idea.id}`} label="No thanks" onPress={() => keep({ answers: answer(one.idea.id, 'left') }, 'Left as it was.')} /><Button fill testID={`use-${one.idea.id}`} label="Use it" onPress={yes} /></Buttons>}>
    {one ? <View testID={`idea-${one.idea.id}`} style={styles.idea}><Txt role="button">{`“${one.idea.why}”`}</Txt>{no ? <Txt tone="care">{`Left out for now. ${whyNot(s, one.idea.to ?? one.idea.move) ?? 'It doesn’t suit you right now'}.${pro.sore ? '' : ` ${PRO.name} can’t see this.`}`}</Txt> : null}{care ? <Txt tone="care">{care}</Txt> : null}
      <SetTable id={one.m.id} title={one.idea.to ? nameOf(one.m.id) : 'Your plan now'} sets={one.m.sets} then={!one.idea.to && next ? { title: `${PRO.name}’s idea`, sets: next.sets } : null} />{one.idea.to && next ? <SetTable id={next.id} title={`${nameOf(next.id)}, ${PRO.name}’s idea`} sets={next.sets} /> : null}{ideas.length > 1 ? <Txt role="meta" tone="soft">{`${ideas.length - 1} more after this one.`}</Txt> : null}</View> : null}
    <Part title={`You and ${PRO.name}`}>{notes.map((n) => <View key={n.id}><Txt role="meta" tone="soft">{`${n.from}, ${sayOn(n.day)}`}</Txt><Txt>{n.text}</Txt></View>)}<Say hideLabel label={`Write to ${PRO.name}`} placeholder={`Write to ${PRO.name}`} testID="pro-words" value={words} onChange={setWords} sample="The squats felt steady this time" onSend={(text) => { keep({ notes: note(text.trim()) }); setWords(''); }} /></Part>
    <Part title={`What ${PRO.name} can see`}><Sees /><Points of={[`${until}.`, never]} /></Part>
    <Button kind="stop" testID="pro-end" label="Stop sharing" spoken={`Stop sharing with ${PRO.name}`} onPress={() => keep({ ...proStart, stage: 'ended' }, `${PRO.name} can’t see anything now.`)} />
  </Board>;
}
const useStyles = makeStyles(() => ({ pad: { marginHorizontal: size.gutter }, idea: { gap: space.s16 } }));
