// One lesson: guess, try it with the person, say what you noticed, and only then hear why. What was noticed leads the explanation.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Glass } from '../../daylight/open/Mat';
import { StopLine } from '../base/parts';
import { notesOf, useLessons } from '../core/keep';
import { lessonOf, type Beat } from '../core/lessons';
import { BodyTags, Choices, PairStage, Sides, Stage, Thread, tagsFit, Under, useHigh, Word, Words, type Mode, type Told } from './parts';
import { k, sizes } from './tokens';
import { bySide, draftIn, ideasFor, paceOf, placesFor, reached, repsOf, sawIn, sayAgo, sayNoticed, sayShort, sayWhen, secondsOf, some, tryFor, turnsOf, useDraft, wordsFor, type Got } from './tries';

type At = 'guess' | 'ready' | 'going' | 'ask' | 'why' | 'end' | 'stopped';
const LEFT: Record<At, number> = { guess: 0, ready: 1, going: 1, ask: 1, why: 2, end: 0, stopped: 0 };

export function Lesson({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), { s, go } = useForm(), { kept, finish, close, leaveAt, next } = useLessons(), [, keepDraft] = useDraft(), { roomy, short } = useLook(), styles = useStyles();
  const check = p.from === 'check', saw = check ? sawIn(l) : null, chair = check && !!l.gentler, old = notesOf(kept, l.id), turns = turnsOf(l);
  const [draft] = useState(() => { const d = draftIn(s); return d?.id === l.id && kept.at?.id === l.id && !check && !p.guess && !p.again ? d : null; });
  const [guess, setGuess] = useState<string | undefined>(p.guess ?? draft?.guess), [got, setGot] = useState<Got>(saw ? { onRight: saw.onRight, onLeft: saw.onLeft } : draft ? { answer: draft.answer, onRight: draft.onRight, onLeft: draft.onLeft } : {});
  const [at, setAt] = useState<At>(check || some(draft) ? 'why' : p.guess || p.again || draft || kept.at?.id === l.id ? 'ready' : 'guess'), [turn, setTurn] = useState(0), [easy, setEasy] = useState(chair), [hold, setHold] = useState(false), [round, setRound] = useState(0);
  const [hurt, setHurt] = useState(false), [told, setTold] = useState<Told>({ left: null, done: 0, share: 0 }), [told2, setTold2] = useState(saw !== null), seen = check && !told2 ? null : saw;
  const side = turns[turn], own = l.noticed.sides ? (side === 'left' ? got.onLeft : got.onRight) : got.answer, beat = tryFor(l, side, easy, told.done), last = turn === turns.length - 1;

  // What they noticed, then the explanation around it.
  const two = !!l.noticed.sides && !!bySide(l, got), said = seen?.say ?? sayNoticed(l, got), ideas = ideasFor(l, got, chair && !!seen), only = roomy || short, alone = !!said && (two || only), [line, setLine] = useState(alone ? 0 : 1), [shown, setShown] = useState<string | null>(null), lines = ideas.slice(0, line), now = shown ?? lines.at(-1)?.key ?? 'said';
  const toWhy = (g: Got) => { setGot(g); setLine((l.noticed.sides && bySide(l, g)) || (only && some(g)) ? 0 : 1); setShown(null); setAt('why'); };
  const keepPlace = () => { if (at === 'end') return; const step = LEFT[at]; leaveAt(l.id, hurt ? 0 : step); keepDraft(hurt || !step ? null : { id: l.id, guess, ...(at === 'why' && !check ? got : {}) }); };
  const leave = () => { if (!check || at !== 'why') keepPlace(); close(); };
  const begin = (again = false) => { setRound((n) => n + 1); setHold(false); setTold({ left: null, done: 0, share: 0 }); setAt('going'); if (again) setGot({}); };
  const pick = (id: string) => setGot((g) => (l.noticed.sides ? (side === 'left' ? { ...g, onLeft: id } : { ...g, onRight: id }) : { answer: id }));
  const answered = () => { if (l.noticed.sides && !last) { setTurn(turn + 1); setAt('ready'); } else toWhy(got); };
  const over = () => { if (!l.noticed.sides && !last) { setTurn(turn + 1); setAt('ready'); } else setAt('ask'); };
  const hurts = () => { setHurt(true); setAt('stopped'); setGot({}); go('lesson-help', { lesson: l.id, hurt: '1' }); };
  const skip = () => { if (l.noticed.sides && !last && at !== 'guess') { setTurn(turn + 1); setAt('ready'); } else toWhy(got); };
  const retry = () => { setGot({}); setTurn(0); setTold2(false); setAt('ready'); };
  const done = () => { setAt('end'); if (hurt) { leaveAt(l.id, 0); return; } finish(l.id, some(got) ? { ...got, guess } : undefined); keepDraft(null); };
  const back = () => { if (at === 'end') { setLine(ideas.length); setAt('why'); } else if (at === 'why') { const least = alone ? 0 : 1; if (line > least) { setLine(line - 1); setShown(null); } else if (seen || hurt) leave(); else { setTurn(turns.length - 1); setAt('ask'); } } else if (at === 'ask' || at === 'going') setAt('ready'); else if (at === 'ready' && turn) { setTurn(0); setAt(l.noticed.sides ? 'ask' : 'ready'); } else if (at === 'ready' && !p.guess && !p.again) setAt('guess'); else leave(); };
  const ended = useRef(over); ended.current = over;
  const timeUp = at === 'going' && told.left === 0; useEffect(() => { if (!timeUp) return undefined; const t = setTimeout(() => ended.current(), k.goes); return () => clearTimeout(t); }, [timeUp]);

  const highs = { guess: useHigh(k.guess), ready: useHigh(k.ready), going: useHigh(k.going), ask: useHigh(k.ask), why: useHigh(k.why), end: useHigh(k.end), stopped: useHigh(k.why) }, h = short && at === 'going' ? highs.ready : highs[at];
  const waits: Mode = { is: 'holds', share: 0, side }, stopsFirst = l.stopFirst || only, part = paceOf(l).part ?? 'side', turnName = side ? (side === 'right' ? `Right ${part}` : `Left ${part}`) : null, onBody = placesFor(l, side), places = onBody && tagsFit(onBody.length, highs.ask) ? onBody : null;
  const quiet = <Words>{at === 'ready' || at === 'going' ? <Word testID="easier" tone="action" on={easy} icon={easy ? 'check' : undefined} label="Easier way" onPress={() => setEasy(!easy)} /> : null}<Word testID="hurt" label="It hurt" onPress={hurts} /><Word testID="skip" label="Skip this" onPress={skip} /></Words>;
  const common = { testID: 'lesson', onBack: back, onClose: at === 'end' ? undefined : leave, turnOf: `${at}${turn}` };

  if (at === 'guess') return <Under {...common} onBack={undefined} stage={<Stage h={h} beat={{ ...beat, marks: undefined }} mode={l.stopFirst ? waits : { is: 'plays', times: k.panelPlays }} />} foot={<Words><Word testID="skip" label="No guess, just try it" onPress={() => setAt('ready')} /></Words>}>
    <View style={styles.tight}><Txt role="bodyStrong" tone="action">{l.title}</Txt><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{l.guess.ask}</Txt></View>
    <Choices testID="guess" label={l.guess.ask} list={l.guess.answers.map((x) => ({ id: x, label: x }))} value={guess} onPick={(x) => { setGuess(x); setAt('ready'); }} /></Under>;

  if (at === 'ready' || at === 'going') {
    const going = at === 'going', mode: Mode = { is: 'tries', lesson: l, turn: side, easy, running: going && !hold && !s.nav.sheet && !s.nav.coach, round }, left = told.left, count = paceOf(l).count, reps = repsOf(l, easy), stop = <StopLine lesson={l} />, pause = going ? <Glass icon={hold ? 'play' : 'pause'} label={hold ? 'Keep going' : 'Pause'} testID="hold" onPress={() => setHold(!hold)} /> : null;
    const stage = <Stage h={h} beat={beat} mode={mode} tell={setTold} ringed={going}>{() => <View pointerEvents="box-none" style={styles.onStage}>{short ? null : pause}</View>}</Stage>;
    const earlier = p.again && !turn && old[0] ? sayShort(l, old[0]) : null;
    return <Under {...common} stage={stage} foot={<>{quiet}<Button testID={going ? 'next' : 'start'} label={going ? 'I’m done' : 'Start'} kind={going ? 'quiet' : 'main'} spoken={going ? undefined : `Start${turnName ? `, ${turnName.toLowerCase()}` : ''}, ${secondsOf(l)} seconds`} onPress={going ? over : () => begin()} /></>}>
      {stopsFirst && !going ? stop : null}
      {going ? <View style={styles.timeRow}><View style={styles.fill}><Txt role="sectionTitle" accessibilityRole="header">{turnName ?? 'Your turn'}</Txt><Txt tone="soft" digits accessibilityLiveRegion="polite">{left === null ? 'Get in place' : hold ? 'Paused' : count ? `${Math.min(reps, told.done + 1)} of ${reps}` : 'Nice and slow'}</Txt></View>{short ? pause : null}<View accessible accessibilityRole="timer" accessibilityLabel={left === null ? 'Starting soon' : `${left} seconds left`} style={styles.time}><Txt role="value" digits maxFontSizeMultiplier={1.5}>{left ?? secondsOf(l)}</Txt></View></View>
        : <View style={styles.tight}><Txt role="sectionTitle" accessibilityRole="header">{turnName ? (turn ? `Now your ${turnName.toLowerCase()}` : `${turnName} first`) : 'Try it'}</Txt>{earlier ? <Txt tone="soft">{`${sayAgo(old[0].date)}: ${earlier}`}</Txt> : null}{wordsFor(l, easy).map((x) => <Txt key={x}>{x}</Txt>)}</View>}
      <Txt><Txt role="bodyStrong">Notice: </Txt>{`${l.notice[0].toLowerCase()}${l.notice.slice(1)}`}</Txt>
      {stopsFirst && !going ? null : stop}</Under>;
  }

  if (at === 'ask') {
    const seenBeat: Beat = l.id === 'squat' ? { ...beat, marks: [{ kind: 'spot', at: 'heel', good: true }] } : l.noticed.sides ? { ...beat, marks: [{ kind: 'spot', at: 'knee', side: side ?? 'right', good: true }] } : places ? { ...beat, marks: undefined } : beat, asks = l.noticed.sides && side ? `${l.noticed.ask.replace('your knee', `your ${side} knee`)}` : l.noticed.ask;
    const stage = places ? <Stage h={h} beat={seenBeat} mode={{ is: 'holds', share: 0 }}>{(box) => <BodyTags beat={seenBeat} places={places} box={box} value={got.answer} onPick={pick} label={asks} />}</Stage> : <Stage h={h} beat={seenBeat} mode={{ is: 'holds', share: l.noticed.sides ? (own ? reached[own] ?? 0.5 : 0.15) : 0.9, side }} />;
    return <Under {...common} stage={stage} foot={<>{quiet}<Button testID="next" disabled={!own} label={l.noticed.sides && !last ? 'Now your left' : 'Next'} onPress={answered} /></>}>
      <Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{asks}</Txt>
      {places ? <Choices testID="answer" label={asks} list={l.noticed.answers.filter((a) => !places.some((x) => x.id === a.id))} value={own} onPick={pick} /> : <Choices testID="answer" label={asks} list={l.noticed.answers} value={own} onPick={pick} />}</Under>;
  }

  if (at === 'stopped') return <Under {...common} onBack={undefined} stage={<Stage h={h} beat={{ ...beat, marks: undefined }} mode={{ is: 'holds', share: 0, side }} />} foot={<><Words><Word testID="read-on" label="Just read about it" onPress={() => toWhy({})} /></Words><Button testID="lesson-done" label="Close for today" onPress={leave} /></>}>
    <Txt role="exerciseTitle" accessibilityRole="header">That’s enough for today</Txt><Txt>You can read about it without trying it, or come back another day.</Txt><StopLine lesson={l} /></Under>;

  if (at === 'why') {
    const idea = ideas.find((x) => x.key === now), ends = line >= ideas.length, seenSaid = now === 'said', stage = seenSaid && two ? <PairStage h={h} lesson={l} got={got} /> : <Stage h={h} beat={idea?.beat ?? beat} mode={{ is: 'plays' }} />;
    return <Under {...common} stage={stage} foot={<>{chair && seen && line <= 1 ? <Words><Word testID="try-chair" tone="action" label="Try it from a chair" onPress={retry} /></Words> : null}<Button testID={ends ? 'finish' : 'next'} label={ends ? 'The one thing to keep' : line === 0 ? 'See why' : 'Go on'} onPress={ends ? done : () => { setLine(line + 1); setShown(null); }} /></>}>
      {seenSaid && two ? <Sides lesson={l} got={got} /> : null}<Thread said={said} lines={lines} on={now} onShow={(x) => setShown(x)} only={only} /></Under>;
  }

  const before = old.filter((n) => n.date !== old[0]?.date || !some(got))[0], what = seen ? seen.say.replace(/^You saw (that )?/, '') : sayShort(l, got), facts = [...(guess ? [{ of: 'You guessed', say: guess }] : []), ...(what ? [{ of: seen ? 'You saw' : 'You noticed', say: `${what[0].toUpperCase()}${what.slice(1)}` }] : []), ...(some(got) && before ? [{ of: sayAgo(before.date), say: sayShort(l, before) ?? '' }] : [])];
  return <Under {...common} stage={<Stage h={h} beat={{ ...l.main, marks: undefined, warm: false }} mode={{ is: 'plays', times: 1 }} />} foot={<><Words><Word testID="again" label={chair && seen ? 'Try it from a chair' : seen || hurt || !some(got) ? 'Try it now' : 'Do it once more'} onPress={() => { setHurt(false); retry(); }} /></Words><Button testID="lesson-done" label="Done" onPress={close} /></>}>
    <Arrive><Txt role={short || roomy ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">{l.remember}</Txt></Arrive>
    {facts.length ? <View>{facts.map((f, i) => <View key={f.of} accessible accessibilityLabel={`${f.of}. ${f.say}`} style={[styles.fact, !!i && styles.factLine]}><Txt tone="soft" style={roomy ? undefined : styles.of}>{f.of}</Txt><Txt role="bodyStrong" style={roomy ? undefined : styles.fill}>{f.say}</Txt></View>)}</View> : null}
    <View style={styles.tight}>{some(got) ? <Txt>Try it again in a few weeks and see what you notice then.</Txt> : null}{next ? <Txt tone="soft">{`${sayWhen(kept)}: ${next.lesson.title}.`}</Txt> : <Txt tone="soft">That was the last new one. They all stay in Learn.</Txt>}{kept.often ? null : <Word testID="panel-often" tone="action" label="Choose how often" onPress={() => go('lesson-often')} />}</View></Under>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  tight: { gap: space.s4, alignItems: 'flex-start' }, fill: { flex: 1, minWidth: 0 }, onStage: { position: 'absolute', left: space.s12, right: space.s12, bottom: k.curve + space.s8, flexDirection: 'row', justifyContent: 'flex-end' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, time: { ...sizes.time, alignItems: 'flex-end' }, fact: { flexDirection: roomy ? 'column' : 'row', gap: roomy ? 0 : space.s12, paddingVertical: space.s8 }, factLine: { borderTopWidth: size.line, borderTopColor: c.line }, of: sizes.label,
}));
