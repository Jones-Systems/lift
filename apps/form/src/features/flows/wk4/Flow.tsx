// The log leads (WK4): doing a set for someone who already knows the movement. Weight, reps, last time and the sets sit at
// the foot of the page, always in the same place. Everything else takes turns in the space above them.
import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useTextScale } from '../../../variants/a/theme';
import { canDrawFigure, Figure, readyFigure } from './Figure';
import { NumberLine } from './NumberLine';
import { RestClock, RestLight } from './Rest';
import { SetStrip } from './SetStrip';
import { compared, entryText, isDone, KG_MAX, KG_STEP, LAST_DAY, lastFor, MORE_REST, MOVEMENTS, nextMove, nowLog, numbers, openAt, platesText, reducer, REPS_MAX, screenOf, setsText, setsWritten, shortText, spokenEntry, weightText, WORKOUT, zoneOf, type Action, type Movement, type MoveLog, type State } from './model';
import { c, k, plainFocus, s, tabular } from './tokens';
import { Action as Do, Button, T, useScaled } from './ui';

type Act = (a: Action) => void;
type Part = { state: State; act: Act; reduceMotion: boolean };
const READY_MS = 1500;

export function Flow({ start, reduceMotion, onScreen }: { start?: string | null; reduceMotion: boolean; onScreen?: (name: string) => void }) {
  const [state, act] = useReducer(reducer, start, (name) => openAt(name, Date.now())), insets = useSafeAreaInsets(), frame = useSafeAreaFrame();
  const [size, setSize] = useState({ width: frame.width, height: frame.height }), screen = screenOf(state), { rest } = state;
  useEffect(() => { onScreen?.(screen); }, [screen, onScreen]);
  // The end of a rest only says so. It never writes a set or opens anything.
  useEffect(() => {
    if (!rest || rest.over) return undefined;
    const id = setTimeout(() => { haptic('success'); act({ type: 'rest-over' }); }, Math.max(0, rest.ends - Date.now())); return () => clearTimeout(id);
  }, [rest]);
  // Someone who knows the movement may never open the 3D person, so it gets ready during a rest, never while a set is being written.
  const { id: move } = MOVEMENTS[state.at], idle = state.page === 'log' && !!rest && !rest.over;
  useEffect(() => { if (!idle) return undefined; const id = setTimeout(() => readyFigure(move), READY_MS); return () => clearTimeout(id); }, [idle, move]);
  // Phones this short have no island or home bar to keep clear of.
  const short = size.height < k.tall, top = short ? k.topPhone : insets.top, bottom = short ? k.footPhone : insets.bottom, part = { state, act, reduceMotion };
  return (
    <View style={s.root} testID="wk4-root" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((was) => (was.width === width && was.height === height ? was : { width, height })); }}>
      <RestLight rest={rest} height={size.height} reduceMotion={reduceMotion} />
      <View style={[s.column, { paddingTop: top, paddingBottom: bottom }]}>
        {state.page === 'log' ? <LogPage key={state.at} {...part} width={Math.min(size.width, k.wide)} tall={!short} /> : <Overview {...part} />}
      </View>
    </View>
  );
}

/* ---------------- the log ---------------- */

