// RE1: rest gets you ready. Rest and the next set are one screen: the weight, the reps and the main button never move.
import { useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { Icon } from '../../shared/icons';
import { selectionHaptic } from '../../shared/ui';
import { Figure } from './Figure';
import { base, least, MORE_SECONDS, openAt, paused, reducer, restLeft, setup, shown, STEP_SECONDS, WORKOUT, type Action, type State } from './model';
import { MOVES, type MoveId } from './moves';
import { c, cap, k, ms, type } from './tokens';
import { BarEnd, Link, Main, Pill, Scale, Stepper, Swap, T } from './ui';
import { amount, brief, clock, loadLine, nameOf, screenName, setName, setupWords, spoken } from './words';

const IS_WEB = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (name: string): string | null => { try { return IS_WEB ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };
type Send = (action: Action) => void;
/** Room left for the person, how much of it is kept for words underneath, and its share of the width. */
type Free = { w: number; h: number; below: number; share: number };
type Box = { x: number; y: number; w: number; h: number };

export function FlowRe1({ initialState }: { initialState?: string }) {
  const [s, send] = useReducer(reducer, null, () => openAt(initialState ?? asked('state'), Date.now()));
  const [now, setNow] = useState(() => Date.now()), [rep, setRep] = useState(0);
  const window_ = useWindowDimensions(), framed = window_.width > k.phoneWidest;
  const calm = useReduceMotion(), text = IS_WEB ? TEXT[asked('text') ?? ''] ?? 1 : window_.fontScale, tight = window_.height < k.tightBelow;
  const running = s.phase === 'ready' && !!s.rest && s.rest.endAt !== null, left = restLeft(s, now);

  useEffect(() => { if (!running) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, [running]);
  // Rest ends on its own: the set is already laid out, so only the light and the button's job change.
  useEffect(() => { if (running && left <= 0) { selectionHaptic(); send({ type: 'open', now: Date.now() }); } }, [running, left]);
  // The person shows one rep as a set begins, then stands still.
  const opened = s.phase === 'set' ? s.openedAt : 0; useEffect(() => { if (opened && !calm) setRep((n) => n + 1); }, [opened, calm]);
  const name = screenName(s);
  useEffect(() => {
    if (!IS_WEB || window.parent === window) return undefined;
    // After the gallery's own first announcement, which only knows the name of the page.
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*'), 0); return () => clearTimeout(id);
  }, [name]);

  const scale = useMemo(() => ({ text, calm, tight }), [text, calm, tight]);
  const flow = s.phase === 'ready' || s.phase === 'set';
  return (
    <Scale.Provider value={scale}>
      <View style={styles.page}>
        <View testID="re1" style={[styles.app, framed && styles.framed]}>
          {flow ? <Between s={s} send={send} left={left} rep={rep} onRep={() => setRep((n) => n + 1)} /> : <Ends s={s} send={send} />}
          <T accessibilityLiveRegion="polite" style={styles.hidden}>{spoken(s)}</T>
        </View>
      </View>
    </Scale.Provider>
  );
}

/* ---------------- rest and set: one screen ---------------- */

function Between({ s, send, left, rep, onRep }: { s: State; send: Send; left: number; rep: number; onRep: () => void }) {
  const insets = useSafeAreaInsets(), [stage, setStage] = useState<Box>({ x: 0, y: 0, w: 0, h: 0 }), [free, setFree] = useState<Free | null>(null);
  const next = s.sets[s.at], move = MOVES[next.move], deep = s.phase === 'set', calm = useReduceMotion();
  const context = s.ending ? 'end' : s.edit ? `edit${s.edit.index}` : `${s.phase}${s.at}`;
  const asideWords = !!s.edit || s.ending;
  // The words say how much is free below them; the stage says where that is.
  const room = free && stage.h ? { x: free.share < 1 ? stage.w - k.s16 - free.w : stage.w / 2 - free.w / 2, y: stage.h - free.h, w: free.w, h: free.h - free.below } : null;
  return (
    <>
      <View style={[styles.stage, { backgroundColor: deep ? c.ink : c.quiet }, IS_WEB && !calm ? (fade as object) : null]} onLayout={(e) => setStage(boxOf(e))}>
        <Figure move={next.move} at={deep ? 0 : move.cues[s.cues[next.move]].at} mode={deep ? 'front' : 'aside'} rep={rep} room={room ?? { x: 0, y: 0, w: stage.w, h: stage.h }} visible={!!room && !asideWords} calm={calm} />
        <View style={{ flex: 1, paddingTop: Math.max(insets.top, k.top) }}>
          <TimeRow s={s} send={send} left={left} deep={deep} />
          <ScrollView style={styles.fill} contentContainerStyle={styles.grow} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
            <Swap id={context} style={styles.fillGrow}>
              {s.ending ? <Ending s={s} send={send} deep={deep} /> : s.edit ? <Editing s={s} send={send} deep={deep} />
                : deep ? <SetWords s={s} send={send} onRep={onRep} onRoom={setFree} top={stage} /> : <RestWords s={s} send={send} onRep={onRep} onRoom={setFree} top={stage} />}
            </Swap>
          </ScrollView>
        </View>
      </View>
      <Controls s={s} send={send} bottom={insets.bottom} />
    </>
  );
}
const boxOf = (e: LayoutChangeEvent): Box => { const { x, y, width: w, height: h } = e.nativeEvent.layout; return { x, y, w, h }; };

function TimeRow({ s, send, left, deep }: { s: State; send: Send; left: number; deep: boolean }) {
  const { text } = useContext(Scale), stopped = paused(s), soon = !stopped && left <= k.soonMs, ink = deep ? c.onDeep : c.ink, end = <Pill testID="re1-end" label="End" a11y="End the workout" filled={false} deep={deep} onPress={() => send({ type: 'end' })} style={styles.endPill} />;
  if (deep || !s.rest) {
    const more = deep && s.rest ? (s.rest.left > 0 ? 'Back to rest' : `${MORE_SECONDS} s more`) : null;
    return (
      <View style={styles.timeRow}>
        {end}
        <T testID="re1-time-note" max={cap.controls} color={deep ? c.softOnDeep : c.soft} style={styles.fill} numberOfLines={2}>{!s.rest ? (deep ? WORKOUT : 'No clock yet. Take your time.') : s.rest.left > 0 ? `${clock(s.rest.left)} of rest left` : 'Rest is over'}</T>
        {more ? <Pill testID="re1-rest-again" label={more} deep={deep} onPress={() => send({ type: 'rest-again', now: Date.now() })} /> : null}
      </View>
    );
  }
  return (
    <View>
      <View style={styles.timeRow}>
        {end}
        <View style={styles.timeSet}>
          <Pill testID="re1-less-time" label={`−${STEP_SECONDS} s`} a11y={`${STEP_SECONDS} seconds less rest`} onPress={() => send({ type: 'time', by: -STEP_SECONDS, now: Date.now() })} />
          <Pressable testID="re1-clock" accessibilityRole="button" accessibilityLabel={`${clock(left)} of rest left. ${stopped ? 'Paused. Go on' : 'Pause'}`} onPress={() => send({ type: stopped ? 'resume' : 'pause', now: Date.now() })} style={({ pressed }) => [styles.clock, { opacity: pressed ? k.press : 1 }]}>
            <Icon name={stopped ? 'play' : 'pause'} size={k.s20} color={ink} />
            <T kind="clock" max={cap.figure} color={ink}>{clock(left)}</T>
          </Pressable>
          <Pill testID="re1-more-time" label={`+${STEP_SECONDS} s`} a11y={`${STEP_SECONDS} seconds more rest`} onPress={() => send({ type: 'time', by: STEP_SECONDS, now: Date.now() })} />
        </View>
        {text > cap.figure ? null : <T color={c.soft} style={styles.timeWord}>{stopped ? 'Paused' : soon ? 'Get set' : 'Rest'}</T>}
      </View>
      <View style={styles.track}><View style={[styles.trackLeft, soon && styles.trackSoon, { width: `${Math.min(100, left / s.rest.total * 100)}%` }]} /></View>
    </View>
  );
}

type Words = { s: State; send: Send; onRep: () => void; onRoom: (free: Free | null) => void; top: Box };
/** Large text needs the whole width, so there the words come first and the person leaves. */
function useRoom(onRoom: Words['onRoom'], share: number, below: number) {
  const { text } = useContext(Scale);
  return useCallback((e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout; onRoom(text > cap.figure || h < k.leastRoom ? null : { w: w * share, h, below, share });
  }, [onRoom, share, below, text]);
}

function RestWords({ s, send, onRep, onRoom, top }: Words) {
  const next = s.sets[s.at], move = MOVES[next.move], job = setup(s), words = setupWords(s, job), change = job.kind === 'plates' ? job.change : null, tight = top.h < k.stageTight;
  const { text } = useContext(Scale), measure = useRoom(onRoom, k.aside, tight ? k.s8 : k.repRoom), bar = move.load === 'bar', open = job.kind !== 'same' && !s.before, big = text > cap.figure;
  const tick = open ? <Pill testID="re1-done" icon="check" label="Done" a11y={`Done: ${words.title}`} onPress={() => send({ type: 'done' })} /> : s.before ? <Link testID="re1-not-done" label="Not yet" color={c.ink} onPress={() => send({ type: 'not-done' })} /> : null;
  return (
    <View style={styles.words}>
      <T testID="re1-next" weight="strong" color={c.soft}>{s.rest ? 'Next: ' : ''}{setName(next)}</T>
      <View style={bar && !tight && !big ? styles.jobWords : null}>
        <T testID="re1-job" kind={tight ? 'titleSmall' : 'title'} max={cap.title} accessibilityRole="header">{words.title}</T>
        <View style={[styles.jobRow, big && styles.wrap]}>
          <T color={c.soft} style={styles.fill}>{words.detail}</T>
          {bar ? null : tick}
        </View>
      </View>
      {bar ? (
        <View style={styles.jobRow}>
          <View style={styles.fill}><BarEnd on={job.kind === 'plates' && job.fresh ? [] : s.plates} change={change} high={tight ? k.platesTight : k.plates} /></View>
          {tick}
        </View>
      ) : null}
      <View style={[styles.cueBlock, tight && styles.cueTight]} onLayout={measure}>
        <View style={big ? null : styles.cueWords}>
          <T kind="small" color={c.soft}>Keep in mind</T>
          <Swap id={String(s.cues[next.move])}><T testID="re1-cue" kind="cue" max={cap.title}>{move.cues[s.cues[next.move]].text}</T></Swap>
          <View style={styles.cueLinks}>
            <Link testID="re1-cue-next" label="Another cue" color={c.ink} onPress={() => send({ type: 'cue' })} />
          </View>
        </View>
        {big ? null : <Pressable testID="re1-rep" accessibilityRole="button" accessibilityLabel={`Show one rep of the ${move.name.toLowerCase()}`} onPress={onRep} style={styles.figureTap}>{tight ? null : <T kind="small" weight="strong" style={styles.repWord}>Show one rep</T>}</Pressable>}
      </View>
    </View>
  );
}

function SetWords({ s, send, onRep, onRoom, top }: Words) {
  const next = s.sets[s.at], move = MOVES[next.move], tight = top.h < k.stageTight, measure = useRoom(onRoom, 1, k.s8);
  return (
    <View style={styles.words}>
      <T testID="re1-now" weight="strong" color={c.softOnDeep}>{setName(next)}</T>
      <Swap id={String(s.cues[next.move])}><T testID="re1-cue" kind={tight ? 'bigSmall' : 'big'} max={cap.title} color={c.onDeep} accessibilityRole="header">{move.cues[s.cues[next.move]].text}</T></Swap>
      <View style={styles.setLinks}>
        <Pill testID="re1-cue-next" label="Another cue" deep onPress={() => send({ type: 'cue' })} />
        <Pill testID="re1-rep" label="Show one rep" deep onPress={onRep} />
      </View>
      <View style={styles.fillGrow} onLayout={measure} />
    </View>
  );
}

function Editing({ s, send, deep }: { s: State; send: Send; deep: boolean }) {
  const e = s.sets[s.edit!.index], ink = deep ? c.onDeep : c.ink, soft = deep ? c.softOnDeep : c.soft;
  // What was really lifted decides what is on the bar, so the next job follows the numbers as they are corrected.
  const saved = reducer(s, { type: 'save-edit' }), after = deep ? null : setupWords(saved, setup(saved)).title;
  return (
    <View style={styles.words}>
      <T weight="strong" color={soft}>{setName(e)}</T>
      <T kind="title" max={cap.title} color={ink} accessibilityRole="header">{e.done ? `Correct set ${e.n}` : `Change set ${e.n}`}</T>
      <T color={soft} style={styles.lead}>{e.done ? 'You logged' : 'Planned:'} {amount(e)}. Change the numbers below{deep || !s.rest ? '.' : ', your rest keeps running.'}</T>
      <Pill testID="re1-cancel-edit" deep={deep} label="Leave it as it was" onPress={() => send({ type: 'cancel-edit' })} style={styles.start} />
      {after ? (
        <View style={styles.after}>
          <T color={soft}>Then, for {setName(s.sets[s.at]).toLowerCase()}</T>
          <Swap id={after}><T testID="re1-after" kind="cue" max={cap.title} color={ink}>{after}</T></Swap>
        </View>
      ) : null}
    </View>
  );
}
function Ending({ s, send, deep }: { s: State; send: Send; deep: boolean }) {
  const done = s.sets.filter((e) => e.done).length, ink = deep ? c.onDeep : c.ink, soft = deep ? c.softOnDeep : c.soft;
  return (
    <View style={styles.words}>
      <T kind="title" max={cap.title} color={ink} accessibilityRole="header">End here?</T>
      <T color={soft} style={styles.lead}>{done ? `You logged ${done} of ${s.sets.length} sets. They will be saved.` : 'Nothing is logged yet, so nothing will be saved.'}</T>
      <View style={styles.endRow}>
        <Pill testID="re1-keep-going" deep={deep} label="Keep going" onPress={() => send({ type: 'keep-going' })} />
        <Pill testID="re1-end-yes" deep={deep} label={done ? 'Save and end' : 'End'} onPress={() => send({ type: done ? 'save' : 'restart' })} />
      </View>
    </View>
  );
}

/* ---------------- the part that never moves ---------------- */

function Controls({ s, send, bottom }: { s: State; send: Send; bottom: number }) {
  const index = s.edit?.index ?? s.at, e = s.sets[index], v = shown(s), was = base(s), move = MOVES[e.move], body = move.load === 'body', { tight } = useContext(Scale);
  const main = s.edit ? { label: e.done ? `Save set ${e.n}` : `Save the change`, tone: 'strong' as const, go: () => send({ type: 'save-edit' }) }
    : s.phase === 'set' ? { label: `Log set ${e.n}`, tone: 'strong' as const, go: () => send({ type: 'log', now: Date.now() }) }
      : { label: s.rest ? `Start set ${e.n} now` : `Start set ${e.n}`, tone: 'soft' as const, go: () => send({ type: 'open', now: Date.now() }) };
  return (
    <View style={[styles.panel, { paddingBottom: Math.max(bottom, tight ? k.s12 : k.s20) }]}>
      <Note s={s} send={send} />
      <Rail s={s} send={send} />
      <View style={[styles.steppers, { marginVertical: tight ? k.s6 : k.s14 }]}>
        {body ? <View style={styles.fill}><T kind="small" max={cap.controls} center color={c.soft} style={styles.bodyLabel}>Weight</T><View style={styles.bodyweight}><T kind="strong" max={cap.controls}>Bodyweight</T></View></View>
          : <Stepper id="kg" label={move.load === 'bells' ? 'Kg, each hand' : 'Weight in kg'} value={String(v.kg)} was={v.kg !== was.kg ? String(was.kg) : null} atLeast={v.kg <= least(e.move, 'kg')} onStep={(dir) => send({ type: 'step', field: 'kg', dir })} onUndo={() => send({ type: 'reset', field: 'kg' })} />}
        <Stepper id="reps" label={move.repsLabel} value={String(v.reps)} was={v.reps !== was.reps ? String(was.reps) : null} atLeast={v.reps <= least(e.move, 'reps')} onStep={(dir) => send({ type: 'step', field: 'reps', dir })} onUndo={() => send({ type: 'reset', field: 'reps' })} />
      </View>
      <Main testID="re1-main" label={main.label} tone={main.tone} a11y={`${main.label}, ${amount(e, v)}`} onPress={main.go} />
    </View>
  );
}

/** What was just written down, with the way back beside it. Always two lines high, so a longer sentence moves nothing. */
function Note({ s, send }: { s: State; send: Send }) {
  const { text } = useContext(Scale), last = s.at > 0 ? s.sets[s.at - 1] : null, fixed = s.fixed ? s.sets[s.fixed.index] : null;
  const line = s.edit ? `${s.sets[s.edit.index].done ? 'Correcting' : 'Changing'} set ${s.sets[s.edit.index].n}` : fixed ? `Set ${fixed.n} is now ${amount(fixed)}` : s.phase === 'set' ? loadLine(s) : last ? `Logged ${amount(last)}` : `${s.sets.length} sets, about 35 minutes`;
  return (
    <View style={[styles.note, { minHeight: Math.max(k.target, type.body[1] * 2 * Math.min(text, cap.figure)) }]}>
      <Swap id={line} style={styles.fill}><T testID="re1-note" max={cap.figure} numberOfLines={2} color={c.soft}>{line}</T></Swap>
      {s.edit ? null : fixed ? <Link testID="re1-undo-edit" label="Undo" a11y={`Undo the change to set ${fixed.n}`} onPress={() => send({ type: 'undo-edit' })} />
        : s.phase === 'ready' && last ? (
          <>
            <Link testID="re1-correct" label="Correct" a11y={`Correct set ${last.n}`} onPress={() => send({ type: 'select', index: s.at - 1 })} />
            <Link testID="re1-undo-log" label="Undo" a11y={`Undo logging set ${last.n} and go back to it`} onPress={() => send({ type: 'undo-log' })} />
          </>
        ) : null}
    </View>
  );
}

/** Every set of the workout in one row that goes sideways. Tapping one puts its numbers in the controls below. */
function Rail({ s, send }: { s: State; send: Send }) {
  const scroll = useRef<ScrollView | null>(null), spots = useRef<Record<string, number>>({}), at = s.edit?.index ?? s.at;
  const groups = useMemo(() => { const out: { move: MoveId; from: number; count: number }[] = []; s.sets.forEach((e, i) => { if (e.n === 1) out.push({ move: e.move, from: i, count: e.of }); }); return out; }, [s.sets]);
  const show = useCallback(() => {
    const keep = Math.max(0, at - 1), g = groups.find((x) => keep >= x.from && keep < x.from + x.count)!;
    scroll.current?.scrollTo({ x: Math.max(0, (spots.current[g.move] ?? 0) + (keep === g.from || at < g.from + g.count ? 0 : spots.current[keep] ?? 0) - k.gutter), animated: true });
  }, [at, groups]);
  useEffect(() => { const id = setTimeout(show, 30); return () => clearTimeout(id); }, [show]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railIn}>
      {groups.map((g) => (
        <View key={g.move} onLayout={(e) => { spots.current[g.move] = e.nativeEvent.layout.x; }}>
          <T kind="small" max={cap.controls} color={c.soft} style={styles.railName}>{MOVES[g.move].name}</T>
          <View style={styles.railSets}>
            {s.sets.slice(g.from, g.from + g.count).map((e, j) => {
              const i = g.from + j, chosen = i === at;
              return (
                <Pressable key={i} testID={`re1-set-${i}`} accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={`${setName(e)}, ${amount(e)}${e.done ? ', done' : i === s.at ? ', next' : ''}`} accessibilityHint={e.done ? 'Corrects this set' : undefined}
                  onLayout={(ev) => { spots.current[i] = ev.nativeEvent.layout.x; }} onPress={() => send({ type: 'select', index: i })}
                  style={({ pressed }) => [styles.chip, { backgroundColor: chosen ? c.ink : pressed ? c.quietDown : c.clear }]}>
                  {e.done ? <Icon name="check" size={k.s16} color={chosen ? c.onDeep : c.green} /> : null}
                  <T weight={chosen ? 'bold' : 'strong'} max={cap.controls} color={chosen ? c.onDeep : e.done ? c.ink : c.soft}>{brief(e)}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

/* ---------------- before the first set and after the last ---------------- */

function Ends({ s, send }: { s: State; send: Send }) {
  const insets = useSafeAreaInsets(), done = s.sets.filter((e) => e.done), start = s.phase === 'start', saved = s.phase === 'saved';
  const moves = (Object.keys(MOVES) as MoveId[]).map((id) => ({ id, sets: (start ? s.sets : done).filter((e) => e.move === id) })).filter((m) => m.sets.length);
  return (
    <View style={[styles.ends, { paddingTop: Math.max(insets.top, k.s24), paddingBottom: Math.max(insets.bottom, k.s20) }]}>
      <ScrollView style={styles.fill} contentContainerStyle={styles.endsIn} showsVerticalScrollIndicator={false}>
        <T weight="strong" color={c.soft}>{start ? 'Today, about 35 minutes' : WORKOUT}</T>
        <T kind="big" max={cap.title} accessibilityRole="header">{start ? WORKOUT : saved ? 'Saved' : 'That was the last set'}</T>
        <T color={c.soft} style={styles.lead}>{start ? 'Ten sets. Between them, rest shows what to set up next.' : `${done.length} ${done.length === 1 ? 'set' : 'sets'} logged.`}</T>
        {moves.map((m) => (
          <View key={m.id} style={styles.doneRow}>
            <T kind="strong">{MOVES[m.id].name}</T>
            <T color={c.soft}>{start ? planLine(m.sets) : m.sets.map((e) => amount(e)).join(', ')}</T>
          </View>
        ))}
      </ScrollView>
      <View style={styles.endsButtons}>
        {start ? <Main testID="re1-begin" label="Start this workout" onPress={() => send({ type: 'begin' })} />
          : saved ? <><Main testID="re1-restart" tone="soft" label="Go through it again" onPress={() => send({ type: 'restart' })} /><Link testID="re1-unsave" label="Undo saving" onPress={() => send({ type: 'unsave' })} /></>
            : <><Main testID="re1-save" label="Save workout" onPress={() => send({ type: 'save' })} /><Link testID="re1-back" label="Go back to the last set" onPress={() => send({ type: 'undo-log' })} /></>}
      </View>
    </View>
  );
}
function planLine(sets: State['sets']): string {
  const kgs = [...new Set(sets.map((e) => e.kg))], load = MOVES[sets[0].move].load, n = `${sets.length} sets`;
  return load === 'body' ? `${n}, bodyweight` : `${n}, ${kgs.length > 1 ? `${kgs[0]} to ${kgs[kgs.length - 1]}` : kgs[0]} kg${load === 'bells' ? ' in each hand' : ''}`;
}

/** The change of light between rest and set. Plain CSS, so web only. */
const fade = { transitionProperty: 'background-color', transitionDuration: `${ms.light}ms`, transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)' };
const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }, app: { flex: 1, width: '100%', overflow: 'hidden', backgroundColor: c.paper }, framed: { maxWidth: k.width, maxHeight: k.height },
  hidden: { position: 'absolute', width: k.s2, height: k.s2, opacity: 0, overflow: 'hidden' },
  stage: { flex: 1, overflow: 'hidden' }, fill: { flex: 1, minWidth: 0 }, fillGrow: { flexGrow: 1 }, grow: { flexGrow: 1 }, start: { alignSelf: 'flex-start' }, wrap: { flexWrap: 'wrap' },
  timeRow: { minHeight: k.target, flexDirection: 'row', alignItems: 'center', gap: k.s4, paddingRight: k.gutter }, endPill: { marginLeft: k.s6 }, timeSet: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: k.s4 },
  clock: { minHeight: k.target, minWidth: k.clockWide, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: k.s6 }, timeWord: { minWidth: k.timeWord, textAlign: 'right' },
  track: { height: k.barLine, backgroundColor: c.line, marginTop: k.s8 }, trackLeft: { height: k.barLine, backgroundColor: c.ink }, trackSoon: { height: k.barLine * 2, backgroundColor: c.green },
  words: { flexGrow: 1, paddingHorizontal: k.gutter, paddingTop: k.s14 }, lead: { marginTop: k.s8, marginBottom: k.s16 },
  /** Room for two lines of title, so the bar and Done stay put while the weight is stepped. */ jobWords: { minHeight: type.title[1] * 2 + type.body[1] + k.s6 },
  jobRow: { flexDirection: 'row', alignItems: 'center', gap: k.s12, marginTop: k.s6 },
  cueBlock: { flexGrow: 1, marginTop: k.s12, justifyContent: 'center' }, cueTight: { marginTop: k.s2 }, cueWords: { width: k.wordsWide }, cueLinks: { flexDirection: 'row' }, setLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: k.s8, marginTop: k.s14 },
  figureTap: { position: 'absolute', right: 0, top: 0, bottom: 0, width: k.figureWide, alignItems: 'center', justifyContent: 'flex-end' }, repWord: { textDecorationLine: 'underline', paddingBottom: k.s8 },
  endRow: { flexDirection: 'row', flexWrap: 'wrap', gap: k.s10 },
  panel: { backgroundColor: c.paper, paddingHorizontal: k.gutter, paddingTop: k.s4 }, note: { flexDirection: 'row', alignItems: 'center', gap: k.s14 },
  rail: { flexGrow: 0, marginHorizontal: -k.gutter }, railIn: { paddingHorizontal: k.gutter, gap: k.s24, flexGrow: 1 }, railName: { paddingLeft: k.s2 }, railSets: { flexDirection: 'row', gap: k.s2, marginLeft: -k.s6 },
  chip: { minHeight: k.chip, minWidth: k.target, borderRadius: k.round, paddingHorizontal: k.s12, flexDirection: 'row', gap: k.s4, alignItems: 'center', justifyContent: 'center' },
  steppers: { flexDirection: 'row', gap: k.s24 }, bodyLabel: { marginBottom: k.s6 }, after: { marginTop: k.s24, gap: k.s4 }, bodyweight: { height: k.target, alignItems: 'center', justifyContent: 'center' },
  ends: { flex: 1, paddingHorizontal: k.gutter, backgroundColor: c.paper }, endsIn: { flexGrow: 1, justifyContent: 'center', paddingBottom: k.s16 }, doneRow: { paddingVertical: k.s10, gap: k.s2 }, endsButtons: { gap: k.s4 },
});
