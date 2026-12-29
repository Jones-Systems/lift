// The parts of a workout every version keeps: the log at the foot of the screen, what is next during a rest, the way out
// when something hurts, and saving. The versions differ in how the workout changes, not in how a set is logged.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Appear, Btn, Fill, Gap, Link, Needs, Page, Pic, Row, Sheet, Stepper, T, Tick, useKit, useRoomy } from './kit';
import { clock, count, Count, current, INFO, lastText, load, NEXT_DAY, outIn, outText, place, plan, setWord, spec, USUAL, usualSets, type Line, type Move } from './model';
import { px, sp } from './tokens';

/* ---------------- logging ---------------- */

/** One tap brings back the last matching set. It only fills the numbers in; saving is still up to the person. */
export function FillLast({ short }: { short?: boolean }) {
  const { flow, act } = useKit(), line = current(flow); if (!line) return null;
  const { last } = INFO[line.move];
  if (flow.beforeFill) return <Link label={`${last?.when} · Undo`} icon="undo-2" onPress={() => act({ type: 'unfill' })} testID="mbg-unfill" />;
  if (!last) return <T v="small" soft testID="mbg-no-last">First time</T>;
  return <Link label={short ? 'Use last' : `Use last: ${last.reps}${last.kg === null ? '' : ` × ${last.kg} kg`}`} onPress={() => act({ type: 'fill' })} testID="mbg-fill" />;
}

/**
 * The log. Set, reps, weight and the button keep their places from the first set to the last, whatever changes above.
 * `Set done` asks what was really done; only the second tap saves.
 */
export function Dock({ onDone, style }: { onDone?: () => void; style?: StyleProp<ViewStyle> }) {
  const { flow, act, left } = useKit(), roomy = useRoomy(), line = current(flow), { phase, draft } = flow, [fixing, setFixing] = useState(false), lastSaved = flow.saved[flow.saved.length - 1];
  if (phase === 'done' || !line) return (
    <View style={style}><Row style={d.head}><Fill><T strong live>{`${Count(flow.saved.length)} sets saved.`}</T></Fill></Row><Btn label="Save workout" icon="check" onPress={() => (onDone ? onDone() : act({ type: 'finish' }))} testID="mbg-finish" /></View>
  );
  const { n, of } = place(line), info = INFO[line.move], checking = phase === 'check';
  if (phase === 'rest' || phase === 'ready') {
    const over = phase === 'ready', soon = `${info.name}, set ${n} of ${of}`;
    return (
      <View style={style} testID="mbg-dock-rest">
        <Row style={d.head}><Fill><T strong live>{over ? 'Ready when you are' : 'Rest'}</T></Fill>{lastSaved.id > 2 ? <Link label={fixing ? 'That’s right' : `Saved ${lastSaved.reps} · Fix`} onPress={() => setFixing(!fixing)} testID="mbg-fix" /> : null}</Row>
        <View style={d.steps}>
          {fixing ? <Stepper value={String(lastSaved.reps)} unit="reps you really did" name="Reps in the set you saved" onLess={() => act({ type: 'correct', by: -1 })} onMore={() => act({ type: 'correct', by: 1 })} testID="mbg-correct" />
            : <Stepper value={over ? '0:00' : clock(left)} unit="15 seconds less or more" name="Rest" onLess={() => act({ type: 'rest-by', seconds: -15, now: Date.now() })} onMore={() => act({ type: 'rest-by', seconds: 15, now: Date.now() })} testID="mbg-rest" />}
        </View>
        <Btn label={over ? `Start ${soon.toLowerCase()}` : 'Skip the rest'} kind={over ? 'go' : 'quiet'} onPress={() => act({ type: over ? 'begin' : 'rest-over' })} testID={over ? 'mbg-begin' : 'mbg-skip'} />
      </View>
    );
  }
  return (
    <View style={style} testID="mbg-dock">
      <Row style={d.head}><Fill><T strong live>{checking ? 'What did you really do?' : `Set ${n} of ${of}`}</T></Fill>{checking ? <Link label="Not yet" onPress={() => act({ type: 'not-yet' })} testID="mbg-not-yet" /> : <FillLast short={roomy} />}</Row>
      <View style={[d.steps, roomy && d.stepsRoomy]}>
        <Stepper value={String(draft.reps)} unit="reps" name="Reps" onLess={() => act({ type: 'step', field: 'reps', by: -1 })} onMore={() => act({ type: 'step', field: 'reps', by: 1 })} testID="mbg-reps" />
        {draft.kg === null ? <View style={d.body}><T v="small" soft center>Body weight</T></View> : <Stepper value={String(draft.kg)} unit={info.each ? 'kg each' : 'kg'} name="Weight" onLess={() => act({ type: 'step', field: 'kg', by: -1 })} onMore={() => act({ type: 'step', field: 'kg', by: 1 })} testID="mbg-kg" />}
      </View>
      {checking ? <Btn label={`Save ${draft.reps} reps`} icon="check" onPress={() => { setFixing(false); act({ type: 'save', now: Date.now() }); }} testID="mbg-save" /> : <Btn label="Set done" onPress={() => act({ type: 'did' })} testID="mbg-did" />}
    </View>
  );
}

