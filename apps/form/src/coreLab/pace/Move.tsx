import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { Notice } from '../kit';
import { scheduleLabel, unmoved, type Period, type Schedule } from '../Reschedule';
import { usePace } from './app';
import { Button, Choice, p, Sheet, Txt, useLarge } from './kit';
import { dayStart } from './model';
import { Tap } from './motion';
import { g } from './plan.tokens';
import { theme } from './print';

/** The label of a day and time as it reads inside a sentence. */
const inside = (label: string) => label.replace(/^To(day|morrow)/, 'to$1');
const parts: [Period, string][] = [['any', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
const hours: Record<Exclude<Period, 'any'>, readonly string[]> = {
  morning: ['6:00 AM', '7:00 AM', '8:00 AM', '9:00 AM'],
  afternoon: ['12:00 PM', '1:30 PM', '3:00 PM', '4:30 PM'],
  evening: ['5:30 PM', '6:30 PM', '7:30 PM', '8:30 PM'],
};

/** Moves today's workout to another day or time. Sets already done go with it, and an unsaved change is kept to try again. */
export function MoveWorkout({ now, name, current, logged, save, close }: {
  now: number; name: string; current: Schedule; logged: number;
  /** Returns false when the change was not saved. */
  save(schedule: Schedule): boolean | void; close(): void;
}) {
  const { upcoming } = usePace();
  const [draft, setDraft] = useState(current);
  const [failed, setFailed] = useState(false);
  const large = useLarge();
  const changed = draft.day !== current.day || draft.period !== current.period || draft.time !== current.time;
  const isMoved = current.day !== 0 || current.period !== 'any';
  const submit = (next: Schedule) => {
    if (save(next) === false) { setDraft(next); setFailed(true); haptic('error'); }
  };
  const verb = draft.day ? 'Move to' : 'Set for';
  const there = upcoming.find(item => item.at === dayStart(now, draft.day));
  const date = new Date(dayStart(now, draft.day));
  const day = draft.day === 0 ? 'today' : draft.day === 1 ? 'tomorrow' : `on ${date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`;
  const time = draft.time ? `at ${draft.time}` : draft.period === 'any' ? 'at any time' : `in the ${draft.period}`;
  return (
    <Sheet title="Move this workout" detail={name} onClose={close} testID="pace-move" footer={(
      <>
        {failed && <Notice theme={theme} tone="failed" testID="pace-move-failed" title="That didn’t save"
          detail={`It’s still set for ${inside(scheduleLabel(current, now))}. Your new choice is kept, so you can try again.`} />}
        <Button label={failed ? 'Try again' : changed ? `${verb} ${scheduleLabel(draft, now)}` : 'Pick a new day or time'} text={!failed && changed ? `${verb} ${inside(scheduleLabel(draft, now))}` : undefined} disabled={!changed && !failed}
          onPress={() => submit(draft)} testID="pace-move-save" />
        {isMoved && <Button kind="plain" icon="undo-2" label="Undo the move" onPress={() => submit(unmoved)} testID="pace-move-undo" />}
      </>
    )}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={[s.days, large && s.wrap]}>
        {Array.from({ length: 7 }, (_, index) => {
          const at = new Date(dayStart(now, index));
          const full = at.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
          const on = draft.day === index;
          const busy = upcoming.some(item => item.at === at.getTime());
          return (
            <Tap key={index} role="radio" state={{ checked: on }} feel="selection" label={index === 0 ? `Today, ${full}` : full} hint={busy ? 'Another workout is planned here' : undefined}
              onPress={() => setDraft({ ...draft, day: index })} style={[s.day, large && s.dayLarge, on && s.dayOn]}>
              <Txt role="small" color={on ? p.theme.onAction : p.theme.muted} center>{index === 0 ? 'Today' : at.toLocaleDateString('en-US', { weekday: 'short' })}</Txt>
              <Txt role="lead" color={on ? p.theme.onAction : p.theme.ink} center style={s.date}>{at.getDate()}</Txt>
              <View style={[s.dot, busy && { backgroundColor: on ? p.theme.onAction : p.theme.muted }]} />
            </Tap>
          );
        })}
      </View>
      <View style={s.part}>
        <Txt role="strong">Time of day</Txt>
        <Pairs label="Part of the day" items={parts} chosen={draft.period} choose={period => setDraft({ day: draft.day, period })} />
        {draft.period !== 'any' && (
          <View style={s.times}>
            <Txt role="detail" color={p.theme.muted}>A start time, if you like</Txt>
            <Pairs label="Start time" items={hours[draft.period].map(time => [time, time] as const)} chosen={draft.time} choose={time => setDraft({ ...draft, time: draft.time === time ? undefined : time })} />
          </View>
        )}
      </View>
      <View style={s.result}>
        <Txt live>{changed ? `${name} will be waiting ${day} ${time}.` : isMoved ? `${name} is set for ${day.replace(/^on /, '')} ${time}.` : `${name} is planned for today.`}</Txt>
        {there && <Txt role="detail" color={p.theme.muted}>{`${there.plan.name} is planned that day too. Both stay in your plan.`}</Txt>}
        {logged > 0 && <Txt role="detail" color={p.theme.muted}>{logged === 1 ? 'The set you’ve done comes along.' : `The ${logged} sets you’ve done come along.`}</Txt>}
      </View>
    </Sheet>
  );
}

/** Four choices in two even rows, or one under another when the text is large. */
function Pairs<T extends string>({ label, items, chosen, choose }: { label: string; items: readonly (readonly [T, string])[]; chosen?: string; choose(id: T): void }) {
  const large = useLarge();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.pairs}>
      {[0, 2].map(from => (
        <View key={from} style={[s.pair, large && s.stack]}>
          {items.slice(from, from + 2).map(([id, text]) => <Choice key={id} label={text} grow={!large} selected={chosen === id} onPress={() => choose(id)} />)}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  days: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap', rowGap: p.space.s },
  day: { flex: 1, alignItems: 'center', gap: p.space.xxs, minHeight: p.size.big, paddingVertical: p.space.s, borderRadius: p.radius.l },
  dayOn: { backgroundColor: p.theme.action },
  dayLarge: { flexBasis: `${g.move.share}%` as const, flexGrow: 0 },
  date: { fontFamily: p.font.figure },
  dot: { width: g.move.dot, height: g.move.dot, borderRadius: g.move.dot / 2 },
  part: { gap: p.space.sm, paddingTop: p.space.s },
  pairs: { gap: p.space.s },
  pair: { flexDirection: 'row', gap: p.space.s },
  stack: { flexDirection: 'column' },
  times: { gap: p.space.s, paddingTop: p.space.xs },
  result: { gap: p.space.xs, paddingTop: p.space.s },
});
