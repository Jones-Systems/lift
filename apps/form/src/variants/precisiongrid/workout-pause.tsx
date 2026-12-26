// Paused. Time stops and the page says so kindly: carry on, or say what is wrong. Each answer leads to something that
// helps, and nothing here is lost. While a rest is on hold the page stays red, because the rest is still there.
import { ScrollView, StyleSheet, View } from 'react-native';
import { clock, exercise, plural, setText } from '../session/catalog';
import { elapsedSeconds, moveSets, type HelpTopic } from '../session/model';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { Mover } from './figure';
import { FIGURE } from './figure.tokens';
import type { ScreenProps } from './index';
import { Align } from './motion';
import { G, M, SIZE } from './tokens';
import { Button, RoundButton, Tap, Txt } from './ui';
import { spokenTime } from './workout-bar';
import { Floor, groundOf } from './workout-floor';
import { useTrackRoom } from './workout-track';
import { TONE, W, type Tone } from './workout.tokens';

type Way = { label: string; more?: string; onPress: () => void };

export function Paused({ state, act }: ScreenProps) {
  const session = state.session!;
  const { bottom, compact, fontScale, width } = useStage();
  const { gutter } = useTrackRoom();
  const tone: Tone = session.status === 'resting' ? 'red' : 'white';
  const paint = TONE[tone];
  const { move: at, set } = session.spot;
  const move = state.plan.moves[at];
  const done = session.logged.length;
  const seconds = elapsedSeconds(session, 0);
  const big = fontScale > W.bigText;
  const help = (topic: HelpTopic | null) => () => act({ type: 'help', topic });
  const finish: Way = {
    label: session.help === 'unwell' ? 'Finish and keep what you did' : 'Finish here',
    more: done ? `${plural(done, 'set')} will be in your history.` : 'Nothing is saved yet, and that is fine.', onPress: () => act({ type: 'finish', now: Date.now() }),
  };
  const lighter: Way = { label: 'Make it lighter', more: `Now ${setText(move.exercise, session.draft)}.`, onPress: () => act({ type: 'lighter' }) };
  const skip: Way = { label: 'Skip this exercise', more: 'You can come back to it.', onPress: () => act({ type: 'skip-move' }) };
  const coach: Way = { label: 'Ask the coach', more: 'Your workout waits for you.', onPress: () => act({ type: 'ask-coach' }) };
  const page: { title: string; words: string; ways: Way[] } = {
    start: {
      title: 'Take your time.', words: `${plural(done, 'set')} done, ${moveSets(state.plan) - done} to go.`,
      ways: [{ label: 'I’m not feeling well', onPress: help('unwell') }, { label: 'This isn’t working for me', onPress: help('not-working') }, coach, finish],
    },
    unwell: {
      title: 'Let’s be gentle.', words: 'Sit down if you like, and breathe. Stop if anything feels sharp or new.', ways: [lighter, skip, finish],
    },
    'not-working': {
      title: 'We can change it.', words: `What would feel better than ${exercise(move.exercise).name.toLowerCase()}?`,
      ways: [{ label: 'Swap it for another', more: 'Same job, different feel.', onPress: () => act({ type: 'ask-swap', move: at }) }, lighter, skip, coach],
    },
  }[session.help ?? 'start'];
  const tall = compact || big ? W.pause.figureSmall : session.help ? W.pause.figureHelp : W.pause.figure;
  return (
    <View style={s.fill}>
      <View style={[s.bar, { paddingHorizontal: gutter }]}>
        {session.help ? <RoundButton icon="chevron-left" label="Back to the pause page" fill={paint.fill} color={paint.onFill} onPress={help(null)} /> : null}
        <Txt as="lead" color={paint.ink} accessibilityLabel={`Paused at ${spokenTime(seconds)}`}>{`Paused at ${clock(seconds)}`}</Txt>
      </View>
      <ScrollView key={session.help ?? 'start'} style={s.fill} contentContainerStyle={[s.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        {session.help && (compact || big) ? null : (
          <View style={[s.top, { minHeight: tall }]}>
            <View style={[s.figure, { right: -gutter - tall * W.pause.figureOff }]}>
              <Mover exerciseId={move.exercise} mode="rest" floor={false} width={tall * W.pause.figureWide} height={tall} paint={tone === 'red' ? FIGURE.onRed : FIGURE.onWhite} label="A figure standing and breathing slowly" />
            </View>
            <View style={[s.floor, { left: -gutter }]}><Floor width={width} height={groundOf(move.exercise, tall * W.pause.figureWide, tall, true)} from={width - tall * (W.pause.figureWide / 2 - W.pause.figureOff)} period={M.breath} color={tone === 'red' ? FIGURE.onRed.floor : undefined} /></View>
            {session.help ? null : (
              <Align x={-width / G.columns} style={s.beside}>
                <Txt as={compact || big ? 'title' : 'figure'} color={paint.ink} accessibilityRole="header">{page.title}</Txt>
                <Txt as="body" color={paint.ink}>{page.words}</Txt>
              </Align>
            )}
          </View>
        )}
        {session.help ? (
          <Align x={-width / G.columns} style={s.words}>
            <Txt as="title" color={paint.ink} accessibilityRole="header">{page.title}</Txt>
            <Txt as="body" color={paint.ink}>{page.words}</Txt>
            {session.help === 'unwell' ? (
              <Txt as="strong" color={paint.ink} style={s.safety}>Chest pain, feeling faint, or short of breath and it does not ease? Get medical help now.</Txt>
            ) : null}
          </Align>
        ) : null}
        <View>
          {page.ways.map((way, index) => (
            <Align key={way.label} x={-width / G.columns} delay={(index + 1) * M.waveStep * 2}>
              <Tap accessibilityLabel={way.label} accessibilityHint={way.more} onPress={way.onPress} style={s.way}>
                <Dot size={W.pause.bullet} color={paint.ink} enter delay={(index + 1) * M.waveStep * 3} style={s.bullet} />
                <View style={s.shrink}>
                  <Txt as="lead" color={paint.ink}>{way.label}</Txt>
                  {way.more ? <Txt as="small" color={paint.quiet}>{way.more}</Txt> : null}
                </View>
              </Tap>
            </Align>
          ))}
        </View>
        {session.help ? (
          <Txt as="small" color={paint.quiet} style={s.place}>{`When you are ready: ${exercise(move.exercise).name.toLowerCase()}, set ${set + 1} of ${move.sets.length}.`}</Txt>
        ) : null}
      </ScrollView>
      <View style={[s.footer, { paddingHorizontal: gutter, paddingBottom: bottom + (compact ? G.m2 : G.m3) }]}>
        <Button icon="play" tone={tone === 'red' ? 'white' : 'red'} label="Keep going" onPress={() => act({ type: 'resume', now: Date.now() })} style={s.go} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: G.m3, minHeight: W.bar },
  page: { flexGrow: 1, justifyContent: 'flex-end', paddingBottom: G.m2 },
  top: { justifyContent: 'flex-start', marginBottom: G.m3 },
  figure: { position: 'absolute', bottom: 0 },
  floor: { position: 'absolute', bottom: 0 },
  beside: { gap: G.m2, maxWidth: W.pause.words },
  words: { gap: G.m1, paddingBottom: G.m4 },
  safety: { paddingTop: G.m2 },
  way: { minHeight: SIZE.button, flexDirection: 'row', alignItems: 'center', gap: G.m4, paddingVertical: G.m1 },
  bullet: { marginHorizontal: G.m1 },
  place: { paddingTop: G.m3 },
  footer: { paddingTop: G.m3 },
  go: { minHeight: W.log },
});