function LogPage({ state, act, reduceMotion, width, tall }: Part & { width: number; tall: boolean }) {
  const { fontScale } = useTextScale(), roomy = fontScale >= k.roomy, m = MOVEMENTS[state.at], l = nowLog(state), zone = zoneOf(state), resting = !!state.rest && !state.rest.over;
  const head = (
    <>
      <View style={s.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to the workout. Everything you wrote stays." onPress={() => act({ type: 'home' })} testID="wk4-home" style={({ pressed }) => [s.back, pressed && s.pressed]}>
          <Icon name="chevron-left" size={k.icon} color={c.green} /><T as="labelStrong" tone="green">Workout</T>
        </Pressable>
        {state.rest && (roomy || zone !== 'rest') ? (state.rest.over ? <T as="labelStrong">Rest is over</T> : <RestClock rest={state.rest} as="labelStrong" lead="Rest " />) : <T as="label" tone="soft">{`${state.at + 1} of ${MOVEMENTS.length}`}</T>}
      </View>
      <View style={s.gutter}><T as="title" accessibilityRole="header" testID="wk4-title">{m.name}</T></View>
    </>
  );
  const above = <><CueLine m={m} open={state.how} act={act} /><Above state={state} act={act} reduceMotion={reduceMotion} m={m} l={l} tall={tall} roomy={roomy} /></>;
  const strip = <SetStrip state={state} act={act} width={width} reduceMotion={reduceMotion} />;
  const over = isDone(l) && !state.edit, middle = over ? <MovementDone state={state} m={m} l={l} tall={tall} /> : <Lines state={state} act={act} reduceMotion={reduceMotion} m={m} tall={tall} roomy={roomy} />;
  const page = useRef<ScrollView | null>(null), below = roomy && (zone === 'how' || zone === 'ask' || zone === 'noting' || zone === 'undo');
  useEffect(() => { if (!below) return undefined; const id = setTimeout(() => page.current?.scrollToEnd({ animated: !reduceMotion }), 0); return () => clearTimeout(id); }, [below, zone, reduceMotion]);
  const foot = <View style={s.foot}><LogButton state={state} act={act} m={m} over={over} resting={resting} /></View>;
  // Large text scrolls, with the log button still at hand. What opens then opens below the numbers, so they stay put.
  if (roomy) return <><ScrollView ref={page} style={s.flex} keyboardShouldPersistTaps="handled">{head}{strip}<View style={s.gap14} />{middle}{above}</ScrollView>{foot}</>;
  return <>{head}{above}{strip}<View style={tall ? s.gap20 : s.gap8} />{middle}<View style={tall ? s.gap14 : s.gap4} />{foot}</>;
}

/** The movement and its cues wait as one line. */
function CueLine({ m, open, act }: { m: Movement; open: boolean; act: Act }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={open ? 'Close how it goes' : `${m.cue}. Show how it goes`} onPress={() => act({ type: 'how' })} testID="wk4-how" style={({ pressed }) => [s.gutter, s.cueLine, pressed && s.pressed]}>
      <T as="body" tone={open ? 'ink' : 'soft'} style={s.shrink}>{m.cue}</T>
      <View style={s.howWord}><T as="labelStrong" tone="green">{open ? 'Close' : 'Show how'}</T><Icon name={open ? 'chevron-up' : 'chevron-down'} size={k.iconSmall} color={c.green} /></View>
    </Pressable>
  );
}

type AboveProps = Part & { m: Movement; l: MoveLog; tall: boolean; roomy: boolean };
/** The open space over the sets: one thing at a time. */
function Above(p: AboveProps) {
  const { state, act, m, l, tall, roomy } = p, zone = zoneOf(state);
  if (zone === 'how') return <How {...p} />;
  let body: ReactNode = null;
  if (zone === 'edit' && state.edit) {
    const { set } = state.edit;
    body = <><T as="heading">{`Changing set ${set + 1}`}</T><T as="body" tone="soft">{`Written as ${entryText(m, l.done[set])}`}</T><View style={s.actions}><Do label="Cancel" onPress={() => act({ type: 'leave-edit' })} testID="wk4-leave-edit" /><Do label="Remove this set" onPress={() => act({ type: 'remove' })} testID="wk4-remove" /></View></>;
  } else if (zone === 'ask' && state.ask !== null) {
    const set = state.ask, rest = l.planned - set, all = l.done.length === 0 && set === 0;
    const label = all ? `Skip ${m.name.toLowerCase()} today` : set === l.done.length ? `Stop after ${setsText(l.done.length)}` : rest === 1 ? `Leave out set ${set + 1}` : `Leave out sets ${set + 1} to ${l.planned}`;
    body = <><T as="heading">{set === l.done.length ? `Set ${set + 1} is next` : `Set ${set + 1} is still to come`}</T><View style={s.actions}><Do label={label} onPress={() => act({ type: 'stop-before', set })} testID="wk4-stop" /><Do label={set === l.done.length ? 'Keep going' : 'Keep it'} onPress={() => act({ type: 'keep' })} testID="wk4-keep" /></View></>;
  } else if (zone === 'undo' && state.undo) {
    body = <View style={[s.actions, s.between]}><T as="heading" style={s.shrink}>{state.undo.kind === 'removed' ? `Set ${state.undo.set + 1} removed` : `${setsText(l.planned)} today`}</T><Do label="Undo" onPress={() => act({ type: 'undo' })} testID="wk4-undo-zone" /></View>;
  } else if (zone === 'rest' && state.rest) {
    body = state.rest.over ? <><T as="heading">Rest is over</T><T as="body" tone="soft">{isDone(l) ? 'Go on when you are ready' : `Set ${l.done.length + 1} when you are ready`}</T></> : (
      <View style={[s.actions, s.between]}>
        <View><T as="label" tone="soft">Rest</T><RestClock rest={state.rest} as={tall ? 'clockTall' : 'clock'} /></View>
        <View style={[s.row, s.restDo]}><Do label={`+${MORE_REST} s`} spoken={`${MORE_REST} more seconds`} onPress={() => act({ type: 'more-rest', now: Date.now() })} testID="wk4-more-rest" /><Do label="End rest" onPress={() => act({ type: 'end-rest' })} testID="wk4-end-rest" /></View>
      </View>
    );
  } else body = <Note l={l} noting={zone === 'noting'} act={act} tall={tall} />;
  return <View style={[s.gutter, roomy ? s.zoneRoomy : s.zone]} testID={`wk4-zone-${zone}`}>{body}</View>;
}

