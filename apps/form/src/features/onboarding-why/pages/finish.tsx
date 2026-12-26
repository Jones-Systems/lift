// Keeping the plan, and the gentle way in. Nothing here starts a workout by itself.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AnswerCard, PaperButton, T, useBook } from '../kit';
import { buildPlan, movementLine } from '../model';
import { Sticker } from '../stickers';
import { cut, geo, paint, sp } from '../tokens';
import { Question } from './questions';
import type { PageProps } from './index';

export function SavePage({ answers, update, go }: PageProps) {
  const [choice, setChoice] = useState<string | null>(null);
  return (
    <>
      <Question title="Keep your plan safe." note="Saving creates your account, so your plan and history follow you. Until then, your answers stay on this phone." />
      {answers.areas.length ? (
        <AnswerCard multi title="Save what I need to be careful with, too" detail="Form keeps it privately in your account to prepare and explain your training choices. It isn’t advertised with, sold or shared. It doesn’t provide medical clearance."
          on={answers.keepHealth} testID="why-consent" onPress={() => update({ keepHealth: !answers.keepHealth })} />
      ) : null}
      {choice ? <T accessibilityLiveRegion="polite" testID="why-save-note">{choice}</T> : null}
      <PaperButton label={choice ? 'Carry on' : 'Continue with Apple'} onPress={() => (choice ? go('first') : setChoice('Sign in with Apple would open here. This is a preview, so nothing was created.'))} testID="why-apple" />
      {choice ? null : <PaperButton kind="plain" label="Continue with email" onPress={() => setChoice('Email sign-up would open here. This is a preview, so nothing was created.')} testID="why-email" />}
      <PaperButton kind="quiet" label="Not now" onPress={() => go('first')} testID="why-later" />
    </>
  );
}

export function FirstPage({ answers, go, restart }: PageProps) {
  const plan = useMemo(() => buildPlan(answers), [answers]);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const { ink } = useBook();
  if (done) {
    return (
      <>
        <Question title={done} note="This is where the preview ends. Nothing was started, saved or sent." />
        <PaperButton kind="plain" label="Look at my plan again" onPress={() => go('plan')} testID="why-again" />
        <PaperButton kind="quiet" label="Start the book over" onPress={restart} testID="why-restart" />
      </>
    );
  }
  return (
    <>
      <Question title="Ready when you are." note={plan.onHold ? 'Your plan is here to read. Starting waits until you’ve been seen.' : 'Nothing has started, and nothing will until you say so.'} />
      {plan.onHold ? null : <PaperButton label="Open my first workout" onPress={() => setAsking(true)} testID="why-open-workout" />}
      <PaperButton kind="plain" label="Read the plan again" onPress={() => go('plan')} testID="why-read-plan" />
      <PaperButton kind="quiet" label="Not today" onPress={() => setDone('See you soon.')} testID="why-not-today" />
      {asking ? (
        <View style={[s.confirm, cut.b, { borderColor: ink }]} testID="why-confirm">
          <T role="title">{`Start ${plan.name}?`}</T>
          <T tone="soft">{`${plan.minutes} minutes, ${plan.moves.length} movements`}</T>
          {plan.moves.map((move) => <View key={move.id} style={s.item}><Sticker id={move.sticker} size={30} /><View style={s.flex}><T role="strong">{move.name}</T><T role="small" tone="soft">{movementLine(move)}</T></View></View>)}
          <PaperButton label="Yes, start it" onPress={() => setDone('Your workout would open here.')} testID="why-start" />
          <Pressable accessibilityRole="button" onPress={() => setAsking(false)} style={s.later}><T role="strong" align="center">Not yet</T></Pressable>
        </View>
      ) : null}
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  confirm: { backgroundColor: paint.white, borderWidth: geo.stroke, padding: sp.s16, gap: sp.s8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  later: { minHeight: geo.tap, justifyContent: 'center' },
});
