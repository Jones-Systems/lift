// The same page while the workout runs. The movement being done is open and the rest are folded lines; every set stays in view, and
// the bar at the bottom logs, corrects and moves on without ever changing place.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { helpFor } from '../../whole/core/care';
import { cuesFor, fewerNow, lighterNow, nameOf, plural, sayLoad, saySet, setsDone, skipMove, stopWorkout, swapNow } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { PlannedMove, SetGoal } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { wash } from '../shared/tokens';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { Bar, Two } from './Bar';
import { CueLine, EditCues } from './Cues';
import { liveSet, moreNow, MOST, near } from './edits';
import { useGlance, useOpen } from './glance';
import { Act, Big, each, Last, Link, Sets, Steady, Unfold, type Kind } from './parts';
import { Finder } from './Rows';
import { sizes } from './tokens';

type Fix = { key: string; i: number; draft: SetGoal };
export function Live() {
  const t = useTraining({ anyOrder: true }), { change, s } = useForm(), { ask, send } = useGlance(), styles = useStyles(), { top } = useSpot(), { roomy, short: small } = useLook(), { height } = useWindowDimensions();
  const live = t.live!, [look, setLook] = useState<number | null>(null), [fix, setFix] = useState<Fix | null>(null), [panel, setPanel] = useState(false), [room, setRoom] = useState(height - top), [bar, setBar] = useState(190), [folds, setFolds] = useState<Record<string, number>>({}), scroll = useRef<ScrollView>(null);
  const at = look ?? live.at, count = live.moves.length;
  useEffect(() => { setLook(null); setFix(null); setPanel(false); }, [live.at, live.set]);
  useEffect(() => { if (ask?.kind === 'change') setPanel(true); else if (ask?.kind !== 'pause') return; else t.pause(); send(null); }, [ask, send]); // eslint-disable-line react-hooks/exhaustive-deps
  // The open row takes what the folded lines leave. On a small phone it takes nearly all of it, and the others are a short scroll away.
  const tall = (key: string) => folds[key] ?? sizes.fold, others = live.moves.reduce((n, m, i) => n + (i === at ? 0 : tall(m.key)), 0), space0 = room - bar, high = Math.round(at >= count ? 0 : Math.max(space0 - others - space.s12, small && roomy ? sizes.openTall : Math.min(space0 - (small ? sizes.peek : sizes.fold), roomy ? 620 : 300)));
  const above = live.moves.slice(0, at).reduce((n, m) => n + tall(m.key), 0), fits = others + high <= space0;
  useEffect(() => { scroll.current?.scrollTo({ y: fits ? 0 : Math.max(0, above - space.s4), animated: true }); }, [above, fits]);
  const pick = (m: PlannedMove, i: number) => { const done = live.done[m.key] ?? []; if (fix?.key === m.key && fix.i === i) { setFix(null); return; } if (i === live.set && live.moves[live.at]?.key === m.key && i >= done.length) { setFix(null); return; } setFix({ key: m.key, i, draft: { ...(done[i] ?? m.sets[i]) } }); };
  const keep = () => { if (!fix) return; const m = live.moves.find((x) => x.key === fix.key)!; change(`${nameOf(m.id)}, set ${fix.i + 1}: ${saySet(fix.draft, m.id, s.profile.units)}.`, (f) => liveSet(f, fix.key, fix.i, fix.draft)); setFix(null); };
  return <View testID="workout" style={styles.page} onLayout={(e) => setRoom(e.nativeEvent.layout.height - top)}>
    <Level t={t} floor={bar} />
    <ScrollView ref={scroll} testID="workout-scroll" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginTop: top }} contentContainerStyle={{ paddingTop: space.s4, paddingBottom: bar + space.s8 }}>
      {live.moves.map((m, i) => { const on = i === at, done = live.done[m.key] ?? [], full = done.length >= m.sets.length, sets = m.sets.map((x, n) => (fix?.key === m.key && fix.i === n ? fix.draft : done[n] ?? x)), kind = (n: number): Kind => (fix?.key === m.key && fix.i === n ? 'picked' : n < done.length ? 'done' : i === live.at && n === live.set ? 'now' : 'plan');
        return <View key={m.key} testID={`live-${m.id}`}>
          <Unfold open={!on}><View onLayout={(e) => { const { height: h } = e.nativeEvent.layout; if (h && folds[m.key] !== h) setFolds((was) => ({ ...was, [m.key]: h })); }}><Folded m={m} sets={sets} kind={kind} full={full} onPress={() => { setFix(null); setPanel(false); if (full) setLook(i); else if (i === live.at) setLook(null); else t.goTo(i); }} /></View></Unfold>
          <Unfold open={on} to={high}><Open m={m} t={t} sets={sets} kind={kind} doing={i === live.at} panel={panel} onPanel={setPanel} onPick={(n) => pick(m, n)} onBack={() => setLook(null)} /></Unfold>
        </View>; })}
      {at >= count ? <Arrive rise={12} style={styles.all}><Big as={sizes.menu} accessibilityRole="header">Every set is done</Big><Txt tone="soft">Tap a movement to check it or correct a set.</Txt></Arrive> : null}
    </ScrollView>
    <View style={styles.bar}><Bar onTall={setBar}>{t.paused ? <Paused t={t} onWrong={() => { t.resume(); setPanel(true); }} /> : fix ? <Fixing fix={fix} m={live.moves.find((x) => x.key === fix.key)!} onDraft={(draft) => setFix({ ...fix, draft })} onKeep={keep} onDrop={() => setFix(null)} done={fix.i < (live.done[fix.key]?.length ?? 0)} /> : <Logging t={t} look={look !== null} onBack={() => setLook(null)} />}</Bar></View>
  </View>;
}

