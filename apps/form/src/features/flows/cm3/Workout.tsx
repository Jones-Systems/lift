// The workout. The log at the bottom never moves. Above it stands one thing at a time: the movement while you lift, and the
// other people while you rest or wait. So nobody asks for your attention during a set.
import { useEffect, useState, type Dispatch } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Figure } from './Figure';
import { clock, doing, gathered, isLast, list, moveNext, moveNow, movesOf, numbers, PRIYA_NOTES, setsDone, stillBusy, waitingForYou, weightWords, type Action, type Person, type State } from './model';
import { color, CONTROL_MOST, laneAt, laneHigh, lights, motion, styles as s } from './tokens';
import { Button, IconButton, LightContext, Plain, Stepper, T, Title, useLight } from './ui';

type Props = { state: State; send: Dispatch<Action>; calm: boolean; inset: { top: number; bottom: number } };

export function Workout({ state, send, calm, inset }: Props) {
  const { stage, at } = state.you, light = lights[stage === 'set' ? 'lift' : 'rest'], count = movesOf(state).length;
  return (
    <LightContext.Provider value={light}>
      <View style={[s.flex, !calm && motion.light, { backgroundColor: light.back, paddingTop: inset.top, paddingBottom: inset.bottom }]}>
        <View style={s.bar}>
          <IconButton name="x" label="Stop or step away" onPress={() => send({ type: 'go', screen: 'leave' })} testID="cm3-leave" />
          <T role="small" tone="soft" most={CONTROL_MOST}>Movement {at + 1} of {count}</T>
          <View style={s.round} />
        </View>
        <View style={s.stage}>{stage === 'set' ? <Lift key={at} state={state} calm={calm} /> : stage === 'rest' ? <Rest state={state} send={send} /> : <Meet state={state} send={send} />}</View>
        <LogPanel state={state} send={send} calm={calm} />
      </View>
    </LightContext.Provider>
  );
}

/** Your set: the movement, one cue, and the person. */
function Lift({ state, calm }: { state: State; calm: boolean }) {
  const move = moveNow(state), first = state.you.logs[state.you.at].length === 0;
  const [playing, setPlaying] = useState(first && !calm), [more, setMore] = useState(false), [high, setHigh] = useState(0);
  return (
    <>
      <Figure move={move.id} playing={playing} top={high} label={`A person doing a ${move.name.toLowerCase()}`} onStop={() => setPlaying(false)} />
      <View style={s.stageWords} onLayout={(e) => setHigh(e.nativeEvent.layout.height)}>
        <Title>{move.name}</Title>
        <T role="strong" most={1.6}>{move.cue}</T>
        {more ? move.more.map((c) => <T key={c} most={1.6}>{c}</T>) : null}
        <View style={s.between}>
          <Plain start control label={more ? 'Fewer cues' : 'More cues'} onPress={() => setMore(!more)} testID="cm3-cues" />
          <Plain control icon={playing ? 'x' : 'play'} label={playing ? 'Stop' : 'Watch it'} onPress={() => setPlaying(!playing)} testID="cm3-watch" />
        </View>
      </View>
    </>
  );
}

function PersonLine({ state, p }: { state: State; p: Person }) {
  return <T><T role="strong">{p.name}</T>{'  '}<T tone="soft">{doing(state, p)}</T></T>;
}
function StoppedChoice({ p, send }: { p: Person; send: Dispatch<Action> }) {
  return p.open
    ? <View><T tone="soft">{p.name} can do the rest any time before Sunday.</T><Plain start label="Undo" icon="undo-2" onPress={() => send({ type: 'open-rest', id: p.id, on: false })} testID="cm3-keep-open-undo" /></View>
    : <Plain start label={`Keep the rest open for ${p.name}`} onPress={() => send({ type: 'open-rest', id: p.id, on: true })} testID="cm3-keep-open" />;
}

/** Between your sets: how long, and where everyone is. */
function Rest({ state, send }: { state: State; send: Dispatch<Action> }) {
  const { you, plan } = state, waiting = waitingForYou(state), stopped = plan!.people.filter((p) => p.status === 'stopped'), priya = plan!.from === 'priya';
  return (
    <ScrollView contentContainerStyle={s.stageScroll} testID="cm3-rest">
      <View style={s.tight}>
        <View style={[s.between, s.wrap]}>
          <View><T tone="soft" accessibilityRole="header">Rest before set {you.logs[you.at].length + 1}</T><T role="timer" accessibilityRole="timer">{clock(you.rest)}</T></View>
          <Plain label="End rest" onPress={() => send({ type: 'end-rest' })} testID="cm3-end-rest" />
        </View>
        <T>{moveNow(state).cue}</T>
      </View>
      <View style={s.others}>
        {plan!.people.map((p) => <PersonLine key={p.id} state={state} p={p} />)}
        {priya ? <T tone="soft">Priya wrote here: “{PRIYA_NOTES[moveNow(state).id]}”</T> : null}
        {stopped.map((p) => <StoppedChoice key={p.id} p={p} send={send} />)}
        {waiting.length && !isLast(state) ? (you.released
          ? <T tone="soft">You told {list(waiting.map((p) => p.name))} to go on. You meet again after the next movement.</T>
          : <Plain start label={`Tell ${list(waiting.map((p) => p.name))} to go on without you`} onPress={() => send({ type: 'release' })} testID="cm3-release" />) : null}
      </View>
    </ScrollView>
  );
}

