import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { commandKey } from '../../../api/client';
import type { HomeSlotContext } from '../../../features/contract';
import {
  guardTrainingFeedback, useTrainingFeedback, type TrainingFeedbackControls,
} from '../../../features/training/useTrainingFeedback';
import type { Journey } from '../../model';
import type { Session } from '../../port';
import { s } from '../../shared/tokens';
import { Action, Choice, Copy, Link, Screen, Well } from '../../shared/ui';
import { useSupportSession } from '../support/session';
import { efforts, intent, recordId, reviewedEffort, storedEffort, type Effort } from './effort';

export type ReflectionControls = TrainingFeedbackControls & { isCurrent(): boolean };

/** Mount once in the keyed account Home so leaving a recap never discards an uncertain write. */
export function useReflection(ctx: HomeSlotContext): ReflectionControls {
  const owner = useSupportSession(ctx);
  const latest = useRef(ctx);
  latest.current = ctx;
  const [isCurrent] = useState(() => {
    const original = ctx.isCurrentSession;
    return () => original() && owner.current();
  });
  const feedback = useTrainingFeedback({
    api: ctx.resources.api, accountId: ctx.account.accountId, sessionGeneration: ctx.sessionGeneration,
    isCurrentSession: isCurrent,
    onUnauthenticated: () => { if (isCurrent()) void latest.current.reload(); },
  });
  return { ...guardTrainingFeedback(feedback, isCurrent), isCurrent };
}

type Props = { j: Journey; controls: ReflectionControls };

export function Reflection({ j, controls }: Props) {
  const session = j.route.session ?? j.data.receipt;
  const unavailable = !j.data.account || j.data.sample ? 'Effort ratings are available in your account.'
    : !controls.isCurrent() ? 'Your sign-in changed. Reopen this workout from Progress.'
    : !session?.completedAt || !Number.isFinite(Date.parse(session.completedAt)) ? 'Choose a completed workout to rate.'
    : !session.sets.length ? 'This workout has no logged sets to rate.'
    : !session.routine.moves.some(move => move.key === session.sets[0].key) ? 'Form couldn’t match the logged sets to this workout.'
    : undefined;
  if (!session || unavailable) {
    return <Screen title="Workout effort" onBack={j.back}>
      <Copy live>{unavailable}</Copy>
    </Screen>;
  }
  return <Rating key={session.id} session={session} controls={controls} j={j} />;
}

function Rating({ j, session, controls }: Props & { session: Session }) {
  const { state } = controls;
  const { status, current, draft } = state;
  const [choice, choose] = useState<Effort>();
  const [key, setKey] = useState<string>();
  const [reading, setReading] = useState(false);
  const [keyError, setKeyError] = useState(false);
  const saved = storedEffort(session, state);
  const mine = draft?.event.recordId === recordId(session);
  const ownReview = mine && draft?.key === key;
  const checked = reviewedEffort(session, state);
  const sending = status === 'pending' || status === 'unknown';
  const busy = reading || state.read === 'loading' || status === 'reviewing';
  const ready = ownReview && status === 'reviewed' && checked === choice && !!choice && !busy;

  // A retained button must not send a later review or retry another workout's attempt.
  const visible = useRef<object | null>(null);
  const frame = {};
  useLayoutEffect(() => {
    visible.current = frame;
    return () => { visible.current = null; };
  });
  function act(action: () => void) {
    if (visible.current !== frame || !controls.isCurrent()) return;
    visible.current = null;
    action();
  }

  // read() publishes the account's current context and ledger revision through state.
  // Only a local Review tap may consume that read. A remount never resumes the sequence.
  useEffect(() => {
    if (!reading || state.read === 'loading' || state.read === 'idle') return;
    setReading(false);
    if (state.read === 'ready' && current && saved === undefined && choice && key && !sending &&
        controls.isCurrent()) void controls.review(intent(session, current, choice, key));
  }, [reading, state.read, current, saved, choice, key, sending, controls, session]);

  function review() {
    if (busy || !choice || sending) return;
    act(() => {
      try {
        setKey(commandKey());
        setKeyError(false);
        setReading(true);
        void controls.read();
      } catch { setKeyError(true); }
    });
  }
  const date = new Date(session.completedAt!).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: j.data.schedule?.value?.zone,
  });
  const summary = <Well tint>
    <Copy variant="heading">{session.routine.name}</Copy>
    <Copy muted>{date} · {session.sets.length} {session.sets.length === 1 ? 'set' : 'sets'}</Copy>
  </Well>;

  if (sending) {
    const pending = status === 'pending';
    const reason = pending ? 'Saving your effort…' : undefined;
    const blocked = mine ? 'Form couldn’t match this workout to the original rating. Check your workout in Progress.'
      : pending ? 'Form is saving effort for another workout.'
      : 'A different workout is still waiting for confirmation. Open it in Progress to retry.';
    return <Screen title="Workout effort" onBack={j.back}>
      {summary}
      {mine && checked ? <>
        <Copy variant="heading">{checked} effort</Copy>
        <Copy live>{reason ?? 'Form couldn’t confirm the save. Retry to check the same rating.'}</Copy>
        <Action label={pending ? 'Save effort' : 'Retry save'} disabled={pending} hint={reason}
          onPress={() => { if (!pending) act(() => void controls.retry()); }} />
      </> : <>
        <Copy live>{blocked}</Copy>
        <Action label="Review effort" disabled hint={blocked} onPress={() => {}} />
      </>}
    </Screen>;
  }
  if (saved) {
    return <Screen title="Workout effort" onBack={j.back}>
      {summary}
      {saved.kind === 'unverified' ? <Copy live>Form couldn’t verify the current rating for this workout.</Copy>
        : <Copy variant="heading" live>{saved.kind === 'saved' ? 'Saved' : 'Existing'} effort · {saved.effort}</Copy>}
      {mine && status === 'rejected' && <Copy live>Form didn’t save your new rating.</Copy>}
      <Action label="Done" onPress={j.back} />
    </Screen>;
  }

  const reason = busy ? 'Checking this workout…' : !choice ? 'Choose how hard the workout felt.' : undefined;
  const issue = keyError || (key && state.read === 'error') || (ownReview && status === 'error')
    ? 'Form couldn’t check this workout. Your rating wasn’t sent. Try again later.'
    : ownReview && status === 'reviewed' && !checked ? 'The workout details don’t match. Check the workout in Progress.'
    : ownReview && status === 'rejected' ? 'Form didn’t save this rating. Review it again before saving.' : undefined;
  return <Screen title="How hard was it?" kicker="Workout effort" onBack={j.back}>
    {summary}
    <View style={s.stack}>
      <Copy>Rate the whole workout. This won’t change your plan.</Copy>
      <View style={s.wrap}>
        {efforts.map(value => <Choice key={value} label={value} selected={choice === value}
          disabled={busy} hint={busy ? reason : undefined} onPress={() => {
            if (!busy && value !== choice) act(() => { choose(value); setKey(undefined); setKeyError(false); });
          }} />)}
      </View>
    </View>
    <View style={s.close}>
      {ready ? <>
        <Copy live>Save “{checked}” to your account for this workout?</Copy>
        <Action label="Save effort" onPress={() => act(() => void controls.send())} />
      </> : <>
        <Action label="Review effort" disabled={!!reason} hint={reason} onPress={review} />
        {reason && <Copy live muted center variant="note">{reason}</Copy>}
        {!busy && issue && <Copy live>{issue}</Copy>}
      </>}
      <Link label="Skip" onPress={() => act(j.back)} />
    </View>
  </Screen>;
}
