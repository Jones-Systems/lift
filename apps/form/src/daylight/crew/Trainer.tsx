// A trainer or therapist someone already knows: a real person with a page like anyone else's, who also stands in the row of faces once let in.
// They read only what is turned on. What they suggest is one movement, before and after, and nothing happens until the answer is yes.
import { View } from 'react-native';
import { helpFor, mayChoose, whyNot } from '../../whole/core/care';
import { addDays, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, sayMove, setSets, swapMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, PlannedMove, Workout } from '../../whole/core/types';
import { proStart, YOU, type Pro } from '../../whole/areas/people/groups';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Face } from './Faces';
import { bigTitle, Link, Links, Paper, Part, Switch, Words } from './parts';
import { DANA, useCrew, withPeople } from './people';
import { Points, Top } from './pieces';
import { Write } from './Say';
import { box, face, round, wash } from './tokens';

type Next = { move: PlannedMove; words: string; update: (f: Facts, w: Workout) => Facts };
type Idea = { id: string; move: string; to?: string; why: string; now: (m: PlannedMove, f: Facts) => Next | null };
/** Two samples. Each finds its movement in the plan as it is now, so an old one never changes the wrong thing. */
const IDEAS: readonly Idea[] = [
  { id: 'steady', move: 'goblet-squat', why: 'Your last set lost a rep two weeks in a row. Let’s make 25 feel easy first.', now: (m) => { const sets = m.sets.map(() => ({ reps: 10, load: 25 })); return { move: { ...m, sets }, words: 'Dana’s squat is in your plan.', update: (x, w) => setSets(x, w.id, m.key, sets) }; } },
  { id: 'bridge', move: 'dumbbell-hinge', to: 'glute-bridge', why: 'Your lower back has worked hard lately. This trains the same hips with no weight.', now: (m, f) => (mayChoose(f, 'glute-bridge') ? { move: { ...m, id: 'glute-bridge', sets: [{ reps: 10, load: null }, { reps: 10, load: null }] }, words: `Glute bridge instead of ${nameOf(m.id)}.`, update: (x, w) => swapMove(x, w.id, m.key, 'glute-bridge', 'Dana suggested this.') } : null) },
];
const usePro = () => { const { people, put } = useCrew(), pro = people.trainer; return { pro, keep: (next: Partial<Pro>, words = 'Saved.') => put(words, { trainer: { ...pro, ...next } }) }; };
const Sees = () => { const { pro, keep } = usePro(); return <View><Switch testID="pro-plan" title="Your plan" sub="Needed for suggestions" on={pro.plan} onChange={(plan) => keep({ plan })} /><Switch testID="pro-workouts" title="Your workouts" sub="Every set, with reps and weight" on={pro.workouts} onChange={(workouts) => keep({ workouts })} /><Switch testID="pro-sore" title="What is hard or sore for you" sub="And what you were told to avoid" on={pro.sore} onChange={(sore) => keep({ sore })} /></View>; };

