// One place, tried out. The map's person does it, large; the steps and the answer come up from the bottom. Every answer is kept at once,
// so stopping here and coming back another day goes on where it was. One person stays on the page and goes from one movement to the next.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { lift, working } from '../../daylight/shared/tokens';
import { muscles } from '../../movements/data/muscles';
import { movementById } from '../../movements/data/movements';
import { Mover } from '../../movements/figure/Mover';
import type { Place } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Buttons, Chip, Chips, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing, useSpot } from '../../whole/place';
import { Amount } from '../Amount';
import { AFTER, places, WAYS_OUT } from '../before';
import { askOf, figureOf, forPerson, SIDES, type CheckId, type Side } from '../checks';
import { cameraOffers, EFFORT_ASK, effortName, pickOf, sayAnswer, TAPE, type Answer, type Effort, type Said } from '../results';
import { unsure } from '../tokens';
import { ours } from './body';
import { Choice, Choices, Digits, Far, Link, Panel, Sky, Top } from './parts';
import { useTurn } from './Standing';
import { k, sizes } from './tokens';
import { useMap, type Draft, type Step } from './useMap';
import { callOf, cap, doneOf, placeName } from './words';

type At = { step: Step; side: Side };
/** The way through one check. */
export function wayOf(id: CheckId, sided: boolean, asks: boolean, timed: boolean): At[] {
  const go: Step = timed ? 'count' : 'try', one = (side: Side): At[] => [{ step: 'try', side }, ...(go === 'count' ? [{ step: 'count', side } as At] : []), { step: 'answer', side }];
  return [{ step: 'about', side: 'left' }, { step: 'how', side: 'left' }, ...(id === 'shoulders' ? [{ step: 'try', side: 'left' }, { step: 'answer', side: 'left' }, { step: 'answer', side: 'right' }] as At[] : sided ? SIDES.flatMap(one) : one('left')), ...(asks ? [{ step: 'more', side: 'left' } as At] : []), { step: 'after', side: 'left' }];
}
/** Someone who measured their first side with a tape measures the other one too. */
const seat = (id: CheckId, d: Draft): Draft => (id === 'ankles' && d.step === 'answer' && typeof (d[d.side] ?? (d.side === 'right' ? d.left : undefined)) === 'number' ? { ...d, step: 'tape' } : d);
/** What the page is about, in color: moving along, holding still, strength, and what someone found. */
const toneOf = (kind: string, id: CheckId, asks: boolean) => (asks ? 'found' : id === 'side' || kind === 'balance' ? 'steady' : kind === 'strength' ? 'strong' : 'move');
export function Do({ p }: { p: Params }) {
  const { s, go, back } = useForm(), map = useMap(), id = (p.id as CheckId) ?? 'shoulders', check = forPerson(s, id), styles = useStyles(), { calm, short, narrow } = useLook(), { bottom } = useSpot(), { height } = useWindowDimensions(), hand = useTurn(0);
  const timed = check.count?.unit === 'sec', way = useMemo(() => wayOf(id, check.sided, !!(check.hands || check.effort), timed), [id, check.sided, check.hands, check.effort, timed]);
  const edit = p.edit === '1', kept = map.more.drafts?.[id], was = map.said[id], [draft, setDraft] = useState<Draft>(() => seat(id, { step: 'about', side: 'left', ...(edit && was ? { left: was.left, right: was.right, count: was.count, hands: was.hands, effort: was.effort } : null), ...kept, ...(p.step ? { step: p.step as Step } : null), ...(p.side ? { side: p.side as Side } : null) }));
  const { step, side } = draft, [at] = useState(() => new Animated.Value(0)), [head, setHead] = useState(0), [foot, setFoot] = useState(0);
  useEffect(() => { Animated.timing(at, { toValue: 1, duration: calm ? 1 : k.zoom, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [at, calm]);
  // A new movement starts from its own view again; the person walks over to it by themself.
  const figure = ours(figureOf(s, id, side)), item = movementById[figure], showing = useShowing(), last = useRef(figure); useEffect(() => { if (last.current !== figure) { last.current = figure; hand.to(0); } }, [figure, hand]);

  const asking = !['ways', 'camera', 'easier', 'unseen', 'where'].includes(step), write = (d: Draft) => { setDraft(d); if (!edit) map.draft(id, d); };
  /** Aside for a moment, without losing the place. */ const [from, setFrom] = useState<Step>('about');
  const aside = (to: Step) => { if (asking) setFrom(step); setDraft({ ...draft, step: to }); };
  const here = step === 'tape' ? 'answer' : step, index = way.findIndex((x) => x.step === here && (x.side === side || ['about', 'how', 'more', 'after'].includes(x.step)));
  const finish = (d: Draft) => { const said: Said = { state: 'done', ...(check.sided ? { left: d.left ?? 'unsure', right: d.right ?? 'unsure' } : { count: d.count ?? 'unsure' }), ...(check.hands ? { hands: d.hands } : null), ...(check.effort ? { effort: d.effort } : null), ...(map.camera ? { camera: true } : null) }; map.draft(id, null); map.say(id, said); back(); };
  const move = (by: 1 | -1, d: Draft = draft) => {
    if (edit) { const list = way.filter((x) => x.step === 'answer' || x.step === 'more'), i = list.findIndex((x) => x.step === here && x.side === side) + by; if (i < 0) { back(); return; } if (i >= list.length) finish(d); else setDraft(seat(id, { ...d, ...list[i] })); return; }
    const next = way[index + by]; if (!next) { if (by < 0) back(); return; }
    // Going back never starts a count by itself.
    write(seat(id, { ...d, ...(by < 0 && next.step === 'count' ? way[index - 2] : next) }));
  };
  const goBack = () => (asking ? move(-1) : setDraft({ ...draft, step: from === 'count' ? 'try' : from }));
  /** The map itself shows what was kept and where to go on. */ const stop = back;
  const leave = (said: Said) => { map.draft(id, null); map.say(id, said); back(); };
  const answer = (a: Answer) => move(1, check.sided ? { ...draft, [side]: a } : { ...draft, count: a as number | 'unsure' });
  const unwell = () => { map.patch({ unwell: true }); finish(draft); go('unwell'); };

  /** A number is put right under the person, a question fills the page, and everything else comes up from the bottom. */ const number = (step === 'answer' && !check.choices) || step === 'tape', asks = step === 'more' || step === 'after', open = number || step === 'try' || step === 'count', box = open ? height - head - foot : height - Math.max(0, foot - sizes.panel.borderTopLeftRadius), offer = map.camera ? cameraOffers[id] : null;
  const ways = <View style={styles.row}>{step === 'try' ? <Button kind="quiet" small style={styles.light} testID="hurts" label="Something hurts" onPress={() => aside('where')} /> : null}<Button kind="plain" small testID="skip" label="Skip it" spoken={`Skip ${check.name}`} onPress={() => leave({ state: 'skipped' })} /><Button kind="plain" small testID="ways" label="Can’t do it?" onPress={() => aside('ways')} /></View>, said = check.sided ? draft[side] : draft.count;
  let inside: ReactNode = null, foots: ReactNode = null;
  if (step === 'about') {
    inside = <><View><Txt role="exerciseTitle" accessibilityRole="header">{check.name}</Txt><Txt role="meta" tone="soft">{`${cap(check.need.toLowerCase())}. About ${check.minutes} ${check.minutes === 1 ? 'minute' : 'minutes'}.`}</Txt></View>
      {/* The same colors as on the person, in words. */}
      <View accessible style={styles.works}>{([['main', item.main], ['help', item.also]] as const).filter(([, list]) => list.length).map(([kind, list]) => <View key={kind} style={styles.work}><View style={[sizes.key, { backgroundColor: working[kind][1] }]} /><Txt role="meta">{`${kind === 'main' ? 'Works' : 'Helping'}: ${list.map((m) => muscles[m].short.toLowerCase()).join(' and ')}`}</Txt></View>)}</View>
      <View><Txt>{check.why}</Txt><Txt tone="soft">{`${check.life} asks the same of you.`}</Txt></View><View><Txt role="meta" tone="soft">What it can change</Txt><Txt>{check.changes}</Txt></View>
      <Tap testID="camera" label={map.camera ? 'The camera is on. Change it' : 'See yourself with the camera. Optional'} onPress={() => aside('camera')} style={styles.camera}><Icon name="camera" tone="action" /><Txt role="bodyStrong" tone="action" style={styles.grow}>{map.camera ? 'The camera is on' : 'Want to see yourself?'}</Txt></Tap></>;
    foots = <><Button testID="do-how" label="Show me how" onPress={() => move(1)} />{ways}</>;
  } else if (step === 'how') {
    inside = <><Txt role="sectionTitle" accessibilityRole="header">How it goes</Txt>{check.steps.map((x, i) => <View key={x} style={styles.step}><View style={styles.number}><Txt role="bodyStrong" tone="action" digits maxFontSizeMultiplier={1.2}>{String(i + 1)}</Txt></View><Txt style={styles.grow}>{x}</Txt></View>)}<Txt tone="care">{check.stop}</Txt><Txt tone="soft">{`Easier: ${check.easier.charAt(0).toLowerCase()}${check.easier.slice(1)}`}</Txt></>;
    foots = <><Button testID="do-try" label="I’m ready" onPress={() => move(1)} />{ways}</>;
  } else if (step === 'answer') {
    const note = offer && 'unsure' in offer ? offer.unsure : offer && 'count' in offer ? `The camera counted ${offer.count}. Change it if that’s not right.` : null;
    const ask = askOf(check, side), seen = note ? <View style={styles.camera}><Icon name="camera" tone="action" /><Txt role="meta" style={styles.grow}>{`${note} Sample.`}</Txt></View> : null;
    if (check.choices) inside = <><Txt role="sectionTitle" accessibilityRole="header" testID="ask">{ask}</Txt>{seen}
      <Choices label={ask}>{check.choices.map((x) => <Choice key={x.id} testID={`answer-${x.id}`} label={x.label} on={pickOf(id, said) === x.id} onPress={() => answer(x.id)} />)}<Choice dashed testID="answer-unsure" label="Not sure" on={said === 'unsure'} onPress={() => answer('unsure')} /></Choices>
      {id === 'ankles' ? <Button kind="plain" small icon="ruler" testID="tape" label={TAPE.open} onPress={() => setDraft({ ...draft, step: 'tape' })} /> : null}</>;
    else { inside = <><Txt role={short ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header" testID="ask">{ask}</Txt>{seen}</>; foots = <Counted key={side} value={typeof said === 'number' ? said : offer && 'count' in offer ? offer.count : check.count!.from} unit={check.count!.unit === 'sec' ? 'seconds' : 'times'} max={check.count!.max} onNext={answer}>{ways}</Counted>; }
  } else if (step === 'tape') {
    const ask = TAPE.ask.replace('@', side);
    inside = <Txt role={short ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header" testID="ask">{ask}</Txt>;
    foots = <Counted key={side} value={typeof said === 'number' ? said : TAPE.from} unit="inches" max={TAPE.max} onNext={answer}><View style={styles.row}><Button kind="plain" small testID="tape-pick" label="Without a tape measure" onPress={() => setDraft({ ...draft, step: 'answer' })} /></View></Counted>;
  } else if (step === 'more') {
    const ready = (!check.hands || draft.hands !== undefined) && (!check.effort || !!draft.effort);
    inside = <>{check.hands ? <View style={styles.ask}><Txt role="sectionTitle" accessibilityRole="header">Did your hands help?</Txt><View style={styles.pair}>{([[false, 'No'], [true, 'Yes']] as const).map(([v, name]) => <View key={name} style={styles.grow}><Choice light testID={`hands-${name.toLowerCase()}`} label={name} on={draft.hands === v} onPress={() => setDraft({ ...draft, hands: v })} /></View>)}</View></View> : null}
      <View style={styles.ask}><Txt role="sectionTitle" accessibilityRole="header">{EFFORT_ASK}</Txt><Choices label={EFFORT_ASK}>{(['easy', 'okay', 'hard'] as Effort[]).map((e) => <Choice light key={e} testID={`effort-${e}`} label={effortName[e]} on={draft.effort === e} onPress={() => setDraft({ ...draft, effort: e })} />)}</Choices></View></>;
    foots = <Button testID="more-next" label="Next" disabled={!ready} onPress={() => move(1)} />;
  } else if (step === 'after') {
    inside = <><Far>{AFTER.title}</Far>
      <View style={styles.said}>{(check.sided ? SIDES : [null]).map((x) => <Tap key={x ?? 'all'} testID={`change-${x ?? 'count'}`} label={`${x ? `Your ${x}, ` : ''}${sayAnswer(id, x ? draft[x] ?? 'unsure' : draft.count ?? 'unsure')}. Change it`} onPress={() => write(seat(id, { ...draft, step: 'answer', side: x ?? 'left' }))} style={styles.saidOne}><View style={styles.grow}>{x ? <Txt role="meta" tone="soft">{`Your ${x}`}</Txt> : null}<Txt role="bodyStrong">{cap(sayAnswer(id, x ? draft[x] ?? 'unsure' : draft.count ?? 'unsure'))}</Txt></View><Icon name="pencil" tone="action" box={size.iconSmall} /></Tap>)}</View>
      <View style={styles.bottom}><Choices label={AFTER.title}><Choice light testID="after-fine" label={AFTER.fine} onPress={() => finish(draft)} /><Choice light testID="after-hurt" label={AFTER.hurt} onPress={() => aside('where')} /><Choice light testID="after-unwell" label={AFTER.unwell} onPress={unwell} /></Choices></View></>;
  } else if (step === 'ways') {
    inside = <><Txt role="sectionTitle" accessibilityRole="header">That’s fine</Txt><View style={styles.ways}>{WAYS_OUT.filter((x) => x.id !== 'unseen' || map.camera).map((x) => <Choice key={x.id} testID={`way-${x.id}`} label={x.name} sub={x.then} onPress={() => (x.id === 'skipped' ? leave({ state: 'skipped' }) : x.id === 'cant' ? (draft.easier ? leave({ state: 'cant' }) : setDraft({ ...draft, step: 'easier' })) : setDraft({ ...draft, step: x.id === 'hurt' ? 'where' : 'unseen' }))} />)}</View></>;
  } else if (step === 'easier') {
    inside = <><Txt role="meta" tone="soft">An easier way</Txt><Txt role="exerciseTitle" accessibilityRole="header">{check.easier}</Txt><Txt tone="soft">It counts just the same.</Txt></>;
    foots = <><Button testID="easier-try" label="Try it this way" onPress={() => write({ ...draft, easier: true, step: 'try' })} /><Button kind="plain" small testID="easier-leave" label="Leave it out today" onPress={() => leave({ state: 'cant' })} /></>;
  } else if (step === 'unseen') {
    inside = <><Txt role="exerciseTitle" accessibilityRole="header">Couldn’t see this one</Txt><Txt>That happens with many home videos. It’s nothing you did.</Txt><Txt tone="soft">Do it without the camera and say how it went. Your plan comes out the same.</Txt></>;
    foots = <><Button testID="unseen-try" label="Do it without the camera" onPress={() => { map.patch({ camera: false }); setDraft({ ...draft, step: 'try' }); }} /><Button kind="plain" small testID="unseen-leave" label="Leave it out today" onPress={() => leave({ state: 'unseen' })} /></>;
  } else if (step === 'where') {
    const hurt = (place?: Place) => { map.patch({ hurts: place && !map.hurts.includes(place) ? [...map.hurts, place] : map.hurts }); leave({ state: 'hurt', ...(place ? { where: places.find((x) => x.id === place)?.name.toLowerCase() } : null) }); };
    inside = <><View><Txt role="sectionTitle" accessibilityRole="header">Stop here. Where does it hurt?</Txt><Txt tone="soft">We’ll leave that part alone.</Txt></View><Chips label="Where it hurts">{places.map((x) => <Chip key={x.id} testID={`where-${x.id}`} label={x.name} onPress={() => hurt(x.id)} />)}<Chip testID="where-other" label="Somewhere else" onPress={() => hurt()} /></Chips><Link icon="shield-alert" tone="stop" title="Sudden or very bad?" sub="When to get help" onPress={() => go('get-help')} /></>;
  } else if (step === 'camera') {
    inside = <><Txt role="exerciseTitle" accessibilityRole="header">See yourself while you move</Txt><Txt>It’s optional. Without it you do the same checks and get the same plan.</Txt><Txt tone="soft">{id === 'chair' ? 'It can count how many times you get up, and you put it right if it’s wrong.' : 'It only lets you see yourself. You say how it went.'}</Txt></>;
    foots = <Buttons><Button fill kind="quiet" testID="camera-off" label="No camera" onPress={() => { map.patch({ camera: false }); setDraft({ ...draft, step: from }); }} /><Button fill kind="quiet" testID="camera-on" label="Use the camera" onPress={() => { map.patch({ camera: true }); setDraft({ ...draft, step: from }); }} /></Buttons>;
  }
  const grown = at.interpolate({ inputRange: [0, 1], outputRange: [calm ? 1 : 1.16, 1] }), tops = <Top coach={false} onBack={goBack} onClose={stop} closeLabel="Stop here for now. What you did is kept" middle={<Txt role="bodyStrong" maxFontSizeMultiplier={1.3}>{placeName[id]}{check.sided && ['try', 'count', 'answer', 'tape'].includes(step) && id !== 'shoulders' ? `, ${side}` : ''}</Txt>} />;
  const high = (set: (n: number) => void) => (e: LayoutChangeEvent) => set(Math.round(e.nativeEvent.layout.height)), counted = !!check.count && !timed;
  return <Sky testID="check-do" tone={toneOf(check.kind, id, asks)}>
    {asks ? <>{tops}<ScrollView key={`${step}-${side}`} contentContainerStyle={[styles.asks, { paddingBottom: bottom }]}><Arrive side={20} rise={0} style={styles.asking}>{inside}{foots ? <View style={styles.bottom}>{foots}</View> : null}</Arrive></ScrollView></> : <>
      {/* The one person. They stay while the words around them change. */}
      <View style={[styles.stage, { top: open ? head : 0, height: Math.max(0, box) }]} {...hand.pan}>{box > k.stageLeast && (!open || head) ? <Animated.View style={[styles.person, !open && { top: size.target + space.s32 + space.s24 }, { transform: [{ scale: grown }] }]}><Mover hero item={item} playing={showing && !calm} turn={hand.turn} warm={1} label={`${item.name}, shown by a person`} /></Animated.View> : null}
        {step === 'try' && map.camera ? <View style={[styles.sample, lift.low, short ? sizes.cameraShort : sizes.camera]} accessible accessibilityLabel="A sample picture where you would see yourself"><Pic id={figure.startsWith('check-chair') ? 'sit-to-stand' : figure} box={short ? 76 : 104} plain /><Txt role="caption" tone="soft" maxFontSizeMultiplier={1}>{narrow || short ? 'Sample' : 'You, a sample'}</Txt></View> : null}</View>
      {step === 'count' ? <Count key={side} ended={id === 'balance' ? 'My foot is down' : figure.startsWith('check-lean') ? 'I stepped in' : 'I came down'} max={check.count!.max} top={tops} onHead={setHead} onFoot={setFoot} held={p.n === undefined ? undefined : Number(p.n)} ready={p.ready === undefined ? undefined : Number(p.ready)} call={callOf(s, id, side)} onStop={(n) => move(1, { ...draft, [side]: n })} onCancel={() => move(-1)} onHurts={() => aside('where')} onSkip={() => leave({ state: 'skipped' })} />
        : open ? <View pointerEvents="box-none" style={styles.over}><View onLayout={high(setHead)}>{tops}<View style={styles.call}>{step === 'try' ? <><Far testID="call">{callOf(s, id, side)}</Far>{counted || !short ? <Txt>{counted ? check.stop : check.cues[0]}</Txt> : null}</> : inside}</View></View><View pointerEvents="none" style={styles.grow} />
          <View onLayout={high(setFoot)} style={[styles.foot, { paddingBottom: bottom }]}>{step !== 'try' ? foots : <>{timed ? <Button testID="start-count" icon="play" label="Start the count" onPress={() => move(1)} /> : <Button testID="tried" label={doneOf(id, side)} onPress={() => move(1)} />}{ways}</>}</View></View>
        : <>{tops}<Panel key={`${step}-${side}`} testID={`panel-${step}`} most={short ? k.panelShort : k.panel} footer={foots ?? (step === 'answer' ? ways : null)} onHigh={setFoot}>{inside}</Panel></>}</>}
  </Sky>;
}

/** A number someone can put right with the app's own control, then move on. */
function Counted({ value, unit, max, onNext, children }: { value: number; unit: 'times' | 'seconds' | 'inches'; max: number; onNext: (a: Answer) => void; children?: ReactNode }) {
  const [n, setN] = useState(value), styles = useStyles();
  return <><View style={styles.amount}><Amount value={n} max={max} unit={n === 1 ? { times: 'time', seconds: 'second', inches: 'inch' }[unit] : unit} label={{ times: 'Times', seconds: 'Seconds', inches: 'Inches' }[unit]} onChange={setN} /></View>
    <Buttons><Button fill kind="quiet" style={unsure} testID="answer-unsure" label="Not sure" onPress={() => onNext('unsure')} /><Button fill testID="answer-next" label="That’s right" onPress={() => onNext(n)} /></Buttons>{children}</>;
}
/** A short countdown, then the seconds, as large as they go. One big stop. Nobody reads or types while they stand on one leg. */
function Count({ ended, max, held, ready, call, top, onHead, onFoot, onStop, onCancel, onHurts, onSkip }: { /** On the big button. */ ended: string; max: number; /** Stands still at this second, for a picture. */ held?: number; ready?: number; call: string; top: ReactNode; /** How much room is left for the person. */ onHead: (height: number) => void; onFoot: (height: number) => void; onStop: (seconds: number) => void; onCancel: () => void; onHurts: () => void; onSkip: () => void }) {
  const styles = useStyles(), { bottom } = useSpot(), began = useRef(Date.now()), still = held !== undefined || ready !== undefined, [now, setNow] = useState(held ?? (ready === undefined ? -k.ready : -ready)), over = useRef(false), going = now >= 0, secs = Math.max(0, Math.floor(now)), stop = useRef(onStop); stop.current = onStop;
  useEffect(() => { if (still) return undefined; const timer = setInterval(() => { const t = (Date.now() - began.current) / 1000 - k.ready; if (t >= max && !over.current) { over.current = true; clearInterval(timer); stop.current(max); } else setNow(t); }, k.tick); return () => clearInterval(timer); }, [still, max]);
  return <View pointerEvents="box-none" style={styles.over}><View onLayout={(e) => onHead(Math.round(e.nativeEvent.layout.height))}>{top}<View style={styles.counting}><Txt role="sectionTitle" maxFontSizeMultiplier={1.3} style={styles.center}>{going ? call : 'Get into place'}</Txt><Digits value={going ? secs : Math.ceil(-now)} /><Txt tone="soft" maxFontSizeMultiplier={1.3}>{going ? `of ${max} seconds` : 'then the count starts'}</Txt>
      <View accessibilityLiveRegion="polite" style={styles.heard}><Txt role="caption" maxFontSizeMultiplier={1}>{going ? (secs % 5 === 0 ? `${secs} seconds` : '') : 'Starting soon'}</Txt></View></View></View><View pointerEvents="none" style={styles.grow} />
    <View onLayout={(e) => onFoot(Math.round(e.nativeEvent.layout.height))} style={[styles.foot, { paddingBottom: bottom }]}><Tap testID="stop" label={going ? 'Stop the count' : 'Not yet, go back'} onPress={() => { if (over.current) return; over.current = true; if (going) onStop(Math.min(max, secs)); else onCancel(); }} down={styles.stopDown} style={[styles.stop, !going && styles.stopSoft]}><Txt role="exerciseTitle" tone={going ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.3}>{going ? ended : 'Not yet'}</Txt></Tap>
      <View style={styles.row}><Button kind="quiet" small style={styles.light} testID="hurts" label="Something hurts" onPress={onHurts} /><Button kind="plain" small testID="skip" label="Skip it" onPress={onSkip} /></View></View></View>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' }, call: { paddingHorizontal: space.s24, gap: space.s4 }, stage: { position: 'absolute', left: 0, right: 0 }, over: { flex: 1 }, row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: space.s4 }, person: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sample: { position: 'absolute', right: space.s16, top: space.s12, backgroundColor: c.panel, borderColor: c.panel, alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden', paddingBottom: space.s4 },
  asks: { flexGrow: 1, paddingHorizontal: space.s24, paddingTop: space.s16 }, asking: { flexGrow: 1, gap: space.s24 }, bottom: { marginTop: 'auto' }, said: { gap: space.s4 }, saidOne: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button },
  light: { backgroundColor: c.panel },
  works: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s16, rowGap: space.s4 }, work: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s8 }, step: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, number: { ...sizes.number, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center' }, camera: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.buttonSmall }, ask: { gap: space.s12 }, pair: { flexDirection: 'row', gap: space.s8 }, ways: { gap: space.s8 }, amount: { ...sizes.well, flexDirection: 'row', zIndex: 2, backgroundColor: c.panel },
  counting: { alignItems: 'center', paddingHorizontal: space.s24 }, heard: { position: 'absolute', opacity: 0 }, stop: { ...sizes.stop, ...(short ? sizes.stopShort : null), backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16, marginTop: roomy ? space.s8 : 0 }, stopSoft: { backgroundColor: c.panel }, stopDown: { backgroundColor: c.actionDown },
}));
