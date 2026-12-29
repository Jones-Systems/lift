// The steps people see. Today suggests one thing; the panel under the person changes in place; the workout logs sets.
import { useEffect, useState, type Dispatch } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { cuesOf, moveInfo } from '../../../variants/d/moves';
import { Icon } from '../../shared/icons';
import { alternatives, AREAS, inline, listed, load, minutes, offered, plural, reasons, resuming, setsDone, setsIn, setsLeft, soreAction, type Action, type Item, type State } from './flow';
import { LinkText, Main, Note, Pill, Second, T, useBig, useLook, useType } from './parts';
import { placeholder, s } from './to3tokens';

type StepProps = { state: State; act: Dispatch<Action> };

function Moves({ items }: { items: readonly Item[] }) {
  const [open, setOpen] = useState(false), { tone } = useLook(), partWay = setsDone(items) > 0;
  const names = listed(items.filter((i) => i.logged.length < i.sets).map((i) => i.name));
  return (
    <View>
      <Pressable testID="to3-moves" accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${names}. ${open ? 'Hide' : 'Show'} sets and weights`} onPress={() => setOpen(!open)}
        style={({ pressed }) => [s.moves, pressed && { backgroundColor: tone.faint }]}>
        <T as="small" style={s.grow}>{open ? 'Sets and weights' : partWay ? `Still to do: ${inline(names)}` : names}</T>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={tone.ink} />
      </Pressable>
      {open ? items.map((i) => {
        const done = i.logged.length >= i.sets;
        return (
          <View key={i.move} style={s.detail}>
            <T as="small" soft={done} style={s.grow}>{i.name}</T>
            <T as="small" soft style={[s.shrink, s.right]}>{done ? 'Done' : `${i.logged.length ? `${i.logged.length} of ${plural(i.sets, 'set')} done` : `${plural(i.sets, 'set')} of ${i.reps}`}, ${load(i)}`}</T>
          </View>
        );
      }) : null}
    </View>
  );
}

function Suggestion({ state, act }: StepProps) {
  const plan = offered(state), back = resuming(state), others = alternatives(state), big = useBig(), { tone } = useLook();
  const note = state.note ? <Note text={state.note} onUndo={() => act({ type: 'undo' })} /> : null;
  const rows = others.map((o) => (
    <Pressable key={o.id} testID={`to3-other-${o.id}`} accessibilityRole="button" accessibilityLabel={`${o.label}. ${o.detail}`} onPress={() => act(o.action)} style={({ pressed }) => [s.other, pressed && { backgroundColor: tone.faint }]}>
      <View style={s.grow}><T as="strong">{o.label}</T><T as="small" soft>{o.detail}</T></View>
      <Icon name="chevron-right" color={tone.soft} />
    </Pressable>
  ));
  if (!plan) return (
    <View>
      {note}
      <T as="title" heading testID="to3-title">A day off</T>
      <View style={s.gap10} />
      <T>Not much is left that fits everything you’ve said, so rest is the honest answer.</T>
      <View style={s.gap24} />
      <View style={s.row}>
        <Main testID="to3-rest" label="Rest today" onPress={() => act({ type: 'rest' })} style={s.grow} />
        <Second testID="to3-over" label="Start over" onPress={() => act({ type: 'over' })} />
      </View>
      <View style={s.gap10} />
      {rows}
    </View>
  );
  const time = minutes(plan.items), left = setsLeft(plan.items);
  return (
    <View>
      {note}
      {back && !note ? <T as="strong" soft>Unfinished</T> : null}
      <T as="title" heading testID="to3-title">{plan.title}</T>
      <View style={s.gap2} />
      <T as="strong" testID="to3-size">{back ? `${left} of ${plural(setsIn(plan.items), 'set')} left, about ${time} minutes` : `About ${time} minutes, ${plural(plan.items.length, 'movement')}`}</T>
      <View style={s.gap6} />
      <T testID="to3-reason">{plan.reason}</T>
      <View style={big ? s.gap14 : s.gap2} />
      {big ? null : <><Moves key={plan.title} items={plan.items} /><View style={s.gap14} /></>}
      <View style={big ? s.column : s.row}>
        <Main testID="to3-start" label={back ? 'Carry on' : 'Start'} hint={`${plan.title}, ${plural(left, 'set')}`} onPress={() => act({ type: 'start' })} style={big ? undefined : s.grow} />
        <Second testID="to3-notthis" label="Not this" onPress={() => act({ type: 'ask', ask: 'why' })} />
      </View>
      <View style={s.gap10} />
      {big ? <Moves key={plan.title} items={plan.items} /> : null}
      {rows}
    </View>
  );
}

function Why({ state, act }: StepProps) {
  const [text, setText] = useState(''), { tone } = useLook(), font = useType('body'), plan = offered(state);
  const send = () => { if (text.trim()) act({ type: 'words', text }); };
  return (
    <View>
      <T as="title" heading testID="to3-title">What’s in the way?</T>
      <View style={s.gap6} />
      <T soft={!state.lost} live testID="to3-lost">{state.lost ? 'We couldn’t place that. Is it close to any of these?' : 'One tap finds something that fits better.'}</T>
      <View style={s.gap18} />
      <View style={s.pills}>{reasons(state).map((r) => <Pill key={r.id} testID={`to3-why-${r.id}`} label={r.label} onPress={() => act(r.action)} />)}</View>
      <View style={s.gap14} />
      <View style={s.row}>
        <TextInput testID="to3-words" value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" allowFontScaling={false} placeholder="Or say it your way" placeholderTextColor={placeholder}
          accessibilityLabel="Say what’s in the way in your own words" style={[s.field, font, { backgroundColor: tone.field, borderColor: tone.line, color: tone.ink }]} />
        {text.trim() ? <Main testID="to3-send" label="Send" onPress={send} /> : null}
      </View>
      <View style={s.gap10} />
      <View style={s.between}>
        <LinkText testID="to3-keep" label={plan ? `Keep ${inline(plan.title)}` : 'Go back'} onPress={() => act({ type: 'ask', ask: 'closed' })} />
        {Object.values(state.answers).some(Boolean) ? <LinkText testID="to3-over" label="Start over" onPress={() => act({ type: 'over' })} style={s.undo} /> : null}
      </View>
    </View>
  );
}

function Where({ act }: StepProps) {
  return (
    <View>
      <T as="title" heading testID="to3-title">Where is it sore?</T>
      <View style={s.gap18} />
      <View style={s.pills}>{AREAS.map((a) => <Pill key={a.id} testID={`to3-sore-${a.id}`} label={a.label} onPress={() => act(soreAction(a.id))} />)}</View>
      <View style={s.gap18} />
      <T soft>You’ll get movements that go easy on it. If one still hurts, stop there.</T>
      <View style={s.gap6} />
      <LinkText testID="to3-back" label="Back" onPress={() => act({ type: 'ask', ask: 'why' })} />
    </View>
  );
}

export function Today(props: StepProps) {
  return props.state.ask === 'why' ? <Why {...props} /> : props.state.ask === 'where' ? <Where {...props} /> : <Suggestion {...props} />;
}

function Stepper({ label, value, onChange, step, least, id }: { label: string; value: number; onChange: (n: number) => void; step: number; least: number; id: string }) {
  const { tone } = useLook();
  const button = (sign: 1 | -1) => (
    <Pressable testID={`to3-${id}-${sign > 0 ? 'more' : 'less'}`} accessibilityRole="button" accessibilityLabel={`${sign > 0 ? 'More' : 'Less'} ${id}`} onPress={() => onChange(Math.max(least, value + sign * step))} style={({ pressed }) => [s.step, { backgroundColor: pressed ? tone.press : tone.bg }]}>
      <Icon name={sign > 0 ? 'plus' : 'minus'} color={tone.ink} />
    </Pressable>
  );
  return (
    <View style={[s.stepper, { backgroundColor: tone.faint }]}>
      <T as="small" soft style={s.center}>{label}</T>
      <View style={s.stepRow}>{button(-1)}<T as="strong" testID={`to3-${id}`}>{value}</T>{button(1)}</View>
    </View>
  );
}

export function Workout({ state, act, onShow }: StepProps & { /** Null while there is nobody on screen to show it. */ onShow: (() => void) | null }) {
  const session = state.session!, now = session.items[session.at], set = now.logged.length, last = now.logged[set - 1], big = useBig(), { tone } = useLook();
  const [fixing, setFixing] = useState<number | null>(null), [reps, setReps] = useState(now.reps), [weight, setWeight] = useState(last?.weight ?? now.weight);
  // A new set starts from its target and the weight just used. Correcting a set starts from what was logged.
  useEffect(() => { setFixing(null); setReps(now.reps); setWeight(now.logged[now.logged.length - 1]?.weight ?? now.weight); }, [now]);
  const open = (k: number | null) => { const was = k === null ? undefined : now.logged[k]; setFixing(k); setReps(was?.reps ?? now.reps); setWeight(was?.weight ?? last?.weight ?? now.weight); };
  const cues = [moveInfo(now.move).cue, ...cuesOf(now.move)], cue = cues[Math.min(set, cues.length - 1)], at = fixing ?? set, later = session.items[session.at + 1];
  return (
    <View>
      <View style={s.between}><T as="number" heading testID="to3-title" style={s.shrink}>{now.name}</T>{onShow ? <LinkText testID="to3-show" label="Show me" onPress={onShow} /> : null}</View>
      <View style={s.cue}><T testID="to3-cue">{cue.endsWith('.') ? cue : `${cue}.`}</T></View>
      <View style={s.gap6} />
      <View style={[s.sets, big && s.setsBig]}>
        {Array.from({ length: now.sets }, (_, k) => {
          const l = now.logged[k], on = k === at;
          return (
            <Pressable key={k} testID={`to3-set-${k + 1}`} disabled={!l && k !== set} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityHint={l ? 'Opens it to correct' : undefined} onPress={() => open(l ? k : null)} style={[s.set, on ? { borderBottomColor: tone.link } : s.clear]}>
              <T as="small" soft={!on}>{`Set ${k + 1}`}</T>
              <T as="strong" soft={!on && !l}>{l ? `${l.reps}${l.weight ? ` × ${l.weight}` : ' reps'}` : `${now.reps} reps`}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={s.gap14} />
      <View style={s.steppers}>
        <Stepper id="reps" label={now.move === 'reverse-lunge' ? 'Reps each side' : 'Reps'} value={reps} onChange={setReps} step={1} least={1} />
        {now.weight ? <Stepper id="weight" label={now.each ? 'Pounds, each hand' : 'Pounds'} value={weight} onChange={setWeight} step={5} least={5} />
          : <View style={[s.stepper, { backgroundColor: tone.faint }]}><T as="small" soft style={s.center}>Weight</T><View style={s.steady}><T as="strong" style={s.center}>Bodyweight</T></View></View>}
      </View>
      <View style={s.gap14} />
      <Main testID="to3-log" label={fixing === null ? `Log set ${set + 1}` : `Save set ${fixing + 1}`} onPress={() => act(fixing === null ? { type: 'log', reps, weight } : { type: 'fix', set: fixing, reps, weight })} />
      <Note text={state.note ?? (later ? `Then ${inline(later.name)}.` : 'Last movement.')} onUndo={state.note ? () => act({ type: 'undo' }) : undefined} />
    </View>
  );
}

export function Done({ state, act }: StepProps) {
  const f = state.finished!, items = f.items.filter((i) => i.logged.length), next = f.title === 'Upper body' ? 'Legs and hips' : 'Upper body';
  return (
    <View>
      <T as="title" heading testID="to3-title">{f.early ? 'Saved as it is' : `${f.title}, done`}</T>
      <View style={s.gap2} />
      <T as="strong">{`${f.early ? `${f.title}: ` : ''}${plural(setsDone(items), 'set')}, ${plural(items.length, 'movement')}`}</T>
      <View style={s.gap14} />
      {items.map((i) => {
        const weights = [...new Set(i.logged.map((l) => l.weight))];
        return (
          <View key={i.move} style={s.detail}>
            <T style={s.grow}>{i.name}</T>
            <T soft style={[s.shrink, s.right]}>{weights.length === 1 ? `${i.logged.map((l) => l.reps).join(', ')} at ${load(i, weights[0])}` : i.logged.map((l) => `${l.reps} × ${l.weight}`).join(', ')}</T>
          </View>
        );
      })}
      <View style={s.gap18} />
      <T>{`Nothing more is needed today. ${next} comes next, on Thursday.`}</T>
      <View style={s.gap24} />
      <View style={s.between}>
        <Second testID="to3-more" label="Suggest something more" onPress={() => act({ type: 'more' })} style={s.shrink} />
        {state.past.length ? <LinkText testID="to3-undo" label="Undo" onPress={() => act({ type: 'undo' })} style={s.undo} /> : null}
      </View>
    </View>
  );
}

export function Rest({ state, act }: StepProps) {
  const plan = offered(state);
  return (
    <View>
      <T as="title" heading testID="to3-title">Resting today</T>
      <View style={s.gap10} />
      <T>{state.session?.stopped ? `Your unfinished ${inline(state.session.title)} will be first in line tomorrow.` : plan ? `${plan.title} waits until tomorrow.` : 'You’ll get a fresh suggestion tomorrow.'}</T>
      <View style={s.gap24} />
      <View style={s.row}><Second testID="to3-undo" label="I’ve changed my mind" onPress={() => act({ type: 'undo' })} /></View>
    </View>
  );
}
