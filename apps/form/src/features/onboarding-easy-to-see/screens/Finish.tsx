// The last two pages: a reminder, off until someone turns it on and at any time they like, and where the plan is kept.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ruler } from '../controls/Ruler';
import { Say, useLook } from '../look';
import { buildPlan, DAY_NAMES, listed, timeLabel } from '../model';
import { Choice, Question, Wonder } from '../parts';
import { Credit, Person } from '../Person';
import { questionOf, SIGN_IN_GETS } from '../questions';
import { accountName, SignIn } from '../signIn';
import { timeFrom } from '../talk/hear';
import { LIGHT_NAMES, M, person as P, SIZE_NAMES } from '../tokens';
import type { StepProps } from '../types';

const hour = (minutes: number) => { const h = (minutes / 60) % 24; return h === 0 ? '12 AM' : h === 12 ? '12 PM' : `${h % 12} ${h < 12 ? 'AM' : 'PM'}`; };

export function RemindStep({ a, set }: StepProps) {
  const days = listed(a.days.map((day) => DAY_NAMES[day]));
  return (
    <View style={s.page}>
      <Question title={questionOf('remind', a)}>{`One quiet note${days ? ` on ${days}` : ' on your workout days'}, so you don’t have to keep it in your head.`}</Question>
      <View accessibilityRole="radiogroup" style={s.list}>
        <Choice title="No, thank you" on={a.remind === 'no'} onPress={() => set({ remind: 'no', remindAt: null })} testID="ets-remind-no" />
        <Choice title="Yes, remind me" on={a.remind === 'yes'} onPress={() => set({ remind: 'yes' })} testID="ets-remind-yes">
          {a.remind === 'yes' ? (
            <View style={s.inside}>
              <Say role="head" accessibilityRole="header">What time?</Say>
              <Ruler label="Reminder time" testID="ets-time" value={a.remindAt} start={720} min={0} max={1425} step={15} major={8} markLabel={hour} format={timeLabel} spoken={timeLabel} placeholder="Any time of day" parse={timeFrom} expects="Type a time such as 7:30 PM." onChange={(remindAt) => set({ remindAt })} />
            </View>
          ) : null}
        </Choice>
      </View>
      {a.remind === 'yes' ? <Say soft>Your phone asks for permission before the first one. You can turn reminders off any time.</Say> : null}
    </View>
  );
}

export function SaveStep({ a, set, ask, view }: StepProps) {
  const look = useLook();
  const [email, setEmail] = useState(false);
  const { c } = look;
  const plan = buildPlan(a), first = plan.moves[0];
  const rows = [
    ['Workouts', a.days.length ? listed(a.days.map((day) => DAY_NAMES[day])) : 'Whenever you like'],
    ['First workout', plan.moves.length ? `${plan.moves.length} ${plan.moves.length === 1 ? 'move' : 'moves'}, about ${plan.minutes} minutes` : 'Waiting until you’ve been seen'],
    ['Reminder', a.remind === 'yes' && a.remindAt !== null ? timeLabel(a.remindAt) : 'Off'],
    ['Words and light', `${SIZE_NAMES[a.size]}, ${LIGHT_NAMES[a.light].title.toLowerCase()}`],
  ];
  return (
    <View style={s.page}>
      {a.signedIn ? <Question title={questionOf('save', a)}>{`Your plan is kept with your ${accountName(a.signedIn)} account, and is waiting on your Today page.`}</Question> : (
        <View>
          {email ? null : <Question title={questionOf('save', a)}>With an account, your plan is safe if you change or lose your phone. Or keep it on this phone only.</Question>}
          <SignIn fresh onDone={(who) => { setEmail(false); view(null); set({ signedIn: who.by }); }} onEmail={(on) => { setEmail(on); view(on ? 'save-email' : null); }} />
          {email ? null : <Wonder label="What do they share with us?" onPress={() => ask(SIGN_IN_GETS)} testID="ets-ask-share" />}
        </View>
      )}
      {email ? null : <View style={[s.summary, { backgroundColor: c.tile, borderColor: c.line, borderWidth: c.lineWidth }]}>
        <View style={s.top}>
          {first && !look.roomy ? <Person pose={first.pose} size={P.level} /> : null}
          <Say role="head" style={s.fill}>{a.name.trim() ? `${a.name.trim()}’s plan` : 'Your plan'}</Say>
        </View>
        {rows.map(([label, value]) => <View key={label} style={s.row}><Say role="small" soft>{label}</Say><Say role="strong">{value}</Say></View>)}
      </View>}
      {email ? null : <Credit />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { gap: M.gap }, list: { gap: M.gap - M.hair }, inside: { gap: M.gap - M.hair, paddingHorizontal: M.gap, paddingBottom: M.gap },
  summary: { borderRadius: M.tile, padding: M.gap, gap: M.tight + M.hair }, top: { flexDirection: 'row', alignItems: 'center', gap: M.tight }, row: { gap: 0 },
});