/* ---------------- what is next ---------------- */

/** The next movement and what to fetch for it, while there is time to fetch it. */
export function NextUp({ line, title, picture = px.art, style }: { line: Line; title?: string; picture?: number; style?: StyleProp<ViewStyle> }) {
  const { n, of } = place(line), i = INFO[line.move], roomy = useRoomy();
  return (
    <View style={style} testID="mbg-next-up">
      <Row gap={4}>
        {roomy ? null : <Pic move={line.move} width={picture} height={picture} />}
        <Fill><T v="small" soft>{title ?? 'Next'}</T><T v="head">{i.name}</T><T v="small">{`Set ${n} of ${of} · ${spec(line.move)}`}</T></Fill>
      </Row>
      <Gap n={2} />
      <Row gap={2} top><T v="small" soft>You’ll need</T><Fill><T v="small" strong>{i.gear}</T></Fill></Row>
    </View>
  );
}
/** After the last set of a movement the next one is another. */
export const newMove = (line: Line | null) => !!line && line.done.length === 0;

/** What a swap keeps, what it changes, and the room it takes. */
export function KeepsChanges({ keeps, changes, move, needs = true }: { keeps: string; changes: string; move: Move; needs?: boolean }) {
  const roomy = useRoomy();
  return (
    <View style={d.pairs}>
      {([['Keeps', keeps], ['Changes', changes]] as const).map(([a, b]) => (roomy ? <View key={a}><T v="small" soft>{a}</T><T v="small">{b}</T></View> : <Row key={a} top gap={3}><T v="small" soft style={d.pair}>{a}</T><Fill><T v="small">{b}</T></Fill></Row>))}
      {needs ? <Needs move={move} /> : null}
    </View>
  );
}
/** The saved sets, which nothing here can change. */
export const SavedLine = ({ text }: { text?: string }) => { const { flow } = useKit(), reps = flow.saved.map((x) => x.reps); return <Row gap={2}><Tick size={px.iconSmall} /><Fill><T v="small" soft>{text ?? `${Count(reps.length)} sets saved. They stay as they are.`}</T></Fill></Row>; };
/** What waits, said before anyone agrees to it. */
export const waits = (lines: readonly Line[]) => (outIn(lines) === 0 ? 'Nothing is left out.' : `${outText(lines).replace(/^./, (x) => x.toUpperCase())} ${outIn(lines) === 1 ? 'waits' : 'wait'} for ${NEXT_DAY}.`);
export const lineText = (l: Line) => `${INFO[l.move].name}, ${setWord(l.todo)} of ${INFO[l.move].reps}${INFO[l.move].kg === null ? '' : ` at ${load(INFO[l.move].kg, INFO[l.move].each)}`}`;

/* ---------------- pain is a different road ---------------- */

