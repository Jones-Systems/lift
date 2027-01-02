// One check, from what it is for to how it was. Left, then right, then both beside each other, and the person says what they see.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import type { Place } from '../../whole/core/care';
import { Button, Buttons, Icon, Row, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Amount } from '../Amount';
import { Muscles } from '../Muscles';
import { AFTER, places, warnings } from '../before';
import { askOf, checkById, checks, figureOf, forPerson, leftOut, type CheckId, type Side } from '../checks';
import { cameraOffers, EFFORT_ASK, effortName, pickOf, sayAnswer, TAPE, type Answer, type Effort, type Said } from '../results';
import { useCheck } from '../useCheck';
import { Ask, Hurts, Spots, Ways } from './Ask';
import { Hold } from './Hold';
import { filmed, phaseAt, seen, stood } from './moves';
import { AnswerShot, Captions, Duo, On, Plain, Sample, Screen, Shot, Steps, toneOf, useHigh, useWide } from './parts';
import { unsure } from '../tokens';
import { at } from './tokens';
import { listed, part, whyOut } from './words';

type Step = 'show' | 'do' | 'hold' | 'look' | 'answer' | 'tape' | 'hands' | 'effort' | 'after' | 'signs' | 'easier' | 'where' | 'alone' | 'unseen';
type At = { step: Step; side: Side };
/** What was said so far in the check under way, so stopping halfway keeps it. */
export type Draft = { id: CheckId; step: Step; side: Side; left?: Answer; right?: Answer; count?: number | 'unsure'; hands?: boolean; effort?: Effort };
const neither = Object.fromEntries((['left', 'right'] as const).map((x) => [x, 'unsure' as Answer])) as Pick<Draft, 'left' | 'right'>;
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
/** Both arms go up together, so that check is done once and answered for each side. */
const once = (id: CheckId) => id === 'shoulders' || !checkById[id].sided;

