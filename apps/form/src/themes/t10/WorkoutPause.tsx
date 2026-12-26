// Pausing: the clock stops, the light goes low and help is one touch away. Nothing here is lost or rushed.
import { useState } from 'react';
import { View } from 'react-native';
import { Svg } from 'react-native-svg';
import { smooth, type Point } from '../t09t10core/curve';
import { EXERCISES, PAUSE_OPENERS } from '../t09t10core/data';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { kgStep, kgText, logKey, plural, repsText, repStep, sessionCounts, useDemo, type Session } from '../t09t10core/store';
import { CoachPanel } from './Coach';
import { SwapList } from './Swap';
import { Room, StepBar } from './WorkoutParts';
import { Btn, Icon, Press, Thread, Txt, useLight, useScale10, type IconName } from './kit';
import { g, k, size10 } from './kit.tokens';
import { p, pt } from './WorkoutPause.tokens';

type Way = { id: string; icon: IconName; label: string; note?: string; color: string; onPress: () => void };

export function PauseBody({ session }: { session: Session }) {
  const { act } = useDemo();
  const { openSheet } = useSheet();
  const { compact } = useStage();
  const { large } = useScale10();
  const { done } = sessionCounts(session);
  const resume = () => act({ type: 'resume', now: Date.now() });
  const ways: Way[] = [
    { id: 'unwell', icon: 'heart', label: 'I’m not feeling well', color: g.rose, onPress: () => openSheet({ title: 'Let’s look after you', body: <Unwell /> }) },
    { id: 'notworking', icon: 'repeat', label: 'This isn’t working for me', color: g.gold, onPress: () => openSheet({ title: 'Let’s change it', body: <NotWorking /> }) },
    { id: 'coach', icon: 'message-circle', label: 'Ask the coach', color: g.violet, onPress: () => openSheet({ title: 'Ask the coach', body: <CoachPanel openers={PAUSE_OPENERS} /> }) },
    ...(done ? [{ id: 'finish', icon: 'sparkles' as const, label: 'Finish here and save', note: `${plural(done, 'set')} so far, and every one counts`, color: g.mint, onPress: () => act({ type: 'finish', now: Date.now() }) }] : []),
    { id: 'leave', icon: 'log-out', label: 'Leave without saving', color: g.soft, onPress: () => openSheet({ title: 'Leave without saving?', body: <Leave /> }) },
  ];
  return (
    <>
      <Room scroll={large}>
        <View style={p.words}>
          <Txt role={compact ? 'title' : 'hero'} heading live>Paused</Txt>
          <Txt color={g.soft}>The clock has stopped. Take your time.</Txt>
        </View>
        {large ? <View style={p.waysLarge}>{ways.map((way) => <WayRow key={way.id} way={way} shift={0} />)}</View> : <Bend ways={ways} />}
      </Room>
      <StepBar glowing label="Keep going" icon="play" onPress={resume} testID="t10-resume" />
    </>
  );
}

/** The choices sit along one soft bend of light. */
function Bend({ ways }: { ways: readonly Way[] }) {
  const [height, setHeight] = useState(0);
  const lit = useLight(height > 0, 1100);
  const shift = (index: number) => pt.bend * Math.sin((Math.PI * (index + 0.5)) / ways.length);
  const row = height / ways.length;
  const points: Point[] = [[4, 0], ...ways.map((_, index): Point => [pt.orb / 2 + shift(index), row * (index + 0.5)]), [4, height]];
  return (
    <View style={k.fill} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {height ? <View pointerEvents="none" style={k.cover}><Svg width={pt.orb + pt.bend * 2} height={height}><Thread curve={smooth(points, 0.9)} lit={lit} width={pt.thread} color={g.violet} pulse={false} /></Svg></View> : null}
      {ways.map((way, index) => <View key={way.id} style={[k.fill, k.center, { alignItems: 'stretch' }]}><WayRow way={way} shift={shift(index)} /></View>)}
    </View>
  );
}
function WayRow({ way, shift }: { way: Way; shift: number }) {
  return (
    <Press onPress={way.onPress} label={way.note ? `${way.label}. ${way.note}` : way.label} style={[p.way, { marginLeft: shift }]} radius={28} ring={way.color} testID={`t10-pause-${way.id}`}>
      <View style={[p.orb, { backgroundColor: way.color, boxShadow: `0 0 26px ${way.color}66` }]}><Icon name={way.icon} size={pt.icon} color={g.dark} /></View>
      <View style={k.fill}>
        <Txt role="strong">{way.label}</Txt>
        {way.note ? <Txt role="label" color={g.soft}>{way.note}</Txt> : null}
      </View>
    </Press>
  );
}

