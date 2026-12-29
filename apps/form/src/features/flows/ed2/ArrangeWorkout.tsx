// Arrange it yourself: today's workout is the editor. Drag to reorder, tap an exercise to change its sets where it stands,
// add one from a list, and watch the time and the balance follow. Nothing is final until it is kept, for today or for good.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Library } from './Library';
import { add, addSet, changes, count, DATE, DAY, describe, exercise, move, NAME, place, putBack, remove, removeSet, same, stepAmount, stepLoad, total, trim, trims, verdict, type Change, type Kind, type Trim, type Workout } from './model';
import { Button, Chip, Glyph, Legend, Link, SettingContext, Sheet, Strip, Txt, useCalm, useSetting, WEB } from './parts';
import { Person } from './Person';
import { Row, type Handlers } from './Row';
import { opened, removedNote, saveUnkept, unkept, type Board } from './start';
import { c, s, size, time } from './tokens';
import { END, useReorder } from './useReorder';

const say = (screen: string) => { if (WEB && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen }, '*'); };
function screenOf(b: Board): string {
  if (b.started) return 'First set';
  if (b.sheet) return { library: 'Add an exercise', keep: 'Keep changes', time: 'Time you have' }[b.sheet];
  if (b.open) return `Edit ${exercise(b.open).name.toLowerCase()}`;
  return b.done === 'today' ? 'Kept for today' : b.done === 'plan' ? 'Saved to the plan' : 'Workout';
}

export function ArrangeWorkout({ state, text = 1, calm }: { state: string | null; text?: number; calm?: boolean }) {
  const system = useCalm(), setting = useMemo(() => ({ text, calm: calm ?? system }), [text, calm, system]);
  return <SettingContext.Provider value={setting}><Flow state={state} /></SettingContext.Provider>;
}

