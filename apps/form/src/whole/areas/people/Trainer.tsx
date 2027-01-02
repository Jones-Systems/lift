// A trainer or therapist someone already knows: a real person, kept apart from Coach. They read only what is turned on, and
// nothing they suggest happens until it is approved.
import { useState } from 'react';
import { View } from 'react-native';
import { helpFor, mayChoose, whyNot } from '../../core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, sayMove, setSets, swapMove } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Facts, PlannedMove, Workout } from '../../core/types';
import { Arrive, Button, Buttons, Note, Page, Rows, Section, Segments, Stack, Toggle, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { Composer, Talking } from './Composer';
import { Face } from './Face';
import { peopleStart, proStart, YOU, type Pro } from './groups';
import { sizes } from './tokens';

const PRO = { name: 'Dana', job: 'Physical therapist' };
export const notesWith = (pro: Pro) => [{ id: 'n1', from: PRO.name, text: 'Good week. Tell me how the squats feel on Wednesday.', day: addDays(TODAY, -1) }, ...pro.notes];
type Idea = { id: string; move: string; /** The movement it asks for, when it is another one. */ to?: string; why: string; now: (m: PlannedMove, f: Facts) => { says: string; words: string; update: (f: Facts, w: Workout) => Facts } | null };
/** Two sample suggestions. Each finds its movement in the plan as it is now, so an old one never changes the wrong thing. */
const IDEAS: Idea[] = [
  { id: 'steady', move: 'goblet-squat', why: 'Your last set dropped a rep two weeks in a row. Let’s make 25 feel easy first.', now: (m, f) => { const sets = m.sets.map(() => ({ reps: 10, load: 25 })); return { says: sayMove({ ...m, sets }, f.profile.units), words: 'Dana’s squat is in your plan.', update: (x, w) => setSets(x, w.id, m.key, sets) }; } },
  { id: 'bridge', move: 'dumbbell-hinge', to: 'glute-bridge', why: 'Your lower back has worked hard lately. This trains the same hips with no weight.', now: (m, f) => (mayChoose(f, 'glute-bridge') ? { says: 'Glute bridge, 2 sets, 10 reps', words: 'Glute bridge instead of Dumbbell deadlift.', update: (x, w) => swapMove(x, w.id, m.key, 'glute-bridge', 'Dana suggested this.') } : null) },
];
const usePro = () => { const { mine } = useForm(), [kept, keep] = mine('people', peopleStart); return { pro: kept.trainer, keep: (next: Partial<Pro>, words?: string) => keep({ trainer: { ...kept.trainer, ...next } }, words) }; };
/** How many suggestions wait for an answer. */
export const waiting = (f: Facts, pro: Pro) => (pro.stage === 'on' && pro.plan ? IDEAS.filter((x) => !pro.answers[x.id] && f.workouts.some((w) => !w.done && w.moves.some((m) => m.id === x.move))).length : 0);
export { PRO };

export function Trainer() {
  const { pro } = usePro();
  return pro.stage === 'on' ? <With /> : <Before />;
}
/** What they may read. Always the same three, so it looks the same before and after. */
function SeesPro() {
  const { pro, keep } = usePro();
  return <Rows><Toggle testID="pro-plan" title="Your plan" sub="Needed for suggestions" on={pro.plan} onChange={(plan) => keep({ plan })} /><Toggle testID="pro-workouts" title="Your workouts" sub="Every set, with reps and weight" on={pro.workouts} onChange={(workouts) => keep({ workouts })} /><Toggle testID="pro-sore" title="What is hard or sore for you" sub="And what you were told to avoid" on={pro.sore} onChange={(sore) => keep({ sore })} /></Rows>;
}
const Never = () => <Note icon="lock" title="They never see">Your group chats, your talks with Coach, or your other health answers.</Note>;

function Before() {
  const { say } = useForm(), { pro, keep } = usePro(), styles = useStyles(), sent = pro.stage === 'sent';
  return <Page testID="trainer" title="Trainer or therapist">
    <Txt>Let a real person you know follow along and suggest changes. Nothing changes until you say yes.</Txt>
    {pro.stage === 'ended' ? <Note icon="check" title={`${PRO.name} can’t see anything now`}>Changes you said yes to stay in your plan.</Note> : null}
    {sent ? <Arrive style={styles.link}><Txt role="bodyStrong">Send this link to your trainer</Txt><Txt selectable>form.example/with/alex-5k2p</Txt><Txt role="meta" tone="soft">It works once, for one person. It stops after a week if nobody opens it.</Txt><Buttons><Button fill small icon="copy" label="Copy link" testID="pro-copy" onPress={() => say('Link copied (sample).')} /><Button fill small kind="quiet" label="Cancel it" testID="pro-cancel" onPress={() => keep({ stage: 'none' }, 'The link no longer works.')} style={styles.light} /></Buttons>
      <Button small kind="plain" label="Preview: Dana opens the link" testID="pro-opens" onPress={() => keep({ stage: 'on', answers: {} })} style={styles.preview} /></Arrive> : null}
    <Section title="What they can see"><SeesPro /></Section>
    <Section title="For how long"><Segments label="For how long" testID="pro-months" options={[{ id: '1', label: '1 month' }, { id: '3', label: '3 months' }, { id: 'open', label: 'Until I stop' }]} value={pro.months} onChange={(months) => keep({ months })} /></Section>
    <Never />
    {sent ? null : <Stack gap="s12"><Txt tone="soft">Form doesn’t check who they are. Only send the link to someone you know.</Txt><Button label="Make a private link" testID="pro-link" disabled={!pro.plan && !pro.workouts && !pro.sore} onPress={() => keep({ stage: 'sent' })} /></Stack>}
  </Page>;
}
function With() {
  const { s, change } = useForm(), { pro, keep } = usePro(), styles = useStyles(), [words, setWords] = useState(''), [talking, setTalking] = useState(false);
  const until = pro.months === 'open' ? 'Until you stop it' : `Until ${shortDate(addDays(TODAY, pro.months === '1' ? 30 : 90))}`, ideas = IDEAS.flatMap((idea) => { const w = s.workouts.filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date)).find((x) => x.moves.some((m) => m.id === idea.move)); return !pro.answers[idea.id] && w && pro.plan ? [{ idea, w, m: w.moves.find((m) => m.id === idea.move)! }] : []; });
  const answered = Object.entries(pro.answers), notes = notesWith(pro);
  const write = (text: string) => { keep({ notes: [...pro.notes, { id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text }] }); setWords(''); setTalking(false); };
  const yes = (idea: Idea, w: Workout, done: NonNullable<ReturnType<Idea['now']>>) => change(done.words, (f) => { const next = done.update(f, w); return { ...next, areas: { ...next.areas, people: { ...peopleStart, ...next.areas.people, trainer: { ...pro, answers: { ...pro.answers, [idea.id]: 'used' } } } } }; });
  return <Page testID="trainer" title="Trainer or therapist">
    <View style={styles.pro}><Face name={PRO.name} /><View style={styles.grow}><Txt role="sectionTitle">{PRO.name}</Txt><Txt>{PRO.job}</Txt><Txt role="meta" tone="soft">A real person, not Coach</Txt></View></View>
    {ideas.length ? <Section title={`${PRO.name} suggests`}><Stack gap="s16">{ideas.map(({ idea, w, m }) => { const next = idea.now(m, s); return <View key={idea.id} testID={`idea-${idea.id}`} style={styles.idea}>
      <Txt role="meta" tone="soft">{`${w.name}, ${w.date === TODAY ? 'today' : longDay(w.date)}`}</Txt><Txt>{`“${idea.why}”`}</Txt>
      <View style={styles.pair}><Side label="Now" name={nameOf(m.id)} words={sayMove(m, s.profile.units)} />{next ? <Side on label={PRO.name} name={next.says.includes('Glute') ? 'Glute bridge' : nameOf(m.id)} words={next.says.replace('Glute bridge, ', '')} /> : null}</View>
      {next && idea.to && (helpFor(s, idea.to) ?? whyNot(s, idea.to)) ? <Txt tone="soft">{helpFor(s, idea.to) ?? `${whyNot(s, idea.to)}. It’s still yours to choose.`}</Txt> : null}
      {next ? <Buttons><Button fill small label="Use it" testID={`use-${idea.id}`} onPress={() => yes(idea, w, next)} /><Button fill small kind="quiet" label="No thanks" testID={`leave-${idea.id}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' } }, 'Left as it was.')} /></Buttons>
        : <><Txt tone="care">{`Left out for now. ${whyNot(s, idea.to ?? idea.move) ?? 'It doesn’t suit you right now'}.${pro.sore ? '' : ` ${PRO.name} can’t see this.`}`}</Txt><Button small kind="quiet" label={`Tell ${PRO.name}`} testID={`tell-${idea.id}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' }, notes: [...pro.notes, { id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text: 'That one doesn’t suit me right now. Is there another?' }] })} style={styles.start} /></>}
    </View>; })}</Stack></Section> : <Section title="Suggestions"><Txt tone="soft">{pro.plan ? `Nothing waits for you.${answered.length ? ` You answered ${answered.length}.` : ''}` : 'Turn on Your plan below to get suggestions.'}</Txt></Section>}
    <Section title={`You and ${PRO.name}`}><Stack gap="s8">{notes.map((n) => <View key={n.id} style={[styles.note, n.from === YOU && styles.mine]}><Txt role="caption" tone="soft">{`${n.from}, ${sayDay(n.day).toLowerCase()}`}</Txt><Txt>{n.text}</Txt></View>)}</Stack>
      {talking ? <Talking testID="pro" sample="The squats felt steady this time" onSend={write} onClose={() => setTalking(false)} /> : <Composer testID="pro" label={`Write to ${PRO.name}`} value={words} onChange={setWords} onSend={write} onTalk={() => setTalking(true)} />}</Section>
    <Section title={`What ${PRO.name} can see`}><SeesPro /><Txt role="meta" tone="soft">{`${until}. Last looked at Monday’s workout, yesterday.`}</Txt></Section>
    <Never />
    <Button kind="stop" label={`Stop sharing with ${PRO.name}`} testID="pro-end" onPress={() => keep({ ...proStart, stage: 'ended' }, `${PRO.name} can’t see anything now.`)} />
  </Page>;
}
function Side({ label, name, words, on }: { label: string; name: string; words: string; on?: boolean }) {
  const styles = useStyles();
  return <View style={[styles.side, on && styles.sideOn]}><Txt role="caption" tone={on ? 'action' : 'soft'}>{label}</Txt><Txt role="bodyStrong">{name}</Txt>{words.split(', ').map((x) => <Txt key={x} role="meta" digits>{x}</Txt>)}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, light: { backgroundColor: c.panel }, link: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, gap: space.s12 }, preview: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  pro: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, idea: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, padding: space.s16, gap: space.s12 }, pair: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 }, side: { ...(roomy ? {} : { flex: 1 }), backgroundColor: c.quiet, borderRadius: size.small, padding: space.s12 }, sideOn: { backgroundColor: c.chosen },
  note: { alignSelf: 'flex-start', ...sizes.mine, backgroundColor: c.panel, borderWidth: size.line, borderColor: c.line, borderRadius: size.card, paddingHorizontal: space.s16, paddingVertical: space.s12 }, mine: { alignSelf: 'flex-end', backgroundColor: c.chosen, borderColor: c.chosen },
}));
