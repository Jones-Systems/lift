// First screen: an invitation and a clear yes or no before any movement. The person waves, then shows the movement;
// the stripe rises with her. The gentler choice is the same size and just as welcome as the first one.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, Easing, ReduceMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { UrgentHelp, WhyMovement } from '../help';
import { careWords, minuteMoves, type MinuteMove } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { edge, field, round, sp, state, white } from '../tokens';
import { Button, softEase, Tap, Txt, useSheet, useUi, Why } from '../ui';
import { Out, Scene, Settle } from './openingScene';
import { card } from './opening.tokens';

const MOVES: readonly { id: MinuteMove; label: string; tag: string; line: string }[] = [
  { id: 'stand', label: 'Stand and sit', tag: '', line: 'Five slow stands from a chair.' },
  { id: 'reach', label: 'Stay seated', tag: 'Easier', line: 'Five slow reaches, sitting down.' },
];
/** The wave lasts this long before the movement begins. */
const WAVE = 2400;

export function HelloScreen({ answers, set, next, drive, setStage, scrollY }: ScreenProps) {
  const ui = useUi();
  const sheet = useSheet();
  // Pain that still needs checking leaves its version of the minute out, and sometimes the whole minute.
  const allowed = minuteMoves(answers);
  const move = allowed.includes(answers.move) ? answers.move : allowed[0] ?? 'reach';
  const none = !allowed.length;
  const hail = useSharedValue(0);
  // The small pictures hold the moment that tells the two movements apart.
  const half = useSharedValue(0.72), full = useSharedValue(1);
  useEffect(() => {
    if (ui.reduce) return undefined;
    hail.value = withDelay(450, withTiming(5, { duration: WAVE, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    return () => cancelAnimation(hail);
  }, [hail, ui.reduce]);
  useEffect(() => {
    cancelAnimation(drive);
    if (none) { drive.value = 0; return undefined; }
    if (ui.reduce) { drive.value = move === 'reach' ? 1 : 0.5; return undefined; }
    const to = (v: number, wait: number) => withDelay(wait, withTiming(v, { duration: 1900, easing: softEase, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    const loop = withRepeat(withSequence(to(1, 350), to(0, 700)), -1, false, undefined, ReduceMotion.Never);
    drive.value = withSequence(withTiming(0, { duration: 420, easing: softEase, reduceMotion: ReduceMotion.Never }), withDelay(hail.value >= 5 ? 0 : WAVE, loop, ReduceMotion.Never));
    return () => cancelAnimation(drive);
  }, [drive, hail, move, none, ui.reduce]);
  const sore = careWords(answers.care), are = answers.care.length > 1 || sore.endsWith('s') ? 'are' : 'is';
  const held = none || allowed.length > 1 ? null : `${move === 'reach' ? 'We’ll stay seated' : 'We’ll leave the reaches out'} until your ${sore} ${are} checked.`;
  const skip = () => next({ minute: 'skipped', reps: 0, seconds: 0, feel: null });
  const chosen = MOVES.find((m) => m.id === move)!;
  const pictures = ui.width >= 350 || ui.large;
  return (
    <Scene setStage={setStage} scrollY={scrollY}
      top={(
        <>
          <Txt role="hero" accessibilityRole="header">{none ? 'Let’s leave the minute' : 'Got one minute?'}</Txt>
          <View style={s.lead}>
            <Txt role="lead" style={s.fill}>{none ? `Get your ${sore} checked first. The rest can wait.` : ui.short || ui.large ? 'Move first, talk after.' : `Let’s move first and talk after. ${chosen.line}`}</Txt>
            <Why label="Why movement matters" title="Why movement matters"><WhyMovement /></Why>
          </View>
        </>
      )}
      figure={(size) => <Person move={move} size={size} t={drive} reduce={ui.reduce} hail={hail} bands={5} label={`A person ${move === 'stand' ? 'standing up from a chair and sitting down again' : 'sitting in a chair and reaching up'}`} />}>
      <View style={[s.moves, ui.large && s.stack]} accessibilityRole="radiogroup">
        {MOVES.filter((m) => allowed.includes(m.id)).map((m) => {
          const on = m.id === move;
          return (
            <View key={m.id} style={ui.large ? undefined : s.fill}>
              <Tap role="radio" on={on} label={m.tag ? `${m.tag}: ${m.label}` : m.label} onPress={() => set({ move: m.id })} testID={`on4-move-${m.id}`}
                style={[s.choice, ui.short && s.slim, { backgroundColor: on ? field.marigold : white, borderColor: on ? ui.ink : state.line }]}>
                {pictures ? <View style={s.pic}><Person move={m.id} size={card.pic} reduce playing={false} bands={5} shade={false} t={m.id === 'stand' ? half : full} style={m.id === 'stand' ? s.standing : s.seated} /></View> : null}
                <View style={s.fill}>
                  <Txt role="strong" align={pictures ? 'left' : 'center'}>{m.label}</Txt>
                  {m.tag ? <Txt role="meta" tone="soft" align={pictures ? 'left' : 'center'}>{m.tag}</Txt> : null}
                </View>
              </Tap>
              {on ? <Settle style={[s.badge, { backgroundColor: ui.action }]}><Icon name="check" size={18} color={white} /></Settle> : null}
            </View>
          );
        })}
      </View>
      {held ? <Txt role="meta" align="center" testID="on4-held">{held}</Txt> : null}
      {none ? <Button label="Carry on without it" icon="arrow-right" onPress={skip} testID="on4-without" /> : (
        <>
          <Txt role="meta" align="center">Use a steady chair, against a wall. Stop if anything hurts.</Txt>
          <Button label="I’m ready, let’s go" icon="play" onPress={() => next({ minute: null, move })} testID="on4-ready" />
        </>
      )}
      <View style={ui.large ? s.outsTall : s.outs}>
        {none ? <View /> : <Out label="Skip the minute" onPress={skip} testID="on4-skip-minute" />}
        <Out label="Not feeling well?" onPress={() => sheet({ title: 'Get help now', body: <UrgentHelp /> })} testID="on4-unwell" />
      </View>
    </Scene>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  lead: { flexDirection: 'row', alignItems: 'center', gap: sp.s4 },
  moves: { flexDirection: 'row', gap: sp.s10, alignItems: 'stretch' },
  stack: { flexDirection: 'column' },
  choice: { flexGrow: 1, minHeight: card.min, borderRadius: round.l, borderWidth: edge.bold, flexDirection: 'row', alignItems: 'center', paddingHorizontal: sp.s10, paddingVertical: sp.s8, gap: sp.s4 },
  slim: { minHeight: card.minShort, paddingVertical: sp.s4 },
  pic: { width: card.picWide, height: card.picTall, overflow: 'hidden' },
  standing: { marginLeft: -card.pic * 0.165, marginTop: -card.pic * 0.17 },
  seated: { marginLeft: -card.pic * 0.155, marginTop: -card.pic * 0.21 },
  badge: { position: 'absolute', top: -sp.s10, right: -sp.s4, width: card.badge, height: card.badge, borderRadius: card.badge / 2, alignItems: 'center', justifyContent: 'center' },
  outs: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  outsTall: { alignItems: 'flex-start' },
});
