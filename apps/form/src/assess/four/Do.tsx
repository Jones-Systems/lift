// One check, from what it is for to how it was. Left, then right, then both beside each other, and the person says what they see.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { listed } from './words';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import type { Place } from '../../whole/core/care';
import { Button, Buttons, Chip, Chips, Icon, Row, Slide, Stepper, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { AFTER, places, WAYS_OUT } from '../before';
import { askOf, checkById, checks, figureOf, forPerson, leftOut, type CheckId, type Side } from '../checks';
import { cameraOffers, effortName, sayAnswer, type Answer, type Effort, type Said } from '../results';
import { useCheck } from '../useCheck';
import { Hold } from './Hold';
import { CLIP, filmed, phaseAt, seen } from './moves';
import { AnswerShot, Captions, Duo, Plain, Sample, Screen, Shot, Steps, useHigh, useWide } from './parts';
import { at } from './tokens';

type Step = 'show' | 'do' | 'hold' | 'look' | 'answer' | 'hands' | 'after' | 'out' | 'easier' | 'where' | 'alone' | 'unseen';
type At = { step: Step; side: Side };
/** What was said so far in the check under way, so stopping halfway keeps it. */
export type Draft = { id: CheckId; step: Step; side: Side; left?: Answer; right?: Answer; count?: number | 'unsure'; hands?: boolean };
const unsure: Answer = 'unsure', neither = Object.fromEntries((['left', 'right'] as const).map((x) => [x, unsure])) as Pick<Draft, 'left' | 'right'>;
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
/** Both arms go up together, so that check is done once and answered for each side. */
const once = (id: CheckId) => id === 'shoulders' || !checkById[id].sided;

export function Do({ p }: { p: Params }) {
  const k = useCheck(), { s, go, back, home, say } = useForm(), { roomy, short } = useLook(), styles = useStyles(), kept = k.more.draft as Draft | undefined;
  const id = (checkById[p.id as CheckId] ? p.id : k.next?.id ?? 'shoulders') as CheckId, check = forPerson(s, id), timed = check.count?.unit === 'sec', wide = useWide(id), was = k.said[id], again = kept?.id === id && !p.step ? kept : undefined, cam = k.camera;
  const [now, setNow] = useState<At>({ step: (p.step as Step) ?? (again?.step === 'hold' ? 'do' : again?.step) ?? 'show', side: (p.side as Side) ?? again?.side ?? 'left' }), past = useRef<At[]>([]);
  const [given, setGiven] = useState<Pick<Draft, 'left' | 'right' | 'count' | 'hands'>>(() => ({ left: (p.left as Answer) ?? again?.left ?? was?.left, right: (p.right as Answer) ?? again?.right ?? was?.right, count: again?.count ?? was?.count, hands: again?.hands ?? was?.hands }));
  const [asking, setAsking] = useState<Side | null>(null), [t, setT] = useState(Number(p.t ?? 0.45)), [easy, setEasy] = useState(false), [hurt, setHurt] = useState<Place | null>((p.where as Place) ?? null);
  const { step, side } = now, high = useHigh(), low = useHigh('low'), mid = useHigh('mid'), who = cam ? 'you' : 'guide';
  const total = checks.filter((c) => !leftOut(s, c.id, k.hurts) || k.said[c.id]).length, count = `${Math.min(total, checks.filter((c) => c.id !== id && k.said[c.id]).length + 1)} of ${total}`;
  // Stopping halfway keeps the last answer.
  useEffect(() => { k.remember({ draft: { id, ...now, ...given } satisfies Draft }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, now, given]);

  const to = (next: Step, on: Side = side) => { past.current.push(now); setNow({ step: next, side: on }); setAsking(null); };
  const undoStep = () => { let last = past.current.pop(); while (last?.step === 'hold') last = past.current.pop(); if (last) setNow(last); else back(); }; // Never back into a count that starts by itself.
  const stop = () => { home(); say('Kept. Pick up any time from Today.'); };
  const finish = (said: Said, hurts = k.hurts) => {
    k.say(id, { ...said, ...(cam && said.state === 'done' ? { camera: true } : null) }); k.remember({ draft: undefined });
    // A changed answer waits for a yes again before it reaches the plan.
    if (p.edit) { if (k.applied) k.patch({ applied: false }); back(); return; }
    const next = checks.find((c) => c.id !== id && !k.said[c.id] && !leftOut(s, c.id, hurts));
    if (next) go('check-do', { id: next.id }); else { k.finish(); home(); go('check-seen'); }
  };
  const done = (effort?: Effort): Said => (check.sided ? { state: 'done', left: given.left ?? 'unsure', right: given.right ?? 'unsure' } : { state: 'done', count: given.count ?? 'unsure', ...(check.hands ? { hands: given.hands ?? true } : null), ...(effort ? { effort } : null) });
  const afterTry = () => { if (!once(id) && side === 'left') to('do', 'right'); else to(cam ? 'look' : 'answer'); };
  const frame = { count, onBack: undoStep, onStop: stop, camera: true, step: `${id}${step}${side}` }, guide = (x: Side) => figureOf(s, id, x);
  const out = <Button kind="plain" testID="way-out" label="I can’t, or something’s wrong" onPress={() => to('out')} />;
  const pair = (moving: boolean, tall = high) => <Duo high={tall} wide={wide}><Shot playing={moving} id={id === 'shoulders' ? seen(s, 'guide', id, 'left', 'touch', 'touch') : guide('left')} label={`${check.name}, left side`} /><Shot playing={moving} id={guide('right')} label={`${check.name}, right side`} /></Duo>;

  if (step === 'show') return <Screen {...frame} testID="check-show" title={check.name} line={check.why} high={high}
    pictures={check.sided ? pair(true) : <Shot playing id={guide('left')} label={`${check.name}, shown by a person`} />}
    footer={<><Button testID="show-next" label={once(id) ? 'Show me how' : 'Start with your left'} onPress={() => to('do', 'left')} />{out}</>}>
    <View style={styles.facts}><Txt role="bodyStrong">What it can change</Txt><Txt>{check.changes}</Txt><Txt tone="soft" style={styles.stopLine}>{`You need ${check.need.toLowerCase()}.`}</Txt></View></Screen>;

  if (step === 'do') return <Screen {...frame} testID="check-do" title={once(id) ? check.name : timed && id === 'balance' ? `Stand on your ${side} leg` : `Your ${side} side`} high={once(id) || side === 'left' ? mid : high}
    pictures={<Shot playing id={guide(side)} label={`${check.name}, ${once(id) ? 'shown by a person' : `${side} side, shown by a person`}`} />}
    footer={<><Button testID="do-next" icon={cam ? 'camera' : undefined} label={cam ? (once(id) ? 'Film it' : `Film your ${side}`) : timed ? 'Start' : once(id) ? 'I’ve done it' : `Done with my ${side}`} onPress={() => (timed || cam ? to('hold') : afterTry())} />{out}</>}>
    {easy ? <Txt role="bodyStrong">{check.easier}</Txt> : null}{once(id) || side === 'left' ? <Steps steps={check.steps} /> : <Txt tone="soft">The same again, on your other side.</Txt>}<Txt style={styles.stopLine}>{check.stop}</Txt></Screen>;

  if (step === 'hold') return <Hold key={side} id={id} side={side} sided={check.sided && !once(id)} figure={cam ? seen(s, 'you', id, side, filmed(id, side), filmed(id, side === 'left' ? 'right' : 'left')) : guide(side)} who={who} timed={timed} max={check.count?.unit === 'sec' ? check.count.max : id === 'chair' ? 30 : 12} at={p.sec ? Number(p.sec) : undefined} ended={p.ended === '1'}
    onBack={undoStep} onDone={(sec) => { if (timed && !cam) setGiven((g) => ({ ...g, [side]: sec })); afterTry(); }} />;

  if (step === 'look') {
    const view = short ? mid : high, offer = cameraOffers[id], phase = phaseAt(id, t), film = (x: Side) => <AnswerShot near check={id} side={x} who="you" answer={filmed(id, x)} beside={filmed(id, x === 'left' ? 'right' : 'left')} phase={phase} />;
    return <Screen {...frame} testID="check-look" title={check.sided ? 'See both sides' : 'See yourself'} line={check.sided ? ('unsure' in offer ? offer.unsure : undefined) : 'Your first one beside your last.'} high={view}
      pictures={<><Duo high={view} wide={wide}>{check.sided ? [film('left'), film('right')] : [<Shot key="a" id={seen(s, 'you', id)} who="you" phase={phase} label="Sample picture, your first one" />, <Shot key="b" id={seen(s, 'you', id)} who="you" phase={phase} label="Sample picture, your last one" />]}</Duo><Sample /></>}
      captions={<Captions items={check.sided ? [{ title: 'Left' }, { title: 'Right' }] : [{ title: 'First' }, { title: 'Last' }]} />}
      footer={<><Button testID="look-next" label="Say what you see" onPress={() => to('answer')} /><Button kind="plain" testID="look-again" label="Film it again" onPress={() => to('do', 'left')} /></>} tight>
      <Slide testID="look-slide" label="Move through both pictures" value={t} min={0} max={1} step={0.02} say={(x) => (timed ? `${Math.round(x * CLIP[id as 'balance' | 'side'])} seconds` : `${Math.round(x * 100)} percent of the way`)} onChange={setT} /></Screen>;
  }

  if (step === 'answer' && check.choices) {
    const turn: Side | null = asking ?? (given.left === undefined ? 'left' : given.right === undefined ? 'right' : null), other = (x: Side): Side => (x === 'left' ? 'right' : 'left');
    const shown = (x: Side) => <Tap key={x} testID={`pick-${x}`} label={`${cap(x)}, ${sayAnswer(id, given[x])}. Change it`} chosen={turn === x} onPress={() => setAsking(x)} style={styles.fill}>
      <AnswerShot near check={id} side={x} who={who} answer={cam ? filmed(id, x) : given[x]} beside={cam ? filmed(id, other(x)) : given[other(x)]} />{turn === x ? <View pointerEvents="none" style={styles.edge} /> : null}</Tap>;
    const pick = (a: Answer) => { if (!turn) return; setGiven((g) => ({ ...g, [turn]: a })); setAsking(null); };
    return <Screen {...frame} testID="check-answer" step={`${id}answer`} title={turn ? askOf(check, turn) : 'Your left and your right'} line={turn ? undefined : 'Tap a side to change it.'} high={turn ? low : high} tight
      pictures={<><Duo high={turn ? low : high} wide={wide}>{[shown('left'), shown('right')]}</Duo>{cam ? <Sample /> : null}</>}
      captions={short && turn ? null : <Captions items={(['left', 'right'] as const).map((x) => ({ title: cap(x), sub: given[x] === undefined ? (turn === x ? 'Which one looks like you?' : 'Next') : cap(sayAnswer(id, given[x])), testID: `said-${x}` }))} />}
      footer={turn ? <Button kind="quiet" testID="answer-unsure" label="Not sure" onPress={() => pick('unsure')} /> : <Button testID="answer-next" label="That’s what I saw" onPress={() => to('after')} />}>
      {turn ? <View style={styles.tiles}>{check.choices.map((x) => <Tap key={x.id} role="radio" testID={`answer-${x.id}`} label={x.label} chosen={given[turn] === x.id} onPress={() => pick(x.id)} style={styles.tile}>
        <View style={styles.tilePic}><AnswerShot near tile check={id} side={turn} answer={x.id} beside={x.id} />{given[turn] === x.id ? <View style={styles.tick}><Icon name="check" tone="onAction" box={size.iconSmall} /></View> : null}</View>
        <View style={roomy ? styles.fill : undefined}><Txt role="bodyStrong" style={roomy ? undefined : styles.tileWords}>{x.label}</Txt></View></Tap>)}</View> : null}
    </Screen>;
  }

  if (step === 'answer' && check.sided) {
    const from = check.count!.from, max = check.count!.max, value = (x: Side) => (typeof given[x] === 'number' ? Number(given[x]) : from), change = (x: Side, by: number) => setGiven((g) => ({ left: value('left'), right: value('right'), ...g, [x]: Math.max(0, Math.min(max, value(x) + by)) }));
    const film = (x: Side) => <AnswerShot near={id === 'balance'} check={id} side={x} who={who} answer={cam ? filmed(id, x) : max} phase={cam ? (id === 'balance' ? Math.min(0.99, (value(x) + 0.9) / CLIP.balance) : 0.4) : undefined} />;
    const keep = () => { setGiven((g) => ({ ...g, left: g.left ?? from, right: g.right ?? from })); to('after'); };
    return <Screen {...frame} testID="check-answer" title={cam ? (id === 'balance' ? 'When did your foot come down?' : 'When did you come down?') : 'Your left and your right'} line={cam ? 'Step each side to that moment.' : 'Change a number if it’s off.'} high={roomy || short ? low : high} tight
      pictures={<><Duo high={roomy || short ? low : high} wide={wide}>{[film('left'), film('right')]}</Duo>{cam ? <Sample /> : null}</>}
      footer={<><Button testID="answer-next" label="That’s right" onPress={keep} /><Button kind="plain" testID="answer-unsure" label="Not sure" onPress={() => { setGiven((g) => ({ ...g, ...neither })); to('after'); }} /></>}>
      <View style={roomy ? styles.under : styles.beside}>{(['left', 'right'] as const).map((x) => <View key={x} style={roomy ? undefined : styles.fill}><Txt role="bodyStrong" style={styles.mid}>{cap(x)}</Txt><View style={styles.stepper}><Stepper testID={`sec-${x}`} label={`Seconds, ${x}`} value={String(value(x))} unit="sec" onDown={() => change(x, -1)} onUp={() => change(x, 1)} downOff={value(x) <= 0} upOff={value(x) >= max} /></View></View>)}</View></Screen>;
  }

  if (step === 'answer') {
    const offer = cameraOffers[id], start = cam && 'count' in offer ? offer.count : check.count!.from, value = typeof given.count === 'number' ? given.count : start, change = (by: number) => setGiven((g) => ({ ...g, count: Math.max(0, Math.min(check.count!.max, value + by)) })), on = () => { setGiven((g) => ({ ...g, count: typeof g.count === 'number' ? g.count : start })); to(check.hands ? 'hands' : 'after'); };
    return <Screen {...frame} testID="check-answer" title={askOf(check)} line={cam ? 'Estimated. Check it before you save.' : undefined} high={roomy || short ? low : high}
      pictures={<><Duo high={roomy || short ? low : high} wide={wide}><Shot id={seen(s, who, id)} who={who} phase={0} /><Shot id={seen(s, who, id)} who={who} phase={0.5} /></Duo>{cam ? <Sample /> : null}</>}
      footer={<><Button testID="answer-next" label="Save" onPress={on} /><Button kind="plain" testID="answer-unsure" label="Not sure" onPress={() => { setGiven((g) => ({ ...g, count: 'unsure' })); to(check.hands ? 'hands' : 'after'); }} /></>}>
      <View style={styles.stepperOne}><Stepper testID="count" label={askOf(check)} value={String(value)} unit={id === 'chair' ? 'times' : 'push-ups'} onDown={() => change(-1)} onUp={() => change(1)} downOff={value <= 0} upOff={value >= check.count!.max} /></View></Screen>;
  }

  const still = check.sided ? <Duo high={low} wide={wide}>{(['left', 'right'] as const).map((x) => <AnswerShot key={x} near={id !== 'side'} check={id} side={x} who={who} answer={given[x]} beside={given[x === 'left' ? 'right' : 'left']} />) as unknown as [React.ReactNode, React.ReactNode]}</Duo> : <Shot id={seen(s, who, id)} who={who} />;
  const quiet = { ...frame, high: low, pictures: <>{still}{cam ? <Sample /> : null}</> };
  if (step === 'hands') return <Screen {...quiet} testID="check-hands" title="Did your hands help you up?" line="Either way is fine. It sets how you start.">
    <View style={styles.list}><Button kind="quiet" testID="hands-no" label="No, just my legs" onPress={() => { setGiven((g) => ({ ...g, hands: false })); to('after'); }} /><Button kind="quiet" testID="hands-yes" label="Yes, my hands helped" onPress={() => { setGiven((g) => ({ ...g, hands: true })); to('after'); }} /></View></Screen>;

  if (step === 'after') return <Screen {...quiet} testID="check-after" title={AFTER.title}>
    <View style={styles.list}>{check.effort ? <Buttons>{(['easy', 'okay', 'hard'] as const).map((e) => <Button key={e} fill={!roomy} kind="quiet" testID={`after-${e}`} label={effortName[e]} style={styles.slim} onPress={() => finish(done(e))} />)}</Buttons> : <Button testID="after-fine" label={AFTER.fine} onPress={() => finish(done())} />}
      <Button kind="quiet" testID="after-hurt" label={AFTER.hurt} onPress={() => to('where')} /><Button kind="quiet" testID="after-unwell" label={AFTER.unwell} onPress={unwell} /></View></Screen>;

  if (step === 'out') return <Screen {...quiet} testID="check-out" title="That’s fine" line="None of these count against you.">
    <Plain>{WAYS_OUT.filter((w) => w.id !== 'unseen' || cam).map((w) => <Row key={w.id} testID={`out-${w.id}`} title={w.name} onPress={() => (w.id === 'cant' ? (easy ? finish({ state: 'cant' }) : to('easier')) : w.id === 'skipped' ? finish({ state: 'skipped' }) : w.id === 'hurt' ? to('where') : to('unseen'))} />)}
      <Row testID="out-unwell" title={AFTER.unwell} tone="stop" onPress={unwell} /></Plain></Screen>;

  const demo = { ...frame, high: mid, pictures: check.sided ? pair(true, mid) : <Shot playing id={guide('left')} /> };
  if (step === 'easier') return <Screen {...demo} testID="check-easier" title="An easier way" line={check.easier}
    footer={<><Button testID="easier-try" label="Try it that way" onPress={() => { setEasy(true); to('do', 'left'); }} /><Button kind="quiet" testID="easier-no" label="Not today" onPress={() => finish({ state: 'cant' })} /></>} />;

  if (step === 'unseen') return <Screen {...demo} testID="check-unseen" title="Do this one without the camera?" line="It’s the same check, and it counts the same."
    footer={<><Button testID="unseen-off" label="Without the camera" onPress={() => { k.patch({ camera: false }); to('do', 'left'); }} /><Button kind="quiet" testID="unseen-again" label="Try the camera again" onPress={() => to('do', 'left')} /><Button kind="plain" testID="unseen-skip" label="Leave it for now" onPress={() => finish({ state: 'unseen' })} /></>} />;

  if (step === 'where') return <Screen {...quiet} testID="check-where" title="Where did it hurt?" line="We’ll leave that part alone from here."
    footer={<Button testID="where-next" label={hurt ? 'Leave it alone' : 'I’d rather not say'} onPress={() => to('alone')} />}>
    <Chips label="Where it hurt">{places.map((x) => <Chip key={x.id} role="radio" testID={`where-${x.id}`} label={x.name} on={hurt === x.id} onPress={() => setHurt(hurt === x.id ? null : x.id)} />)}</Chips></Screen>;

  const hurts = hurt && !k.hurts.includes(hurt) ? [...k.hurts, hurt] : k.hurts, gone = checks.filter((c) => c.id !== id && !k.said[c.id] && !leftOut(s, c.id, k.hurts) && leftOut(s, c.id, hurts));
  return <Screen {...quiet} testID="check-alone" title="Stop there" line={`We won’t ask you to do this one again today.${gone.length ? ` We’ll also leave out ${listed(gone.map((c) => c.name.toLowerCase()))}.` : ''}`}
    footer={<><Button testID="alone-next" label="Go on with the rest" onPress={() => { k.patch({ hurts }); finish({ state: 'hurt', ...(hurt ? { where: places.find((x) => x.id === hurt)!.name.toLowerCase() } : null) }, hurts); }} /><Button kind="quiet" testID="alone-stop" label="Stop for today" onPress={() => { k.patch({ hurts }); k.say(id, { state: 'hurt' }); k.remember({ draft: undefined }); stop(); }} /></>}>
    <Txt tone="soft">If it’s sudden, severe or getting worse, have it looked at before you train.</Txt><Button kind="plain" small testID="alone-help" label="When to get help" onPress={() => go('get-help')} style={styles.start} /></Screen>;

  function unwell() { k.patch({ unwell: true }); k.remember({ draft: undefined }); home(); go('get-help'); }
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  fill: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' as const }, facts: { gap: space.s4, paddingTop: space.s8 }, stopLine: { paddingTop: space.s4 }, mid: { textAlign: 'center' as const },
  edge: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...at.edge, borderColor: c.action }, tiles: { flexDirection: roomy ? 'column' : 'row', ...at.tiles, marginHorizontal: -size.gutter, paddingTop: space.s8 }, tile: roomy ? { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingRight: space.s16 } : at.halfWide, tilePic: { ...(roomy ? at.tileRow : short ? at.tileShort : at.tile), overflow: 'hidden' }, tileWords: { ...at.tileWords, textAlign: 'center' as const }, tick: { position: 'absolute', ...at.tickSpot, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  beside: { flexDirection: 'row', gap: space.s16, paddingTop: space.s8 }, under: { gap: space.s16, paddingTop: space.s8 }, stepper: { flexDirection: 'row' }, stepperOne: { flexDirection: 'row', paddingTop: space.s12, paddingHorizontal: space.s32 }, list: { gap: space.s12, paddingTop: space.s8 }, slim: { paddingHorizontal: space.s8 },
}));
