import { tokens as v3 } from '../../features/shared/editions.tokens';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CoachProps, Move } from '../contract';
import { makePlan } from '../demoStore';
import { Action, Type } from '../kit';
import { Lock, Note, Page, Replies, Reply } from './Conversation';
import { Proposal, Review } from './Proposal';
import {
  facts, proposalTitle, question, reply, sameFacts, setCount, summary, target, type Facts, type Reason,
} from './options';

type Change = { before: Facts; after: Facts; reason: Reason };
type Step =
  | { key: 'home' | 'effort' | 'comfort' | 'stop' | 'cues' }
  | { key: 'movement'; move: Move }
  | { key: 'edit'; reason: Reason; initial?: Facts }
  | ({ key: 'review' | 'applied' | 'undone' } & Change);

export function Coach({ design, profile, plan, reduced, active, update, planFor = makePlan, back }: CoachProps) {
  const { theme, Scene } = design;
  const [trail, setTrail] = useState<Step[]>([{ key: 'home' }]);
  const step = trail[trail.length - 1];
  const open = (next: Step) => setTrail([...trail, next]);
  const showMove = (move: Move) => open({ key: 'movement', move });
  const home = () => setTrail([{ key: 'home' }]);
  const previous = () => trail.length > 1 ? setTrail(trail.slice(0, -1)) : back();
  const page = { theme, reduced, back: previous };
  const paused = profile.avoid === 'pause';
  const locked = active ? 'Plan changes are locked while a workout is open. You can still check a movement or get help.'
    : paused ? 'Training is paused. Review your movement preferences in your profile before planning another workout.'
    : undefined;
  const edit = (reason: Reason) => { if (!locked) open({ key: 'edit', reason }); };
  const symptoms = (
    <Reply theme={theme} label="I have pain or feel unwell" icon="shield-alert" testID="coach-symptoms"
      onPress={() => open({ key: 'stop' })} />
  );
  const cues = !paused && plan.moves.length > 0 && (
    <Reply theme={theme} label="Show me a movement" icon="person-standing" testID="coach-cues"
      onPress={() => open({ key: 'cues' })} />
  );

  switch (step.key) {
    case 'home':
      return (
        <Page key={step.key} {...page} title={locked ? 'What do you need?' : 'What’s changed?'} art="welcome"
          lead={locked ? undefined : summary(profile)}>
          {locked && <Lock theme={theme} reason={locked} />}
          <Replies theme={theme}>
            {locked && symptoms}
            {locked && cues}
            <Reply theme={theme} label={reply.time} icon="clock" locked={locked} testID="coach-time" onPress={() => edit('time')} />
            <Reply theme={theme} label={reply.equipment} icon="dumbbell" locked={locked} testID="coach-equipment"
              onPress={() => edit('equipment')} />
            <Reply theme={theme} label="Something felt hard" icon="gauge" locked={paused ? locked : undefined} testID="coach-effort"
              onPress={() => open({ key: 'effort' })} />
            {!locked && symptoms}
            <Reply theme={theme} label="Work around an area" icon="settings-2" locked={locked} testID="coach-area"
              onPress={() => open({ key: 'comfort' })} />
          </Replies>
          {!locked && cues && (
            <Action theme={theme} label="See movement cues" kind="quiet" testID="coach-cues" onPress={() => open({ key: 'cues' })} />
          )}
        </Page>
      );

    case 'effort':
      return (
        <Page key={step.key} {...page} response="Something felt hard" title="What felt difficult?">
          <Type theme={theme}>If something hurts, stop exercising.</Type>
          {locked && <Lock theme={theme} reason={locked} />}
          <Replies theme={theme}>
            {symptoms}
            <Reply theme={theme} label={reply.sets} icon="list" locked={locked}
              detail={`${setCount(plan.total)} in your plan`} onPress={() => edit('sets')} />
            {plan.moves.some(move => move.weighted) && (
              <Reply theme={theme} label={reply.weights} icon="dumbbell" locked={locked} onPress={() => edit('weights')} />
            )}
            {cues}
          </Replies>
        </Page>
      );

    case 'comfort':
      return (
        <Page key={step.key} {...page} response="Work around an area" title="How are you feeling?">
          <Type theme={theme}>If you have pain, new symptoms or symptoms that are getting worse, stop exercising and seek medical advice now.</Type>
          {locked && <Lock theme={theme} reason={locked} />}
          <Replies theme={theme}>
            <Reply theme={theme} label="I’m in pain" onPress={() => open({ key: 'stop' })} />
            <Reply theme={theme} label="My symptoms are new or worse" onPress={() => open({ key: 'stop' })} />
            <Reply theme={theme} label="I’m not sure" onPress={() => open({ key: 'stop' })} />
            <Reply theme={theme} label={reply.area} detail="I don’t have symptoms" locked={locked} onPress={() => edit('area')} />
          </Replies>
        </Page>
      );

    case 'stop':
      return (
        <Page key={step.key} {...page} title="Stop exercising now." back={home}>
          <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.section}>
            <Note theme={theme} icon="octagon-alert">
              <Type theme={theme} role="strong">Call your local emergency number now if any of these apply.</Type>
              <Type theme={theme}>Chest pain or pressure, severe trouble breathing, fainting during exercise, severe pain or a serious injury.</Type>
              <Type theme={theme} role="strong">Don’t drive yourself.</Type>
            </Note>
            <Type theme={theme}>For other pain, dizziness, new or worsening symptoms, or if you’re unsure, get medical advice now. Ask a clinician before exercising again.</Type>
          </View>
          <Type theme={theme} color={theme.muted}>
            {active
              ? 'Coach can’t assess symptoms or end your workout. It’s still open.'
              : 'Coach can’t assess symptoms. Your plan hasn’t changed.'}
          </Type>
          <Action theme={theme} kind="outline" label="Close Coach" onPress={back} />
        </Page>
      );

    case 'cues':
      return (
        <Page key={step.key} {...page} title="Which movement?">
          <Type theme={theme} color={theme.muted}>{plan.name}</Type>
          <Replies theme={theme}>
            {plan.moves.map(move => (
              <Reply key={move.id} theme={theme} label={move.name} detail={target(move, profile.unit)}
                onPress={() => showMove(move)} />
            ))}
          </Replies>
          {symptoms}
        </Page>
      );

    case 'movement':
      return (
        <Page key={step.key} {...page} title={step.move.name}>
          <PlannedGrip move={step.move}>
            <Scene kind="workout" height={196} movement={step.move.movement} reduced={reduced} />
          </PlannedGrip>
          <Type theme={theme} role="strong">{step.move.cue}</Type>
          <Type theme={theme} color={theme.muted}>If it hurts, stop exercising and get medical advice.</Type>
          <Action theme={theme} label={trail.at(-2)?.key === 'review' ? 'Back to review' : 'Choose another movement'} onPress={previous} />
          {symptoms}
        </Page>
      );

    case 'edit':
      return (
        <Page key={step.key} {...page} title={question[step.reason]} response={reply[step.reason]}>
          <Proposal theme={theme} profile={profile} plan={plan} reason={step.reason} initial={step.initial} locked={locked} planFor={planFor}
            review={after => setTrail([
              ...trail.slice(0, -1), { ...step, initial: after },
              { key: 'review', before: facts(profile), after, reason: step.reason },
            ])} cancel={home} />
        </Page>
      );

    case 'review': {
      const proposed = planFor({ ...profile, ...step.after });
      const unavailable = locked ?? (!sameFacts(profile, step.before) || sameFacts(profile, step.after) || proposed.total === 0
        ? 'Your plan changed. Go back and choose an option again.' : undefined);
      return (
        <Page key={step.key} {...page} title="Review changes" response={proposalTitle(step.reason, step.after)}>
          <Review theme={theme} profile={profile} plan={plan} reason={step.reason} next={step.after}
            proposed={proposed} locked={unavailable} showMove={showMove} cancel={home} apply={() => {
              if (unavailable) return;
              update({ ...profile, ...step.after });
              setTrail([{ ...step, key: 'applied' }]);
            }} />
        </Page>
      );
    }

    case 'applied': {
      const current = sameFacts(profile, step.after);
      const unavailable = locked ?? (!current ? 'Your settings have changed. Undo is no longer available.' : undefined);
      return (
        <Page key={step.key} {...page} title={current ? 'Plan updated.' : 'Your current plan'} art={current ? 'applied' : undefined}>
          <View style={s.section}>
            <Type theme={theme} role="title">{plan.name}</Type>
            <Type theme={theme}>{summary(profile)} · {setCount(plan.total)}</Type>
            <Type theme={theme} color={theme.muted}>{unavailable ?? `Undo restores your previous settings.\n${summary(step.before)}`}</Type>
          </View>
          <View style={s.actions}>
            <Action theme={theme} label="Done" onPress={back} />
            <Action theme={theme} label="Undo changes" testID="coach-undo" kind="outline" disabled={!!unavailable} onPress={() => {
              if (unavailable) return;
              update({ ...profile, ...step.before });
              setTrail([{ ...step, key: 'undone' }]);
            }} />
            <Action theme={theme} label="Change another detail" kind="quiet" onPress={home} />
          </View>
        </Page>
      );
    }

    case 'undone':
      return (
        <Page key={step.key} {...page} title={sameFacts(profile, step.before) ? 'Change undone.' : 'Your current plan'}>
          <Note theme={theme} icon="undo-2">
            <Type theme={theme} role="strong">{plan.name}</Type>
            <Type theme={theme}>{summary(profile)} · {setCount(plan.total)}</Type>
          </Note>
          <View style={s.actions}>
            <Action theme={theme} label="Done" onPress={back} />
            <Action theme={theme} label="Make a different change" kind="quiet" onPress={home} />
          </View>
        </Page>
      );
  }
}

const s = StyleSheet.create({
  section: { gap: v3.space.s12 },
  actions: { gap: v3.space.s12 },
});
