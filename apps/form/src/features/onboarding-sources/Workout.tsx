// The first workout, once someone has opened it on purpose. The clock waits until they start it, movements can be
// visited in any order, and rest never begins the next set. The page still lifts like a cover to show a study under it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { motionEasing } from '../shared/motion';
import { sourceOf, type SourceId } from './evidence';
import { countOf, lightText, midName, planMoves, restFor, upcoming, type Edits, type Move, type Part, type SetPlan } from './model';
import { StopSigns, type StepProps } from './questions';
import { Library, StudyPage } from './StudyPages';
import { R, S, SIZE, TIME, TYPE } from './tokens';
import { Button, Ground, Label, Light, Settle, SourceLink, SourceOpener, Txt, UndoLine, useLook } from './ui';
import { PACE, W } from './workout.tokens';
import { clock, HistoryEntry, PausePanel, RisingLight, SetRow, Slide, spokenClock, Track, WorkDrawing, type Help, type Logged, type WorkRow } from './WorkoutParts';

type Phase = 'ready' | 'going' | 'paused' | 'done';
type Rest = { left: number; total: number; part: Part; set: number; fact: SourceId };
type Under = { kind: 'study'; id: SourceId } | { kind: 'library' } | { kind: 'history' };
type Change = { text: string; names: Partial<Record<Part, string>>; skipped: readonly Part[] };
/** One of these is offered in each rest, in the study's own words, with the study behind it. */
const BY_AGE: Record<string, SourceId> = { '35': 'steele', '45': 'steele', '55': 'peterson', '65': 'marzuca' };
const FACTS: readonly SourceId[] = ['peterson', 'alizadeh', 'currier', 'marzuca', 'gjestvang', 'halonen', 'refalo', 'hubal'];
const keyOf = (part: Part, set: number) => `${part}:${set}`;

