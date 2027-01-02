// What Coach knows, in someone's own words: change it or delete it where it is read. And a workout on a locked phone.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { aboutStart, hardWords, usualDays } from '../../whole/areas/people/about';
import { forgetTalk } from '../../whole/areas/people/Coach';
import { Composer, Talking, Words } from '../../whole/areas/people/Composer';
import { hearsWords } from '../../whole/areas/people/live/session';
import { useLiveCoach } from '../../whole/areas/people/live/useLiveCoach';
import { leaveOut, takeOut } from '../../whole/areas/people/told';
import { first as snacks } from '../../whole/areas/snacks/keep';
import { limitIds, limits, limitWord, sayLimit, soreSpots, takenOut, titlePlace, toldToAvoid, yourPlace, type LimitId, type LimitWord } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { endRest, logSet, nameOf, plural, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { followed, saidOf, tell, unsay, unsayAll } from '../../whole/first/on20/keep';
import { Button, Icon, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { clock } from '../shared/useTraining';
import { Line, Pill, Pills } from './parts';
import { Band, Mark, Pile, useWash } from './Pile';
import { lift } from '../shared/tokens';
import { at, gutter } from './tokens';
import { chapterAt } from './why';

export function AboutYou() {
  const { s, go, change, say, mine, coach } = useForm(), styles = useStyles(), [kept, keep] = mine('coach', aboutStart), [words, setWords] = useState(''), [talking, setTalking] = useState(false), [open, setOpen] = useState<LimitId | null>(null), [listed, setListed] = useState(false), [through, setThrough] = useState(false), sore = soreSpots(s), usual = usualDays(s);
  // New or changed words are understood the way the first conversation was. What can't be placed is kept as it was written.
  const hear = (text: string, i?: number) => { const told = tell(s, text, i); if (told.next) change(told.reply, told.next); else keep({ notes: [...kept.notes, text] }, 'Coach will keep that in mind.'); if (told.urgent) go('get-help'); };
  const add = (text: string) => { hear(text); setWords(''); setTalking(false); }, drop = (i: number) => { const next = unsay(s, i); change(next.workouts.some((w, n) => w !== s.workouts[n]) ? 'Deleted. Your plan follows.' : 'Deleted. Coach won’t use it.', () => next); };
  const extra = s.profile.leaveOut ?? [], doctor = toldToAvoid(s), out = takenOut(s), coming = [...new Set(s.workouts.filter((w) => !w.done && w.date >= TODAY).flatMap((w) => w.moves.map((m) => m.id)))], said = (x: string, quote: string | null) => (quote ? `${x}. “${quote}”` : x);
  const body = (x: string, patch: (f: Facts) => Record<string, unknown>) => change(x, (f) => followed(f, { ...f, areas: { ...f.areas, body: { ...f.areas.body, ...patch(f) } } }));
  const answer = (id: LimitId, word: LimitWord | 'fine') => change(word === 'cant' ? 'Left out from now on, in your plan too.' : 'Coach will go by that.', (f) => followed(f, word === 'cant' ? leaveOut(f, id) : { ...f, profile: sayLimit(f.profile, id, word === 'fine' ? null : word) }));
  const bin = (title: string, key: string, off: () => void) => <IconButton bare icon="trash-2" tone="soft" label={`Delete: ${title}`} testID={`clear-${key}`} onPress={off} />;
  return <Pile testID="about-you" title="What Coach knows about you" intro="Coach is an AI. It uses what is here, your plan, and the sets you log. Nothing else.">
    {s.profile.onHold ? <Band tone="care" title="Your workouts are on hold" sub="This stays until a doctor says yes. Coach can’t lift it." /> : null}
    <Band tone="aqua" title="What you told it" sub={kept.notes.length ? 'Tap the words to change them.' : 'Nothing yet.'}>
      {kept.notes.length ? <View>{kept.notes.map((note, i) => <View key={`${i}-${note}`} style={[styles.note, i < kept.notes.length - 1 && styles.under]}><View style={styles.grow}><Sentence i={i} note={note} onDone={(text) => { if (text) hear(text, i); else drop(i); }} /></View><View style={styles.edge}>{bin(note, `note-${i}`, () => drop(i))}</View></View>)}</View> : null}
      {talking ? <Talking testID="about" sample="My left knee likes a slow warm-up" sendLabel="Keep it" onSend={add} onClose={() => setTalking(false)} /> : <Composer testID="about" label="Add something" placeholder="Add something" value={words} onChange={setWords} onSend={add} onTalk={() => setTalking(true)} />}</Band>
    {doctor ? <Band tone="sun" title="Told to avoid" sub={`“${doctor}”`}>{through ? <><Txt>Tap anything that goes against it. Form can’t judge that for you.</Txt><View>{coming.map((id, i) => <Mark key={id} role="checkbox" testID={`against-${id}`} title={nameOf(id)} on={false} last={i === coming.length - 1} onPress={() => change(`${nameOf(id)} is out of your plan.`, (f) => takeOut(f, id))} />)}</View><Pills><Pill ground testID="through-done" icon="check" label="That’s all of it" onPress={() => { setThrough(false); body('Your plan goes by what you were told.', () => ({ through: doctor })); }} /></Pills></>
      : <>{out.length ? <Txt role="meta">{`You took out ${out.map(nameOf).join(', ')}.`}</Txt> : null}<Pills><Pill ground testID="go-through" label={s.areas.body?.through === doctor ? 'Go through my plan again' : 'Go through my plan'} onPress={() => setThrough(true)} /><Pill ground testID="clear-doctor" label="Delete it" onPress={() => body('Coach no longer keeps that.', () => ({ avoid: '', leave: [] }))} /></Pills></>}</Band> : null}
    {sore.length ? <Band tone="leaf" title="Where it is sore"><View>{sore.map((x, i) => <Line key={x.id} title={titlePlace(x)} sub={said(x.feel === 'careful' ? 'To be careful with' : 'Left alone for now', saidOf(s, x))} last={i === sore.length - 1} right={bin(titlePlace(x), x.id, () => body(`Coach stops working around ${yourPlace(x)}.`, (f) => ({ sore: soreSpots(f).filter((y) => y.id !== x.id) })))} />)}</View></Band> : null}
    <Band tone={sore.length ? 'aqua' : 'leaf'} title="What is hard for you" sub={limitIds.some((id) => limitWord(s, id)) ? null : 'Nothing so far. Tap one to change that.'}><View>{limitIds.map((id, i) => { const word = limitWord(s, id) ?? 'fine'; return <View key={id}><Line testID={`hard-${id}`} title={limits[id].name} sub={word === 'fine' ? null : said(hardWords.find((x) => x.id === word)!.read, saidOf(s, id))} right={<Icon name={open === id ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} />} plain last={i === limitIds.length - 1 || open === id} onPress={() => setOpen(open === id ? null : id)} />
      {open === id ? <Pills style={styles.words}>{hardWords.map((x) => <Pill ground key={x.id} role="radio" testID={`hard-${id}-${x.id}`} label={x.label} on={x.id === word} onPress={() => answer(id, x.id)} />)}</Pills> : null}</View>; })}</View></Band>
    {extra.length ? <Band tone="sun" title={`Also left out: ${plural(extra.length, 'movement')}`} sub="They don’t fit everything you told Coach.">{listed ? <View>{extra.map((id, i) => <Line key={id} title={nameOf(id)} last={i === extra.length - 1} right={<Pill ground testID={`allow-${id}`} label="Allow" spoken={`Allow ${nameOf(id)}`} onPress={() => change(`Form may suggest ${nameOf(id)} again.`, (f) => ({ ...f, profile: { ...f.profile, leaveOut: f.profile.leaveOut?.filter((x) => x !== id) } }))} />} />)}</View> : <Pills><Pill ground testID="left-out" label="Which ones" onPress={() => setListed(true)} /></Pills>}</Band> : null}
    <Band title="What it noticed" sub={kept.notice ? usual ?? 'Nothing yet. It needs a few workouts first.' : null}><Mark role="switch" testID="coach-notice" title="Notice how I train" sub="Worked out on this phone, from your workouts" on={kept.notice} last onPress={() => keep({ notice: !kept.notice })} />
      <Txt role="meta" tone="soft">Coach never sees your group chats, or what you and a trainer write to each other.</Txt>
      <Pills><Pill testID="forget-talk" label="Clear our talk" onPress={() => { forgetTalk(coach); say('Your talk with Coach is cleared.'); }} /><Pill testID="to-permissions" label="Microphone and camera" onPress={() => go('permissions')} /></Pills>
      {kept.notes.length ? <Button kind="stop" label="Delete all your notes" testID="forget-all" onPress={() => change('Your notes are deleted. Workouts stay.', unsayAll)} /> : null}</Band>
  </Pile>;
}
/** One sentence, changed where it is read. It counts once they have finished with it. */
function Sentence({ i, note, onDone }: { i: number; note: string; onDone: (text: string) => void }) { const [text, setText] = useState(note); return <Words label={`Note ${i + 1}`} testID={`note-${i}`} value={text} onChange={setText} onBlur={() => { if (text.trim() !== note) onDone(text.trim()); }} />; }

/* ---------------- a locked phone ---------------- */

/** The workout's own card on a locked phone: the set, the rest, what Coach says and whether it can hear. */
export function LiveLock() {
  const { s, set, go, mine } = useForm(), [k] = mine('snacks', snacks), styles = useStyles(), { narrow, roomy } = useLook(), ground = useWash('aqua'), spot = useSpot(), coach = useLiveCoach(), [now, setNow] = useState(() => Date.now()), locked = useRef(coach.setLocked), live = s.live;
  useEffect(() => { locked.current = coach.setLocked; });
  useEffect(() => { const lock = locked; lock.current(true); return () => lock.current(false); }, []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const left = live?.restEnds ? live.restEnds - (live.pausedAt ?? now) : 0, over = live?.phase === 'rest' && live.restEnds !== null && left <= 0 && live.pausedAt === null;
  useEffect(() => { if (over) set(endRest); });
  const m = live?.moves[live.at], r = live && m ? chapterAt(s, live, live.at)?.reason : null, resting = live?.phase === 'rest', { on, mic, muted, hears } = coach, heard = mic === 'always' && !muted && hears.why !== 'refused';
  return <View testID="live-lock" style={[styles.lock, { backgroundColor: ground, paddingTop: spot.top + space.s12, paddingBottom: spot.bottom + space.s16 }]}>
    <View style={styles.time}><Txt role="button" maxFontSizeMultiplier={1.3}>Wednesday, January 6</Txt><Txt role="display" digits maxFontSizeMultiplier={1.1}>9:41</Txt></View>
    {live && m ? <View style={styles.card}><View style={styles.cardTop}><View style={styles.grow}>{k.open && r ? <Txt role="meta" tone="soft" maxFontSizeMultiplier={1.4}>{`For ${r.about}`}</Txt> : null}<Txt role="sectionTitle" maxFontSizeMultiplier={1.4}>{k.open ? nameOf(m.id) : 'Your workout'}</Txt><Txt digits maxFontSizeMultiplier={1.4}>{resting ? `Rest, ${clock(left + 999)}` : `Set ${live.set + 1} of ${m.sets.length}${k.open ? `. ${saySet(live.draft, m.id, s.profile.units)}` : ''}`}</Txt></View>{k.open && !narrow && !roomy ? <Pic id={m.id} box={at.bandPicSmall} start plain /> : null}</View>
      {on ? <View style={styles.coach}>{coach.line && k.open ? <Txt maxFontSizeMultiplier={1.4}>{coach.line}</Txt> : null}<Txt testID="lock-sign" role="bodyStrong" tone={hears.is ? 'action' : 'soft'} maxFontSizeMultiplier={1.4}>{mic === 'hold' ? 'Unlock to talk' : hearsWords[hears.why]}</Txt></View> : null}
      <Pills><Pill testID="lock-next" label={resting ? 'End the rest' : 'Done'} on onPress={() => set(resting ? endRest : (f) => logSet(f, Date.now()))} />{on && mic === 'always' && hears.why !== 'refused' ? <Pill testID="lock-mute" icon={heard ? 'mic-off' : 'mic'} label={heard ? 'Mute' : 'Unmute'} onPress={() => coach.setMuted(heard)} /> : null}<Pill testID="lock-open" label="Open Form" onPress={() => go('workout')} /></Pills></View> : null}
    <Txt role="caption" style={styles.middle}>A sample of your locked phone.</Txt>
  </View>;
}

const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, note: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingVertical: space.s8 }, edge: { marginRight: -space.s12 }, under: { borderBottomWidth: at.line, borderBottomColor: c.stageDeep }, words: { paddingBottom: space.s16 },
  lock: { flex: 1, paddingHorizontal: gutter - space.s8, justifyContent: 'space-between', gap: space.s16 }, time: { alignItems: 'center' }, middle: { textAlign: 'center' as const }, card: { backgroundColor: c.panel, ...at.widget, padding: space.s16, gap: space.s12, ...lift.low }, cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, coach: { gap: space.s4 },
}));
