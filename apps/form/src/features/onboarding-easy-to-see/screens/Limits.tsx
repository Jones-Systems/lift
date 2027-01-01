// Movements that are hard or not possible, each shown by someone doing that very movement, and anything a doctor said to
// avoid. Every answer says at once what the plan does about it.
import { StyleSheet, TextInput, View } from 'react-native';
import { Either } from '../controls/Switch';
import { Say, useLook } from '../look';
import { LEVELS, LIMITS, limitsIn, type Level, type LimitId } from '../limits';
import { insteadOf, listed, type Answers } from '../model';
import { Choice, Panel, Question, Tick, Wonder } from '../parts';
import { Person } from '../Person';
import { DIFFERS, questionOf } from '../questions';
import { M, person as P, words as W } from '../tokens';
import type { StepProps } from '../types';

/** What changes for this person because of one limit, in one line. */
function soWhat(a: Answers, id: LimitId, level: Level): string {
  const change = insteadOf(a, id);
  if (id === 'stand') return level !== 'help' && change?.to ? `You’ll get ${change.to.toLowerCase()} instead of ${change.from.toLowerCase()}, and sit down between sets.` : 'We’ll have you sit down between sets.';
  if (level === 'help') return change?.to ? `${change.to} comes before ${change.from.toLowerCase()}, and harder ones say what helps.` : 'Easier moves come first, and harder ones say what helps.';
  return change?.to ? `You’ll get ${change.to.toLowerCase()} instead of ${change.from.toLowerCase()}.` : 'No move in your plan will ask for it.';
}

export function LimitsStep({ a, set, ask }: StepProps) {
  const look = useLook();
  const pick = (id: LimitId, level: Level | null) => { const { [id]: _was, ...rest } = a.limits; set({ limits: level ? { ...rest, [id]: level } : rest, limitsNone: false }); };
  return (
    <View style={s.page}>
      <Question title={questionOf('limits', a)}>Tap any that are. We’ll leave them out and give you something you can do instead.</Question>
      <View style={s.list}>
        <Choice role="checkbox" title="None of these are hard for me" on={a.limitsNone} onPress={() => set({ limitsNone: !a.limitsNone, limits: {} })} testID="ets-limit-none" />
        {LIMITS.map((item) => {
          const level = a.limits[item.id];
          return (
            <Choice key={item.id} role="checkbox" title={item.title} on={!!level} onPress={() => pick(item.id, level ? null : 'cannot')} testID={`ets-limit-${item.id}`} art={look.roomy && look.small ? null : <Person pose={item.pose} start={item.start} size={P.limit} />}>
              {level ? (
                <View style={s.levels}>
                  <Either label={item.title} testID={`ets-level-${item.id}`} value={level} options={LEVELS} tight stacked={look.roomy || look.small} onChange={(next) => pick(item.id, next)} />
                  <Say accessibilityLiveRegion="polite" testID={`ets-instead-${item.id}`}>{soWhat(a, item.id, level)}</Say>
                </View>
              ) : null}
            </Choice>
          );
        })}
      </View>
      <Wonder label="What if it changes from day to day?" onPress={() => ask(DIFFERS)} testID="ets-ask-differs" />
    </View>
  );
}

export function DoctorStep({ a, set }: StepProps) {
  const look = useLook();
  const { c } = look;
  const found = limitsIn(a.doctorNote);
  return (
    <View style={s.page}>
      <Question title={questionOf('doctor', a)}>A physical therapist or surgeon counts too. What they said comes before anything we suggest.</Question>
      <View accessibilityRole="radiogroup" style={s.list}>
        <Choice title="No" on={a.doctor === 'no'} onPress={() => set({ doctor: 'no' })} testID="ets-doctor-no" />
        <Choice title="Yes" on={a.doctor === 'yes'} onPress={() => set({ doctor: 'yes' })} testID="ets-doctor-yes">
          {a.doctor === 'yes' ? (
            <View style={s.levels}>
              <Say role="strong">What did they say to avoid?</Say>
              <TextInput testID="ets-doctor-note" accessibilityLabel="What did they say to avoid?" multiline value={a.doctorNote} onChangeText={(doctorNote) => set({ doctorNote: doctorNote.slice(0, 400) })} placeholder="For example, nothing overhead since my shoulder surgery" placeholderTextColor={c.soft} allowFontScaling={false}
                style={[look.type('body'), s.note, { minHeight: Math.max(W.least, look.px('body') * W.lines + W.pad * 2), color: c.ink, backgroundColor: c.tile, borderColor: c.soft, borderWidth: c.lineWidth }]} />
            </View>
          ) : null}
        </Choice>
      </View>
      {a.doctor === 'yes' && a.doctorNote.trim() ? (
        <Panel testID="ets-doctor-found" tone={found.length ? 'quiet' : 'care'}>
          {found.length ? <View style={s.found}><Tick on size={M.glyph} /><Say role="strong" style={s.fill}>{`Left out of your plan: ${listed(found.map((id) => LIMITS.find((item) => item.id === id)?.short ?? id))}.`}</Say></View> : <Say role="strong" color={c.onCare}>We couldn’t match that to a movement, so your plan doesn’t use it yet. Your note stays with your plan.</Say>}
          <Say color={found.length ? undefined : c.onCare}>We can’t read every instruction. Check each move against what you were told, and follow your doctor over us.</Say>
        </Panel>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { gap: M.gap }, list: { gap: M.gap - M.hair }, levels: { gap: M.tight, paddingHorizontal: M.gap, paddingBottom: M.gap }, note: { borderRadius: M.tile, padding: W.pad, textAlignVertical: 'top' }, found: { flexDirection: 'row', gap: M.tight, alignItems: 'flex-start' },
});