export function Do({ p }: { p: Params }) {
  const k = useCheck(), { s, go, back, home, say } = useForm(), { roomy, short } = useLook(), styles = useStyles(), kept = k.more.draft as Draft | undefined;
  const id = (checkById[p.id as CheckId] ? p.id : k.next?.id ?? 'shoulders') as CheckId, check = forPerson(s, id), timed = check.count?.unit === 'sec', wide = useWide(id), was = k.said[id], again = kept?.id === id && !p.step ? kept : undefined, cam = k.camera;
  const [now, setNow] = useState<At>({ step: (p.step as Step) ?? (again?.step === 'hold' ? 'do' : again?.step) ?? 'show', side: (p.side as Side) ?? again?.side ?? 'left' }), past = useRef<At[]>([]);
  const [given, setGiven] = useState<Pick<Draft, 'left' | 'right' | 'count' | 'hands' | 'effort'>>(() => ({ left: (p.left as Answer) ?? again?.left ?? was?.left, right: (p.right as Answer) ?? again?.right ?? was?.right, count: again?.count ?? was?.count, hands: again?.hands ?? was?.hands, effort: again?.effort ?? was?.effort }));
  const [asking, setAsking] = useState<Side | null>(null), [t, setT] = useState(Number(p.t ?? 0.45)), [easy, setEasy] = useState(false), [hurt, setHurt] = useState<Place | null>((p.where as Place) ?? null);
  const { step, side } = now, high = useHigh(), low = useHigh('low'), few = useHigh('count'), mid = useHigh('mid'), who = cam ? 'you' : 'guide';
  const asked = checks.filter((c) => !k.out[c.id] || k.said[c.id]), nth = asked.findIndex((c) => c.id === id) + 1, /** A check that was left out has no number. */ count = nth ? `${nth} of ${asked.length}` : undefined;
  // Stopping halfway keeps the last answer.
  useEffect(() => { k.remember({ draft: step === 'signs' ? undefined : { id, ...now, ...given } satisfies Draft }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, now, given]);

  const to = (next: Step, on: Side = side) => { past.current.push(now); setNow({ step: next, side: on }); setAsking(null); };
  const undoStep = () => { let last = past.current.pop(); while (last?.step === 'hold') last = past.current.pop(); if (last) setNow(last); else back(); }; // Never back into a count that starts by itself.
  const stop = () => { home(); say('Kept. Pick up any time from Today.'); };
  // Everything left out stays out, and so does whatever uses a part that has just hurt.
  const after = (hurts: readonly Place[]) => checks.find((c) => c.id !== id && !k.said[c.id] && !k.out[c.id] && !leftOut(s, c.id, hurts));
  const finish = (said: Said, hurts = k.hurts) => {
    k.say(id, { ...said, ...(cam && said.state === 'done' ? { camera: true } : null) }); k.remember({ draft: undefined });
    // A changed answer waits for a yes again before it reaches the plan.
    if (p.edit) { if (k.applied) k.patch({ applied: false }); back(); return; }
    const next = after(hurts);
    forward(next?.id);
  };
  const forward = (next?: CheckId) => { if (next) go('check-do', { id: next }); else { k.finish(); home(); go('check-seen'); } };
  const done = (): Said => (check.sided ? { state: 'done', left: given.left ?? 'unsure', right: given.right ?? 'unsure' } : { state: 'done', count: given.count ?? 'unsure', ...(check.hands ? { hands: given.hands ?? true } : null), ...(check.effort && given.effort ? { effort: given.effort } : null) });
  const afterTry = () => { if (!once(id) && side === 'left') to('do', 'right'); else to(cam ? 'look' : 'answer'); };
  const frame = { count, onBack: undoStep, onStop: stop, camera: true, step: `${id}${step}${side}` }, guide = (x: Side) => figureOf(s, id, x);
  const ways = <Ways onHurt={() => to('where')} onCant={() => (easy ? finish({ state: 'cant' }) : to('easier'))} onSkip={() => finish({ state: 'skipped' })} />, tone = toneOf(id), plain = { count, onBack: undoStep, onStop: stop, step: `${id}${step}` };
  const pair = (moving: boolean, tall = high) => <Duo high={tall} wide={wide}><Shot playing={moving} id={id === 'shoulders' ? seen(s, 'guide', id, 'left', 'touch', 'touch') : guide('left')} label={`${check.name}, left side`} /><Shot playing={moving} id={guide('right')} label={`${check.name}, right side`} /></Duo>;

  // Nobody is asked to do one that was left out, whatever brought them here.
  if (k.out[id] && !was) return <Screen {...frame} camera={false} testID="check-out" title="We’ll leave this one out" line={`${whyOut(k.out[id]!)} Nothing is missing, and your plan starts gently there.`} high={mid} pictures={<On tone={tone}><Shot bare={false} id={stood('aside')} phase={0.001} label="Someone standing" /></On>}
    footer={<Button testID="out-next" label={after(k.hurts) ? 'Go on' : 'See what you did'} onPress={() => forward(after(k.hurts)?.id)} />} />;

  if (step === 'show') return <On tone={tone}><Screen {...frame} testID="check-show" title={check.name} line={check.why} high={high}
    pictures={check.sided ? pair(true) : <Shot playing id={guide('left')} label={`${check.name}, shown by a person`} />}
    footer={<><Button testID="show-next" label={once(id) ? 'Show me how' : 'Start with your left'} onPress={() => to('do', 'left')} />{ways}</>} pinned={<Hurts onPress={() => to('where')} />}>
    <Muscles id={guide('left')} /><View style={styles.facts}><Txt><Txt role="bodyStrong">In daily life: </Txt>{part(check.life)}.</Txt><Txt><Txt role="bodyStrong">What it can change: </Txt>{part(check.changes)}</Txt></View></Screen></On>;

  // The same person stays and turns from one side to the other.
  if (step === 'do') return <On tone={tone}><Screen {...frame} scene={`${id}do`} testID="check-do" title={once(id) ? check.name : timed && id === 'balance' ? `Stand on your ${side} leg` : `Your ${side} side`} high={once(id) || side === 'left' ? (short ? low : mid) : high}
    pictures={<Shot playing id={guide(side)} label={`${check.name}, ${once(id) ? 'shown by a person' : `${side} side, shown by a person`}`} />}
    footer={<><Button testID="do-next" icon={cam ? 'camera' : undefined} label={cam ? (once(id) ? 'Film it' : `Film your ${side}`) : timed ? 'Start' : once(id) ? 'I’ve done it' : `Done with my ${side}`} onPress={() => (timed || cam ? to('hold') : afterTry())} />{ways}</>} pinned={<Hurts onPress={() => to('where')} />}>
    {short ? null : <Muscles id={guide(side)} />}{easy ? <Txt role="bodyStrong">{check.easier}</Txt> : null}{cam && id === 'chair' ? <Txt role="bodyStrong">Turn the chair to face the phone.</Txt> : null}{once(id) || side === 'left' ? <Steps steps={check.steps} /> : <Txt tone="soft">The same again, on your other side.</Txt>}{check.effort ? null : <Txt style={styles.stopLine}>{check.stop}</Txt>}</Screen></On>;

  if (step === 'hold') return <Hold key={side} id={id} side={side} sided={check.sided && !once(id)} figure={cam ? seen(s, 'you', id, side, filmed(id, side), filmed(id, side === 'left' ? 'right' : 'left')) : guide(side)} who={who} timed={timed} max={check.count?.max ?? 0} until={check.effort ? 'Stop with about three left in you' : 'Stop whenever you’re done'} onHurt={() => to('where')} at={p.sec ? Number(p.sec) : undefined} ended={p.ended === '1'}
    onBack={undoStep} onDone={(sec) => { if (timed) setGiven((g) => ({ ...g, [side]: sec })); afterTry(); }} />;

  if (step === 'look') {
    const view = short ? mid : high, offer = cameraOffers[id], phase = phaseAt(id, t), film = (x: Side) => <AnswerShot near check={id} side={x} who="you" answer={filmed(id, x)} beside={filmed(id, x === 'left' ? 'right' : 'left')} phase={phase} />;
    return <Screen {...frame} testID="check-look" title={check.sided ? 'See both sides' : 'See yourself'} line={'unsure' in offer ? offer.unsure : 'Your first one beside your last.'} high={view}
      pictures={<><Duo high={view} wide={wide}>{check.sided ? [film('left'), film('right')] : [<Shot key="a" id={seen(s, 'you', id)} who="you" phase={phase} label="Sample picture, your first one" />, <Shot key="b" id={seen(s, 'you', id)} who="you" phase={phase} label="Sample picture, your last one" />]}</Duo><Sample /></>}
      captions={<Captions items={check.sided ? [{ title: 'Left' }, { title: 'Right' }] : [{ title: 'First' }, { title: 'Last' }]} />}
      footer={<><Button testID="look-next" label="Say what you see" onPress={() => to('answer')} /><View style={styles.two}><Button kind="plain" small testID="look-again" label="Film it again" onPress={() => to('do', 'left')} /><Button kind="plain" small testID="look-unseen" label="It couldn’t see me" onPress={() => to('unseen')} /></View></>} tight>
      <Slide testID="look-slide" label="Move through both pictures" value={t} min={0} max={1} step={0.02} say={part.way} onChange={setT} /></Screen>;
  }

  if (step === 'answer' && check.choices) {
    const turn: Side | null = asking ?? (given.left === undefined ? 'left' : given.right === undefined ? 'right' : null), other = (x: Side): Side => (x === 'left' ? 'right' : 'left');
    const shown = (x: Side) => <Tap key={x} testID={`pick-${x}`} label={`${cap(x)}, ${sayAnswer(id, given[x])}. Change it`} chosen={turn === x} onPress={() => setAsking(x)} style={styles.fill}>
      <AnswerShot near check={id} side={x} who={who} answer={cam ? filmed(id, x) : given[x]} beside={cam ? filmed(id, other(x)) : given[other(x)]} />{turn === x ? <View pointerEvents="none" style={styles.edge} /> : null}</Tap>;
    const pick = (a: Answer) => { if (!turn) return; setGiven((g) => ({ ...g, [turn]: a })); setAsking(null); };
    const dunno = <Button kind="quiet" testID="answer-unsure" label="Not sure" onPress={() => pick('unsure')} style={[unsure, styles.grow]} />, tape = id === 'ankles' ? <Button kind="quiet" testID="answer-tape" icon={short ? undefined : 'ruler'} label={short && !roomy ? 'Use a tape' : TAPE.open} spoken={TAPE.open} onPress={() => to('tape')} style={styles.grow} /> : null;
    return <Screen {...frame} testID="check-answer" step={`${id}answer`} title={turn ? askOf(check, turn) : 'Your left and your right'} line={turn ? undefined : 'Tap a side to change it.'} high={turn ? low : high} tight
      pictures={<><Duo high={turn ? low : high} wide={wide}>{[shown('left'), shown('right')]}</Duo>{cam ? <Sample /> : null}</>}
      captions={short && turn ? null : <Captions items={(['left', 'right'] as const).map((x) => ({ title: cap(x), sub: given[x] === undefined ? (turn === x ? 'Which one looks like you?' : 'Next') : cap(sayAnswer(id, given[x])), testID: `said-${x}` }))} />}
      footer={turn ? (roomy ? <>{dunno}{tape}</> : <View style={styles.two}>{dunno}{tape}</View>) : <Button testID="answer-next" label="That’s what I saw" onPress={() => to('after')} />}>
      {turn ? <View style={styles.tiles}>{check.choices.map((x) => <Tap key={x.id} role="radio" testID={`answer-${x.id}`} label={x.label} chosen={pickOf(id, given[turn]) === x.id} onPress={() => pick(x.id)} style={styles.tile}>
        <View style={styles.tilePic}><AnswerShot near tile check={id} side={turn} answer={x.id} beside={x.id} />{pickOf(id, given[turn]) === x.id ? <View style={styles.tick}><Icon name="check" tone="onAction" box={size.iconSmall} /></View> : null}</View>
        <View style={roomy ? styles.fill : undefined}><Txt role="bodyStrong" style={roomy ? undefined : styles.tileWords}>{x.label}</Txt></View></Tap>)}</View> : null}
    </Screen>;
  }

  // On a small phone the two stand beside each other, so the numbers stay in view.
  const saying = (label: string, yes: () => void, no: () => void) => { const beside = short && !roomy, one = <Button key="yes" fill={beside} testID="answer-next" label={label} onPress={yes} />, two = <Button key="no" fill={beside} kind="quiet" testID="answer-unsure" label="Not sure" style={unsure} onPress={no} />; return beside ? <Buttons>{[two, one]}</Buttons> : <>{one}{two}</>; };
  // Seconds, or inches from their own tape measure. The camera gives neither.
  if (step === 'tape' || (step === 'answer' && check.sided)) {
    const tape = step === 'tape', from = tape ? TAPE.from : check.count!.from, max = tape ? TAPE.max : check.count!.max, value = (x: Side) => (typeof given[x] === 'number' ? Number(given[x]) : from), change = (x: Side, to: number) => setGiven((g) => ({ ...g, left: value('left'), right: value('right'), [x]: to })), offer = cameraOffers[id];
    const film = (x: Side) => <AnswerShot near={id !== 'side'} check={id} side={x} who={who} answer={tape ? value(x) : max} phase={tape ? undefined : 0.4} />;
    return <Screen {...frame} testID={tape ? 'check-tape' : 'check-answer'} title={tape ? TAPE.ask.replace('@ ', '') : 'Your left and your right'} line={tape ? (short ? undefined : 'Measure at the last place your knee still touched.') : cam && 'unsure' in offer ? offer.unsure : 'Change a number if it’s off.'} high={roomy || short ? few : mid} tight
      pictures={<><Duo high={roomy || short ? few : mid} wide={wide}>{[film('left'), film('right')]}</Duo>{cam ? <Sample /> : null}</>}
      footer={saying('That’s right', () => { setGiven((g) => ({ ...g, left: value('left'), right: value('right') })); to('after'); }, () => { setGiven((g) => ({ ...g, ...neither })); to('after'); })}>
      <View style={roomy ? styles.under : styles.beside}>{(['left', 'right'] as const).map((x) => <View key={x} style={[styles.amount, !roomy && styles.fill]}><Txt role="bodyStrong" style={styles.mid}>{cap(x)}</Txt><Amount testID={`sec-${x}`} label={`${tape ? 'Inches' : 'Seconds'}, ${x}`} value={value(x)} unit={tape ? (short ? 'in' : 'inches') : short ? 'sec' : 'seconds'} max={max} onChange={(n) => change(x, n)} /></View>)}</View></Screen>;
  }

  if (step === 'answer') {
    const offer = cameraOffers[id], start = cam && 'count' in offer ? offer.count : check.count!.from, value = typeof given.count === 'number' ? given.count : start, on = (count: number | 'unsure') => { setGiven((g) => ({ ...g, count })); to(check.hands ? 'hands' : count === 'unsure' ? 'after' : 'effort'); };
    return <Screen {...frame} testID="check-answer" title={askOf(check)} line={cam ? ('count' in offer ? 'Estimated. Check it before you save.' : offer.unsure) : undefined} high={roomy || short ? few : high}
      pictures={<On tone={tone}><Duo high={roomy || short ? few : high} wide={wide}><Shot id={seen(s, who, id)} who={who} phase={0} /><Shot id={seen(s, who, id)} who={who} phase={0.5} /></Duo>{cam ? <Sample /> : null}</On>}
      footer={saying('Save', () => on(value), () => on('unsure'))}>
      <View style={styles.amountOne}><Amount testID="count" label={askOf(check)} value={value} unit={id === 'chair' ? 'times' : 'push-ups'} max={check.count!.max} onChange={(count) => setGiven((g) => ({ ...g, count }))} /></View></Screen>;
  }

  if (step === 'hands') return <Ask {...plain} testID="check-hands" tone={tone} person={guide('left')} title="Did your hands help you up?" line="Either way is fine. It sets how you start."
    replies={([['hands-no', 'No, just my legs', false], ['hands-yes', 'Yes, my hands helped', true]] as const).map(([testID, label, hands]) => ({ testID, label, onPress: () => { setGiven((g) => ({ ...g, hands })); to(given.count === 'unsure' ? 'after' : 'effort'); } }))} />;

  if (step === 'effort') return <Ask {...plain} testID="check-effort" tone={tone} tall title={EFFORT_ASK} line="A guess is fine."
    replies={(['easy', 'okay', 'hard'] as const).map((effort) => ({ testID: `effort-${effort}`, label: effortName[effort], onPress: () => { setGiven((g) => ({ ...g, effort })); to('after'); } }))} />;

  if (step === 'after') return <Ask {...plain} testID="check-after" tone="plan" tall title={AFTER.title}
    replies={[{ testID: 'after-fine', label: AFTER.fine, look: 'main', onPress: () => finish(done()) }, { testID: 'after-hurt', label: AFTER.hurt, onPress: () => to('where') }, { testID: 'after-unwell', label: AFTER.unwell, look: 'stop', onPress: unwell }]} />;

  // Feeling unwell has already ended the checks. A warning sign also makes every workout wait.
  if (step === 'signs') return <Ask onBack={home} testID="check-signs" tone="found" title="Sit down. Was it any of these?" line="The checks are over for today."
    replies={[{ testID: 'signs-yes', label: 'Yes, or I’m not sure', look: 'stop', onPress: () => { k.warned(); home(); go('get-help'); } }, { testID: 'signs-no', label: 'No, I just feel unwell', onPress: () => { home(); go('unwell'); } }]}>
    <View style={styles.signs}>{warnings.map((w) => <View key={w.id} style={styles.sign}><View style={styles.dot} /><Txt role="sectionTitle" style={styles.fill}>{w.name}</Txt></View>)}</View></Ask>;

  const demo = { ...frame, high: mid, pictures: check.sided ? pair(true, mid) : <Shot playing id={guide('left')} /> };
  if (step === 'easier') return <Screen {...demo} testID="check-easier" title="An easier way" line={check.easier}
    footer={<><Button testID="easier-try" label="Try it that way" onPress={() => { setEasy(true); to('do', 'left'); }} /><Button kind="quiet" testID="easier-no" label="Not today" onPress={() => finish({ state: 'cant' })} /></>} />;

  if (step === 'unseen') return <Screen {...demo} testID="check-unseen" title="Couldn’t see this one" line="That happens with many videos made at home. Do it without the camera, and it counts the same."
    footer={<><Button testID="unseen-off" label="Do it without the camera" onPress={() => { k.patch({ camera: false }); to('do', 'left'); }} /><Button kind="quiet" testID="unseen-again" label="Film it again" onPress={() => to('do', 'left')} /><Button kind="plain" testID="unseen-skip" label="Leave it for now" onPress={() => finish({ state: 'unseen' })} /></>} />;

  if (step === 'where') return <Spots {...plain} testID="check-where" name="where" title="Stop there. Where does it hurt?" line="We’ll leave that part alone." on={hurt ? [hurt] : []} onPick={(x) => setHurt(hurt === x ? null : x)}
    next={<><Button testID="where-next" label={hurt ? 'Leave it alone' : 'I’d rather not say'} onPress={() => to('alone')} /><Button kind="plain" small testID="where-unwell" label={AFTER.unwell} onPress={unwell} /></>} />;

  const hurts = hurt && !k.hurts.includes(hurt) ? [...k.hurts, hurt] : k.hurts, gone = checks.filter((c) => c.id !== id && !k.said[c.id] && !k.out[c.id] && leftOut(s, c.id, hurts));
  return <Screen {...frame} camera={false} testID="check-alone" title="That one is over for today" line={gone.length ? `We’ll also leave these out: ${listed(gone.map((c) => c.name.toLowerCase()))}.` : 'We won’t ask you to do it again.'} high={mid} pictures={<On tone="room"><Shot id={stood('aside')} phase={0.001} label="Someone standing" /></On>}
    footer={<><Button testID="alone-next" label="Go on with the rest" onPress={() => { k.patch({ hurts }); finish({ state: 'hurt', ...(hurt ? { where: places.find((x) => x.id === hurt)!.name.toLowerCase() } : null) }, hurts); }} /><Button kind="quiet" testID="alone-stop" label="Stop for today" onPress={() => { k.patch({ hurts }); k.say(id, { state: 'hurt' }); k.remember({ draft: undefined }); stop(); }} /></>}>
    <Txt tone="soft">If it’s sudden, severe or getting worse, have it looked at before you train.</Txt><Button kind="plain" small testID="alone-help" label="When to get help" onPress={() => go('get-help')} style={styles.start} /></Screen>;

  function unwell() { k.patch({ unwell: true }); past.current = []; setNow({ step: 'signs', side }); }
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  fill: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' as const }, facts: { gap: space.s4, paddingTop: space.s8 }, stopLine: { paddingTop: space.s4 }, mid: { textAlign: 'center' as const },
  edge: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...at.edge, borderColor: c.action }, tiles: { flexDirection: roomy ? 'column' : 'row', ...at.tiles, marginHorizontal: -size.gutter, paddingTop: space.s8 }, tile: roomy ? { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingRight: space.s16 } : at.halfWide, tilePic: { ...(roomy ? at.tileRow : short ? at.tileShort : at.tile), overflow: 'hidden' }, tileWords: { ...at.tileWords, textAlign: 'center' as const }, tick: { position: 'absolute', ...at.tickSpot, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  beside: { flexDirection: 'row', gap: space.s16, paddingTop: space.s8 }, under: { gap: space.s16, paddingTop: space.s8 }, amount: { gap: space.s8 }, amountOne: { paddingTop: space.s12, paddingHorizontal: space.s32 }, list: { gap: space.s8 }, two: { flexDirection: roomy ? 'column' : 'row', gap: space.s8, justifyContent: 'center' }, grow: { flexGrow: 1 }, signs: { gap: space.s16, paddingBottom: space.s24 }, sign: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, dot: { ...at.dot, backgroundColor: c.stop },
}));
