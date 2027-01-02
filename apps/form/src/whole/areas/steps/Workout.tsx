// The workout, one step at a time. The same person, cues and log as the full workout, with one sentence to follow and one button.
// Nothing moves on by itself: a rest that is over waits until someone says they are ready.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { helpFor } from '../../core/care';
import { allDone, correctSet, countSets, cuesFor, endRest, lighterNow, logSet, nameOf, pause, plural, resume, setDraft, setsDone, skipMove, stopWorkout } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Live, Params } from '../../core/types';
import { Button, Empty, Note, Row, Rows, Segments, SheetBody, Stepper, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { answerTry, bring, firstTry, lastLogged, notToday, takesWeight, type Tried } from '../workout/moves';
import { clock, Fitted, loadParts, useNow } from '../workout/parts';
import { CheckBody, CueLines, HoldHead, useKept } from '../workout/Reading';
import { Stage, type StageMode } from '../workout/Stage';
import { grown } from '../workout/tokens';
import { Listen } from './parts';
import { amountOf, doThis, sayRestAloud, saySetAloud, weightOf } from './say';
import { sizes } from './tokens';

/** Time to get settled before a hold counts. A tap this soon after the button changed its job belonged to the old one. */
const LEAD = 5, SWITCH = 600;
const feels: readonly { id: Tried; label: string }[] = [{ id: 'light', label: 'Light' }, { id: 'right', label: 'Good' }, { id: 'heavy', label: 'Hard' }];

export function Workout() {
  const { s, home } = useForm(), styles = useStyles(), { top, showing } = useSpot();
  if (s.live) return <Fitted><Under live={s.live} /></Fitted>;
  if (!showing) return <View testID="workout" style={styles.stage} />;
  return <View testID="workout" style={[styles.stage, styles.none, { paddingTop: top }]}>{s.profile.onHold ? <><Note kind="care" icon="shield-check" title="See a doctor first">One of your health answers means it’s safest to ask before you start. Your plan waits for you.</Note><Button label="Go to Today" onPress={() => home('today')} /></>
    : <Empty title="No workout is open" action="Go to Today" onAction={() => home('today')}>You can start one from Today.</Empty>}</View>;
}

function Under({ live }: { live: Live }) {
  const { s, set, go, hush } = useForm(), { finish } = useWorkout(), styles = useStyles(), { top, bottom, showing } = useSpot(), { short, roomy, scale } = useLook(), [kept, keep] = useKept(), units = s.profile.units;
  const held = !!s.nav.sheet || s.nav.coach, paused = live.pausedAt !== null, now = useNow(showing && !paused), done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], n = live.set + 1, slot = `${m.key}-${live.set}`, resting = !done && live.phase === 'rest', { draft } = live;
  useEffect(() => { if (showing && !held && paused) set((f) => resume(f, Date.now())); }, [showing, held, paused, set]);
  const unsure = !done && !!m.find && takesWeight(m.id) && draft.load === null && !kept.tried.includes(m.key);
  useEffect(() => { if (unsure) { keep({ tried: [...kept.tried, m.key] }); set((f) => setDraft(f, { load: firstTry(m.id) })); } }, [unsure, keep, kept.tried, m.key, m.id, set]);

  const [hold, setHold] = useState<{ slot: string; from: number } | null>(null), [timed, setTimed] = useState(''), holdOn = hold?.slot === slot && !resting ? hold : null, goal = draft.secs ?? 0;
  const gone = holdOn ? Math.floor((now - holdOn.from) / 1000) : 0, ready = holdOn ? Math.max(0, LEAD - gone) : 0, left = Math.max(0, goal - Math.max(0, gone - LEAD)), full = !!holdOn && gone >= LEAD + goal;
  useEffect(() => { if (full) { haptic('success'); setTimed(slot); setHold(null); } }, [full, slot]);
  useEffect(() => { if (held || paused || !showing) setHold(null); }, [held, paused, showing]);
  const stop = () => { const secs = goal - left; if (secs > 0) { set((f) => setDraft(f, { secs })); setTimed(slot); } setHold(null); };

  const last = live.moves[live.moves.length - 1], whole = done && (live.done[last.key]?.length ?? 0) >= last.sets.length, count = setsDone(live);
  useEffect(() => { if (whole && showing && !held) { hush(); finish(); } }, [whole, showing, held, hush, finish]);

  const wait = live.restEnds === null ? 0 : Math.max(0, live.restEnds - (live.pausedAt ?? now)), rested = resting && !wait; useEffect(() => { if (rested && showing) haptic('medium'); }, [rested, showing]);
  const why = !done && !resting && !kept.keep.includes(m.key) && !live.done[m.key]?.length ? notToday(s, m.id) : null, help = done ? null : helpFor(s, m.id), just = lastLogged(live), fresh = live.set === 0, felt = kept.felt[slot], ask = resting && !!m.find && !fresh && !!just?.set.load;
  const mode: StageMode = resting ? 'rest' : holdOn ? 'hold' : why ? 'check' : 'cues', cues = cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => x.text), job = resting ? 'start' : holdOn ? 'stop' : draft.secs !== undefined && timed !== slot ? 'hold' : 'log';
  const [was, setWas] = useState({ job, at: 0 }); if (was.job !== job) setWas({ job, at: Date.now() });
  const press = (act: () => void) => () => { if (Date.now() - was.at >= SWITCH) act(); };
  const log = () => { haptic('success'); setTimed(''); set((f) => logSet(f, Date.now())); }, open = useCallback(() => { set((f) => pause(f, Date.now())); go('pause'); }, [set, go]);
  const what = doThis(draft, m.id, units), nextName = fresh ? nameOf(m.id) : `Set ${n}`, lines = done ? [] : resting ? sayRestAloud(nextName, draft, m.id, units) : why ? [why.why] : saySetAloud(m.id, draft, n, m.sets.length, cues, units, help ? [help] : []);

  return <View testID="workout" style={styles.stage}>
    <View style={[styles.upper, { paddingTop: top }]}>
      <View style={styles.bar}><Button small kind="quiet" icon="pause" testID="pause" label="Pause" onPress={open} style={styles.light} />{done ? null : <Listen lines={lines} held={held} onStage />}</View>
      {done ? null : <View style={styles.where} accessible accessibilityLabel={`Exercise ${live.at + 1} of ${live.moves.length}`}><Txt role="bodyStrong">{`Exercise ${live.at + 1} of ${live.moves.length}`}</Txt><View style={styles.pieces}>{live.moves.map((x, i) => <View key={x.key} style={[styles.piece, i < live.at && styles.pieceDone, i === live.at && styles.pieceNow]} />)}</View></View>}
      {done ? <View style={styles.end}><Txt role="display">{count ? 'That’s everything' : 'Nothing done yet'}</Txt><Txt role="button">{count ? `${plural(count, 'set')} saved.` : 'You skipped every exercise. That’s all right.'}</Txt></View>
        : <Stage key={m.key} id={m.id} moveKey={m.key} mode={mode} held={held || paused || !showing}
          head={mode === 'rest' ? <View><Txt role="sectionTitle" accessibilityRole="header">{rested ? 'Ready when you are' : 'Rest'}</Txt>{rested ? null : <Txt role="stat" digits testID="rest-clock" accessibilityLabel={`${Math.ceil(wait / 1000)} seconds of rest left`} style={grown(sizes.clock, Math.min(scale, 1.2))}>{clock(wait + 999)}</Txt>}</View>
            : mode === 'hold' ? <HoldHead ready={ready} left={left} /> : mode === 'check' ? <Txt role="sectionTitle">{why?.why}</Txt> : <Txt role="sectionTitle" accessibilityRole="header">How to do it</Txt>}
          peek={<Txt role="bodyStrong">{mode === 'rest' ? 'Back to your rest' : mode === 'hold' ? `${ready || left}` : 'How to do it'}</Txt>} peekLabel={mode === 'rest' ? 'Back to your rest' : mode === 'hold' ? 'Back to the timer' : 'Read how to do it'} note={mode === 'cues' && !live.set ? help : null}>
          {mode === 'rest' ? <View style={styles.next}>{ask && just ? <><Txt role="button">{felt ? `Next time use ${draft.load ? weightOf(draft, m.id, units) : 'no weight'}.` : `How was ${weightOf(just.set, just.id, units)}?`}</Txt><Segments testID="try" label="How was that weight?" options={feels} value={(felt ?? '') as Tried} onChange={(how) => { keep({ felt: { ...kept.felt, [slot]: how } }); set((f) => answerTry(f, how)); }} /></>
              : <>{short ? null : <Txt tone="soft">Next</Txt>}<Txt role={short ? 'bodyStrong' : 'sectionTitle'}>{short ? `Next: ${nextName.toLowerCase()}` : nextName}</Txt><Txt role="button" testID="next-what">{what}</Txt>{fresh && takesWeight(m.id) ? <Txt>{bring(m.id, draft.load, units)}</Txt> : null}{fresh && help ? <Txt role="bodyStrong" tone="action">{help}</Txt> : null}</>}</View>
            : mode === 'check' && why ? <CheckBody live={live} choose={why.choose} />
            : <>{help && !live.set && mode === 'cues' ? <Txt role="bodyStrong" tone="action">{help}</Txt> : null}<CueLines lines={cues} on={null} />{mode === 'cues' ? <Button small kind="plain" icon="pencil" testID="edit-cues" label="Change these words" onPress={() => go('cues', { id: m.id })} style={styles.edit} /> : null}</>}
        </Stage>}
    </View>
    {done ? <View style={[styles.panel, { paddingBottom: bottom }]}><Button label={count ? 'Finish' : 'Close the workout'} testID="finish" onPress={finish} /></View>
      : mode === 'check' ? <View style={[styles.panel, { paddingBottom: bottom }]}><Txt role="exerciseTitle">{nameOf(m.id)}</Txt><Txt>Pick what you’d like to do above.</Txt></View>
      : <View testID="panel" style={[styles.panel, { paddingBottom: bottom }]}>
        {resting && just ? <View style={styles.words}><Txt role="bodyStrong" tone="action">{`Set ${just.index + 1} is saved`}</Txt><Txt role={short || roomy ? 'button' : 'sectionTitle'} testID="saved">{doThis(just.set, just.id, units)}</Txt></View>
          : <View style={styles.words}><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{nameOf(m.id)}</Txt><Txt tone="soft" testID="set-now">{`Set ${n} of ${m.sets.length}`}</Txt><Txt role={short || roomy ? 'button' : 'sectionTitle'} testID="do-this">{`${what}${m.find && fresh && draft.load ? ', to try' : ''}`}</Txt></View>}
        {job === 'start' ? <Button testID="skip-rest" icon="play" label={fresh ? 'Start the next exercise' : `Start set ${n}`} onPress={press(() => set(endRest))} /> : job === 'stop' ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={press(stop)} />
          : job === 'hold' ? <Button testID="hold-start" icon="timer" label="Start the timer" onPress={press(() => setHold({ slot, from: Date.now() }))} /> : <Button testID="log" icon="check" label="Done" spoken={`Done. Save ${amountOf(draft, m.id)}`} onPress={press(log)} />}
        {job === 'stop' ? null : resting && just ? <Button kind="plain" small testID="fix" label={`Fix set ${just.index + 1}`} onPress={() => go('steps-numbers', { key: just.key, set: `${just.index}` })} /> : <Button kind="plain" small testID="numbers" label="Change the numbers" onPress={() => go('steps-numbers')} />}
      </View>}
  </View>;
}