/** Rest as a level: pale green rises behind the page until it is time. */
function Level({ t, floor }: { t: Training; /** It rises from the top of the bar. */ floor: number }) {
  const styles = useStyles(), [at] = useState(() => new Animated.Value(0)), ends = t.live?.restEnds, on = t.resting && !!ends, { left, share } = t.rest;
  useEffect(() => {
    if (!on) { const run = Animated.timing(at, { toValue: 0, duration: motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }
    at.setValue(1 - share); if (t.paused) return undefined; const run = Animated.timing(at, { toValue: 1, duration: left, easing: Easing.linear, useNativeDriver: false }); run.start(); return () => run.stop();
  }, [on, ends, t.paused, at]); // eslint-disable-line react-hooks/exhaustive-deps
  return <View aria-hidden pointerEvents="none" style={[styles.fill, { bottom: floor - space.s32 }]}><Animated.View testID="rest-level" style={[styles.level, { height: at.interpolate({ inputRange: [0, 1], outputRange: ['9%', '100%'] }), opacity: on ? 1 : 0 }]} /></View>;
}

/** A movement that isn't being done now: one line, with every set still in view. */
function Folded({ m, sets, kind, full, onPress }: { m: PlannedMove; sets: readonly SetGoal[]; kind: (i: number) => Kind; full: boolean; onPress: () => void }) {
  const styles = useStyles(), { s } = useForm(), { narrow, roomy } = useLook(), name = nameOf(m.id);
  return <Tap testID={`fold-${m.id}`} label={`${name}. ${full ? 'Done. Look at it' : 'Do this now'}. ${sets.map((x, i) => `Set ${i + 1}, ${saySet(x, m.id, s.profile.units)}${kind(i) === 'done' ? ', done' : ''}`).join('. ')}`} onPress={onPress} style={styles.fold}>
    {narrow || roomy ? null : <Pic id={m.id} box={sizes.foldPic} plain start />}<Txt role="bodyStrong" style={styles.foldName}>{name}</Txt><Marks sets={sets} kind={kind} /></Tap>;
}
const Marks = ({ sets, kind }: { sets: readonly SetGoal[]; kind: (i: number) => Kind }) => <Sets id="" sets={sets.map((x) => ({ ...x, load: null }))} kinds={kind} box="small" />;

/** The movement being done, or one someone went back to look at. */
function Open({ m, t, sets, kind, doing, panel, onPanel, onPick, onBack }: { m: PlannedMove; t: Training; sets: readonly SetGoal[]; kind: (i: number) => Kind; doing: boolean; panel: boolean; onPanel: (on: boolean) => void; onPick: (i: number) => void; onBack: () => void }) {
  const styles = useStyles(), note = each(m.id), { short, roomy } = useLook(), [large, setLarge] = useState(false);
  const first = short && roomy && doing && t.resting && !panel;
  return <View style={styles.open}>
    {first ? <Resting t={t} /> : null}
    <View style={styles.head}><View style={styles.title}><Big as={sizes.lead} cap={1.3} accessibilityRole="header">{nameOf(m.id)}</Big>{note ? <Txt tone="soft">{note}</Txt> : null}</View><Steady to={1.2}>{doing ? <Act testID="change" label={panel ? 'Close' : 'Change'} on={panel} spoken={`Change ${nameOf(m.id)}`} onPress={() => onPanel(!panel)} /> : <Act label="Back to now" onPress={onBack} />}</Steady></View>
    <Sets id={m.id} sets={sets} kinds={kind} box="large" find={m.find} onPick={onPick} testID={`set-${m.id}`} />
    {panel && doing ? <Changes m={m} t={t} onDone={() => onPanel(false)} /> : <>{doing && t.resting && !first ? <Resting t={t} /> : null}<Showing key={m.key} id={m.id} moveKey={m.key} held={t.held || t.paused || t.resting || !doing} playing={!t.held && !t.paused} resting={t.resting} onLarge={setLarge} /></>}
    {(panel && doing) || large || short || roomy ? null : <View style={styles.last}><Last id={m.id} /></View>}
  </View>;
}
function Resting({ t }: { t: Training }) {
  const styles = useStyles(), { live } = t;
  return <View style={styles.resting}><View style={styles.restWords}><Txt role="bodyStrong" tone="action">Rest</Txt><Big as={sizes.clock} cap={1.3} digits testID="rest-clock" accessibilityLabel={`${Math.ceil(t.rest.left / 1000)} seconds left`}>{t.rest.words}</Big></View><View style={styles.grow}><Steady to={1.2}><Txt tone="soft">{live?.set === 0 ? 'Then this one' : `Then set ${(live?.set ?? 0) + 1}`}</Txt></Steady></View></View>;
}

/** The person large, twice through; then the cues, with the person small at the top left. Tapping either one brings it forward. */
function Showing({ id, moveKey, held, playing, resting, onLarge }: { id: string; moveKey: string; held: boolean; playing: boolean; resting: boolean; onLarge: (large: boolean) => void }) {
  const { s } = useForm(), styles = useStyles(), { calm, short, roomy } = useLook(), turns = useTurns(id, moveKey, held), big = turns.person, [edit, setEdit] = useState(false), [box, setBox] = useState<{ w: number; h: number } | null>(null), [at] = useState(() => new Animated.Value(big ? 0 : 1));
  useEffect(() => { const run = Animated.timing(at, { toValue: big ? 0 : 1, duration: calm ? motion.quick : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, big, calm]);
  useEffect(() => { onLarge(big); return () => onLarge(false); }, [big, onLarge]);
  const cues = cuesFor(s, id).filter((x) => !x.hidden), help = helpFor(s, id), mini = short ? (resting ? sizes.miniRest : sizes.miniShort) : sizes.mini, side = box ? Math.max(mini, Math.min(box.w, box.h * sizes.grow)) : 0, rise = box ? Math.min(0, box.h - side) : 0, to = (x: number) => at.interpolate({ inputRange: [0, 1], outputRange: [0, x] });
  // With less motion the person fades between the two places instead of travelling.
  const travel = box ? { transform: [{ translateX: to(mini / 2 - box.w / 2) }, { translateY: to(mini / 2 - side / 2 - rise) }, { scale: at.interpolate({ inputRange: [0, 1], outputRange: [1, side ? mini / side : 1] }) }], ...(calm && { opacity: at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }) }) } : null;
  const [lead, ...rest] = cues, column = short || roomy, beside = column ? cues : lead ? [lead, ...rest.slice(0, 1)] : [], under = column ? [] : rest.slice(1);
  // When the cues are longer than their place, an arrow under the person says so and leads on.
  const list = useRef<ScrollView>(null), tall = useRef({ all: 0, seen: 0, y: 0 }), [more, setMore] = useState(false), look = (next: Partial<typeof tall.current>) => { Object.assign(tall.current, next); const { all, seen, y } = tall.current; setMore(seen > 0 && all - seen - y > space.s14); };
  const extra = <>{column ? <Last id={id} /> : null}{resting && !short ? null : <Link testID="edit-cues" label="Edit cues" onPress={() => setEdit(true)} />}</>;
  return <View style={styles.showing} testID={big ? 'person-large' : 'cues-large'} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox((was) => (was?.w === w && was.h === h ? was : { w, h })); }}>
    <Animated.View pointerEvents={big ? 'none' : 'auto'} aria-hidden={big} accessibilityElementsHidden={big} style={[styles.fill, { opacity: at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) }]}>
      <ScrollView ref={list} testID="cue-list" scrollEventThrottle={32} onContentSizeChange={(_, h) => look({ all: h })} onLayout={(e) => look({ seen: e.nativeEvent.layout.height })} onScroll={(e) => look({ y: e.nativeEvent.contentOffset.y })} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.cues}>
        {edit ? <View style={styles.beside}><EditCues id={id} onDone={() => setEdit(false)} /></View> : <>
          <View style={[styles.beside, { minHeight: mini }]}>{beside.map((x) => <CueLine key={x.text} text={x.text} onPress={() => setEdit(true)} />)}{cues.length ? null : <Txt tone="soft">You've hidden every cue for this movement.</Txt>}{column ? extra : null}</View>
          {under.map((x) => <CueLine key={x.text} text={x.text} onPress={() => setEdit(true)} />)}{help ? <Txt role="bodyStrong" tone="care">{help}</Txt> : null}
          {column ? null : extra}</>}
      </ScrollView>
      {column && more && !edit ? <Tap testID="more-cues" label="More cues" onPress={() => list.current?.scrollTo({ y: tall.current.y + tall.current.seen * 0.7, animated: !calm })} style={styles.moreCues}><Icon name="chevron-down" tone="action" /></Tap> : null}
    </Animated.View>
    {box ? <Animated.View pointerEvents="box-none" style={[styles.person, { left: (box.w - side) / 2, top: rise, width: side, height: side }, travel]}><Pressable testID="person" accessibilityRole="button" accessibilityLabel={big ? `${nameOf(id)}. Show the cues` : `Show ${nameOf(id)} large`} onPress={big ? turns.showCues : turns.showPerson} style={styles.fill}><View pointerEvents="none" style={styles.fill}><Person id={id} playing={playing} /></View></Pressable></Animated.View> : null}
    {big ? <Tap testID="peek" label={`Cues. ${cues[0]?.text ?? ''}`} onPress={turns.showCues} style={styles.peek}><Txt role="bodyStrong">Cues</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap> : null}
  </View>;
}