function Unwell() {
  const { state, act } = useDemo();
  const { openSheet, closeSheet } = useSheet();
  const any = state.session ? sessionCounts(state.session).done > 0 : false;
  // Straight to the saved record: no fanfare for someone who feels unwell.
  const stop = () => {
    closeSheet();
    if (!any) { act({ type: 'discard' }); return; }
    act({ type: 'finish', now: Date.now() });
    act({ type: 'leave-finish', to: 'record' });
  };
  return (
    <View style={p.sheet}>
      <Txt>Let’s stop there. Sit down, sip some water and breathe slowly.</Txt>
      <View style={p.soft}><Txt role="strong" color={g.ember}>Chest pain, feeling faint, or short of breath? Call for medical help now.</Txt></View>
      <Btn label={any ? 'Stop and keep my sets' : 'Stop for today'} onPress={stop} testID="t10-unwell-stop" />
      <Btn tone="veil" label="Stay paused a little longer" onPress={closeSheet} />
      <Btn tone="clear" label="Talk to the coach" icon="message-circle" onPress={() => openSheet({ title: 'Ask the coach', body: <CoachPanel openers={PAUSE_OPENERS} /> })} />
    </View>
  );
}

function NotWorking() {
  const { state, act } = useDemo();
  const { closeSheet } = useSheet();
  const { session } = state;
  if (!session) return null;
  const entry = session.items[session.ex];
  const exercise = EXERCISES[entry.exerciseId];
  const { draft } = session;
  const heavy = draft.kg > 0;
  const lighter = heavy ? kgStep(draft.kg, -2) : repStep(draft.reps, exercise.timed ? -5 : -3);
  const logged = entry.sets.filter((_, set) => logKey(entry, set) in session.log).length;
  const back = () => { act({ type: 'resume', now: Date.now() }); closeSheet(); };
  const ease = () => { act(heavy ? { type: 'draft', field: 'kg', delta: lighter - draft.kg } : { type: 'draft', field: 'reps', delta: lighter - draft.reps }); back(); };
  return (
    <View style={p.sheet}>
      <Txt>That’s fine, it happens. What would feel better than {exercise.name.toLowerCase()} right now?</Txt>
      {lighter === (heavy ? draft.kg : draft.reps) ? null : (
        <Btn tone="ember" icon="sun" label={heavy ? `Go lighter: ${kgText(exercise, lighter)}` : `Do a little less: ${repsText(exercise, lighter)}`} onPress={ease} testID="t10-lighter" />
      )}
      <View><Txt role="heading" heading>Or swap it for…</Txt>
        {logged ? <Txt role="label" color={g.soft}>The new move starts from set 1, so the {plural(logged, 'set')} you logged here won’t be kept.</Txt> : null}
      </View>
      <SwapList exerciseId={exercise.id} onPick={(id) => { act({ type: 'swap-now', exerciseId: id }); back(); }} />
    </View>
  );
}

function Leave() {
  const { state, act } = useDemo();
  const { closeSheet } = useSheet();
  const done = state.session ? sessionCounts(state.session).done : 0;
  return (
    <View style={p.sheet}>
      <Txt>{done ? `Your ${plural(done, 'set')} from today won’t go into your history. You can save them instead.` : 'Nothing is logged yet, so there is nothing to lose. It will be here when you want it.'}</Txt>
      {done ? <Btn label="Save and finish" icon="sparkles" onPress={() => { closeSheet(); act({ type: 'finish', now: Date.now() }); }} /> : null}
      <Btn tone={done ? 'veil' : 'mint'} label="Stay with my workout" onPress={closeSheet} />
      <Btn tone="clear" label="Leave without saving" onPress={() => { closeSheet(); act({ type: 'discard' }); }} testID="t10-discard" style={{ minHeight: size10.target }} />
    </View>
  );
}
