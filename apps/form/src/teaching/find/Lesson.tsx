// One lesson: guess, try it with the person, say what you noticed, and only then hear why. What was noticed leads the explanation.
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Glass } from '../../daylight/open/Mat';
import { rich } from '../../daylight/shared/tokens';
import { MuscleKey, StopLine } from '../base/parts';
import { notesOf, useLessons } from '../core/keep';
import { lessonOf, type Beat } from '../core/lessons';
import { Along, BodyTags, Both, Choices, Figure, Fill, Page, Word, Words, type Mode, type Told } from './parts';
import { k, sizes } from './tokens';
import { bySide, closeTo, draftIn, ideasFor, paceOf, placesFor, reached, repsOf, sawIn, sayAgo, sayNoticed, sayShort, sayWhen, secondsOf, some, tryFor, turnsOf, useDraft, wordsFor, type Got } from './tries';

type At = 'guess' | 'ready' | 'going' | 'ask' | 'why' | 'end' | 'stopped';
const LEFT: Record<At, number> = { guess: 0, ready: 1, going: 1, ask: 1, why: 2, end: 0, stopped: 0 };

export function Lesson({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), { s, go } = useForm(), { kept, finish, close, leaveAt, next } = useLessons(), [, keepDraft] = useDraft(), { roomy, short, width } = useLook(), { height } = useWindowDimensions(), styles = useStyles();
  const check = p.from === 'check', saw = check ? sawIn(l, p.saw) : null, chair = check && !!l.gentler, old = notesOf(kept, l.id), turns = turnsOf(l);
  const [draft] = useState(() => { const d = draftIn(s); return d?.id === l.id && kept.at?.id === l.id && !check && !p.guess && !p.again ? d : null; });
  const [guess, setGuess] = useState<string | undefined>(p.guess ?? draft?.guess), [got, setGot] = useState<Got>(saw ? { onRight: saw.onRight, onLeft: saw.onLeft } : draft ? { answer: draft.answer, onRight: draft.onRight, onLeft: draft.onLeft } : {});
  const [at, setAt] = useState<At>(check || some(draft) ? 'why' : p.guess || p.again || draft || kept.at?.id === l.id ? 'ready' : 'guess'), [turn, setTurn] = useState(0), [easy, setEasy] = useState(chair), [hold, setHold] = useState(false), [round, setRound] = useState(0);
  const [hurt, setHurt] = useState(false), [told, setTold] = useState<Told>({ left: null, done: 0, share: 0 }), [told2, setTold2] = useState(saw !== null), [stops, setStops] = useState(false), seen = check && !told2 ? null : saw;
  const side = turns[turn], own = l.noticed.sides ? (side === 'left' ? got.onLeft : got.onRight) : got.answer, beat = tryFor(l, side, easy, told.done), last = turn === turns.length - 1;

  // What they noticed, then the explanation around it.
  const two = !!l.noticed.sides && !!bySide(l, got), said = seen?.say ?? sayNoticed(l, got), ideas = ideasFor(l, got, chair && !!seen), only = roomy || short, alone = !!said && (two || only), [line, setLine] = useState(alone ? 0 : 1), idea = line ? ideas[line - 1] : null;
  const toWhy = (g: Got) => { setGot(g); setLine((l.noticed.sides && bySide(l, g)) || (only && some(g)) ? 0 : 1); setAt('why'); };
  const keepPlace = () => { if (at === 'end') return; const step = LEFT[at]; leaveAt(l.id, hurt ? 0 : step); keepDraft(hurt || !step ? null : { id: l.id, guess, ...(at === 'why' && !check ? got : {}) }); };
  const leave = () => { if (!check || at !== 'why') keepPlace(); close(); };
  const begin = (again = false) => { setRound((n) => n + 1); setHold(false); setStops(false); setTold({ left: null, done: 0, share: 0 }); setAt('going'); if (again) setGot({}); };
  const pick = (id: string) => setGot((g) => (l.noticed.sides ? (side === 'left' ? { ...g, onLeft: id } : { ...g, onRight: id }) : { answer: id }));
  const answered = () => { if (l.noticed.sides && !last) { setTurn(turn + 1); setAt('ready'); } else toWhy(got); };
  const over = () => { if (!l.noticed.sides && !last) { setTurn(turn + 1); setAt('ready'); } else setAt('ask'); };
  const hurts = () => { setHurt(true); setAt('stopped'); setGot({}); go('lesson-help', { lesson: l.id, hurt: '1' }); };
  const skip = () => { if (l.noticed.sides && !last && at !== 'guess') { setTurn(turn + 1); setAt('ready'); } else toWhy(got); };
  const retry = () => { setGot({}); setTurn(0); setTold2(false); setAt('ready'); };
  const done = () => { setAt('end'); if (hurt) { leaveAt(l.id, 0); return; } finish(l.id, some(got) ? { ...got, guess } : undefined); keepDraft(null); };
  const back = () => { if (at === 'end') { setLine(ideas.length); setAt('why'); } else if (at === 'why') { const least = alone ? 0 : 1; if (line > least) { setLine(line - 1); } else if (seen || hurt) leave(); else { setTurn(turns.length - 1); setAt('ask'); } } else if (at === 'ask' || at === 'going') setAt('ready'); else if (at === 'ready' && turn) { setTurn(0); setAt(l.noticed.sides ? 'ask' : 'ready'); } else if (at === 'ready' && !p.guess && !p.again) setAt('guess'); else leave(); };
  const ended = useRef(over); ended.current = over;
  const timeUp = at === 'going' && told.left === 0; useEffect(() => { if (!timeUp) return undefined; const t = setTimeout(() => ended.current(), k.goes); return () => clearTimeout(t); }, [timeUp]);

  const tight = short || roomy, part = paceOf(l).part ?? 'side', turnName = side ? (side === 'right' ? `Right ${part}` : `Left ${part}`) : null, onBody = placesFor(l, side), places = onBody && (onBody.length < k.few || !tight) ? onBody : null, inner = width - size.gutter * 2;
  const quiet = <Words>{at === 'ready' || at === 'going' ? <Word testID="easier" tone="action" on={easy} icon={easy ? 'check' : undefined} label="Easier way" onPress={() => setEasy(!easy)} /> : null}<Word testID="hurt" label="It hurt" onPress={hurts} /><Word testID="skip" label="Skip this" onPress={skip} /></Words>;
  const common = { testID: 'lesson', onBack: back, onClose: at === 'end' ? undefined : leave, turnOf: `${at}${turn}${at === 'why' ? line : ''}` }, title = <Txt role="bodyStrong" tone="action" style={styles.center}>{l.title}</Txt>;

  // The question, with the person at full height beside the answers.
  if (at === 'guess') { const person = (w: number, h: number) => <Figure w={w} h={h} beat={{ ...beat, marks: undefined, warm: false }} mode={l.stopFirst ? { is: 'holds', share: 0, side } : { is: 'plays', times: k.panelPlays }} />, answers = <Choices stacked onSky testID="guess" label={l.guess.ask} list={l.guess.answers.map((x) => ({ id: x, label: x }))} value={guess} onPick={(x) => { setGuess(x); setAt('ready'); }} />;
    return <Page {...common} look="sky" head={roomy ? null : title} onBack={undefined} foot={<Words><Word testID="skip" label="No guess, just try it" onPress={() => setAt('ready')} /></Words>}>
      {roomy && !short ? title : null}<Txt role={tight ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{l.guess.ask}</Txt>
      {roomy ? <>{answers}{short ? null : <Fill>{(h) => person(inner, h)}</Fill>}</> : <Fill>{(h) => <><View style={[styles.person, { left: Math.round(width * k.aside) - size.gutter }]}>{person(width, h)}</View><View style={[styles.answers, { width: Math.round(width * k.answers) }]}>{answers}</View></>}</Fill>}</Page>; }

  // What to do, in short lines, with the person small in the corner. When to stop has its own place.
  if (at === 'ready') { const earlier = p.again && !turn && old[0] ? sayShort(l, old[0]) : null, stop = <StopLine lesson={l} />, first = l.stopFirst || tight, box = tight ? k.cornerSmall : k.corner;
    return <Page {...common} head={roomy ? null : title} foot={<>{quiet}<Button testID="start" label="Start" spoken={`Start${turnName ? `, ${turnName.toLowerCase()}` : ''}, ${secondsOf(l)} seconds`} onPress={() => begin()} /></>}>
      {first ? stop : null}
      <View style={styles.top}><View style={styles.fill}><Txt role={tight ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{turnName ? (turn ? `Now your ${turnName.toLowerCase()}` : `${turnName} first`) : 'Try it'}</Txt>{earlier ? <Txt tone="soft">{`${sayAgo(old[0].date)}: ${earlier}`}</Txt> : null}</View>
        {roomy ? null : <View style={[styles.corner, { width: box, height: box }]}><Figure w={box} h={box} turns={false} beat={{ ...beat, marks: undefined, warm: false }} mode={{ is: 'holds', share: l.stopFirst ? 0 : 0.9, side }} /></View>}</View>
      <View style={styles.lines}>{linesOf(wordsFor(l, easy)).map((x) => <View key={x} style={styles.line}><View style={styles.dot} /><Txt style={styles.fill}>{x}</Txt></View>)}</View>
      <Txt><Txt role="bodyStrong" tone="action">Notice: </Txt>{`${l.notice[0].toLowerCase()}${l.notice.slice(1)}`}</Txt>
      {first ? null : stop}</Page>; }

  // Doing it together: the person fills the screen and the time is large. Nothing to read but the one thing to notice.
  if (at === 'going') { const mode: Mode = { is: 'tries', lesson: l, turn: side, easy, running: !hold && !stops && !s.nav.sheet && !s.nav.coach, round }, left = told.left, count = paceOf(l).count, reps = repsOf(l, easy);
    return <Page {...common} look="sky" head={roomy ? null : <Txt role="sectionTitle" accessibilityRole="header">{turnName ?? 'Your turn'}</Txt>} foot={<>{quiet}<Button testID="next" label="I’m done" onPress={over} /></>}>
      <View style={styles.time}><View accessible accessibilityRole="timer" accessibilityLabel={left === null ? 'Starting soon' : `${left} seconds left`}><Txt role={tight ? 'value' : 'stat'} tone="action" digits maxFontSizeMultiplier={1.5}>{left ?? secondsOf(l)}</Txt></View><Txt role="bodyStrong" digits accessibilityLiveRegion="polite" style={styles.fill}>{hold || stops ? 'Paused' : left === null ? 'Get in place' : count ? `${Math.min(reps, told.done + 1)} of ${reps}` : 'Nice and slow'}</Txt><Glass icon={hold ? 'play' : 'pause'} label={hold ? 'Keep going' : 'Pause'} testID="hold" onPress={() => setHold(!hold)} /></View>
      <Fill least={tight ? k.leastSmall : k.least} style={styles.bleed}>{(h) => <Figure w={width} h={h} beat={beat} mode={mode} tell={setTold} ringed />}</Fill>
      {beat.warm ? <MuscleKey /> : null}
      {stops ? <StopLine lesson={l} /> : <Txt role={short || l.notice.length > k.long ? 'bodyStrong' : 'sectionTitle'} style={styles.center}><Txt role={short || l.notice.length > k.long ? 'bodyStrong' : 'sectionTitle'} tone="action">Notice: </Txt>{`${l.notice[0].toLowerCase()}${l.notice.slice(1)}`}</Txt>}
      <Tap testID="stops" open={stops} label={stops ? 'Keep going' : 'When to stop'} onPress={() => setStops(!stops)} style={styles.stops}><Txt role="bodyStrong" tone="care">{stops ? 'Keep going' : 'When to stop'}</Txt></Tap></Page>; }

  // What they noticed: on the body itself, or a close look at the part it's about.
  if (at === 'ask') { const asks = l.noticed.sides && side ? l.noticed.ask.replace('your knee', `your ${side} knee`) : l.noticed.ask, header = <Txt role={tight ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{asks}</Txt>, near = closeTo(l, side), foot = <>{quiet}<Button testID="next" disabled={!own} label={l.noticed.sides && !last ? 'Now your left' : 'Next'} onPress={answered} /></>;
    if (places) { const plain = { ...beat, marks: undefined, warm: false }; return <Page {...common} look="sky" foot={foot}>{header}
      <Fill style={styles.bleed}>{(h) => <Figure w={width} h={h} round beat={plain} mode={{ is: 'holds', share: 0 }}>{(box) => <BodyTags beat={plain} places={places} box={box} value={got.answer} onPick={pick} label={asks} />}</Figure>}</Fill>
      <Choices onSky testID="answer" label={asks} list={l.noticed.answers.filter((a) => !places.some((x) => x.id === a.id))} value={own} onPick={pick} /></Page>; }
    return <Page {...common} foot={foot}>{tight ? null : <Fill style={styles.window}>{(h) => <Figure w={inner} h={h} close turns={false} beat={{ ...beat, near, marks: undefined, warm: false }} mode={{ is: 'holds', share: l.noticed.sides ? (own ? reached[own] ?? 0.5 : 0.15) : 0.9, side }} />}</Fill>}
      {header}<Choices stacked={l.noticed.answers.some((a) => a.label.length > k.few * k.few)} testID="answer" label={asks} list={l.noticed.answers} value={own} onPick={pick} /></Page>; }

  if (at === 'stopped') return <Page {...common} onBack={undefined} foot={<><Words><Word testID="read-on" label="Just read about it" onPress={() => toWhy({})} /></Words><Button testID="lesson-done" label="Close for today" onPress={leave} /></>}>
    <Txt role={tight ? 'pageTitle' : 'display'} accessibilityRole="header">That’s enough for today</Txt><Txt>You can read about it without trying it, or come back another day.</Txt><StopLine lesson={l} /></Page>;

  if (at === 'why') {
    const ends = line >= ideas.length, along = <Along at={Math.max(1, line)} of={ideas.length} />, foot = <>{chair && seen && line <= 1 ? <Words><Word testID="try-chair" tone="action" label="Try it from a chair" onPress={retry} /></Words> : null}<Button testID={ends ? 'finish' : 'next'} label={ends ? 'The one thing to keep' : line === 0 ? 'See why' : 'Go on'} onPress={ends ? done : () => setLine(line + 1)} /></>;
    // Their own answer, alone. Two sides stand next to each other.
    if (!idea) return <Page {...common} look="leaf" foot={foot}><View testID="line-said" accessibilityLiveRegion="polite" style={two ? undefined : styles.middle}><Txt role={tight ? 'sectionTitle' : 'display'} accessibilityRole="header">{said}</Txt></View>
      {two ? <Fill least={k.leastSmall + (roomy ? k.corner : k.cornerSmall)} style={styles.bleed}>{(h) => <View style={styles.low}><Both said w={width} h={Math.max(k.leastSmall, Math.min(width, h - (roomy ? k.corner : k.cornerSmall)))} lesson={l} got={got} /></View>}</Fill> : null}</Page>;
    const long = idea.text.length > k.longer || tight;
    return <Page {...common} head={along} foot={foot}>
      {said && !alone ? <Txt role="bodyStrong" tone="action">{said}</Txt> : null}
      <Arrive key={idea.key} fast><View testID={`line-${idea.key}`} accessibilityLiveRegion="polite"><Txt role={long ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{idea.text}</Txt></View></Arrive>
      {roomy && short ? null : <Fill least={tight ? k.leastSmall : k.least} style={styles.rise}>{(h) => <Figure w={width} h={h} close beat={idea.beat} mode={{ is: 'plays' }} />}</Fill>}{idea.beat.warm ? <MuscleKey /> : null}</Page>;
  }

  // The finish is theirs: the line to keep, what they said, and what comes next. No person.
  const before = old.filter((n) => n.date !== old[0]?.date || !some(got))[0], what = seen ? seen.say.replace(/^You saw (that )?/, '') : sayShort(l, got), facts = [...(guess ? [{ of: 'You guessed', say: guess }] : []), ...(what ? [{ of: seen ? 'You saw' : 'You noticed', say: `${what[0].toUpperCase()}${what.slice(1)}` }] : []), ...(some(got) && before ? [{ of: sayAgo(before.date), say: sayShort(l, before) ?? '' }] : [])];
  return <Page {...common} look={tight ? 'leaf' : 'paper'} behind={tight ? null : <View style={[styles.behind, { height: Math.round(height * k.keep) }]} />} foot={<><Words><Word testID="again" label={chair && seen ? 'Try it from a chair' : seen || hurt || !some(got) ? 'Try it now' : 'Do it once more'} onPress={() => { setHurt(false); retry(); }} /></Words><Button testID="lesson-done" label="Done" onPress={close} /></>}>
    <View style={[styles.keep, tight ? null : { height: Math.round(height * k.keep) - k.headHigh }]}><Txt role="bodyStrong" tone="action">{l.title}</Txt><Arrive><Txt role={tight ? 'exerciseTitle' : l.remember.length > k.long ? 'pageTitle' : 'display'} accessibilityRole="header">{l.remember}</Txt></Arrive></View>
    {facts.length ? <View style={styles.facts}>{facts.map((f) => <View key={f.of} accessible accessibilityLabel={`${f.of}. ${f.say}`}><Txt tone="soft">{f.of}</Txt><Txt role="sectionTitle">{f.say}</Txt></View>)}</View> : null}
    <View style={styles.next}>{some(got) ? <Txt>Try it again in a few weeks and see what you notice then.</Txt> : null}<View style={styles.coming}><Icon name="calendar-days" tone="action" box={size.iconSmall} /><Txt style={styles.fill}>{next ? `${sayWhen(kept)}: ${next.lesson.title}.` : 'That was the last new one. They all stay in Learn.'}</Txt></View>{kept.often ? null : <Word testID="panel-often" tone="action" label="Choose how often" onPress={() => go('lesson-often')} />}</View></Page>;
}
/** The same words, one sentence to a line. */
const linesOf = (words: readonly string[]) => words.flatMap((x) => x.split(/(?<=[.?!]) /));
const useStyles = makeStyles(({ c, roomy }) => ({
  fill: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, person: { position: 'absolute', top: 0 }, answers: { flex: 1, justifyContent: 'center' },
  top: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12 }, corner: { ...sizes.corner, backgroundColor: c.stage, overflow: 'hidden' }, lines: { gap: space.s12 }, line: { flexDirection: 'row', gap: space.s12 }, dot: { ...sizes.point, backgroundColor: c.action },
  time: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, bleed: { marginHorizontal: -size.gutter }, stops: { alignSelf: 'center', minHeight: size.target, justifyContent: 'center', paddingHorizontal: space.s12 },
  window: { ...sizes.window, backgroundColor: c.stage, overflow: 'hidden' }, rise: { ...sizes.rise, backgroundColor: c.stage, marginHorizontal: -size.gutter, overflow: 'hidden' }, middle: { flexGrow: 1, justifyContent: 'center' }, low: { flex: 1, justifyContent: 'flex-end' },
  keep: { gap: space.s8, justifyContent: 'center' }, behind: { ...sizes.keep, position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: rich.wash.leafDeep }, facts: { gap: space.s16, flexGrow: 1, justifyContent: 'center' }, next: { gap: space.s8 }, coming: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