/** What someone really did, or wants to do. Nothing changes until they save it. */
export function Numbers({ p }: { p: Params }) {
  const { s, set, back } = useForm(), { live } = s, styles = useStyles(), i = Number(p.set ?? 0), saved = p.key ? live?.done[p.key]?.[i] : undefined, [now, setNow] = useState(() => ({ ...(saved ?? live?.draft ?? { reps: 8, load: null }) }));
  if (!live) return <SheetBody><Empty title="No workout is open" /></SheetBody>;
  const id = live.moves.find((x) => x.key === p.key)?.id ?? live.moves[Math.min(live.at, live.moves.length - 1)].id, { secs } = now, [weight, unit] = now.load ? loadParts(now.load, id, s.profile.units) : ['None', ''], loaded = now.load !== null || takesWeight(id);
  const save = () => { set((f) => (p.key ? correctSet(f, p.key, i, now) : setDraft(f, now))); back(); };
  return <SheetBody testID="steps-numbers-sheet" footer={<Button testID="numbers-save" label="Save" onPress={save} />}>
    <View style={styles.ask}><Txt role="button">{secs === undefined ? 'How many times?' : 'How many seconds?'}</Txt><View style={styles.dial}>{secs === undefined ? <Stepper testID="how-many" label="times" value={`${now.reps ?? 0}`} downOff={(now.reps ?? 0) <= 1} onDown={() => setNow({ ...now, reps: (now.reps ?? 1) - 1 })} onUp={() => setNow({ ...now, reps: (now.reps ?? 0) + 1 })} />
      : <Stepper testID="how-many" label="seconds" value={`${secs}`} downOff={secs <= 5} onDown={() => setNow({ ...now, secs: secs - 5 })} onUp={() => setNow({ ...now, secs: secs + 5 })} />}</View></View>
    {loaded ? <View style={styles.ask}><Txt role="button">How much weight?</Txt><View style={styles.dial}><Stepper testID="how-heavy" label="weight" value={weight} unit={unit} downOff={!now.load} onDown={() => setNow({ ...now, load: Math.max(0, (now.load ?? 0) - 5) || null })} onUp={() => setNow({ ...now, load: (now.load ?? 0) + 5 })} /></View></View> : null}
  </SheetBody>;
}

