// What Coach knows about you, in your own words. Tap a sentence to change it. Coach uses nothing that isn't here.
import { useState } from 'react';
import { View } from 'react-native';
import { aboutStart, usualDays } from '../../whole/areas/people/about';
import { goThroughWords } from '../../whole/areas/people/told';
import { limitIds, limits, limitWord, soreSpots, takenOut, titlePlace, toldToAvoid } from '../../whole/core/care';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { saidOf, tell, unsay, unsayAll } from '../../whole/first/on20/keep';
import { Field, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { spotLine } from './Body';
import { forgetTalk } from './Coach';
import { CoachMark } from './Faces';
import { Line, Link, Links, Paper, Part, Switch } from './parts';
import { Aside, Top } from './pieces';
import { Write } from './Say';
import { box, face, text as type } from './tokens';

const words = { help: 'With help', rather: 'Would rather not', cant: "Can't" } as const;
export function Knows() {
  const { s, go, change, say, mine, coach } = useForm(), styles = useStyles(), [kept, keep] = mine('coach', aboutStart), sore = soreSpots(s), usual = usualDays(s), doctor = toldToAvoid(s), out = takenOut(s), hard = limitIds.filter((id) => limitWord(s, id)), extra = s.profile.leaveOut ?? [], [listed, setListed] = useState(false);
  const hear = (said: string, at?: number) => { const told = tell(s, said, at); if (told.next) change(told.reply.replace(/’/g, "'"), told.next); else keep({ notes: at === undefined ? [...kept.notes, said] : kept.notes.map((x, i) => (i === at ? said : x)) }, 'Coach will keep that in mind.'); if (told.urgent) go('get-help'); };
  const drop = (at: number) => { const next = unsay(s, at); change(next.workouts.some((w, i) => w !== s.workouts[i]) ? 'Deleted. Your plan follows.' : "Deleted. Coach won't use it.", () => next); }, body = (note: string, patch: Record<string, unknown>) => change(note, (f: Facts) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, ...patch } } }));
  return <Paper testID="about-you" back under={<>
    {doctor ? <Part title="What you were told to avoid"><Txt role="sectionTitle">{`"${doctor}"`}</Txt>{out.length ? <Txt tone="soft">{`You took out ${out.map(nameOf).join(', ')}.`}</Txt> : null}<Links><Link testID="go-through" label={s.areas.body?.through === doctor ? 'Go through it again' : 'Go through it with Coach'} onPress={() => { keep({ begin: goThroughWords }); coach(true); }} /><Link tone="soft" testID="forget-doctor" label="Delete it" onPress={() => body('Coach no longer keeps that.', { avoid: '', leave: [] })} /></Links></Part> : null}
    <Part title="Your body"><View>{sore.map((x) => <Line key={x.id} testID={`knows-${x.id}`} title={titlePlace(x)} sub={[spotLine(x), saidOf(s, x) ? `You said "${saidOf(s, x)}"` : ''].filter(Boolean).join('. ')} onPress={() => go('spot', { spot: x.id })} />)}{hard.map((id) => <Line key={id} testID={`hard-${id}`} title={limits[id].name} sub={[words[limitWord(s, id)!], saidOf(s, id) ? `You said "${saidOf(s, id)}"` : ''].filter(Boolean).join('. ')} onPress={() => go('limits')} />)}</View>{sore.length || hard.length ? null : <Txt tone="soft">Nothing is sore, and nothing is set as hard.</Txt>}<Links><Link testID="knows-limits" label="Change what is hard" onPress={() => go('limits')} /><Link testID="knows-sore" label="Something is sore" onPress={() => go('sore')} /></Links>
      {extra.length ? <><Links><Link tone="soft" testID="left-out" icon={listed ? 'chevron-up' : 'chevron-down'} label={`${plural(extra.length, 'movement')} also left out`} onPress={() => setListed(!listed)} /></Links>{listed ? <View>{extra.map((id) => <Line key={id} title={nameOf(id)} right={<Link testID={`allow-${id}`} label="Allow" spoken={`Allow ${nameOf(id)}`} onPress={() => change(`Form may suggest ${nameOf(id)} again.`, (f) => ({ ...f, profile: { ...f.profile, leaveOut: f.profile.leaveOut?.filter((x) => x !== id) } }))} />} />)}</View> : null}</> : null}</Part>
    <Part title="What it noticed"><Switch testID="coach-notice" title="Notice how you train" sub="Worked out on this phone, from your workouts" on={kept.notice} onChange={(notice) => keep({ notice })} />{kept.notice ? <Txt>{usual ?? 'Nothing yet. It needs a few workouts first.'}</Txt> : null}</Part>
    <Part title="What it never sees"><Txt>Your group's messages, and what you and a trainer write to each other.</Txt></Part>
    <Links><Link testID="forget-talk" label="Clear our talk" onPress={() => { forgetTalk(coach); say('Your talk with Coach is cleared.'); }} /><Link testID="knows-permissions" label="Microphone and permissions" onPress={() => go('permissions')} />{kept.notes.length ? <Link tone="stop" testID="forget-all" label="Delete all your notes" onPress={() => change('Your notes are deleted. Workouts stay.', unsayAll)} /> : null}</Links></>}>
    <View style={styles.head}><CoachMark of={face.pal} /><View style={styles.grow}><Top title="What Coach knows about you" /></View></View>
    {s.profile.onHold ? <Aside title="Your workouts are on hold">This stays until a doctor says yes. Coach can't lift it.</Aside> : null}
    <View>{kept.notes.map((x, i) => <Sentence key={`${i}-${x}`} at={i} note={x} onDone={(y) => (y ? hear(y, i) : drop(i))} onDrop={() => drop(i)} />)}</View>
    <Write add label="Tell Coach something to keep in mind" hint="Something to keep in mind" send="Keep it" sample="My left knee likes a slow warm-up" testID="about-add" onSend={(x) => hear(x)} />
  </Paper>;
}
/** One thing you said, large. Tap it to put it another way. */
function Sentence({ at, note, onDone, onDrop }: { at: number; note: string; onDone: (text: string) => void; onDrop: () => void }) {
  const styles = useStyles(), { roomy } = useLook(), [edit, setEdit] = useState<string | null>(null), save = () => { const said = edit?.trim(); setEdit(null); if (said !== undefined && said !== note) onDone(said); };
  return <View style={styles.said}>{edit === null ? <Tap testID={`note-${at}`} label={`${note}. Change it`} onPress={() => setEdit(note)} style={styles.words}><Txt style={roomy ? undefined : type.said}>{note}</Txt></Tap> : <View style={styles.grow}><Field hideLabel autoFocus multiline label={`Note ${at + 1}`} value={edit} onChangeText={setEdit} onBlur={save} testID={`note-${at}-type`} /></View>}<IconButton bare icon="trash-2" tone="soft" label={`Delete: ${note}`} testID={`forget-${at}`} onPress={onDrop} /></View>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, said: { flexDirection: 'row', alignItems: 'center', gap: space.s8, borderBottomWidth: box.hair, borderBottomColor: c.line }, words: { flex: 1, minHeight: size.target, justifyContent: 'center', paddingVertical: space.s12 } }));
