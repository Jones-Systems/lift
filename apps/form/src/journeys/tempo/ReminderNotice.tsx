import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { dayText } from '../dates';
import type { Journey } from '../model';
import { OnPaper } from './Ground';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { useScreenName } from './report';
import { r, snackShape } from './snack.tokens';
import { moveName, reminderTimes, whole, type Reminders, type SnackPlan } from './SnackModel';
import { Quiet, useLanding } from './SnackParts';
import { clockOf, restored, useNextReminder, whenText } from './ReminderWhen';
import { useExtras } from './store';
import { color, s } from './tokens';
import { Action, CircleButton, Page, T } from './ui';

type Answer = 'later' | 'today' | 'off' | 'on';
/** How a reminder looks on a phone's lock screen. Every choice on it works. */
export function ReminderNotice({ j, start, back, reminders }: { j: Journey; start(plan: SnackPlan): void; back(): void; reminders(): void }) {
  const { reminders: rules, remind } = useExtras();
  useScreenName('notice', 1);
  const now = useNextReminder(j);
  // The example stays where it was while its choices change what comes next.
  const [shown] = useState(() => ({ day: now.next?.day ?? now.today, at: now.next?.at ?? reminderTimes(rules)[0], plan: now.plan }));
  // `before` is how things stood before the first answer, however many follow it.
  const [answer, reply] = useState<{ kind: Answer; before: Reminders } | null>(null);
  useLanding(answer?.kind);
  const tight = useWindowDimensions().height < snackShape.short;
  const live = rules.state === 'on';
  const moves = shown.plan.moves.slice(0, 2).map(id => whole(moveName(id)).toLowerCase()).join(' and ');
  const after = { day: shown.day, at: shown.at + 30 };
  // While reminders are off, an answer only shows what it would do.
  const act = (kind: Answer, patch: Partial<Reminders>) => { reply({ kind, before: answer?.before ?? rules }); if (live || kind === 'on' || kind === 'off') remind(patch); };
  const turnOn = () => act('on', { state: 'on', paused: answer?.kind === 'today' ? shown.day : undefined, later: answer?.kind === 'later' ? after : undefined });
  const [clock, half] = clockOf(shown.at).split(' ');
  const off = 'They are off right now, so nothing will come.';
  const said = answer && {
    later: live ? ['We’ll ask again at ' + clockOf(after.at), 'Nothing else until then.'] : ['With reminders on, we would ask again at ' + clockOf(after.at), off],
    today: live ? ['Nothing more today', now.next ? `Next, ${whenText(now.next, now.today)}.` : 'Another day, then.'] : ['With reminders on, that would be all for today', off],
    off: [answer.before.state === 'on' ? 'Reminders are off' : 'Reminders stay off', 'We won’t ask. You can turn them on in Settings.'],
    on: ['Reminders are on', now.next ? `Next, ${whenText(now.next, now.today)}.` : 'Choose your days and times below.'],
  }[answer.kind];
  const option = (label: string, onPress: () => void, look?: 'main' | 'half') => <Squeeze accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={[r.option, look === 'main' && r.optionMain, look === 'half' && r.optionHalf]}>
    <T kind="label" style={[s.centered, look === 'main' ? s.white : s.accent]}>{label}</T>
  </Squeeze>;
  const time = <T kind="giant" style={[s.tabular, tight ? r.lockTimeTight : r.lockTime]}>{clock}<T kind="sub" style={s.soft}>{' ' + half}</T></T>;
  const day = dayText(shown.day);
  return <Page id="tempo-notice" footer={<T kind="detail" style={[s.soft, s.centered]}>Preview only. Nothing is sent.</T>}>
    <View style={s.header}>
      <CircleButton icon="close" label="Close preview" onPress={back} />
      {tight && <View style={r.lockTight}>{time}</View>}
    </View>
    {tight ? <T kind="label" style={[s.soft, r.lockDay]}>{day}</T> : <View style={r.lock} accessible><T kind="label" style={s.soft}>{day}</T>{time}</View>}
    <Arrive key={answer?.kind ?? 'ask'} from="below"><OnPaper><View style={[s.card, r.notice, tight && r.noticeTight]}>
      <View style={r.noticeHead}>
        <View style={r.mark}><Icon name="mark" size={16} tint={color.surface} /></View>
        <T kind="small" style={[s.muted, s.fill]}>Form</T>
        <T kind="caption" style={s.muted}>now</T>
      </View>
      {said ? <View accessibilityLiveRegion="polite" style={s.gap4}>
        <T kind="sub" testID="heading" accessibilityRole="header">{said[0]}</T>
        <T style={s.muted}>{said[1]}</T>
        {rules.state !== 'on' && answer?.kind !== 'off' && <Action label="Turn on reminders" style={s.top8} onPress={turnOn} />}
        <Quiet label="Undo" icon="replay" style={r.flushLeft} onPress={() => { if (answer) remind(restored(answer.before)); reply(null); }} />
      </View> : <>
        <View style={s.gap4}>
          <T kind="sub" testID="heading" accessibilityRole="header">Do you have 5 minutes?</T>
          <T>We can do {moves}.</T>
        </View>
        <View style={r.options}>
          {option('Start now', () => start(shown.plan), 'main')}
          <View style={r.optionPair}>
            {option('In 30 minutes', () => act('later', { later: after }), 'half')}
            {option('Not today', () => act('today', { paused: shown.day, later: undefined }), 'half')}
          </View>
        </View>
      </>}
    </View></OnPaper></Arrive>
    <View style={[r.lockLinks, tight && r.lockLinksTight]}>
      {answer && rules.state !== 'on' ? null : <Quiet label="Turn these off" onPress={() => act('off', { state: 'off', later: undefined, paused: undefined })} />}
      <Quiet label="Reminder choices" onPress={reminders} />
    </View>
  </Page>;
}