export function Workout({ a, edits, onClose, onUnwell, top, bottom }: Pick<StepProps, 'a' | 'edits'> & { onClose: () => void; /** Called when someone stops because they feel unwell, so the next workout waits. */ onUnwell: () => void; top: number; bottom: number }) {
  const { palette: c, calm, large, scale } = useLook(), [height, setHeight] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready'), [reason, setReason] = useState<'all' | 'stopped' | 'unwell'>('all'), [seconds, setSeconds] = useState(0), [rest, setRest] = useState<Rest | null>(null), [atRest, setAtRest] = useState(false);
  const [index, setIndex] = useState(0), [focus, setFocus] = useState(0), [from, setFrom] = useState<'left' | 'right'>('right'), [logs, setLogs] = useState<Record<string, Logged>>({}), [drafts, setDrafts] = useState<Record<string, SetPlan>>({});
  const [names, setNames] = useState<Partial<Record<Part, string>>>({}), [skipped, setSkipped] = useState<readonly Part[]>([]), [change, setChange] = useState<Change | null>(null), [help, setHelp] = useState<Help | null>(null);

  const moves = useMemo(() => {
    const merged: Record<string, Edits[Part]> = { ...edits };
    for (const [part, name] of Object.entries(names)) merged[part] = { ...merged[part], name };
    return planMoves(a, merged as Edits);
  }, [a, edits, names]);
  const move = moves[Math.min(index, moves.length - 1)], out = skipped.includes(move.part), short = height > 0 && height < W.short;
  const isLogged = (part: Part, set: number) => Boolean(logs[keyOf(part, set)]), sum = Object.keys(logs).length;
  // Someone who gave their age reads about people close to it first.
  const facts = useMemo(() => { const first = a.age ? BY_AGE[a.age] : undefined; return first ? [first, ...FACTS.filter((x) => x !== first)] : FACTS; }, [a.age]);
  const openSet = (m: Move, taken: Record<string, Logged> = logs) => m.sets.findIndex((_, n) => !taken[keyOf(m.part, n)]);
  /** The next set still to do: this movement first, then onward and around. */
  const nextFrom = (at: number, taken: Record<string, Logged> = logs) => {
    for (let i = 0; i < moves.length; i += 1) { const n = (at + i) % moves.length, set = openSet(moves[n], taken); if (set >= 0 && !skipped.includes(moves[n].part)) return { index: n, set }; }
    return null;
  };
  const valueOf = (m: Move, set: number): SetPlan => {
    const key = keyOf(m.part, set), own = logs[key]?.value ?? drafts[key];
    if (own) return own;
    for (let n = set - 1; n >= 0; n -= 1) { const before = logs[keyOf(m.part, n)]; if (before && before.name === m.name) return { ...m.sets[set], load: before.value.load }; }
    return m.sets[set];
  };

  // One clock for the workout and the rest inside it. It counts real time, so leaving the page does not lose any.
  const running = phase === 'going', last = useRef(0);
  useEffect(() => {
    if (!running) return undefined;
    last.current = Date.now();
    const timer = setInterval(() => {
      const passed = Math.floor((Date.now() - last.current) / PACE.second);
      if (passed < 1) return;
      last.current += passed * PACE.second;
      setSeconds((x) => x + passed);
      setRest((x) => (x && x.left > 0 ? { ...x, left: Math.max(0, x.left - passed) } : x));
    }, PACE.tick);
    return () => clearInterval(timer);
  }, [running]);

  const go = (to: number, set?: number) => { const m = moves[to], first = openSet(m); setFrom(to < index ? 'left' : 'right'); setIndex(to); setFocus(set ?? (first < 0 ? m.sets.length - 1 : first)); setAtRest(false); };
  const adjust = (set: number, value: SetPlan) => { const key = keyOf(move.part, set); if (logs[key]) setLogs((x) => ({ ...x, [key]: { ...x[key], value } })); else setDrafts((x) => ({ ...x, [key]: value })); };
  const log = () => {
    const taken = { ...logs, [keyOf(move.part, focus)]: { part: move.part, set: focus, name: move.name, load: move.load, unit: move.unit, value: valueOf(move, focus) } };
    setLogs(taken);
    if (!nextFrom(index, taken)) { finish('all'); return; }
    setRest({ left: restFor(a), total: restFor(a), part: move.part, set: focus, fact: facts[sum % facts.length] }); setAtRest(true);
  };
  const undo = (set: number) => { const key = keyOf(move.part, set), kept = logs[key]; setLogs(({ [key]: _, ...others }) => others); if (kept) setDrafts((x) => ({ ...x, [key]: kept.value })); setFocus(set); setRest(null); setAtRest(false); };
  const finish = (why: typeof reason) => { setRest(null); setAtRest(false); setReason(why); setPhase('done'); };
  const target = nextFrom(index), next = () => { setRest(null); if (target) go(target.index, target.set); else finish(sum ? 'all' : 'stopped'); };
  const alter = (text: string, patch: { names?: Change['names']; skipped?: readonly Part[] }) => { setChange({ text, names, skipped }); if (patch.names) setNames(patch.names); if (patch.skipped) setSkipped(patch.skipped); };
  const restore = () => { if (change) { setNames(change.names); setSkipped(change.skipped); } setChange(null); };
  const pause = () => { setChange(null); setHelp(null); setPhase('paused'); }, resume = () => { setPhase('going'); if (skipped.includes(move.part) && change) { const on = nextFrom(index); if (on) go(on.index, on.set); else finish(sum ? 'all' : 'stopped'); } };
  const reopen = () => { setPhase('going'); const at = target ?? { index, set: focus }; go(at.index, at.set); };
  const leave = () => { if (phase === 'ready' || phase === 'done' || (sum === 0 && phase !== 'paused')) onClose(); else if (phase === 'paused') finish('stopped'); else pause(); };

  const rows = useMemo(() => {
    const list: WorkRow[] = [];
    moves.forEach((m) => {
      const mine = Object.values(logs).filter((x) => x.part === m.part).sort((x, y) => x.set - y.set);
      [...new Set(mine.map((x) => x.name))].forEach((name) => { const same = mine.filter((x) => x.name === name); list.push({ name, unit: same[0].unit, load: same[0].load, sets: same.map((x) => x.value) }); });
    });
    return list;
  }, [moves, logs]);

  // Every new page of the workout opens at its top, however far the last one was scrolled.
  const page = useRef<ScrollView | null>(null);
  useEffect(() => { page.current?.scrollTo({ y: 0, animated: false }); }, [index, atRest, phase]);

  // The page as a cover, with a study or the history lying under it.
  const [under, setUnder] = useState<Under | null>(null), [shown, setShown] = useState<Under | null>(null), lift = useSharedValue(0), strip = W.strip + bottom;
  const open = useCallback((x: Under) => { setShown(x); setUnder(x); lift.value = withTiming(1, { duration: calm ? 0 : TIME.lift, easing: motionEasing.sheet }); }, [lift, calm]);
  const lower = useCallback(() => { setUnder(null); lift.value = withTiming(0, { duration: calm ? 0 : TIME.turn, easing: motionEasing.sheet }); }, [lift, calm]);
  const openStudy = useCallback((id: SourceId) => open({ kind: 'study', id }), [open]);
  const cover = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value * Math.max(0, height - strip) }], borderBottomLeftRadius: lift.value * R.sheet, borderBottomRightRadius: lift.value * R.sheet }), [height, strip]);
  const stripStyle = useAnimatedStyle(() => ({ opacity: lift.value }));
  useEffect(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (under) { lower(); return true; } return false; }); return () => sub.remove(); }, [under, lower]);

  const inline = large || short, roomy = !large && height >= W.tall, done = phase === 'done', resting = rest && atRest && running, ready = resting && rest.left === 0, upNext = target ? moves[target.index] : null, restScale = Math.min(scale, W.restCap);
  const weighted = move.load === 'weight' || move.load === 'machine';
  // Said once, with its source, and then left alone. Later sets only say how to find a weight, where there is one to find.
  const opening = phase === 'ready' || sum === 0;
  const effort = !opening ? (weighted && focus === 0 ? <Txt role="meta" tone="soft">{lightText(move)}</Txt> : null) : <View><Txt role="meta" tone="soft">{phase === 'ready' ? 'Warm up first, for about five minutes. Walk around the room, then try this movement a few times with no weight.' : `Stop while you could still do one or two more.${weighted ? ` ${lightText(move)}` : ''}`}</Txt>{phase === 'ready' ? null : <SourceLink id="refalo" />}</View>;
  const nextUp = upNext && target ? <View><Txt role="metaStrong" tone="mark">Next</Txt><Txt role="heading">{target.index === index ? `Set ${target.set + 1} of ${upNext.sets.length}` : upNext.name}</Txt>{height >= W.tall && !large ? upNext.cues.map((cue, i) => <View key={cue} style={s.cue}><Txt role="strong" tone="mark" style={[s.cueNumber, { width: S.s16 * Math.min(scale, TYPE.strong.cap) }]}>{i + 1}</Txt><Txt style={s.fill}>{cue}</Txt></View>) : <Txt>{upNext.cues[0]}</Txt>}</View> : null;
  // Someone who feels unwell should never have to look for the way out, so that button always stays in view.
  const footerInside = inline && (done || (phase === 'paused' && help !== 'unwell') || (large && height < W.tall && phase !== 'paused'));
  const footer = done ? (
    <View style={s.footer}>
      {reason === 'unwell' ? <Button label="Back to my plan" onPress={onClose} testID="sources-workout-done" /> : null}
      {rows.length ? <Button label="See it in your history" icon="arrow-right" kind={reason === 'unwell' ? 'plain' : 'solid'} onPress={() => open({ kind: 'history' })} testID="sources-workout-see-history" /> : null}
      {reason === 'unwell' ? null : <Button label="Back to my plan" kind={rows.length ? 'plain' : 'solid'} onPress={onClose} testID="sources-workout-done" />}
    </View>
  ) : phase === 'paused' ? (
    <View style={s.footer}>{help === 'unwell' ? <Button label="End the workout" onPress={() => { onUnwell(); finish('unwell'); }} testID="sources-workout-stop" /> : null}<Button label={out && change && target ? `Continue to ${midName(moves[target.index].name)}` : 'Resume'} icon={out && change && target ? 'arrow-right' : 'play'} kind={help === 'unwell' ? 'plain' : 'solid'} onPress={resume} testID="sources-workout-resume" />{help === 'unwell' ? null : <Button label="End the workout here" kind="plain" onPress={() => finish('stopped')} testID="sources-workout-end" />}</View>
  ) : (
    <View style={s.footer}>
      {phase === 'ready' ? <Button label="Start workout" icon="play" onPress={() => setPhase('going')} testID="sources-workout-start" />
        : !resting && !out && !isLogged(move.part, focus) ? <Button label={`Log set ${focus + 1}`} icon="check" onPress={log} testID="sources-workout-log" />
          : <Button label={!target ? 'Finish workout' : target.index === index ? 'Next set' : 'Next movement'} icon={target ? 'arrow-right' : 'check'} onPress={next} testID="sources-workout-next" />}
    </View>
  );

  return (
    <SourceOpener value={openStudy}>
      <View style={s.fill} testID="sources-workout" onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {shown ? (
          <Ground ground="study" look={a.look}>
            <View style={StyleSheet.absoluteFill} accessibilityElementsHidden={!under} importantForAccessibility={under ? 'auto' : 'no-hide-descendants'} aria-hidden={!under}>
              <Light at={2} />
              {shown.kind === 'study' ? <StudyPage id={shown.id} a={a} onOpen={openStudy} onLibrary={() => open({ kind: 'library' })} top={strip} bottom={bottom} />
                : shown.kind === 'library' ? <Library onOpen={openStudy} top={strip} bottom={bottom} />
                  : <ScrollView style={s.fill} contentContainerStyle={{ paddingTop: strip + S.s16, paddingBottom: bottom + S.s32, paddingHorizontal: S.s24 }} showsVerticalScrollIndicator={false}><HistoryEntry rows={rows} seconds={seconds} date={new Date()} next={upcoming(a, new Date(), 1)[0]?.label ?? null} /><Button label="Back to my plan" onPress={onClose} style={s.under} testID="sources-workout-history-plan" /></ScrollView>}
            </View>
          </Ground>
        ) : null}
        <Reanimated.View style={[StyleSheet.absoluteFill, s.cover, cover]}>
          <Light at={1} />
          {height && !done ? <RisingLight tone="rest" height={height} level={rest ? S.s6 / 100 + (1 - rest.left / rest.total) * (1 - S.s6 / 100) : 0} breathing={Boolean(rest) && running} pulse={sum} ms={rest ? PACE.second : TIME.turn} /> : null}
          {height && done && rows.length && reason !== 'unwell' ? <RisingLight tone="done" height={height} level={1} breathing={false} ms={PACE.dawn} /> : null}
          <View style={[s.page, { paddingTop: top, paddingBottom: bottom + S.s12 }]} pointerEvents={under ? 'none' : 'auto'} accessibilityElementsHidden={Boolean(under)} importantForAccessibility={under ? 'no-hide-descendants' : 'auto'} aria-hidden={Boolean(under)}>
            <View style={s.bar}>
              <View style={s.fill}>{done ? <Pressable testID="sources-workout-reopen" accessibilityRole="button" accessibilityLabel="Back to the workout" onPress={reopen} style={s.icon}><Icon name="arrow-left" size="standard" color={c.ink} /></Pressable>
                : <Pressable testID="sources-workout-close" accessibilityRole="button" accessibilityLabel={phase === 'ready' ? 'Close workout' : 'End or leave the workout'} onPress={leave} style={s.icon}><Icon name="x" size="standard" color={c.ink} /></Pressable>}</View>
              <Txt role="heading" tone={running || done ? 'ink' : 'soft'} accessibilityLabel={`Workout time ${spokenClock(seconds)}${running || done ? '' : ', not running'}`} style={s.time}>{clock(seconds)}</Txt>
              <View style={[s.fill, s.end]}>{running ? <Pressable testID="sources-workout-pause" accessibilityRole="button" accessibilityLabel="Pause" onPress={pause} style={({ pressed }) => [s.pause, { backgroundColor: pressed ? c.pressed : c.raised }]}><Icon name="pause" size="inline" color={c.ink} />{large ? null : <Label role="metaStrong" color={c.ink}>Pause</Label>}</Pressable> : null}</View>
            </View>
            {done || phase === 'paused' ? null : <Track moves={moves} index={index} isLogged={isLogged} skipped={skipped} onGo={(i) => go(i)} />}
            <ScrollView ref={page} key={done ? 'done' : phase === 'paused' ? 'paused' : 'work'} style={s.scroll} contentContainerStyle={s.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {done ? <Finish reason={reason} rows={rows} seconds={seconds} />
                : phase === 'paused' ? <PausePanel move={move} open={help} onOpen={setHelp} change={change?.text ?? null} onSwap={(name) => alter(`Changed to ${midName(name)}.`, { names: { ...names, [move.part]: name } })} onSkip={() => alter(`${move.name} is left out today.`, { skipped: [...skipped.filter((x) => x !== move.part), move.part] })} onUndo={restore} out={out && change !== null} />
                  : (
                    <>
                      {resting ? (
                        <Slide key="rest" from="below" style={s.restBlock}>
                          <View style={s.restRow}>
                            <View style={s.fill} accessible accessibilityLabel={ready ? 'Rest is over. Go on when you are ready.' : `Rest, ${spokenClock(rest.left)} left`}><Txt role="metaStrong">{ready ? 'Go on when you like' : 'Rest'}</Txt><Txt role="figure" style={[s.tabular, ready ? undefined : { fontSize: (short ? TYPE.figure.size : W.restFigure) * restScale, lineHeight: (short ? TYPE.figure.line : W.restLine) * restScale }]}>{ready ? 'Ready' : clock(rest.left)}</Txt></View>
                            <Pressable testID="sources-workout-more-rest" accessibilityRole="button" accessibilityLabel="15 more seconds of rest" onPress={() => setRest((x) => x && { ...x, left: x.left + PACE.more, total: x.total + PACE.more })} style={({ pressed }) => [s.pause, { backgroundColor: pressed ? c.pressed : c.raised }]}><Label role="metaStrong" color={c.ink}>{`+${PACE.more} s`}</Label></Pressable>
                          </View>
                          {large ? null : nextUp}
                        </Slide>
                      ) : (
                        <Slide key={`${move.part}-${move.name}`} from={from} style={[s.how, roomy && s.gap10]}>
                          {rest && running ? <Pressable testID="sources-workout-back-to-rest" accessibilityRole="button" accessibilityLabel={`Back to rest, ${spokenClock(rest.left)} left`} onPress={() => { go(moves.findIndex((m) => m.part === rest.part), rest.set); setAtRest(true); }} style={s.restLine}><Icon name="timer" size="inline" color={c.mark} /><Label role="metaStrong" color={c.mark} style={s.tabular}>{rest.left ? `Resting, ${clock(rest.left)} left` : 'Rest is over'}</Label></Pressable> : null}
                          <Txt role="title" accessibilityRole="header">{move.name}</Txt>
                          {roomy && scale === 1 && !(weighted && opening && phase !== 'ready') ? <Txt tone="soft" style={s.life}>{move.life}</Txt> : null}
                          {move.cues.map((cue, i) => <Settle key={cue} order={i + 1} style={s.cue}><Txt role="strong" tone="mark" style={[s.cueNumber, { width: S.s16 * Math.min(scale, TYPE.strong.cap) }]}>{i + 1}</Txt><Txt role={roomy ? 'lead' : 'body'} style={s.fill}>{cue}</Txt></Settle>)}
                          {(move.note || move.known) && roomy ? <Settle order={4}><Txt role="meta" tone="soft">{[move.note, move.known ? `Often called “${move.known}”.` : null].filter(Boolean).join(' ')}</Txt></Settle> : null}
                          {out ? <UndoLine text="Left out today." onUndo={() => { setSkipped(skipped.filter((x) => x !== move.part)); setChange(null); }} testID="sources-workout-unskip" /> : null}
                        </Slide>
                      )}
                      <View style={s.lower}>
                        {inline ? null : resting ? <Fact id={rest.fact} /> : effort}
                        {out ? null : <SetRow key={move.part} move={move} focus={focus} valueOf={(set) => valueOf(move, set)} isLogged={(set) => isLogged(move.part, set)} onFocus={(set) => { setFocus(set); if (!isLogged(move.part, set)) setAtRest(false); }} onChange={adjust} onUndo={undo} />}
                        {large && resting ? nextUp : null}
                        {inline ? (resting ? <Fact id={rest.fact} /> : effort) : null}
                      </View>
                    </>
                  )}
              {footerInside ? footer : null}
            </ScrollView>
            {footerInside ? null : footer}
          </View>
          {under ? <Reanimated.View style={[s.strip, { height: strip, backgroundColor: c.page }, stripStyle]}>
            <Pressable testID="sources-workout-back" accessibilityRole="button" accessibilityLabel={done ? 'Back to your summary' : 'Back to the workout'} onPress={lower} style={[s.stripButton, { paddingBottom: bottom }]}><Icon name="chevron-down" size="standard" color={c.ink} /><Label color={c.ink} lines={1} style={s.shrink}>{large ? 'Back' : done ? 'Back to your summary' : resting && rest.left ? `Back to rest, ${clock(rest.left)} left` : 'Back to the workout'}</Label></Pressable>
          </Reanimated.View> : null}
        </Reanimated.View>
      </View>
    </SourceOpener>
  );
}

