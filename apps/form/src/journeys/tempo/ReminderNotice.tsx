import React, { useState } from 'react';
import { View } from 'react-native';
import { dayText } from '../dates';
import type { Journey } from '../model';
import { OnLight } from './Ground';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { useScreenName } from './report';
import { r } from './snack.tokens';
import { moveName, reminderTimes, type Reminders, type SnackPlan } from './SnackModel';
import { Quiet } from './SnackParts';
import { clockOf, restored, useNextReminder, whenText } from './ReminderWhen';
import { useExtras } from './store';
import { color, s } from './tokens';
import { CircleButton, Page, T } from './ui';

/** How a reminder looks on a phone's lock screen. Every choice on it works. */
export function ReminderNotice({ j, start, back, reminders }: { j: Journey; start(plan: SnackPlan): void; back(): void; reminders(): void }) {
  const { reminders: rules, remind } = useExtras();
  useScreenName('notice', 1);
  const now = useNextReminder(j);
  // The example stays where it was while its choices change what comes next.
  const [shown] = useState(() => ({ day: now.next?.day ?? now.today, at: now.next?.at ?? reminderTimes(rules)[0], plan: now.plan }));
  const [answer, reply] = useState<{ kind: 'later' | 'today' | 'off'; before: Reminders } | null>(null);
  const moves = shown.plan.moves.slice(0, 2).map(id => moveName(id).toLowerCase()).join(' and ');
  const act = (kind: 'later' | 'today' | 'off', patch: Partial<Reminders>) => { reply({ kind, before: rules }); remind(patch); };
  const after = { day: shown.day, at: shown.at + 30 };
  const [clock, half] = clockOf(shown.at).split(' ');
  const said = answer && {
    later: ['We’ll ask again at ' + clockOf(after.at), 'Nothing else until then.'],
    today: ['Nothing more today', rules.state === 'on' && now.next ? `Next, ${whenText(now.next, now.today)}.` : 'Another day, then.'],
    off: ['Reminders are off', 'We won’t ask again. You can turn them on in Settings.'],
  }[answer.kind];
  const option = (label: string, onPress: () => void, main = false) => <Squeeze accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[r.option, main && r.optionMain]}>
    <T kind="label" style={main ? s.white : s.accent}>{label}</T>
  </Squeeze>;
  return <Page id="tempo-notice" footer={<T kind="detail" style={[s.soft, s.centered]}>This is a preview. This version of Form doesn’t send real notifications.</T>}>
    <View style={s.header}><CircleButton icon="close" label="Close preview" onPress={back} /></View>
    <View style={r.lock} accessible>
      <T kind="label" style={s.soft}>{dayText(shown.day)}</T>
      <T kind="giant" style={[s.tabular, r.lockTime]}>{clock}<T kind="sub" style={s.soft}>{' ' + half}</T></T>
    </View>
    <Arrive key={answer?.kind ?? 'ask'} from="below"><OnLight><View style={[s.card, r.notice]}>
      <View style={r.noticeHead}>
        <View style={r.mark}><Icon name="mark" size={16} tint={color.surface} /></View>
        <T kind="small" style={[s.muted, s.fill]}>Form</T>
        <T kind="caption" style={s.muted}>now</T>
      </View>
      {said ? <View accessibilityLiveRegion="polite" style={s.gap4}>
        <T kind="sub">{said[0]}</T>
        <T style={s.muted}>{said[1]}</T>
        <Quiet label="Undo" icon="replay" style={r.flushLeft} onPress={() => { if (answer) remind(restored(answer.before)); reply(null); }} />
      </View> : <>
        <View style={s.gap4}>
          <T kind="sub">Do you have 5 minutes?</T>
          <T>We can do {moves}.</T>
        </View>
        <View style={r.options}>
          {option('Start now', () => start(shown.plan), true)}
          {option('In 30 minutes', () => act('later', { later: after }))}
          {option('Not today', () => act('today', { paused: shown.day, later: undefined }))}
        </View>
      </>}
    </View></OnLight></Arrive>
    <View style={r.lockLinks}>
      {answer?.kind === 'off' ? null : <Quiet label="Turn these off" onPress={() => act('off', { state: 'off', later: undefined, paused: undefined })} />}
      <Quiet label="Reminder choices" onPress={reminders} />
    </View>
  </Page>;
}