/** Everything that can change about the movement being done, in the same place as its cues. */
function Changes({ m, t, onDone }: { m: PlannedMove; t: Training; onDone: () => void }) {
  const { s, change } = useForm(), open = useOpen(), styles = useStyles(), [swap, setSwap] = useState(false), name = nameOf(m.id), live = t.live!, taken = live.moves.map((x) => x.id), act = (words: string, make: Parameters<typeof change>[1]) => { onDone(); change(words, make); };
  const line = (id: string, icon: Parameters<typeof Icon>[0]['name'], title: string, sub: string, go: () => void, tone?: 'stop') => <Tap key={id} testID={id} label={`${title}. ${sub}`} onPress={go} style={styles.choice}><Icon name={icon} tone={tone ?? 'action'} /><View style={styles.grow}><Txt role="bodyStrong" tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View></Tap>;
  return <ScrollView testID="change-open" style={styles.showing} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
    {swap ? <><Finder label={`Instead of ${name}`} offers={near(s, m.id, taken)} taken={taken} onPick={(id) => act(`${nameOf(id)} instead of ${name}.`, (f) => swapNow(f, id))} /><Link label={`Keep ${name}`} onPress={() => setSwap(false)} /></> : <>
      {live.draft.load ? line('lighter', 'weight', '5 lb lighter', `Now ${sayLoad(live.draft, m.id, s.profile.units)}`, () => act(`${name} is lighter now.`, (f) => lighterNow(f))) : null}
      {line('swap', 'repeat', 'Swap it', 'For one that works the same part', () => setSwap(true))}
      {line('hurts', 'shield-check', 'Something hurts', 'Stop first. We’ll help you decide.', () => open('sore', { from: 'workout', id: m.id }), 'stop')}
      <View style={styles.setCount}>{m.sets.length > 1 || live.set ? <Act testID="fewer" icon="minus" label="One set fewer" onPress={() => act('One set fewer.', fewerNow)} /> : null}{m.sets.length < MOST ? <Act testID="more" icon="plus" label="One more set" onPress={() => act('One more set.', moreNow)} /> : null}</View>
      <View style={styles.setCount}><Act testID="skip" icon="chevrons-right" label="Leave it out" spoken={`Leave ${name} out today`} onPress={() => act(`${name} is out for today.`, skipMove)} /><Act testID="about" icon="person-standing" label="How to do it" onPress={() => open('movement', { id: m.id })} /></View></>}
  </ScrollView>;
}