function Flow({ state }: { state: string | null }) {
  const { text, calm } = useSetting(), large = text >= size.longText, inset = useSafeAreaInsets();
  const [b, setB] = useState<Board>(() => (state ? opened(state) : unkept() ?? opened(null)));
  const patch = useCallback((p: Partial<Board>) => setB((old) => ({ ...old, ...p })), []);
  const { now, plan, open } = b, diff = useMemo(() => changes(plan, now, b.hands), [plan, now, b.hands]), unsaved = !same(now, b.kept), sum = total(now);
  const asOpened = useRef<Workout>(now);

  useEffect(() => { if (!state) saveUnkept(b); }, [b, state]);
  const screen = screenOf(b);
  // The gallery names the page first; the screen's own name follows it.
  useEffect(() => { const id = setTimeout(() => say(screen), 0); return () => clearTimeout(id); }, [screen]);

  const reorder = useReorder({
    ids: now.map((i) => i.id), calm,
    onLift: () => patch({ open: null, note: null, done: null, back: false }),
    onDrop: (from, to) => setB((old) => {
      if (from === to) return old; const { id } = old.now[from];
      return { ...old, now: move(old.now, from, to), hands: [...old.hands.filter((h) => h !== id), id], note: { id, at: to, text: `Now ${place(to)}, was ${place(from)}`, moved: true, undo: (w) => { const at = w.findIndex((i) => i.id === id); return at < 0 ? w : move(w, at, from); } } };
    }),
  });

  /** Closing an exercise leaves one line under it: what this visit changed, with its own Undo. */
  const closing = (old: Board): Partial<Board> => {
    const was = asOpened.current.find((i) => i.id === old.open), is = old.now.find((i) => i.id === old.open), made = was && is ? changes([was], [is])[0] : undefined;
    if (!was || !is || !made) return {};
    return { note: { id: is.id, at: old.now.indexOf(is), text: made.now.length + made.was.length > 40 ? made.now : `${made.now}, was ${made.was}`, undo: (w) => w.map((i) => (i.id === is.id ? was : i)) } };
  };
  const toggle = (id: string) => { reorder.hold(id, open !== id); const left = closing(b); asOpened.current = b.now; patch({ back: false, done: null, note: null, ...left, open: open === id ? null : id, set: null }); };
  const edit = (f: (w: Workout, set: number | null) => Workout) => setB((old) => ({ ...old, now: f(old.now, old.set) }));
  const on: Handlers = {
    toggle, pick: (set) => patch({ set }),
    amount: (id, by) => edit((w, set) => stepAmount(w, id, set, by)), load: (id, by) => edit((w, set) => stepLoad(w, id, set, by)), addSet: (id) => edit((w, set) => addSet(w, id, set)),
    dropSet: (id) => setB((old) => { const next = removeSet(old.now, id, old.set), left = next.find((i) => i.id === id)?.sets.length ?? 0; return { ...old, now: next, set: old.set !== null && old.set >= left ? null : old.set }; }),
    shift: (id, by) => { reorder.hold(id, false); setB((old) => { const at = old.now.findIndex((i) => i.id === id), to = at + by; return to < 0 || to >= old.now.length ? old : { ...old, now: move(old.now, at, to), hands: [...old.hands.filter((h) => h !== id), id] }; }); },
    remove: (id) => { reorder.hold(null); patch({ open: null, now: remove(now, id), done: null, back: false, note: removedNote(now, id, exercise(id).name) }); },
    putBack: (id) => { edit((w) => putBack(plan, w, { kind: 'edited', id })); patch({ set: null }); },
    undo: () => { reorder.hold(null); setB((old) => (old.note ? { ...old, now: old.note.undo(old.now), hands: old.note.moved ? old.hands.filter((h) => h !== old.note!.id) : old.hands, note: null } : old)); },
  };
  const addOne = (id: string) => { patch({ sheet: null, open: null, done: null, back: false, now: add(now, id), note: { id, at: now.length, text: 'Added at the end', undo: (w) => remove(w, id) } }); reorder.reveal(id); };
  const keep = (how: 'today' | 'plan') => { patch({ before: { plan, kept: b.kept }, kept: now, plan: how === 'plan' ? now : plan, done: how, sheet: null, note: null, open: null, back: false }); reorder.top(); };
  const unkeep = () => { if (b.before) patch({ ...b.before, before: null, done: null }); };
  const startOver = () => { reorder.hold(null); patch({ now: plan, note: null, open: null, back: false, sheet: null, hands: [], done: null }); };

  const head = <Summary b={b} shown={reorder.order(now)} onTime={() => patch({ sheet: 'time' })} onBalance={(kind) => patch({ sheet: 'library', library: { kind } })} top={inset.top} large={large} />;
  const gone = b.note?.gone ? b.note : null, goneLine = gone ? <NoteLine text={gone.text} onUndo={on.undo} /> : null;
  return (
    <View style={s.stage}><View style={s.page} testID="ed2">
      <View style={s.fill} aria-hidden={b.sheet !== null || b.started}>
        {large ? null : head}
        <ScrollView ref={reorder.scroller} style={s.fill} scrollEnabled={reorder.lifted === null} onScroll={reorder.onScroll} scrollEventThrottle={16} onLayout={reorder.onFrame}>
          {large ? head : null}
          <View style={s.list}>
            {b.back ? <NoteLine top text={`You left partway. ${diff.length === 1 ? 'Your change is' : `Your ${diff.length} changes are`} still here.`} action="Start over" onUndo={startOver} /> : null}
            {b.done && !unsaved ? <NoteLine top text={b.done === 'today' ? `Kept for today. Your ${DAY} plan hasn’t changed.` : `Saved. This is now your ${DAY} plan.`} onUndo={unkeep} /> : null}
            {now.map((item, n) => (
              <View key={item.id} style={reorder.lifted === item.id && s.above} onLayout={reorder.measure(item.id)}>
                {gone?.at === n ? goneLine : null}
                <Row item={item} index={n} last={n === now.length - 1} open={open === item.id} set={b.set} planned={plan.find((i) => i.id === item.id) ?? null} note={b.note && !gone && b.note.id === item.id && open !== item.id ? b.note : null} on={on} reorder={reorder} large={large} />
              </View>
            ))}
            {gone && gone.at >= now.length ? goneLine : null}
            <Animated.View ref={reorder.bind(END)} style={{ transform: [{ translateY: reorder.offset(END) }] }}>
            {!now.length ? <View style={s.none}><Txt as="name">Every exercise is out</Txt><Txt tone={c.soft}>Add one below, or go back to your {DAY} plan.</Txt></View> : null}
            <Pressable testID="ed2-add" accessibilityRole="button" onPress={() => patch({ sheet: 'library', library: {} })} style={({ pressed }) => [s.addRow, pressed && s.linkDown]}>
              <Glyph name="plus" size={size.icon} color={c.green} /><Txt as="name" tone={c.green}>Add an exercise</Txt>
            </Pressable>
            {same(now, plan) && !open && !b.note ? <Txt as="small" tone={c.soft} style={s.hint}>Tap an exercise to change its sets. Drag the dots to move it.</Txt> : null}
            {!unsaved && diff.length ? <Link testID="ed2-also-plan" style={s.later} label={`Use this every ${DAY}`} onPress={() => keep('plan')} /> : null}
            </Animated.View>
          </View>
        </ScrollView>
        <View style={[s.foot, { paddingBottom: Math.max(size.footLow, inset.bottom) }]}>
          {!now.length ? <Button label="Put everything back" onPress={startOver} />
            : !unsaved ? <Button testID="ed2-start" label={large ? `Start ${NAME.toLowerCase()}` : `Start ${NAME.toLowerCase()}, ${sum} min`} onPress={() => patch({ started: true })} />
              : diff.length ? <Button testID="ed2-keep" label={`Keep ${count(diff.length, 'change')}`} onPress={() => patch({ ...closing(b), sheet: 'keep', open: null })} />
                : <Button label="Use the plan as it was" onPress={() => patch({ kept: now, done: null, note: null })} />}
        </View>
      </View>
      {b.sheet === 'library' ? <Library workout={now} limit={b.limit} start={b.library} onAdd={addOne} onClose={() => patch({ sheet: null })} /> : null}
      {b.sheet === 'time' ? <TimeSheet from={now} limit={b.limit} onLimit={(limit) => patch({ limit })} onEdit={(w) => patch({ now: w, open: null, note: null, done: null, back: false })} onClose={() => patch({ sheet: null })} /> : null}
      {b.sheet === 'keep' ? <KeepSheet from={now} diff={diff} plan={plan} onEdit={(w) => patch({ now: w, note: null })} onKeep={keep} onClose={() => patch({ sheet: null })} /> : null}
      {b.started && now.length ? <FirstSet workout={now} onBack={() => patch({ started: false })} top={inset.top} /> : null}
    </View></View>
  );
}