/** The margin of the notebook: what you wanted to remember, there when you come back to this movement. */
function Note({ l, noting, act, tall }: { l: MoveLog; noting: boolean; act: Act; tall: boolean }) {
  const type = useScaled('body');
  if (noting) return (
    <View style={s.noteEdit}>
      <TextInput autoFocus multiline submitBehavior="blurAndSubmit" value={l.note} onChangeText={(text) => act({ type: 'note', text })} onSubmitEditing={() => act({ type: 'noting', on: false })} maxLength={k.noteMax} allowFontScaling={false} returnKeyType="done"
        accessibilityLabel="Your note for this movement" placeholder="Bar height, grip, how it felt" placeholderTextColor={c.soft} style={[type, s.input, s.flex, plainFocus]} testID="wk4-note-input" />
      <Do label="Done" onPress={() => act({ type: 'noting', on: false })} testID="wk4-note-done" />
    </View>
  );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={l.note ? `Your note: ${l.note}. Tap to change it` : 'Add a note for next time'} onPress={() => act({ type: 'noting', on: true })} testID="wk4-note" style={({ pressed }) => [s.text, pressed && s.pressed]}>
      {l.note ? <><T as="labelStrong" tone="green">Your note</T><T as="body" numberOfLines={tall ? 4 : 2}>{l.note}</T></> : <T as="strong" tone="green">Add a note for next time</T>}
    </Pressable>
  );
}

function How({ m, reduceMotion, tall, roomy }: AboveProps) {
  const [draws, setDraws] = useState(canDrawFigure), none = useCallback(() => setDraws(false), []);
  return (
    <View style={[s.how, roomy && s.howRoomy]} testID="wk4-zone-how">
      {draws ? <View style={[s.figure, roomy && s.figureRoomy]}><Figure move={m.id} name={m.name} reduceMotion={reduceMotion} onNone={none} /></View> : null}
      <View style={[s.cues, !tall && s.cuesClose, !draws && s.cuesAlone, roomy && s.cuesRoomy]}>{m.cues.map((cue) => <T key={cue} as={tall || roomy ? 'body' : 'label'}>{cue}</T>)}{draws ? <T as="small" tone="soft">Tap the figure to replay</T> : null}</View>
    </View>
  );
}

function Lines({ state, act, reduceMotion, m, tall, roomy }: Part & { m: Movement; tall: boolean; roomy: boolean }) {
  const { kg, reps } = numbers(state), last = lastFor(m, state.edit?.set ?? nowLog(state).done.length), body = m.bar === null;
  const shared = { tall: tall || roomy, reduceMotion };
  return (
    <View testID="wk4-lines">
      <View style={[s.gutter, s.lineHead]}><T as="labelStrong" style={s.keep}>{body ? 'Weight' : 'Weight in kg'}</T><T as="label" tone="soft" style={[tabular, s.shrink]} testID="wk4-plates">{state.handled ? platesText(m, kg) : 'Tap a number, or drag'}</T></View>
      <NumberLine {...shared} weight name="Weight" value={kg} step={KG_STEP} min={0} max={KG_MAX} text={(v) => (body ? (v ? `+${v}` : 'Bodyweight') : String(v))} spoken={(v) => weightText(m, v)} word={body} last={last?.kg ?? null} onChange={(value) => act({ type: 'number', field: 'kg', value })} testID="wk4-kg" />
      <View style={tall ? s.gap14 : s.gap4} />
      <View style={[s.gutter, s.lineHead]}><T as="labelStrong">Reps</T><T as="label" tone="soft" style={tabular}>{`aim for ${m.plan.reps}`}</T></View>
      <NumberLine {...shared} name="Reps" value={reps} step={1} min={1} max={REPS_MAX} text={String} spoken={(v) => `${v} reps`} last={last?.reps ?? null} onChange={(value) => act({ type: 'number', field: 'reps', value })} testID="wk4-reps" />
    </View>
  );
}