/** One finding in the words of its own entry, so nothing is claimed here that the study page does not also limit. */
function Fact({ id }: { id: SourceId }) {
  return <Settle order={3}><Txt>{sourceOf(id).finding}</Txt><SourceLink id={id} testID="sources-workout-fact" /></Settle>;
}

function Finish({ reason, rows, seconds }: { reason: 'all' | 'stopped' | 'unwell'; rows: readonly WorkRow[]; seconds: number }) {
  const sets = rows.reduce((n, r) => n + r.sets.length, 0), steps = rows.some((r) => r.unit === 'steps'), did = `${countOf(sets, 'set')} of ${countOf(rows.length, 'movement')} in ${spokenClock(seconds)}.`;
  const title = reason === 'unwell' ? 'Look after yourself first' : !sets ? 'Nothing logged today' : reason === 'all' ? 'First workout, done' : 'What you did today counts';
  return (
    <View style={s.finish}>
      <View style={s.how}>
        <Txt role="hero" accessibilityRole="header">{title}</Txt>
        {reason === 'unwell' ? <Txt role="lead" tone="soft">If you had any of the signs below, get help now, and speak to a doctor before you train again. If it was something smaller, rest today.</Txt> : null}
        {sets ? <Txt role="lead" tone={reason === 'unwell' ? 'ink' : 'soft'}>{reason === 'all' ? did : `${did} The rest of the plan will be there next time.`}</Txt> : reason === 'unwell' ? null : <Txt role="lead" tone="soft">Your plan is just as you left it, for whenever you are ready.</Txt>}
      </View>
      {reason === 'unwell' ? <StopSigns /> : null}
      {sets ? <View style={s.how}><WorkDrawing rows={rows} /><Txt role="meta" tone="soft">{steps ? 'One mark for every rep and every step you did.' : 'One mark for every rep you did.'}</Txt></View> : null}
      {sets && reason !== 'unwell' ? <View><Txt>Some soreness for a day or two is common. Across 378 trials, minor complaints were somewhat more common with exercise, and serious harm was not.</Txt><SourceLink id="niemeijer" /></View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, end: { alignItems: 'flex-end' }, tabular: { fontVariant: ['tabular-nums'] }, cover: { overflow: 'hidden' }, under: { marginTop: S.s24 },
  page: { flex: 1, paddingHorizontal: S.s24 }, bar: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s8 }, icon: { width: SIZE.target, height: SIZE.target, marginLeft: -S.s12, alignItems: 'center', justifyContent: 'center' }, time: { fontVariant: ['tabular-nums'], textAlign: 'center' },
  pause: { minHeight: SIZE.target, minWidth: SIZE.target, borderRadius: R.full, paddingHorizontal: S.s16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.s8 },
  scroll: { flex: 1, marginHorizontal: -S.s24 }, body: { flexGrow: 1, justifyContent: 'space-between', gap: S.s16, paddingHorizontal: S.s24, paddingTop: S.s8, paddingBottom: S.s12 }, footer: { gap: S.s4, paddingTop: S.s4 },
  how: { gap: S.s6 }, cue: { flexDirection: 'row', gap: S.s10 }, cueNumber: { marginTop: S.s2 }, life: { marginBottom: S.s8 }, gap10: { gap: S.s10 }, lower: { gap: S.s10 }, restLine: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s8, alignSelf: 'flex-start' },
  restBlock: { gap: S.s16 }, restRow: { flexDirection: 'row', alignItems: 'center', gap: S.s12 }, finish: { gap: S.s28, paddingBottom: S.s8 },
  strip: { position: 'absolute', left: 0, right: 0, bottom: 0 }, stripButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.s8, paddingHorizontal: S.s24 },
});
