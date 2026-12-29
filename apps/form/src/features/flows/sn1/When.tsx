// When Form asks, as one sentence. Touch the part that is wrong and put it right underneath. Every change counts at once.
import { ScrollView, Text, View } from 'react-native';
import { daysText, EVERY_DAY, FIRST_TIME, LAST_TIME, TIME_STEP, timesOf, timeText, WEEKDAYS, whenText, type Part } from './model';
import { c, LARGE, place, s } from './tokens';
import { Chip, Fade, Link, Main, Note, Step, Tap, Txt, useApi } from './ui';

const DAYS = [['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['T', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday'], ['S', 'Sunday']] as const;
const QUICK = [[480, 'Morning'], [630, 'Late morning'], [900, 'Afternoon'], [1140, 'Evening']] as const;

export function When() {
  const { state, act, edge, scale } = useApi(), large = scale > LARGE, { settings, part } = state, times = timesOf(settings);
  const word = (id: Part, text: string) => <Text testID={`sn1-part-${id}`} accessibilityRole="button" accessibilityState={{ selected: part === id }} onPress={() => act({ type: 'part', part: id })} style={[s.part, part === id && s.partOn]}>{text}</Text>;
  const stop = settings.on ? <View style={[s.row, s.wrap, s.between]}><Link testID="sn1-week-off" text="Take a week off" pad={false} onPress={() => act({ type: 'week-off' })} /><Link testID="sn1-turn-off" text="Turn off" pad={false} onPress={() => act({ type: 'turn-off' })} /></View>
          : <Link testID="sn1-turn-on" text="Ask me again" center onPress={() => act({ type: 'turn-on' })} />;
  return (
    <Fade style={[s.cover, s.paper]}>
      <ScrollView testID="sn1-when-screen" style={s.fill} contentContainerStyle={[s.page, place.padTop(edge.top + 12)]} showsVerticalScrollIndicator={false}>
        <Txt as="strong" tone={c.soft} accessibilityRole="header">When Form asks</Txt>
        <View style={s.space8} />
        {settings.on ? (
          <>
            <Txt as="sentence">Ask me {word('count', settings.twice ? 'twice a day' : 'once a day')} at {word('time', times.map((x) => timeText(x)).join(' and '))} {word('days', daysText(settings.days))}.</Txt>
            <View style={s.picker}>
              {part === 'count' ? <Fade key="count" style={[s.row, s.gap8]}><Chip testID="sn1-once" role="radio" state={{ checked: !settings.twice }} grow on={!settings.twice} text="Once a day" onPress={() => act({ type: 'twice', twice: false })} /><Chip testID="sn1-twice" role="radio" state={{ checked: settings.twice }} grow on={settings.twice} text="Twice a day" onPress={() => act({ type: 'twice', twice: true })} /></Fade> : null}
              {part === 'time' ? (
                <Fade key="time" style={s.gap8}>
                  {times.map((x, i) => <Step key={i} id={`time-${i + 1}`} name={times.length > 1 ? (i ? 'Second' : 'First') : 'Time'} value={timeText(x)} least={x <= FIRST_TIME} end={x >= LAST_TIME} onLess={() => act({ type: 'time', which: i as 0 | 1, to: x - TIME_STEP })} onMore={() => act({ type: 'time', which: i as 0 | 1, to: x + TIME_STEP })} />)}
                  {times.length === 1 ? <View style={[s.row, s.wrap, s.gap8]}>{QUICK.map(([to, name]) => <Chip key={name} grow half testID={`sn1-quick-${to}`} on={x0(times) === to} text={name} label={`${name}, ${timeText(to)}`} onPress={() => act({ type: 'time', which: 0, to })} />)}</View> : null}
                </Fade>
              ) : null}
              {part === 'days' ? (
                <Fade key="days" style={s.gap12}>
                  <View style={s.days}>{DAYS.map(([letter, name], i) => <Tap key={name} testID={`sn1-day-${i}`} role="checkbox" label={name} state={{ checked: settings.days[i] }} onPress={() => act({ type: 'day', day: i })} style={[s.dayButton, place.tint(settings.days[i] ? c.ink : c.quiet)]}><Txt as="strong" tone={settings.days[i] ? c.light : c.ink}>{letter}</Txt></Tap>)}</View>
                  <View style={[s.row, s.wrap]}><Link testID="sn1-weekdays" text="Weekdays" onPress={() => act({ type: 'days', days: WEEKDAYS })} /><Link testID="sn1-every" text="Every day" onPress={() => act({ type: 'days', days: EVERY_DAY })} /></View>
                </Fade>
              ) : null}
            </View>
            <Txt testID="sn1-next">Next: {whenText(state)}. If you don’t answer, it goes away by itself.</Txt>
          </>
        ) : (
          <>
            <Txt as="sentence">Form won’t ask.</Txt>
            <Txt>Your times are kept, in case you want them back: {times.map((x) => timeText(x)).join(' and ')} {daysText(settings.days)}.</Txt>
          </>
        )}
        <View style={[s.row, s.wrap, s.noteRow]}><Note /></View>
        {large ? stop : null}
      </ScrollView>
      <View style={[s.pageFoot, place.padEnd(edge.bottom)]}>
        {large ? null : stop}
        <Main testID="sn1-when-done" text="Done" onPress={() => act({ type: 'close-when' })} />
      </View>
    </Fade>
  );
}
const x0 = (times: readonly number[]) => times[0];