/** What the workout adds up to, always in view: how long, what kind of work, and whether anything is lopsided. */
function Summary({ b, shown, onTime, onBalance, top, large }: { b: Board; shown: Workout; onTime: () => void; onBalance: (kind: Kind) => void; top: number; large: boolean }) {
  const sum = total(b.now), over = b.limit === null ? 0 : sum - b.limit, v = verdict(b.now), [delta, setDelta] = useState(0), before = useRef(sum);
  useEffect(() => { const by = sum - before.current; before.current = sum; if (by) setDelta((d) => d + by); }, [sum]);
  useEffect(() => { if (!delta) return undefined; const id = setTimeout(() => setDelta(0), time.delta); return () => clearTimeout(id); }, [delta]);
  const changed = same(b.now, b.kept) && !same(b.now, b.plan), limitTone = over > 0 ? c.attention : c.soft;
  return (
    <View style={[s.head, { paddingTop: Math.max(size.headHigh, top) }]}>
      <View style={[s.headTop, large && s.wrap]}>
        <View style={s.grow}><Txt as="title" accessibilityRole="header">{NAME}</Txt><Txt as="small" tone={c.soft}>{changed ? `${DAY}, changed for today` : DATE}</Txt></View>
        <Pressable testID="ed2-time" accessibilityRole="button" accessibilityLabel={`About ${sum} minutes${b.limit === null ? '' : over > 0 ? `, ${over} over the ${b.limit} you have` : `, of the ${b.limit} you have`}`} accessibilityHint="Changes how long you have" onPress={onTime} style={s.timeButton}>
          {delta ? <View style={s.delta}><Txt as="smallStrong" tone={c.green}>{delta > 0 ? `+${delta}` : `−${-delta}`}</Txt></View> : null}
          <View style={s.baseline}><Txt testID="ed2-total" as="number" style={s.tabular}>{sum}</Txt><Txt as="unit">min</Txt></View>
          <View style={s.row}><Txt as={over > 0 ? 'smallStrong' : 'small'} tone={limitTone}>{b.limit === null ? 'no time limit' : over > 0 ? `${over} over your ${b.limit}` : `of your ${b.limit}`}</Txt><Glyph name="chevron-down" size={size.iconSmall} color={limitTone} /></View>
        </Pressable>
      </View>
      <Strip workout={shown} limit={b.limit} open={b.open} />
      <Legend workout={b.now} />
      <View style={s.verdict}>
        <Txt as="small" testID="ed2-verdict" accessibilityLiveRegion="polite">{over > 0 ? 'Longer than you have' : v.text}</Txt>
        {over > 0 ? <Link testID="ed2-fit" style={s.linkFlush} label="Make it fit" onPress={onTime} /> : v.add ? <Link testID="ed2-balance" style={s.linkFlush} label={`See ${v.add === 'legs' ? 'leg' : v.add} exercises`} onPress={() => onBalance(v.add!)} /> : null}
      </View>
    </View>
  );
}