/** The end of a movement is where people meet again. Waiting is the quiet default; going on is always allowed. */
function Meet({ state, send }: { state: State; send: Dispatch<Action> }) {
  const { you, plan } = state, busy = stillBusy(state), next = moveNext(state), stopped = plan!.people.filter((p) => p.status === 'stopped'), live = plan!.people.filter((p) => p.way === 'live' && p.status !== 'stopped');
  const names = list(busy.map((p) => p.name)), here = busy.length ? `${names} ${busy.length > 1 ? 'are' : 'is'} still on ${moveNow(state).name.toLowerCase()}.` : gathered(state) ? 'Everyone is here.' : live.length ? `${list(live.map((p) => p.name))} ${live.length > 1 ? 'are' : 'is'} ahead of you.` : null;
  return (
    <ScrollView contentContainerStyle={s.stageScroll} testID="cm3-meet">
      <View style={s.tight}>
        <Title>{next ? `${moveNow(state).name} done` : 'Your last set is done'}</Title>
        {here ? <T role="strong" accessibilityLiveRegion="polite">{here}</T> : null}
        {next ? <T tone="soft">{you.rest ? `Rest ${clock(you.rest)}. ` : ''}{next.name} is next. Set your weight for it below.</T> : null}
      </View>
      <View style={s.others}>
        {plan!.people.map((p) => <PersonLine key={p.id} state={state} p={p} />)}
        {stopped.map((p) => <StoppedChoice key={p.id} p={p} send={send} />)}
        {busy.length ? (you.noRush ? <T tone="soft">You told {names} there’s no rush.</T> : <Plain start label={`Tell ${names} there’s no rush`} onPress={() => send({ type: 'no-rush' })} testID="cm3-no-rush" />) : null}
      </View>
    </ScrollView>
  );
}

/** Names stand above the set each person is on, and slide along as they go. Done is where people meet. */
function Lanes({ state, columns, calm }: { state: State; columns: number; calm: boolean }) {
  const { fontScale } = useTextScale(), high = laneHigh * Math.min(fontScale, CONTROL_MOST), at = state.you.at, people = state.plan!.people;
  return (
    <View style={[s.lanes, { height: high * people.length }]}>
      {people.map((p, i) => {
        const done = p.status === 'finished' || p.status === 'earlier' || p.at > at || (p.done[at] ?? 0) >= p.sets, stopped = p.status === 'stopped', later = p.status === 'later';
        // Someone who is not training now has no set to stand above, so their words start at the left and may run on.
        const off = stopped || later, column = off ? 0 : done ? columns - 1 : p.at < at ? 0 : p.done[at], words = stopped ? `${p.name} stopped for today` : later ? `${p.name}, later this week` : p.name;
        return (
          <View key={p.id} accessible accessibilityLabel={`${p.name}: ${doing(state, p)}`} style={[laneAt(column, off ? 1 : columns, i, high), !calm && motion.slide]}>
            <T role="small" tone={off ? 'soft' : 'ink'} most={CONTROL_MOST} numberOfLines={1} style={off ? null : s.centre}>{words}</T>
          </View>
        );
      })}
    </View>
  );
}