/* ---------------- the bar ---------------- */

const Beside = ({ children }: { children: ReactNode }) => <View style={useStyles().buttons}>{children}</View>;
function Logging({ t, look, onBack }: { t: Training; look: boolean; onBack: () => void }) {
  const { live, move: m, draft } = t, { narrow, roomy } = useLook(), [timed, setTimed] = useState(''), key = `${m?.key}-${live?.set}`; if (!live) return null;
  if (!m) return <Button label="Finish" testID="finish" onPress={t.finish} />;
  const n = live.set + 1, { hold } = t;
  return <>
    <Two id={m.id} draft={draft} find={m.find} off={hold.on} secs={hold.on ? hold.left : undefined} onDraft={t.change} />
    {look ? <Button kind="quiet" label={`Back to ${nameOf(m.id).toLowerCase()}`} onPress={onBack} /> : t.resting ? <Beside><Button fill testID="skip-rest" icon={narrow && roomy ? undefined : 'play'} label="Go now" onPress={t.rest.skip} /><Button fill kind="quiet" testID="more-rest" label={narrow || roomy ? '30 more' : '30 sec more'} spoken="30 more seconds of rest" onPress={() => t.rest.more(30)} /></Beside>
      : hold.on ? <Button kind="quiet" testID="hold-stop" label="Stop here" onPress={hold.stop} />
      : t.timed && timed !== key ? <Beside><Button fill testID="hold-start" icon="timer" label={narrow ? 'Timer' : 'Start timer'} onPress={() => { setTimed(key); hold.start(); }} /><Button fill kind="quiet" testID="log" label={`Log set ${n}`} onPress={() => t.log()} /></Beside>
      : <Button testID="log" icon="check" label={`Log set ${n}`} spoken={`Log set ${n}, ${saySet(draft, m.id)}`} onPress={() => t.log()} />}
  </>;
}
function Fixing({ fix, m, done, onDraft, onKeep, onDrop }: { fix: Fix; m: PlannedMove; done: boolean; onDraft: (next: SetGoal) => void; onKeep: () => void; onDrop: () => void }) {
  return <><Two id={m.id} draft={fix.draft} find={m.find} onDraft={onDraft} /><Beside><Button fill testID="fix-keep" label={`${done ? 'Correct' : 'Change'} set ${fix.i + 1}`} onPress={onKeep} /><Button fill kind="quiet" testID="fix-drop" label="Leave it" onPress={onDrop} /></Beside></>;
}
/** Paused. It asks what is wrong before it offers the way out. */
function Paused({ t, onWrong }: { t: Training; onWrong: () => void }) {
  const { home, change, coach } = useForm(), open = useOpen(), styles = useStyles(), done = t.live ? setsDone(t.live) : 0, [leave, setLeave] = useState(false);
  const line = (id: string, icon: Parameters<typeof Icon>[0]['name'], title: string, go: () => void) => <Tap testID={id} label={title} onPress={go} style={styles.choice}><Icon name={icon} tone="action" /><Txt role="bodyStrong" style={styles.grow}>{title}</Txt></Tap>;
  return <View testID="paused" style={styles.paused}>
    <View style={styles.head}><View style={styles.title}><Big as={sizes.lead} accessibilityRole="header">{leave ? 'Stop for today?' : 'Paused'}</Big><Txt tone="soft">{done ? `${plural(done, 'set')} logged` : 'Nothing logged yet'}</Txt></View>{leave ? <IconButton bare icon="x" label="Back" onPress={() => setLeave(false)} /> : null}</View>
    {leave ? <>{done ? <Button testID="end-save" label="Finish and save" onPress={() => { t.resume(); t.finish(); }} /> : null}<Button kind="stop" testID="end-drop" label="Leave without saving" onPress={() => { home('today'); change('Workout closed. Nothing was saved.', stopWorkout); }} /></>
      : <><View>{line('unwell', 'heart', 'I don’t feel well', () => open('unwell', { from: 'workout' }))}{t.done ? null : line('wrong', 'repeat', 'This movement isn’t right', onWrong)}{line('pause-coach', 'message-circle', 'Ask Coach', () => coach(true))}{line('leave', 'calendar-days', 'Look around, keep my place', () => home('plan'))}{line('stop', 'check', 'Stop for today', () => setLeave(true))}</View><Button testID="resume" icon="play" label="Keep going" onPress={t.resume} /></>}
  </View>;
}
const useStyles = makeStyles(({ c, short, roomy, narrow }) => {
  const mini = short ? sizes.miniShort : sizes.mini;
  return {
    all: { paddingHorizontal: size.gutter, paddingTop: space.s24, gap: space.s4 }, page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, level: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: wash.leaf }, bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    fold: { minHeight: sizes.fold, paddingHorizontal: size.gutter, paddingVertical: space.s4, flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? space.s4 : space.s12 }, foldName: roomy ? {} : { flex: 1, minWidth: 0 },
    open: { flex: 1, paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s12, paddingBottom: space.s8, gap: short ? space.s8 : space.s12 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, title: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s8 },
    moreCues: { position: 'absolute', left: (mini - size.target) / 2, bottom: 0, width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' }, showing: { flex: 1, minHeight: mini }, person: { position: 'absolute' }, cues: { gap: short ? space.s8 : space.s12, paddingBottom: space.s8 }, beside: { marginLeft: mini + (narrow ? space.s12 : space.s16), gap: short ? space.s8 : space.s12 }, peek: { position: 'absolute', right: 0, top: 0, minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s4 },
    last: { ...sizes.lastLine, justifyContent: 'center' }, resting: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, restWords: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 },
    choice: { flexDirection: 'row', alignItems: 'center', gap: space.s14, minHeight: size.target, paddingVertical: space.s4 }, setCount: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingVertical: space.s4 }, buttons: { flexDirection: 'row', gap: space.s12 }, paused: { gap: space.s12 },
  };
});