export function Trainer() { const { pro } = usePro(); return pro.stage === 'on' ? <With /> : <Before />; }
function Before() {
  const { say } = useForm(), { pro, keep } = usePro(), sent = pro.stage === 'sent';
  return <Paper testID="trainer" back under={<Points icon="lock" tone="soft" list={['They never see your group, your talks with Coach, or your other health answers.', 'Form does not check who they are. Send the link only to someone you know.']} />}>
    <Top title={sent ? 'Send them this link' : pro.stage === 'ended' ? 'Dana can’t see anything now' : 'Someone you already work with'} sub={sent ? 'It works once, for one person. It stops after a week if nobody opens it.' : pro.stage === 'ended' ? 'Changes you said yes to stay in your plan. You can let someone in again below.' : 'A trainer or therapist can follow along and suggest changes. Nothing changes until you say yes.'} />
    {sent ? <View><Txt role="button" selectable>form.example/with/alex-5k2p</Txt><Links><Link icon="copy" label="Copy it" testID="pro-copy" onPress={() => say('Link copied (sample).')} /><Link tone="stop" label="Cancel the link" testID="pro-cancel" onPress={() => keep({ stage: 'none' }, 'The link no longer works.')} /></Links><Links><Link icon="eye" tone="soft" label="Preview: Dana opens the link" testID="pro-opens" onPress={() => keep({ stage: 'on', answers: {} }, 'Dana is in. They see only what you turned on.')} /></Links></View> : null}
    <Part title="What they can see"><Sees /></Part>
    <Part title="For how long"><Words label="For how long" testID="pro-months" options={[{ id: '1', label: '1 month' }, { id: '3', label: '3 months' }, { id: 'open', label: 'Until I stop' }]} value={pro.months} onChange={(months) => keep({ months })} /></Part>
    {sent ? null : <Button label="Make a private link" testID="pro-link" disabled={!pro.plan && !pro.workouts && !pro.sore} onPress={() => keep({ stage: 'sent' }, 'Your link is ready.')} />}
  </Paper>;
}
function With() {
  const { s, change } = useForm(), { pro, keep } = usePro(), styles = useStyles(), { roomy } = useLook(), until = pro.months === 'open' ? 'Until you stop it' : `Until ${shortDate(addDays(TODAY, pro.months === '1' ? 30 : 90))}`, open = [...s.workouts].filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date));
  const ideas = IDEAS.flatMap((idea) => { const w = open.find((x) => x.moves.some((m) => m.id === idea.move)); return !pro.answers[idea.id] && w && pro.plan ? [{ idea, w, m: w.moves.find((m) => m.id === idea.move)! }] : []; }), note = (text: string) => ({ id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text }), notes = [{ id: 'n1', from: DANA.name, text: 'Good week. Tell me how the squats feel on Wednesday.', day: addDays(TODAY, -1) }, ...pro.notes];
  const yes = (idea: Idea, w: Workout, next: Next) => change(next.words, (f) => withPeople(next.update(f, w), { trainer: { ...pro, answers: { ...pro.answers, [idea.id]: 'used' } } }));
  return <Paper testID="trainer" back footer={<Write testID="pro" label={`Write to ${DANA.name}`} sample="The squats felt steady this time" onSend={(text) => keep({ notes: [...pro.notes, note(text)] }, `Sent to ${DANA.name}.`)} />} under={<>
    <Part title={`You and ${DANA.name}`}><View style={styles.notes}>{notes.map((n) => <View key={n.id} style={[styles.note, n.from === YOU && styles.mine]}><Txt role="meta" tone="soft">{`${n.from}, ${n.day === TODAY ? 'today' : longDay(n.day)}`}</Txt><Txt>{n.text}</Txt></View>)}</View></Part>
    <Part title={`What ${DANA.name} can see`}><Sees /><Txt role="meta" tone="soft">{`${until}. Last looked at Monday’s workout, yesterday. Never your group, your talks with Coach, or your other health answers.`}</Txt></Part>
    <Links><Link icon="eye-off" tone="stop" label={`Stop sharing with ${DANA.name}`} testID="pro-end" onPress={() => keep({ ...proStart, stage: 'ended' }, `${DANA.name} can’t see anything now.`)} /></Links></>}>
    <View style={styles.top}><Face pal={DANA} of={face.big} /><View style={styles.grow}><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{DANA.name}</Txt><Txt tone="soft">Physical therapist. A real person, not Coach.</Txt></View></View>
    {ideas.length ? ideas.map(({ idea, w, m }) => { const next = idea.now(m, s), to = idea.to ?? idea.move, help = next ? helpFor(s, to) ?? (whyNot(s, to) ? `${whyNot(s, to)}. It is still yours to choose.` : null) : null; return <View key={idea.id} testID={`idea-${idea.id}`} style={styles.idea}>
      <Txt role="sectionTitle">{`“${idea.why}”`}</Txt><Txt role="meta" tone="soft">{`For ${w.name}, ${w.date === TODAY ? 'today' : `${longDay(w.date)}, ${shortDate(w.date)}`}`}</Txt>
      <Side word="Now" m={m} /><View style={styles.rail} />{next ? <Side word={`${DANA.name}’s`} m={next.move} on /> : <Txt tone="care">{`Left out for now. ${whyNot(s, to) ?? 'It does not suit you right now'}.${pro.sore ? '' : ` ${DANA.name} can’t see this.`}`}</Txt>}
      {help ? <Txt tone="soft">{help}</Txt> : null}
      <View style={styles.pair}>{next ? <><Button fill small label="Use it" testID={`use-${idea.id}`} onPress={() => yes(idea, w, next)} /><Button fill small kind="quiet" label="No thanks" testID={`leave-${idea.id}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' } }, 'Left as it was.')} /></> : <Button fill small kind="quiet" label={`Tell ${DANA.name}`} testID={`tell-${idea.id}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' }, notes: [...pro.notes, note('That one does not suit me right now. Is there another?')] }, `Sent to ${DANA.name}.`)} />}</View></View>; }) : <Txt tone="soft">{pro.plan ? 'Nothing waits for your answer.' : 'Turn on Your plan below to get suggestions.'}</Txt>}
  </Paper>;
}
function Side({ word, m, on }: { word: string; m: PlannedMove; on?: boolean }) {
  const { s } = useForm(), styles = useStyles();
  return <View style={styles.side}><View style={[styles.pic, on && styles.picOn]}><Pic id={m.id} box={box.pic} plain playing={!!on} /></View><View style={styles.grow}><Txt role="caption" tone={on ? 'action' : 'soft'} style={styles.strong}>{word}</Txt><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft" digits>{sayMove(m, s.profile.units)}</Txt></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, strong: { fontWeight: '700' as const }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, idea: { gap: space.s8, paddingTop: space.s16, borderTopWidth: box.hair, borderTopColor: c.line }, pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12, paddingTop: space.s8 },
  side: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, pic: { width: face.mark, height: face.mark, borderRadius: face.mark / 2, backgroundColor: wash.sand, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, picOn: { backgroundColor: wash.leaf }, rail: { width: box.thin, height: space.s12, marginLeft: face.mark / 2, marginVertical: -space.s4, backgroundColor: c.line },
  notes: { gap: space.s8, minHeight: size.target }, note: { alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: c.panel, borderRadius: round.field, paddingHorizontal: space.s16, paddingVertical: space.s8 }, mine: { backgroundColor: c.chosen },
}));