function LogButton({ state, act, m, over, resting }: Omit<Part, 'reduceMotion'> & { m: Movement; over: boolean; resting: boolean }) {
  const e = numbers(state), next = over ? nextMove(state) : null, set = nowLog(state).done.length + 1;
  if (over) return <Button label={next === null ? 'Look it over' : `Go to ${MOVEMENTS[next].name.toLowerCase()}`} onPress={() => { if (Date.now() - state.loggedAt > k.slipMs) act({ type: 'next' }); }} testID="wk4-next" />;
  const was = state.edit ? nowLog(state).done[state.edit.set] : null;
  if (was && e.kg === was.kg && e.reps === was.reps) return <Button quiet label={`Keep ${entryText(m, e)}`} onPress={() => act({ type: 'leave-edit' })} testID="wk4-keep-edit" />;
  if (state.edit) return <Button label={`Change to ${entryText(m, e)}`} spoken={`Change set ${state.edit.set + 1} to ${spokenEntry(m, e)}`} onPress={() => { haptic('light'); act({ type: 'save-edit' }); }} testID="wk4-save-edit" />;
  return <Button quiet={resting} label={`Log ${entryText(m, e)}`} spoken={`Log set ${set}: ${spokenEntry(m, e)}`} onPress={() => { haptic('light'); act({ type: 'log', now: Date.now() }); }} testID="wk4-log" />;
}

function MovementDone({ state, m, l, tall }: { state: State; m: Movement; l: MoveLog; tall: boolean }) {
  const next = nextMove(state), n = next === null ? null : MOVEMENTS[next];
  return (
    <View style={[s.gutter, s.done, tall ? s.doneTall : s.doneClose]} testID="wk4-movement-done">
      <T as="heading">{l.done.length ? `${setsText(l.done.length)} written` : 'Skipped today'}</T>
      {l.done.length ? <T as="body">{compared(m, l.done)}</T> : null}
      <View style={s.gap14} />
      <T as="label" tone="soft">{n ? 'Next' : 'That was the last movement'}</T>
      {n ? <T as="body">{`${n.name}, ${setsText(state.log[next!].planned - state.log[next!].done.length)} of ${n.plan.reps}${n.bar === null ? '' : ` at ${weightText(n, state.log[next!].draft.kg)}`}`}</T> : null}
    </View>
  );
}

/* ---------------- the workout: before, part way, after ---------------- */

const doneText = (m: Movement, l: MoveLog) => l.done.map((e) => shortText(m, e)).join(',  ');

