// Everything that opens on demand. The host keeps moving above each sheet, so "how to" is always beside the words.
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import type { Explanation } from './explain';
import * as M from './model';
import { MOVES, type MoveId } from './moves';
import { color, size, space } from './tokens';
import { Action, Pill, Quiet, Row, Sheet, T } from './ui';

type Base = { onClose: () => void; onHeight: (h: number) => void };
const BREATH = ['Stand or sit, whichever is easier', 'In through your nose, slowly out', 'Let your shoulders drop'];
const cuesOf = (id: MoveId): readonly string[] => (MOVES[id].cues.length ? MOVES[id].cues : BREATH);

export function Explain({ item, ...base }: Base & { item: Explanation }) {
  return (
    <Sheet {...base} title={item.title} testID="on2-explain">
      <T role="lead">{item.body}</T>
      {item.source ? <View><Quiet label={item.source.text} icon="external-link" onPress={() => { void Linking.openURL(item.source!.url); }} testID="on2-source" />{item.note ? <T role="small" tone="soft" center>{item.note}</T> : null}</View> : null}
    </Sheet>
  );
}

/** Cues first, then the sets: in one line when they are all the same, one by one when they differ. */
export function HowTo({ move, plan, ...base }: Base & { move: M.PlanMove; plan: M.Plan }) {
  return (
    <Sheet {...base} title={move.name} testID="on2-howto">
      <T tone="soft">{move.why}</T>
      {move.eased ? <T role="strong" tone="action">{move.eased}</T> : null}
      {cuesOf(move.move).map((cue, i) => <View key={cue} style={s.cue}><View style={s.stone}><T role="small">{i + 1}</T></View><T role="lead" style={s.grow}>{cue}</T></View>)}
      {move.sets.every((set) => set.reps === move.sets[0].reps && set.load === move.sets[0].load) ? <T role="heading">{M.doseText(move)}</T> : (
        <Row gap={space.s10} style={s.sets}>
          {move.sets.map((set, i) => <View key={i} style={s.set}><T role="small" tone="soft">Set {i + 1}</T><T role="heading">{set.reps}</T><T role="small" tone="soft">{move.unit === 'slow breaths' ? 'slow breaths' : `${move.unit ?? 'times'}`}</T>{move.unit === 'slow breaths' ? null : <T role="small">{set.load}</T>}</View>)}
        </Row>
      )}
      <T role="body" tone="soft">Rest about {plan.restSeconds} seconds between sets. The next one waits until you say so.</T>
    </Sheet>
  );
}

export function Swap({ move, onPick, onLook, ...base }: Base & { move: M.PlanMove; onPick: (id: MoveId) => void; onLook: (id: MoveId) => void }) {
  const [look, setLook] = useState<MoveId>(move.move), all = [move.move, ...move.swaps.filter((id) => id !== move.move)];
  return (
    <Sheet {...base} title="Something else instead?" testID="on2-swap" foot={<Action label={look === move.move ? `Keep the ${M.moveName(move.move).toLowerCase()}` : `Use the ${M.moveName(look).toLowerCase()}`} icon="check" onPress={() => { if (look !== move.move) onPick(look); base.onClose(); }} testID="on2-swap-use" />}>
      <T role="body" tone="soft">Tap one to see it. These all fit your equipment and your answers.</T>
      <Row>{all.map((id) => <Pill key={id} label={M.moveName(id)} on={look === id} onPress={() => { setLook(id); onLook(id); }} testID={`on2-swap-${id}`} />)}</Row>
    </Sheet>
  );
}

export function Reasons({ plan, ...base }: Base & { plan: M.Plan }) {
  return (
    <Sheet {...base} title="Why this plan" testID="on2-reasons">
      {plan.reasons.map((r) => <View key={r.text} style={s.cue}><View style={[s.stone, s.seed]} /><T role="lead" style={s.grow}>{r.text}</T></View>)}
      {plan.leaveOut.length ? <T role="body" tone="soft">Left out for now: {plan.leaveOut.map((x) => x.toLowerCase()).join(', ')}.</T> : null}
    </Sheet>
  );
}

export function Urgent(base: Base) {
  return (
    <Sheet {...base} title={M.URGENT_TITLE} testID="on2-urgent-sheet">
      <T role="strong" tone="care">{M.URGENT_LEAD}</T>
      {M.URGENT_SIGNS.map((sign) => <View key={sign} style={s.cue}><View style={[s.stone, s.alert]} /><T style={s.grow}>{sign}</T></View>)}
      <T tone="soft">{M.URGENT_FOOT}</T>
    </Sheet>
  );
}

/** Nothing starts before this: it names the workout and lists all of it. */
export function Confirm({ plan, onYes, ...base }: Base & { plan: M.Plan; onYes: () => void }) {
  const words = M.confirmText(plan);
  return (
    <Sheet {...base} title={words.title} testID="on2-confirm" foot={<View style={s.foot}><Action label={words.yes} icon="play" onPress={onYes} testID="on2-confirm-yes" /><Quiet label={words.no} onPress={base.onClose} testID="on2-confirm-no" /></View>}>
      <T tone="soft">{words.lead}</T>
      {words.list.map((item, i) => <View key={item.name} style={s.cue}><View style={s.stone}><T role="small">{i + 1}</T></View><View style={s.grow}><T role="strong">{item.name}</T><T role="small" tone="soft">{item.detail}</T></View></View>)}
    </Sheet>
  );
}

export function Account({ returning, ...base }: Base & { returning: boolean }) {
  const [choice, setChoice] = useState<string | null>(null);
  return (
    <Sheet {...base} title={returning ? 'Welcome back' : 'Save your plan'} testID="on2-account" foot={
      <View style={s.foot}>
        <Action label="Continue with Apple" icon="lock-keyhole" onPress={() => setChoice('Sign in with Apple would open here.')} testID="on2-apple" />
        <Quiet label="Continue with email" icon="mail" onPress={() => setChoice(returning ? 'Email sign-in would open here.' : 'Email sign-up would open here.')} testID="on2-email" />
        <T role="small" tone="soft" center>By continuing you agree to the Terms and Privacy Policy.</T>
      </View>}>
      <T role="lead">{returning ? 'Sign in and your plan will be where you left it.' : 'An account keeps your plan if you change phones. Until then, your answers stay on this phone.'}</T>
      {choice ? <T role="strong" tone="action" live testID="on2-account-note">{`${choice} Preview only: nothing is created here.`}</T> : null}
      {returning ? null : <Quiet label="Not now" onPress={base.onClose} testID="on2-account-later" />}
    </Sheet>
  );
}

const s = StyleSheet.create({
  cue: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, grow: { flex: 1 }, foot: { gap: space.s4 },
  stone: { minWidth: size.mark, minHeight: size.mark, borderRadius: size.mark / 2, backgroundColor: color.sun, alignItems: 'center', justifyContent: 'center' },
  seed: { minWidth: size.iconS, minHeight: size.iconS, marginTop: space.s4, borderTopLeftRadius: space.s2 }, alert: { minWidth: space.s10, minHeight: space.s10, marginTop: space.s8, backgroundColor: color.care },
  sets: { marginTop: space.s4 }, set: { flexGrow: 1, flexBasis: '27%', minWidth: size.third, alignItems: 'center', backgroundColor: color.mist, borderRadius: size.sheet, paddingVertical: space.s10, paddingHorizontal: space.s6 },
});