function NoteLine({ text, action = 'Undo', onUndo, top }: { text: string; action?: string; onUndo: () => void; top?: boolean }) {
  return <View style={[s.note, top && s.noteTop]}><Txt as="small" style={s.grow} accessibilityLiveRegion="polite">{text}</Txt><Link testID="ed2-undo" label={action} onPress={onUndo} /></View>;
}
function Choice({ label, detail, onPress, main, testID }: { label: string; detail: string; onPress: () => void; main?: boolean; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.choice, main ? s.choiceMain : s.buttonPlain, pressed && (main ? s.buttonDown : s.buttonPlainDown)]}>
      <Txt as="name" tone={main ? c.onGreen : c.ink}>{label}</Txt><Txt as="small" tone={main ? c.onDeep : c.soft}>{detail}</Txt>
    </Pressable>
  );
}

/** Every difference from the plan, each with a way back, and the one question: today, or every week. */
function KeepSheet({ from, diff, plan, onEdit, onKeep, onClose }: { from: Workout; diff: Change[]; plan: Workout; onEdit: (w: Workout) => void; onKeep: (how: 'today' | 'plan') => void; onClose: () => void }) {
  // The list holds still while it is open. A change that was put back stays in it, so it can be taken up again.
  const [first] = useState({ w: from, list: diff }), [off, setOff] = useState<readonly Change[]>([]), left = first.list.length - off.length;
  const flip = (d: Change) => { const next = off.includes(d) ? off.filter((x) => x !== d) : [...off, d]; setOff(next); onEdit(next.reduce((w, x) => putBack(plan, w, x), first.w)); };
  return (
    <Sheet testID="ed2-keep-sheet" title={left ? `Keep ${count(left, 'change')}` : 'Nothing left to keep'} closeLabel="Close and go on editing" onClose={onClose} foot={left ? (
      <>
        <Choice testID="ed2-keep-today" main label="Today only" detail={`Next ${DAY} goes back to your plan`} onPress={() => onKeep('today')} />
        <Choice testID="ed2-keep-plan" label={`Every ${DAY}`} detail="Changes your plan from today on" onPress={() => onKeep('plan')} />
      </>
    ) : <Button label="Back to the workout" onPress={onClose} />}>
      <View style={s.sheetBody}>
        {first.list.map((d) => {
          const away = off.includes(d), { name } = exercise(d.id), back = d.kind === 'added' ? 'Take out' : 'Put back';
          return (
            <View key={`${d.kind}-${d.id}`} style={s.changeRow}>
              <View style={s.grow}><Txt as="strong" tone={away ? c.soft : c.ink}>{name}</Txt><Txt as="small" tone={c.soft}>{away ? (d.kind === 'added' ? 'Taken out' : 'Back to your plan') : d.was ? `${d.now}, was ${d.was}` : d.now}</Txt></View>
              <Link testID={`ed2-back-${d.kind}-${d.id}`} label={away ? 'Undo' : back} spoken={away ? `Undo, ${name}` : `${back} ${name}`} onPress={() => flip(d)} style={s.linkFlush} />
            </View>
          );
        })}
      </View>
    </Sheet>
  );
}

