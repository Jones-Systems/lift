// What someone wants to be able to do: choosing it, counting it, saying how it is in real life, and the day they can do it.
// A check-in ends with what went into it and one change to the plan, so the count always leads somewhere.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Composer, Talking } from '../../whole/areas/people/Composer';
import { addFelt, feltOf, useLearn, worrying } from '../../whole/areas/learn/data';
import { useCamera } from '../../whole/areas/learn/Clip';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { addMove, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Button, Field, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { clock } from '../shared/useTraining';
import { hearWants } from './begin';
import { Climb, ClimbDates, Inside, Line, MoveLine, Pill, Pills, Slider, useTone } from './parts';
import { Band, Mark, OneOf, Pile } from './Pile';
import { at, gutter } from './tokens';
import { addCheck, allReasons, asksOn, checkFor, countsFor, everyFor, feels, feelName, fixFor, keep, keptBy, kinds, leadOf, line, mainFor, MOST, reach, reasonById, since, weekStart, type CheckId, type Checked, type Feel, type Pick, type Reason } from './why';

/* ---------------- choosing ---------------- */

const named = (x: Pick) => x.title ?? kinds[x.kind].title;
/** What the plan already holds for a reason, and one movement that would fit when it holds nothing. */
function gives(f: Facts, r: Reason): { says: string } | { add: string; to: string; workout: string } | null {
  const days = f.workouts.filter((w) => !w.done && w.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date)).flatMap((w) => w.moves.filter((m) => mainFor(f, m.id)?.id === r.id).map((m) => ({ w, m })));
  if (days.length) return { says: `In your plan: ${nameOf(days[0].m.id).toLowerCase()}${days[0].w.date === TODAY ? ' today' : ` on ${longDay(days[0].w.date)}`}${days.length > 1 ? `, and ${days.length - 1} more` : ''}.` };
  const x = fixFor(f, r, weekStart()) ?? fixFor(f, r, addDays(weekStart(), 7)); return x ? { add: x.id, to: x.workout.date === TODAY ? 'today' : longDay(x.workout.date), workout: x.workout.id } : null;
}
/** Any number of things. The first three lead the plan, and each says what it changes there before anything is kept. */
export function Reasons({ p = {} }: { p?: Params }) {
  const { s, change, back } = useForm(), styles = useStyles(), now = keptBy(s).picks, done = keptBy(s).reached ?? [], [picks, setPicks] = useState<Pick[]>(now), [own, setOwn] = useState(''), [like, setLike] = useState<string | null>(null), [talking, setTalking] = useState(p.own === '1'), [skip, setSkip] = useState<string[]>([]);
  const as = keep(s, { picks }), list = allReasons(as), has = (kind: string) => picks.some((x) => x.kind === kind && !x.title), same = JSON.stringify(picks) === JSON.stringify(now), heard = own.trim().length > 2 ? hearWants(own)[0] : null, kind = like ?? heard?.kind ?? 'stairs';
  const plans = list.slice(0, MOST).map((r) => ({ r, x: gives(as, r) })), adds = plans.flatMap(({ r, x }) => (x && 'add' in x && !skip.includes(r.id) && !now.some((y) => y.id === r.id) ? [x] : []));
  const addOwn = () => { const title = own.trim()[0].toUpperCase() + own.trim().slice(1); setPicks([...picks, { id: `own-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, kind, title }]); setOwn(''); setLike(null); };
  const first = (i: number) => setPicks([picks[i], ...picks.filter((_, n) => n !== i)]);
  const save = () => { back(); change(picks.length ? `Your reasons are changed.${adds.length ? ` ${adds.map((x) => `${nameOf(x.add)} is in ${x.to}`).join(', ')}.` : ''}` : 'No reasons for now.', (f) => adds.reduce((y, x) => addMove(y, x.workout, x.add), keep(f, { picks }))); };
  return <Pile testID="reasons" title="What would you like to be able to do?" intro="As many as you like. The first three lead your plan. It’s what you work toward, not a promise." foot={same ? undefined : <Button testID="reasons-save" label={picks.length ? 'Keep these' : 'Go on without any'} onPress={save} />}>
    {list.map((r, i) => { const x = plans.find((y) => y.r.id === r.id)?.x, fresh = !now.some((y) => y.id === r.id); return <Band key={r.id} tone={r.tone} title={r.title} move={leadOf(s, r)} live={!i} big={i < MOST} testID={`yours-${r.id}`} sub={i >= MOST ? 'Waits behind your first three.' : x && 'says' in x ? x.says : r.own ? `Uses movements like “${kinds[r.kind].title}”.` : null}>
      {fresh && x && 'add' in x ? <Mark role="checkbox" testID={`add-${r.id}`} title={`Add ${nameOf(x.add).toLowerCase()} ${x.to === 'today' ? 'today' : `on ${x.to}`}`} sub="Nothing in your plan is for this yet" on={!skip.includes(r.id)} last onPress={() => setSkip(skip.includes(r.id) ? skip.filter((y) => y !== r.id) : [...skip, r.id])} /> : null}
      <Pills>{i ? <Pill ground testID={`first-${r.id}`} icon="arrow-up" label={i >= MOST ? 'Lead with it' : 'Put first'} spoken={`Put ${r.title} first`} onPress={() => first(i)} /> : null}<Pill ground testID={`out-${r.id}`} label="Take out" spoken={`Take out ${r.title}`} onPress={() => setPicks(picks.filter((y) => y.id !== r.id))} /></Pills></Band>; })}
    <Band title={list.length ? 'Something else?' : 'In your own words'}>
      {talking ? <Talking testID="own" sample="I want to dance at my daughter’s wedding" sendLabel="Use this" onSend={(x) => { setOwn(x.replace(/^i (want|would like) to (be able to )?/i, '')); setTalking(false); }} onClose={() => setTalking(false)} /> : <><Field hideLabel label="Something you want to be able to do" placeholder="Dance at my daughter’s wedding" value={own} onChangeText={(x) => { setOwn(x); setLike(null); }} testID="own-words" />
        {own.trim().length > 2 ? <><Txt>What is it most like? Form picks movements by that.</Txt><Pills>{([['stairs', 'Climbing'], ['carry', 'Carrying'], ['floor', 'Getting down and up'], ['tennis', 'Moving quickly'], ['steady', 'Balance'], ['reach', 'Reaching and lifting']] as const).map(([k, label]) => <Pill key={k} role="radio" testID={`like-${k}`} label={label} on={kind === k} onPress={() => setLike(k)} />)}</Pills><Button kind="quiet" icon="plus" testID="own-add" label="Add this" onPress={addOwn} /></> : <Pills><Pill testID="own-say" icon="mic" label="Say it instead" onPress={() => setTalking(true)} /></Pills>}</>}</Band>
    {done.length ? <Band tone="leaf" title="Things you can do now"><View>{done.map((x, i) => <Line key={x.id} testID={`reached-${x.id}`} title={named(x)} sub={`Since ${shortDate(x.date)}`} last={i === done.length - 1} right={picks.some((y) => y.id === x.id) ? <Icon name="check" tone="action" /> : <Pill ground testID={`again-${x.id}`} label="Keep working on it" spoken={`Keep working on ${named(x)}`} onPress={() => setPicks([...picks, { id: x.id, kind: x.kind, ...(x.title && { title: x.title }) }])} />} />)}</View></Band> : null}
    <Band tone="paper" title={picks.length ? 'What others choose' : 'Things people choose'}><View>{Object.keys(kinds).filter((k) => !has(k)).map((k, i, rest) => { const r = { id: k, kind: k } as Reason; return <Line key={k} testID={`pick-${k}`} title={kinds[k].title} left={<Pic id={leadOf(s, r)} box={at.dockRound} plain />} last={i === rest.length - 1} right={<Icon name="plus" tone="action" />} plain onPress={() => setPicks([...picks, { id: k, kind: k }])} />; })}</View></Band>
  </Pile>;
}

/* ---------------- how it feels ---------------- */

type Said = { feel?: Feel; words: string; clip?: number };
/** Easier, the same or harder, with a note and a clip only for those who want them. */
function Feeling({ value, onChange, was, onFilm, testID }: { value: Said; onChange: (next: Said) => void; was: boolean; onFilm: () => void; testID: string }) {
  const { go } = useForm(), [noting, setNoting] = useState(!!value.words || !was), [talking, setTalking] = useState(false);
  return <>{was ? <OneOf label="Next to last time" testID="feel" quiet value={value.feel ?? null} options={feels} onChange={(feel) => onChange({ ...value, feel })} /> : null}
    {noting ? talking ? <Talking testID={testID} sample={value.feel === 'harder' ? 'I slept badly and felt stiff' : 'I didn’t need the rail this time'} sendLabel="Use this" onSend={(words) => { onChange({ ...value, words }); setTalking(false); }} onClose={() => setTalking(false)} /> : <Composer testID={testID} label="In your own words" placeholder="In your own words" value={value.words} onChange={(words) => onChange({ ...value, words })} onSend={(words) => onChange({ ...value, words })} onTalk={() => setTalking(true)} /> : null}
    {worrying(value.words) ? <><Txt>Pain or a sudden change is worth a closer look. Form can’t tell what is behind it.</Txt><Pills><Pill testID="feel-help" label="When to get help" onPress={() => go('get-help')} /><Pill testID="feel-sore" label="Show where it’s sore" onPress={() => go('sore')} /></Pills></> : null}
    <Pills>{noting ? null : <Pill testID="feel-note" icon="square-pen" label="Add a note" onPress={() => setNoting(true)} />}{value.clip ? <Pill testID="clip-drop" icon="x" label={`Clip, ${value.clip} sec`} spoken={`Clip, ${value.clip} seconds. Delete it`} onPress={() => onChange({ ...value, clip: undefined })} /> : <Pill testID="feel-clip" icon="camera" label="Add a clip" onPress={onFilm} />}</Pills></>;
}

/* ---------------- the check-in ---------------- */

type Step = 'how' | 'go' | 'say' | 'life' | 'film' | 'done';
const grown = (x: string) => x[0].toUpperCase() + x.slice(1);
/** Something to count, how it is in real life, and what it changes. About a minute, and easy to leave at any step. */
export function CheckIn({ p }: { p: Params }) {
  const { s, set, back, change, go } = useForm(), r = reasonById(s, p.reason ?? p.id) ?? allReasons(s)[0], [step, setStep] = useState<Step>((p.step as Step) ?? 'how'), [was] = useState(() => (r ? line(s, r).filter((x) => x.date !== TODAY).at(-1) : undefined)), check = r ? checkFor(s, r) : null, [n, setN] = useState<number>(was?.n ?? check?.start ?? 10), [said, setSaid] = useState<Said>({ words: '' }), [ends, setEnds] = useState(0), [now, setNow] = useState(0), [other, setOther] = useState(false), { narrow, roomy } = useLook();
  useEffect(() => { if (step !== 'go') return undefined; const timer = setInterval(() => { setNow(Date.now()); if (Date.now() >= ends) setStep('say'); }, 200); return () => clearInterval(timer); }, [step, ends]);
  if (!r || !check) return <Stand testID="check-in" onLeave={back}><Txt role="exerciseTitle">Nothing to check in on yet</Txt><Txt>Choose something you want to be able to do first.</Txt></Stand>;
  const leave = () => { back(); if (p.then) go('ready', { id: p.then }); }, later = () => { change('No check-in today. Form asks another day.', (f) => keep(f, { later: TODAY })); leave(); }, left = ends - now, soon = !!check.secs && left > check.secs * 1000, counts = countsFor(s, r), lead = leadOf(s, r), name = narrow || roomy ? 'Check-in' : `A check-in for ${r.about}`;
  const begin = () => { if (!check.secs) { setStep('say'); return; } const from = Date.now(); setNow(from); setEnds(from + check.secs * 1000 + 3000); setStep('go'); };
  const pick = (id: CheckId) => { set((f) => keep(f, { counts: { ...keptBy(f).counts, [r.id]: id } })); const last = keptBy(s).checked.filter((x) => x.reason === r.id && x.check === id).at(-1); setN(last?.n ?? countsFor(s, r).find((x) => x.id === id)?.start ?? 10); setOther(false); };
  if (step === 'film') return <Recorder move={lead} onBack={() => setStep('life')} onKeep={(clip) => { setSaid({ ...said, clip }); setStep('life'); }} />;
  if (step === 'how') return <Stand testID="check-in" name={name} tone={r} move={check.move} onLeave={later} foot={<Button testID="check-begin" label={check.secs ? (roomy ? 'Start' : `Start ${check.secs} seconds`) : 'I have my number'} onPress={begin} />}>
    <Title>{check.name}</Title><Dots of={check.how} /><Txt role="meta" tone="soft">{`About ${check.secs === 30 ? 'a minute' : 'two minutes'}. Stop if anything hurts or you feel dizzy.`}</Txt>
    {counts.length > 1 ? other ? <View>{counts.map((x, i) => <Mark key={x.id} testID={`count-${x.id}`} title={x.name} on={x.id === check.id} last={i === counts.length - 1} onPress={() => pick(x.id)} />)}</View> : <Pills><Pill testID="count-other" label="Count something else" onPress={() => setOther(true)} /></Pills> : null}</Stand>;
  if (step === 'go') return <Stand testID="check-in" name={name} tone={r} move={check.move} onLeave={later} foot={<Button kind="quiet" testID="check-stop" label="Stop here" onPress={() => setStep('say')} />}><Title>{check.name}</Title><Txt role="stat" digits testID="check-clock">{soon ? 'Ready' : clock(left + 999)}</Txt><Txt tone="soft">Count as you go. Stop any time.</Txt></Stand>;
  if (step === 'say') return <Stand testID="check-in" name={name} tone={r} move={check.move} onLeave={later} foot={<Button testID="check-save" label="Next" onPress={() => setStep('life')} />}><Title>{`How many ${check.unit}?`}</Title><Slider testID="count" label={check.name} unit={check.unit} value={n} step={check.id === 'bags' ? 5 : 1} least={0} most={check.most} onChange={setN} />
    <Txt>{was ? `${grown(check.say(was.n))} on ${shortDate(was.date)}. ${n > was.n ? 'More this time.' : n === was.n ? 'The same this time.' : 'Fewer this time. Sleep, a busy week or a sore spot can all do that.'}` : 'This is your first one. The next one has something to stand beside.'}</Txt></Stand>;
  const save = () => { set((f) => addCheck(f, r, n, { feel: said.feel, words: said.words.trim() || undefined, clip: said.clip })); setStep('done'); };
  if (step === 'life') return <Stand testID="check-in" name={name} tone={r} move={lead} onLeave={later} foot={<Button testID="life-save" label={was && !said.feel && !said.words.trim() ? 'Skip this' : 'Keep it'} onPress={save} />}><Title>{was ? `And in real life? How is this next to ${shortDate(was.date)}?` : 'And in real life, how is this now?'}</Title><Txt>{`${r.title}.`}</Txt>{was?.words ? <Txt tone="soft">{`You said then: “${was.words}”`}</Txt> : null}
    <Feeling testID="life" was={!!was} value={said} onChange={setSaid} onFilm={() => setStep('film')} /></Stand>;
  return <Told r={r} n={n} was={was} said={said} onLeave={leave} />;
}
/** The number, what went into it, one change to the plan if they want it, and when to ask again. */
function Told({ r, n, was, said, onLeave }: { r: Reason; n: number; was?: Checked; said: Said; onLeave: () => void }) {
  const { s, change } = useForm(), points = line(s, r), into = since(s, r, was?.date ?? null), check = checkFor(s, r), [more, setMore] = useState<string | null>(null), x = more ? null : fixFor(s, r, weekStart()) ?? fixFor(s, r, addDays(weekStart(), 7)), on = asksOn(s, r), every = everyFor(s, r), by = was ? n - was.n : 0, sooner = points[0];
  return <Pile testID="check-in" bare title={`${grown(check.say(n))}.`} intro={!was ? 'Your first one. Form keeps it for next time.' : by > 0 ? `${by} more than on ${shortDate(was.date)}.${sooner && sooner.date !== was.date ? ` It was ${sooner.n} in the beginning.` : ''}` : by === 0 ? `The same as on ${shortDate(was.date)}.` : `${-by} fewer than on ${shortDate(was.date)}. Some days are like that. Your plan stays as it is.`} foot={<Button testID="check-done" label="Done" onPress={onLeave} />}>
    <Band tone={r.tone} title={r.title} sub={[said.feel && feelName(said.feel), said.words.trim() && `“${said.words.trim()}”`].filter(Boolean).join('. ') || null} move={leadOf(s, r)} live>{points.length > 1 ? <View><Climb points={points} tone={r} /><ClimbDates points={points} /></View> : null}
      {said.feel === 'easier' || by > 0 ? <Pills><Pill ground testID="can-do" icon="check" label="I can do this now" onPress={() => { onLeave(); change('It’s yours. Your check-ins are kept.', (f) => reach(f, r)); }} /></Pills> : null}</Band>
    {into.length ? <Band tone="paper" title={was ? 'What went into it' : 'What you’ve done for it'}><View>{into.slice(0, 3).map((m, i, all) => <MoveLine bare key={m.id} id={m.id} sub={plural(m.days, 'day')} last={i === all.length - 1} />)}</View></Band> : null}
    {more ? <Band tone="leaf" title={more} sub="You can take it out any time." /> : x && said.feel !== 'harder' ? <Band tone="leaf" title="A little more of it?" sub={`${nameOf(x.id)} on ${x.workout.date === TODAY ? 'today’s workout' : longDay(x.workout.date)}. Or leave your plan as it is.`} move={x.id}><Pills><Pill ground testID="more-of-it" icon="plus" label="Add it" onPress={() => { const words = `${nameOf(x.id)} is in ${x.workout.date === TODAY ? 'today' : longDay(x.workout.date)}.`; setMore(words); change(words, (f) => addMove(f, x.workout.id, x.id)); }} /></Pills></Band> : null}
    <Band title="When should Form ask again?" sub={on ? `Around ${longDay(on)}, ${shortDate(on)}.` : 'Not until you open it yourself.'}><Again r={r} every={every} /></Band>
  </Pile>;
}
const OFTEN = [{ id: '14' as const, label: '2 weeks' }, { id: '21' as const, label: '3 weeks' }, { id: '42' as const, label: '6 weeks' }, { id: '0' as const, label: 'Don’t ask' }];
function Again({ r, every }: { r: Reason; every: number }) { const { set } = useForm(); return <OneOf quiet label="When to ask again" testID="every" options={OFTEN} value={`${every}` as (typeof OFTEN)[number]['id']} onChange={(id) => set((f) => keep(f, { every: { ...keptBy(f).every, [r.id]: Number(id) }, wait: { ...keptBy(f).wait, [r.id]: '' } }))} />; }
/** When the next check-in comes round. */
export function CheckInLater({ p }: { p: Params }) {
  const { s, set, back } = useForm(), r = reasonById(s, p.id) ?? allReasons(s)[0]; if (!r) return <Inside><Txt>Choose something you want to be able to do first.</Txt></Inside>;
  const on = asksOn(s, r), days = [1, 7, 14].map((n) => addDays(TODAY, n));
  return <Inside testID="check-in-later"><Txt>{on ? `${r.title}. Form asks ${on <= TODAY ? 'before your next workout' : `around ${longDay(on)}, ${shortDate(on)}`}.` : `${r.title}. Form doesn’t ask about this one.`}</Txt>
    <View>{days.map((d, i) => <Mark key={d} testID={`wait-${i}`} title={i ? `${longDay(d)}, ${shortDate(d)}` : 'Tomorrow'} on={on === d} onPress={() => { set((f) => keep(f, { every: { ...keptBy(f).every, [r.id]: everyFor(f, r) || 21 }, wait: { ...keptBy(f).wait, [r.id]: d } })); back(); }} last={i === 2} />)}</View>
    <View style={useStyles().group}><Txt role="bodyStrong">After that, every</Txt><Again r={r} every={everyFor(s, r)} /></View></Inside>;
}

/* ---------------- how a movement felt, and clips ---------------- */

/** After doing a movement: how it felt this time, kept beside that day’s sets. */
export function FeltPage({ p }: { p: Params }) {
  const { s, back, say } = useForm(), [kept, keepFelt] = useLearn(), id = p.id, day = s.live?.moves.some((m) => m.id === id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((m) => m.id === id))?.date ?? TODAY, was = feltOf(kept, id).find((x) => x.date !== day), [said, setSaid] = useState<Said>({ words: '' }), [film, setFilm] = useState(false), r = mainFor(s, id);
  if (film) return <Recorder move={id} onBack={() => setFilm(false)} onKeep={(clip) => { setSaid({ ...said, clip }); setFilm(false); }} />;
  const save = () => { const add = addFelt(kept, id, said), [now, ...rest] = add.felt!; keepFelt({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === id && x.date === day))] }); back(); say('Kept beside your sets.'); };
  return <Stand testID="felt" name={nameOf(id)} tone={r} move={id} onLeave={back} foot={<Button testID="felt-save" label="Keep it" disabled={!said.feel && !said.words.trim() && !said.clip} onPress={save} />}><Title>{was ? `How did it feel, next to ${shortDate(was.date)}?` : 'How did it feel?'}</Title><Txt tone="soft">{was?.words ? `You said then: “${was.words}”` : `${sayDay(day)}.`}</Txt><Feeling testID="felt" was={!!was} value={said} onChange={setSaid} onFilm={() => setFilm(true)} /></Stand>;
}
/** One short clip. Nothing runs until Record is tapped, and nothing is really recorded in this preview. */
function Recorder({ move, onBack, onKeep }: { move: string; onBack: () => void; onKeep: (secs: number) => void }) {
  const styles = useStyles(), [can, allow] = useCamera(), [now, setNow] = useState<'ready' | 'on' | 'kept'>('ready'), [secs, setSecs] = useState(0);
  useEffect(() => { if (now !== 'on') return undefined; const timer = setInterval(() => setSecs((x) => x + 1), 1000); return () => clearInterval(timer); }, [now]);
  useEffect(() => { if (now === 'on' && secs >= 20) setNow('kept'); }, [now, secs]);
  return <Stand testID="clip-step" name={now === 'on' ? `Recording, ${secs} sec` : 'A short clip'} move={move} out="Back" onLeave={onBack} frame={can} foot={!can ? <Button testID="camera-allow" icon="camera" label="Turn on the camera" onPress={allow} /> : now === 'ready' ? <Button testID="clip-start" label="Record" onPress={() => { setSecs(0); setNow('on'); }} /> : now === 'on' ? <Button testID="clip-stop" label="Stop" onPress={() => setNow('kept')} /> : <View style={styles.group}><Button testID="clip-keep" label="Keep it" onPress={() => onKeep(Math.max(1, secs))} /><Button kind="quiet" label="Record again" onPress={() => { setSecs(0); setNow('ready'); }} /></View>}>
    <Title>{now === 'kept' ? `Got it, ${Math.max(1, secs)} seconds` : now === 'on' ? 'A few slow ones are plenty' : 'See it for yourself later'}</Title><Txt>{now === 'kept' ? 'Keep it to look back on, or record again.' : 'It stays on this phone and only you can see it. Delete it any time.'}</Txt>{can ? <Txt role="meta" tone="soft">A sample camera view. Nothing is really recorded.</Txt> : null}</Stand>;
}
type Shown = { id: string; move: string; name: string; date: string; secs: number; words?: string; feel?: Feel; drop: (f: Facts) => Facts };
/** Every clip of the same thing, the newest first, so two can be looked at one after the other. */
function useClips(id: string): Shown[] {
  const { s } = useForm(), [kept] = useLearn(), r = reasonById(s, id);
  if (r) return line(s, r).filter((x) => x.clip).reverse().map((x) => ({ id: x.date, move: leadOf(s, r), name: r.title, date: x.date, secs: x.clip!, words: x.words, feel: x.feel, drop: (f) => keep(f, { checked: keptBy(f).checked.map((y) => (y.reason === r.id && y.date === x.date ? { ...y, clip: undefined } : y)) }) }));
  const of = kept.felt.find((x) => x.id === id)?.of ?? id; return feltOf(kept, of).filter((x) => x.clip).map((x) => ({ id: x.id, move: of, name: nameOf(of), date: x.date, secs: x.clip!, words: x.words, feel: x.feel, drop: (f) => ({ ...f, areas: { ...f.areas, learn: { ...kept, felt: kept.felt.map((y) => (y.id === x.id ? { ...y, clip: undefined } : y)) } } }) }));
}
export function ClipSheet({ p }: { p: Params }) {
  const { back, change } = useForm(), styles = useStyles(), { short } = useLook(), list = useClips(p.id), [on, setOn] = useState(p.date ?? ''), x = list.find((y) => y.id === on) ?? list[0]; if (!x) return <Inside><Txt>This clip is deleted.</Txt></Inside>;
  return <Inside testID="clip-sheet">{list.length > 1 ? <OneOf quiet label="Which day" testID="clip-day" value={x.id} options={list.map((y) => ({ id: y.id, label: shortDate(y.date) }))} onChange={setOn} /> : null}
    <View style={[styles.view, short ? at.stageShort : at.stage]}><Person key={x.id} id={x.move} /></View>
    <View><Txt role="button">{x.name}</Txt><Txt tone="soft">{`${[sayDay(x.date), `${x.secs} seconds`, x.feel && feelName(x.feel).toLowerCase()].filter(Boolean).join(', ')}.${x.words ? ` “${x.words}”` : ''}`}</Txt></View>
    <Txt role="meta" tone="soft">Only on this phone. A sample picture stands in for the video.</Txt><Button kind="stop" icon="trash-2" testID="clip-delete" label="Delete this clip" onPress={() => { if (list.length < 2) back(); change('Clip deleted.', x.drop); }} /></Inside>;
}
/** Someone’s own check-ins, newest first: the number, their words, and the clip when there is one. */
export function CheckIns({ r }: { r: Reason }) {
  const { s, go, change } = useForm(), styles = useStyles(), [all, setAll] = useState(false), list = [...line(s, r)].reverse(), check = checkFor(s, r), shown = all ? list : list.slice(0, 2); if (!list.length) return null;
  return <View>{shown.map((x, i) => <View key={x.date} style={[styles.past, i < shown.length - 1 && styles.under]}><View style={styles.grow}><Txt role="bodyStrong" digits>{`${shortDate(x.date)}: ${check.say(x.n)}`}</Txt>{x.feel || x.words ? <Txt role="meta">{[x.feel && feelName(x.feel), x.words && `“${x.words}”`].filter(Boolean).join('. ')}</Txt> : null}</View>
      {x.clip ? <Pill testID={`clip-${x.date}`} icon="play" label="Clip" spoken={`Your clip from ${shortDate(x.date)}`} onPress={() => go('clip', { id: r.id, date: x.date })} /> : null}{all ? <Pill testID={`drop-${x.date}`} icon="trash-2" label="" spoken={`Delete the check-in from ${shortDate(x.date)}`} onPress={() => change('Check-in deleted.', (f) => keep(f, { checked: keptBy(f).checked.filter((y) => !(y.reason === r.id && y.check === x.check && y.date === x.date)) }))} /> : null}</View>)}
    {list.length > 2 ? <Tap testID="checks-all" label={all ? 'Show fewer check-ins' : `All ${list.length} check-ins`} onPress={() => setAll(!all)} style={styles.more}><Txt role="bodyStrong" tone="action">{all ? 'Show fewer' : `All ${list.length} check-ins`}</Txt></Tap> : null}</View>;
}

/* ---------------- a page that stands by itself ---------------- */

const Title = ({ children }: { children: string }) => { const { short, roomy } = useLook(); return <Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{children}</Txt>; };
const Dots = ({ of }: { of: readonly string[] }) => { const styles = useStyles(); return <View style={styles.hows}>{of.map((x) => <View key={x} style={styles.how}><View style={styles.dot} /><Txt style={styles.grow}>{x}</Txt></View>)}</View>; };
/** A tone, a large person, and one question on a white sheet under them. */
export function Stand({ testID, name = '', tone, move, out = 'Not now', onLeave, foot, frame, children }: { testID: string; name?: string; tone?: Reason | null; move?: string; out?: string; onLeave: () => void; foot?: ReactNode; /** What the camera needs to see. */ frame?: boolean; children: ReactNode }) {
  const styles = useStyles(), spot = useSpot(), { roomy, short, c } = useLook(), ground = useTone(tone ?? ({ tone: 'aqua', deep: 'aqua' } as Reason));
  return <View testID={testID} style={[styles.page, { backgroundColor: ground, paddingTop: spot.top }]}>
    <View style={styles.bar}><Txt role="bodyStrong" style={styles.grow} numberOfLines={1}>{roomy ? '' : name}</Txt><Pill ground label={out} testID="back" onPress={onLeave} /></View>
    {move && !roomy ? <View style={[short ? at.standShort : at.stand]}><Person id={move} />{frame ? <View pointerEvents="none" style={[styles.frame, { borderColor: c.action }]} /> : null}</View> : null}
    <View style={[styles.panel, { paddingBottom: spot.bottom + space.s8 }]}><ScrollView testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>{children}</ScrollView>{foot}</View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, group: { gap: space.s8 }, page: { flex: 1 }, bar: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter }, panel: { flex: 1, marginTop: space.s8, backgroundColor: c.panel, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: space.s24 }, body: { gap: space.s16, paddingBottom: space.s16 },
  hows: { gap: space.s12 }, how: { flexDirection: 'row', gap: space.s12 }, dot: { ...at.dot, backgroundColor: c.action, marginTop: space.s8 }, frame: { position: 'absolute', ...at.camera, left: gutter, right: gutter }, view: { borderRadius: at.sheetRound, overflow: 'hidden', backgroundColor: c.stage },
  past: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target, ...at.rowPad }, under: { borderBottomWidth: at.line, borderBottomColor: c.line }, more: { minHeight: size.target, justifyContent: 'center', alignSelf: 'flex-start' },
}));