/** Something hurts: stop, and see someone. Nothing here offers another movement. */
export function HurtPage() {
  const { act, flow } = useKit(), n = flow.saved.length;
  return (
    <Page testID="mbg-hurt" foot={<><Btn label="Save my sets and stop" onPress={() => act({ type: 'finish' })} testID="mbg-hurt-stop" /><Link label="Nothing hurts, I tapped this by mistake" onPress={() => act({ type: 'not-hurt' })} style={d.middle} testID="mbg-not-hurt" /></>}>
      <Appear>
        <T v="title" heading>Stop here for today</T><Gap />
        <T>{`Put the weight down and rest. Your ${count(n)} sets are saved.`}</T><Gap n={6} />
        <T v="head">Chest pain, trouble breathing, or feeling faint?</T><Gap n={1} />
        <T>Call your local emergency number now. Do the same if an arm or leg goes numb or weak.</T><Gap n={6} />
        <T v="head">See a doctor or physiotherapist</T><Gap n={1} />
        <T>Do this if the pain is sharp, gets worse, or is still there tomorrow. Leave that movement alone until they’ve had a look.</T><Gap n={6} />
        <T soft>Form can’t tell what is wrong, and changing the movement isn’t a fix.</T>
      </Appear>
    </Page>
  );
}
export function PauseSheet({ onClose, children }: { onClose: () => void; /** What this version adds. */ children?: ReactNode }) {
  const { flow, act } = useKit();
  return (
    <Sheet onClose={onClose} testID="mbg-pause-sheet">
      <T v="title" heading>Paused</T><T soft>{`${Count(flow.saved.length)} sets saved.`}</T><Gap n={2} />
      <Btn label="Keep going" onPress={onClose} testID="mbg-resume" />
      {children}
      <Btn kind="quiet" label="Save and stop here" onPress={() => { onClose(); act({ type: 'finish' }); }} testID="mbg-stop" />
      <Link label="Something hurts" onPress={() => { onClose(); act({ type: 'hurt' }); }} style={d.middle} testID="mbg-hurts" />
    </Sheet>
  );
}

/* ---------------- the end, and next time ---------------- */

/** What was done, movement by movement. */
export function DidList() {
  const { flow } = useKit(), groups: { move: Move; reps: number[]; kg: number | null }[] = [];
  for (const x of flow.saved) { const g = groups.find((y) => y.move === x.move && y.kg === x.kg); if (g) g.reps.push(x.reps); else groups.push({ move: x.move, reps: [x.reps], kg: x.kg }); }
  return <View style={d.list}>{groups.map((g, i) => <Row key={`${g.move}${i}`} gap={4}><Pic move={g.move} width={px.thumbWide} height={px.thumb} /><Fill><T strong>{INFO[g.move].name}</T><T v="small" soft>{`${g.reps.join(', ')} reps · ${load(g.kg, INFO[g.move].each)}`}</T></Fill></Row>)}</View>;
}
/** Saved. Each version says in its own way what happens to the changes. */
export function SavedPage({ title = 'Workout saved', note, children }: { title?: string; note: string; children?: ReactNode }) {
  const { act, flow } = useKit(), swap = flow.saved.some((x) => x.move !== x.slot);
  return (
    <Page testID="mbg-saved" foot={<Btn label={`See ${NEXT_DAY}`} onPress={() => act({ type: 'next-time' })} testID="mbg-see-next" />}>
      <Appear><T v="title" heading>{title}</T><Gap n={2} /><T soft>{note}</T><Gap n={4} /><DidList /><Gap n={4} />
        {swap ? <T v="small" soft>Push-ups are kept as push-ups. Your bench press history is untouched.</T> : null}{children}</Appear>
    </Page>
  );
}
/** The usual plan, unchanged, as it stands the next time. */
export function UsualList({ small }: { small?: boolean }) {
  return <View style={d.list}>{USUAL.map((u) => <Row key={u.slot} gap={4}>{small ? null : <Pic move={u.slot} width={px.thumbWide} height={px.thumb} />}<Fill><T strong>{INFO[u.slot].name}</T><T v="small" soft>{`${setWord(usualSets(u.slot))} · ${spec(u.slot)}`}</T></Fill></Row>)}</View>;
}
/** Today, the next time: the usual plan is back, and the version's own question or view stands above it. */
export function NextTime({ title, note, children, list = true, start = 'Start workout', onStart }: { title: string; note: string; children?: ReactNode; list?: boolean; start?: string; onStart?: () => void }) {
  const { act } = useKit();
  return (
    <Page testID="mbg-next-time" tabs foot={<Btn label={start} onPress={() => (onStart ? onStart() : act({ type: 'again' }))} testID="mbg-start-next" />}>
      <Appear><T soft>{NEXT_DAY}</T><T v="title" heading>{title}</T><Gap n={2} /><T soft>{note}</T><Gap n={4} />{children}{list ? <UsualList /> : null}</Appear>
    </Page>
  );
}
export const planOf = plan;
export { lastText };

const d = StyleSheet.create({
  head: { minHeight: px.target }, steps: { minHeight: px.number + sp(4), flexDirection: 'row', gap: sp(5), alignItems: 'center', marginBottom: sp(2) }, stepsRoomy: { flexDirection: 'column', gap: sp(1), alignItems: 'stretch' }, body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pairs: { gap: sp(1.5) }, pair: { width: px.art - sp(8) }, middle: { alignSelf: 'center' }, list: { gap: sp(2) },
});
