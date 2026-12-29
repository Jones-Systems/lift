// The phone's lock screen, where the snack begins. The message says what is in it, and touching it starts the first movement.
import { Pressable, ScrollView, View } from 'react-native';
import { dateText, LATER_MINUTES, list, MOVES, nextAsk, offered, timeText, whenText } from './model';
import { c, phone, place, s } from './tokens';
import { Fade, Link, Tap, Txt, useApi } from './ui';

const capital = (x: string) => x[0].toUpperCase() + x.slice(1);
/** Keeps a word like push-up on one line. */
const whole = (x: string) => x.replace(/-/g, '-\u2060');
function Mark() { return <View accessibilityElementsHidden style={s.mark}><Txt as="strong" cap={1} tone={c.light}>F</Txt></View>; }

export function Lock() {
  const { state, act, edge, size } = useApi(), { nudge, snack } = state, next = nextAsk(state), short = size.height < phone.short;
  const waiting = nudge === 'later' || nudge === 'skipped' || nudge === 'stopped', what = capital(list(offered(state.day).map((m) => MOVES[m].plural)));
  const held = snack ? snack.items.filter((i) => i.status === 'todo').map((i) => MOVES[i.move].name.toLowerCase()) : [];
  const others = [
    { id: 'later', text: `Ask again at ${timeText(state.clock + LATER_MINUTES)}`, go: () => act({ type: 'later' }) },
    { id: 'not-today', text: 'Not today', go: () => act({ type: 'not-today' }) },
    { id: 'when', text: 'Pick better times', go: () => act({ type: 'open-when' }) },
    { id: 'stop', text: 'Stop asking', go: () => act({ type: 'stop' }) },
  ];
  return (
    <ScrollView testID="sn1-lock" style={[s.cover, s.lock]} contentContainerStyle={[s.grow, place.pad(edge.top, edge.bottom)]} showsVerticalScrollIndicator={false}>
      <View style={[s.lockTop, short && s.lockShort]}><Txt tone={c.dim}>{dateText(state.day)}</Txt><Txt as="clock" tone={c.light}>{timeText(state.clock, false)}</Txt></View>
      {nudge === 'asking' || nudge === 'options' ? (
        <Fade key={`${state.day}-${state.clock}`} ms={320}>
          <View style={s.message}>
            <Pressable testID="sn1-start" accessibilityRole="button" accessibilityLabel={`Five minutes? ${what}. Starts right away.`} accessibilityHint="Hold for other choices"
              onPress={() => act({ type: 'start' })} onLongPress={() => act({ type: 'options' })} style={({ pressed }) => [s.messageMain, pressed && s.pressed]}>
              <Mark />
              <View style={s.messageText}><Txt as="item">Five minutes?</Txt><Txt>{whole(what)}. No equipment.</Txt></View>
            </Pressable>
            <View style={s.answers}>
              <Link testID="sn1-start-link" text="Start" onPress={() => act({ type: 'start' })} />
              <Link testID="sn1-options" text="Not now" state={{ expanded: nudge === 'options' }} tone={c.soft} onPress={() => act({ type: 'options' })} />
            </View>
          </View>
          {nudge === 'options' ? <Fade style={s.options}>{others.map((o) => <Tap key={o.id} testID={`sn1-${o.id}`} onPress={o.go} style={s.option}><Txt as="strong">{o.text}</Txt></Tap>)}</Fade> : null}
        </Fade>
      ) : null}
      {waiting ? (
        <Fade key={nudge} style={s.message}>
          <View accessibilityLiveRegion="polite" style={s.messageMain}><Mark /><View style={s.messageText}>
            <Txt as="item">{nudge === 'later' ? `Asking again at ${timeText(state.later ?? 0)}` : nudge === 'skipped' ? 'Nothing more today' : 'Form won’t ask again'}</Txt>
            <Txt>{nudge === 'later' ? 'Your phone stays quiet until then.' : nudge === 'skipped' ? `Next one is ${whenText(state)}.` : 'You can turn this back on any time.'}</Txt>
          </View></View>
          <View style={s.answers}><Link testID="sn1-undo" text="Undo" onPress={() => act({ type: 'undo' })} /><Link testID="sn1-when" text="Pick better times" onPress={() => act({ type: 'open-when' })} /></View>
        </Fade>
      ) : null}
      {nudge === 'paused' && snack ? (
        <Fade style={s.message}>
          <View style={s.messageMain}><Mark /><View style={s.messageText}><Txt as="item">Your place is kept</Txt><Txt>Still to do: {whole(list(held))}.</Txt></View></View>
          <View style={s.answers}><Link testID="sn1-resume" text="Carry on" onPress={() => act({ type: 'resume' })} /><Link testID="sn1-finish-paused" text="Finish here" tone={c.soft} onPress={() => act({ type: 'finish' })} /></View>
        </Fade>
      ) : null}
      {waiting || nudge === 'quiet' ? (
        <View style={s.lockFoot}>
          {/* Stands in for time passing, so the next nudge can be tried without waiting for it. */}
          {state.later !== null || next ? <Link testID="sn1-skip-ahead" text={state.later !== null ? `Preview: skip to ${timeText(state.later)}` : `Preview: skip to ${whenText(state)}`} center tone={c.dim} onPress={() => act({ type: 'skip-ahead' })} /> : null}
          {nudge === 'quiet' ? <Link testID="sn1-when-quiet" text={next ? 'When Form asks' : 'Nudges are off. Change this'} center tone={c.light} onPress={() => act({ type: 'open-when' })} /> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}