function LogPanel({ state, send, calm }: { state: State; send: Dispatch<Action>; calm: boolean }) {
  const light = useLight(), { you, plan } = state, logs = you.logs[you.at], columns = Math.max(you.sets, ...plan!.people.map((p) => p.sets)) + 1, now = numbers(state), next = moveNext(state);
  const together = gathered(state), busy = stillBusy(state).length > 0, last = you.last === null ? null : logs[you.last];
  const meet = you.stage === 'meet' && !you.editing;
  const words = you.editing ? `Changing set ${you.editing.set + 1}` : meet ? (next ? next.name : 'All sets logged') : last ? `Set ${you.last! + 1} logged` : `Set ${logs.length + 1} of ${you.sets}`;
  const go = !next ? (together ? 'Finish together' : busy ? 'Finish now' : 'Finish') : together ? `Start ${next.name.toLowerCase()} together` : `Go on to ${next.name.toLowerCase()}`;
  return (
    <View style={s.panel} testID="cm3-log-panel">
      <Lanes state={state} columns={columns} calm={calm} />
      <View style={s.cells}>
        {Array.from({ length: columns }, (_, i) => {
          const log = logs[i], editing = you.editing?.set === i, current = !meet && !you.editing && i === logs.length, spot = { width: `${100 / columns}%` as const };
          if (i >= you.sets) return <View key={i} style={[s.cellSpot, spot]}>{i === columns - 1 ? <View style={[s.cell, { borderColor: color.clear }]}><T role="small" tone="soft" most={CONTROL_MOST}>Done</T></View> : null}</View>;
          return (
            <View key={i} style={[s.cellSpot, spot]}>
              <Pressable testID={`cm3-set-${i + 1}`} accessibilityRole="button" disabled={!log} onPress={() => send({ type: 'edit', set: i })} accessibilityState={{ selected: editing || current, disabled: !log }}
                accessibilityLabel={log ? `Set ${i + 1}, ${log.reps} reps, ${weightWords(log.weight)}. Change` : `Set ${i + 1}`}
                style={[s.cell, { backgroundColor: log ? light.done : light.quiet, borderColor: editing || current ? light.line : log ? light.done : light.quiet }]}>
                <T role="strong" most={1.15} color={log ? light.onDone : light.ink} numberOfLines={1}>{log ? `${log.reps} × ${log.weight || 'BW'}` : i + 1}</T>
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={s.caption} accessibilityLiveRegion="polite">
        <T role="strong" most={CONTROL_MOST} numberOfLines={1} style={s.grow}>{words}</T>
        {you.editing ? <Plain control label="Cancel" onPress={() => send({ type: 'edit', set: you.editing!.set })} testID="cm3-edit-cancel" />
          : last ? <Plain control label={`Undo set ${you.last! + 1}`} icon="undo-2" onPress={() => send({ type: 'undo' })} testID="cm3-undo" /> : null}
      </View>
      <View style={s.steppers}>
        <Stepper testID="cm3-reps" name="reps" unit="reps" value={now ? String(now.reps) : '–'} off={!now} onStep={(by) => send({ type: 'reps', by })} />
        <Stepper testID="cm3-weight" name="weight" unit={now?.weight === 0 ? 'no weight' : 'lb'} value={!now ? '–' : now.weight === 0 ? 'Body' : String(now.weight)} off={!now} onStep={(by) => send({ type: 'weight', by })} />
      </View>
      {meet
        ? <Button control style={s.logButton} testID="cm3-go-on" kind={busy ? 'outline' : 'fill'} label={go} onPress={() => send({ type: 'go-on' })} />
        : <Button control style={s.logButton} testID="cm3-log" label={you.editing ? `Save set ${you.editing.set + 1}` : `Log set ${logs.length + 1}`} onPress={() => send({ type: 'log' })} />}
    </View>
  );
}

/** You stepped away. The others keep going and see that you are away. */
export function Away({ state, send, inset }: Omit<Props, 'calm'>) {
  return (
    <LightContext.Provider value={lights.rest}>
      <View style={[s.flex, { backgroundColor: lights.rest.back, paddingTop: inset.top, paddingBottom: inset.bottom }]}>
        <View style={s.bar} />
        <ScrollView contentContainerStyle={s.stageScroll}>
          <View style={s.tight}><Title>You’ve stepped away</Title><T>{setsDone(state) ? 'What you’ve logged is saved. ' : ''}{state.plan!.people.some((p) => p.way === 'live') ? 'The others see that you’re away, and nobody has to wait.' : 'Carry on when you’re ready.'}</T></View>
          <View style={s.tight}>{state.plan!.people.map((p) => <PersonLine key={p.id} state={state} p={p} />)}</View>
        </ScrollView>
        <View style={s.foot}>
          <Button label="I’m back" onPress={() => send({ type: 'go', screen: 'workout' })} testID="cm3-back" />
          <Button kind="outline" label="Do the rest another time" onPress={() => send({ type: 'stop', how: 'later' })} testID="cm3-away-later" />
        </View>
      </View>
    </LightContext.Provider>
  );
}

/** A one second clock for your rest and for the people you train with. */
export function useClock(send: Dispatch<Action>, on: boolean): void {
  useEffect(() => { if (!on) return undefined; const id = setInterval(() => send({ type: 'tick' }), 1000); return () => clearInterval(id); }, [send, on]);
}