function Overview({ state, act }: Part) {
  const { page, started, at, log } = state, m = MOVEMENTS[at], n = setsWritten(state), before = page === 'start' && !started, going = page === 'start' && started, saved = page === 'saved', all = log.every(isDone);
  const title = before ? WORKOUT : going ? 'Where you were' : saved ? 'Saved' : 'Look it over';
  const sub = before ? `${setsText(MOVEMENTS.reduce((t, x) => t + x.sets, 0))}. Last done ${LAST_DAY}.` : going ? `${n} of ${setsText(log.reduce((t, l) => t + l.planned, 0))} written. Tap one to go to it.` : saved ? `${WORKOUT}, ${setsText(n)}, under today.` : `${setsText(n)} written. Tap one to change it.`;
  const lead = useRef(before).current, goTo = isDone(log[at]) ? nextMove(state) ?? at : at;
  return (
    <>
      <ScrollView style={s.flex} contentContainerStyle={[s.gutter, s.grow]} testID={`wk4-page-${page}`}>
        <View style={lead ? s.gap20 : s.gap14} />
        <T as="title" accessibilityRole="header">{title}</T><View style={s.gap4} /><T as="body" tone="soft">{sub}</T>
        {going && state.rest ? <View style={s.text}>{state.rest.over ? <T as="labelStrong">Rest is over</T> : <RestClock rest={state.rest} as="labelStrong" lead="Rest " />}</View> : null}
        {state.undo?.kind === 'thrown' ? <View style={[s.row, s.between, s.wrap]}><T as="strong">Workout thrown away</T><Do label="Undo" onPress={() => act({ type: 'undo' })} testID="wk4-undo-thrown" /></View> : null}
        <View style={s.list}>
          {MOVEMENTS.map((x, i) => {
            const l = log[i], chosen = page === 'start' && i === at, last = `Last time ${x.bar === null ? 'bodyweight' : weightText(x, x.last[0].kg)} × ${x.last.map((e) => e.reps).join(', ')}`;
            const lines = before ? [`${setsText(x.sets)} of ${x.plan.reps}${x.bar === null ? ', bodyweight' : ` at ${weightText(x, x.plan.kg)}`}`, last] : l.done.length ? [doneText(x, l), going && !isDone(l) ? `${setsText(l.planned - l.done.length)} to go` : compared(x, l.done)] : [going && l.planned ? `${setsText(l.planned)} to go` : 'Left out', ...(going && l.planned ? [last] : [])];
            const body = <View style={s.chosen}><View style={s.shrink}><View style={[s.chosen, s.nameDone]}><T as="heading" tone={before || chosen || l.done.length ? 'ink' : 'soft'} style={s.shrink}>{x.name}</T>{!before && l.done.length > 0 && isDone(l) ? <Icon name="check" size={k.icon} color={c.green} /> : null}</View>{lines.map((t, j) => <T key={t} as="body" tone={j || before ? 'soft' : 'ink'} style={tabular}>{t}</T>)}</View>{before && chosen ? <T as="labelStrong" tone="green">First</T> : null}</View>;
            return saved ? <View key={x.id} style={s.rowItem}>{body}</View> : (
              <Pressable key={x.id} accessibilityRole={before ? 'radio' : 'button'} accessibilityState={before ? { checked: chosen } : undefined} accessibilityLabel={`${x.name}. ${lines.join('. ')}`} onPress={() => act(before ? { type: 'pick', move: i } : { type: 'go', move: i })} testID={`wk4-move-${x.id}`} style={({ pressed }) => [s.rowItem, pressed && s.pressed]}>{body}</Pressable>
            );
          })}
        </View>
        {before ? <T as="label" tone="soft">Tap another movement to do it first.</T> : null}
        <View style={s.gap20} />
      </ScrollView>
      <View style={s.foot}>
        {before ? <Button label={`Start with ${m.name.toLowerCase()}`} onPress={() => act({ type: 'begin' })} testID="wk4-start" /> : null}
        {going ? <><Button label={all ? 'Look it over' : `Go on with ${MOVEMENTS[goTo].name.toLowerCase()}`} onPress={() => act(all ? { type: 'finish' } : { type: 'go', move: goTo })} testID="wk4-go-on" />
          <View style={s.footLinks}>{n && !all ? <Do label="Finish here" onPress={() => act({ type: 'finish' })} testID="wk4-finish" /> : <View />}<Do label={n ? 'Throw it away' : 'Not now'} onPress={() => act(n ? { type: 'throw-away' } : { type: 'again' })} testID="wk4-throw" /></View></> : null}
        {page === 'review' ? <><Button label="Save workout" onPress={() => { haptic('success'); act({ type: 'save' }); }} testID="wk4-save" /><View style={s.footLinks}><Do label="Not finished yet" onPress={() => act({ type: 'home' })} testID="wk4-not-finished" /></View></> : null}
        {saved ? <><Button quiet label="Back to the start" onPress={() => act({ type: 'again' })} testID="wk4-again" /><View style={s.footLinks}><Do label="Undo save" onPress={() => act({ type: 'unsave' })} testID="wk4-unsave" /></View></> : null}
      </View>
    </>
  );
}

/** `state` in the address opens the flow part way. */
export const stateInAddress = (): string | null => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get('state'); } catch { return null; } };