/** How long there is, and, when the workout runs over, a few single edits that would make it fit. */
function TimeSheet({ from, limit, onLimit, onEdit, onClose }: { from: Workout; limit: number | null; onLimit: (limit: number | null) => void; onEdit: (w: Workout) => void; onClose: () => void }) {
  const [first] = useState(from), [done, setDone] = useState<readonly Trim[]>([]), options = useMemo(() => trims(first), [first]), sum = total(from), over = limit === null ? 0 : sum - limit;
  const flip = (t: Trim) => { const next = done.includes(t) ? done.filter((x) => x !== t) : [...done, t]; setDone(next); onEdit(next.reduce(trim, first)); };
  return (
    <Sheet testID="ed2-time-sheet" title="How long do you have?" onClose={onClose} foot={<Button testID="ed2-time-done" label="Done" onPress={onClose} />}>
      <View style={s.chips}>{[30, 45, 60].map((m) => <Chip key={m} testID={`ed2-limit-${m}`} label={`${m} min`} on={limit === m} onPress={() => onLimit(m)} />)}<Chip label="No limit" on={limit === null} onPress={() => onLimit(null)} /></View>
      <View style={s.sheetBody}>
        <Txt as="strong" tone={over > 0 ? c.attention : c.ink} accessibilityLiveRegion="polite">{over > 0 ? `${sum} min now, ${over} over` : limit === null ? `${sum} min now` : `${sum} min now. It fits.`}</Txt>
        {over > 0 || done.length ? options.map((o) => {
          const on = done.includes(o), { name } = exercise(o.id);
          return (
            <View key={`${o.kind}-${o.id}`} style={s.changeRow}>
              <View style={s.grow}><Txt as="strong">{name}</Txt><Txt as="small" tone={c.soft}>{o.kind === 'set' ? (on ? 'One set taken off' : `One fewer set saves ${o.saves} min`) : on ? 'Taken out' : `Taking it out saves ${o.saves} min`}</Txt></View>
              <Link testID={`ed2-trim-${o.kind}-${o.id}`} label={on ? 'Undo' : o.kind === 'set' ? 'Trim' : 'Take out'} spoken={on ? `Undo, ${name}` : o.kind === 'set' ? `One fewer set of ${name}` : `Take out ${name}`} onPress={() => flip(o)} style={s.linkFlush} />
            </View>
          );
        }) : <Txt as="small" tone={c.soft} style={s.top10}>This is an estimate. It counts your sets, 45 to 90 seconds of rest after each one, and up to two minutes to set up each exercise.</Txt>}
      </View>
    </Sheet>
  );
}

/** Where the arranged workout begins, so it is plain that the changes came along. */
function FirstSet({ workout, onBack, top }: { workout: Workout; onBack: () => void; top: number }) {
  const { calm } = useSetting(), [turn, setTurn] = useState(0), [live, setLive] = useState(false);
  const item = workout[0], e = exercise(item.id), next = workout[1] ? exercise(workout[1].id) : null, what = describe({ ...item, sets: [item.sets[0]] }).replace('1 set of ', '').replace(/^(\d+)( sec)?/, (_, n: string, sec?: string) => `${n}${sec ?? ' reps'}`);
  return (
    <View style={s.deep} testID="ed2-first">
      <View style={[s.deepTop, { paddingTop: Math.max(size.headHigh, top) }]}>
        <Txt as="small" tone={c.onDeepSoft}>Set 1 of {item.sets.length}</Txt><Txt as="big" tone={c.onDeep} accessibilityRole="header">{e.name}</Txt><Txt as="strong" tone={c.onDeep}>{what}</Txt>
      </View>
      <View style={s.fill}>
        {e.shows ? <Person move={e.shows} tone="deep" calm={calm} turn={turn} onLive={setLive} label={`A person doing a ${e.name.toLowerCase()}`} /> : null}
        {live ? <Link style={s.replay} down={c.deepDown} icon="play" tone={c.onDeep} label={calm && !turn ? 'Show it' : 'Show again'} onPress={() => setTurn(turn + 1)} /> : null}
      </View>
      <View style={s.deepFoot}><Txt tone={c.onDeep}>{e.cue}</Txt><Txt as="small" tone={c.onDeepSoft}>{next ? `Next: ${next.name}` : 'The only exercise today'}</Txt><Button kind="deep" label="Back to the list" onPress={onBack} /></View>
    </View>
  );
}