/** Everything stops and waits. A few plain choices, and the way back. */
export function Pause() {
  const { s, back, go, home, coach, change, set } = useForm(), { finish } = useWorkout(), live = s.live; if (!live) return <SheetBody><Empty title="No workout is open" /></SheetBody>;
  const count = setsDone(live), m = live.moves[live.at], left = countSets(live.moves) - count;
  return <SheetBody testID="pause-sheet" footer={<Button icon="play" label="Keep going" testID="resume" onPress={back} />}>
    <Txt role="button">Take your time. Your place is kept.</Txt>
    <Rows>
      <Row icon="person-standing" testID="hurts" title="Something hurts" onPress={() => go('sore', { from: 'workout' })} />
      <Row icon="heart" testID="unwell" title="I feel unwell" onPress={() => go('unwell', { from: 'workout' })} />
      {m && live.draft.load ? <Row icon="weight" testID="lighter" title="Use less weight" onPress={() => { back(); change(`${nameOf(m.id)} is lighter now.`, lighterNow); }} /> : null}
      {m ? <Row icon="chevrons-right" testID="skip" title="Skip this exercise" onPress={() => { back(); change(`Skipped ${nameOf(m.id).toLowerCase()}.`, skipMove); }} /> : null}
      <Row icon="message-circle" testID="ask-coach" title="Ask Coach" onPress={() => coach(true)} />
      <Row icon="flag" testID="end-save" title="Stop for today" sub={count ? `${plural(count, 'set')} saved${left ? '. That counts' : ''}` : undefined} onPress={() => { if (count) finish(); else { set(stopWorkout); home('today'); } }} />
    </Rows>
  </SheetBody>;
}
const useStyles = makeStyles(({ c, short }) => ({
  stage: { flex: 1, backgroundColor: c.stage }, none: { paddingHorizontal: size.gutter, justifyContent: 'center', gap: space.s16 }, upper: { flex: 1 }, light: { backgroundColor: c.panel },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: size.gutter, minHeight: size.target }, where: { paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s12, paddingBottom: short ? space.s8 : space.s16, gap: space.s8 },
  pieces: { flexDirection: 'row', gap: space.s8 }, piece: { flex: 1, ...sizes.pieces, backgroundColor: c.stageDeep }, pieceDone: { backgroundColor: c.action }, pieceNow: { backgroundColor: c.soft }, edit: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  next: { gap: space.s8, paddingTop: space.s8 }, end: { flex: 1, justifyContent: 'center', padding: size.gutter, gap: space.s8 }, words: { gap: space.s4 },
  panel: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, paddingHorizontal: size.gutter, paddingTop: short ? space.s16 : space.s20, gap: short ? space.s8 : space.s12 }, ask: { gap: space.s8 }, dial: { flexDirection: 'row' },
}));
