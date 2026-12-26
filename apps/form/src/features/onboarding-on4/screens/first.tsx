// The way into the first workout. An offer, then a clear look at what is in it, then a quiet ready. It opens like
// hello did, now with the person's own stripe, and the band that comes next drawn as an outline. Nothing here ever
// starts by itself.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, Easing, ReduceMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { dayName, listWords, minuteMoves } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { makePlan, moveWords } from '../plan';
import { openingShape } from '../shapes/opening';
import { edge, field, round, size as sizes, sp, state, white } from '../tokens';
import { Button, Pop, Tap, Txt, useUi } from '../ui';
import { MoveFigure } from './laterMove';
import { NextBand, Out, Scene, SETTLE } from './openingScene';
import { card } from './opening.tokens';

type Phase = 'offer' | 'confirm' | 'ready' | 'later';

export function FirstScreen({ answers, go, restart, drive, setStage, scrollY }: ScreenProps) {
  const ui = useUi();
  const plan = makePlan(answers);
  const [phase, setPhase] = useState<Phase>('offer');
  const [picked, setPicked] = useState(0);
  const [shown, setShown] = useState(0);
  const day = plan.days[picked] ? dayName(plan.days[picked]) : 'your first day';
  const moved = answers.minute === 'done' || (answers.minute === 'some' && answers.reps > 0);
  const worn = answers.reps;
  const shape = useMemo(() => openingShape('first', answers, 0, ui), [answers, ui]);
  // Days in the order they will come round after the chosen one.
  const after = [...plan.days.slice(picked + 1), ...plan.days.slice(0, picked)].map((d) => dayName(d));
  const lead = plan.moves[0];
  const peek = plan.moves[Math.min(shown, plan.moves.length - 1)];

  const hail = useSharedValue(0);
  const waving = phase === 'offer' || phase === 'later';
  useEffect(() => {
    if (ui.reduce) { drive.value = 1; return undefined; }
    drive.value = withSpring(phase === 'ready' ? 0 : 1, { ...SETTLE, stiffness: 40, damping: 13 });
    if (!waving) { hail.value = withTiming(0, { duration: 200, reduceMotion: ReduceMotion.Never }); return undefined; }
    hail.value = 0;
    hail.value = withDelay(phase === 'offer' ? 900 : 200, withTiming(5, { duration: 2600, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    return () => { cancelAnimation(hail); cancelAnimation(drive); };
  }, [drive, hail, phase, waving, ui.reduce]);
  const turn = (to: Phase) => { scrollY.value = 0; setPhase(to); };

  const words: Record<Phase, [string, string]> = {
    offer: moved ? ['You’ve already begun', `${answers.minute === 'done' ? 'One minute down.' : 'Your first try is done.'} The next band is ${day}’s.`] : ['Ready when you are', `${plan.name} is made for you. The first band is ${day}’s.`],
    confirm: [plan.name, `${plan.minutes} minutes, ${plan.moves.length === 1 ? 'one movement' : `${plan.moves.length} movements`}. Nothing starts until you say so.`],
    ready: ['Whenever you’re ready', 'Take a breath. Nothing is running.'],
    later: [`See you ${day}`, 'Your next band is waiting. Come sooner if you feel like it.'],
  };
  const [title, line] = words[phase];
  return (
    <Scene key={phase === 'confirm' ? 'list' : 'picture'} setStage={setStage} scrollY={scrollY} fit={phase !== 'confirm' ? undefined : ui.short ? 0.95 : 0.8}
      top={<><Txt role="hero" accessibilityRole="header" accessibilityLiveRegion="polite">{title}</Txt><Txt role="lead">{line}</Txt></>}
      under={(w, h) => (shape && waving ? <NextBand shape={shape} width={w} height={h} drive={drive} color={ui.ink} reduce={ui.reduce} /> : null)}
      figure={(size) => phase === 'confirm' ? (peek && size > card.move * 1.4 ? <MoveFigure key={peek.id} move={peek} size={size} reduce={ui.reduce} label={`How to do the ${peek.name.toLowerCase()}`} /> : null) : <Person move={phase === 'ready' ? lead?.figure ?? 'stand' : 'stand'} size={size} t={drive} reduce={ui.reduce} hail={hail} bands={worn} weight={phase === 'ready' && !!lead?.weighted} happy={phase === 'later'} label="The person waves from beside the chair" />}>
      {phase === 'offer' ? (
        <>
          <Txt role="strong" align="center">Your first days</Txt>
          <View style={s.days} accessibilityRole="radiogroup">
            {plan.days.map((d, i) => {
              const on = i === picked;
              return (
                <Pop key={d} index={i + 1}>
                  <Tap role="radio" on={on} label={`Start on ${dayName(d)}`} onPress={() => setPicked(i)} testID={`on4-day-${d}`} style={[s.day, { backgroundColor: on ? field.marigold : white, borderColor: on ? ui.ink : state.line }]}>
                    <Txt role="strong" align="center">{dayName(d).slice(0, 3)}</Txt>
                  </Tap>
                </Pop>
              );
            })}
          </View>
          <Button label="See my first workout" icon="arrow-right" onPress={() => turn('confirm')} testID="on4-open-first" />
          {moved || !minuteMoves(answers).length ? null : <Button kind="soft" label="Start smaller: one minute" onPress={() => go('hello')} testID="on4-first-minute" />}
          <View style={s.center}><Out label={`I’ll start on ${day}`} onPress={() => turn('later')} testID="on4-first-later" /></View>
        </>
      ) : null}
      {phase === 'confirm' ? (
        <>
          <View style={s.list} testID="on4-confirm" accessibilityRole="radiogroup">
            {plan.moves.map((m, i) => (
              <Pop key={m.id} index={i} from={10}>
                <Tap role="radio" on={i === shown} label={`${m.name}, ${moveWords(m)}`} hint="Shows the movement above" onPress={() => setShown(i)} testID={`on4-peek-${m.id}`}
                  style={[s.move, { backgroundColor: i === shown ? field.marigold : white, borderColor: i === shown || ui.easier ? ui.ink : state.line }]}>
                  {ui.large ? null : <MoveFigure move={m} size={card.move} reduce still />}
                  <View style={s.words}><Txt role="strong" style={s.name}>{m.name}</Txt><Txt role="meta" tone="soft">{moveWords(m)}</Txt></View>
                </Tap>
              </Pop>
            ))}
          </View>
          <Button label={`Start ${plan.name}`} icon="play" onPress={() => turn('ready')} testID="on4-start-first" />
          <View style={s.center}><Out label="Not yet" onPress={() => turn('offer')} testID="on4-not-yet" /></View>
        </>
      ) : null}
      {phase === 'ready' ? (
        <>
          {lead ? <><Txt role="meta" tone="soft" align="center">First up</Txt><Txt role="title" align="center">{lead.name}</Txt><Txt align="center">{lead.cues[0]}</Txt></> : null}
          <Txt role="meta" tone="soft" align="center">Your workout would open here, waiting for your tap. This preview stops here.</Txt>
          <View style={ui.large ? s.outsTall : s.outs}><Out label="Back to the list" onPress={() => turn('confirm')} testID="on4-back-to-list" /><Out label="Start over" onPress={restart} testID="on4-restart" /></View>
        </>
      ) : null}
      {phase === 'later' ? (
        <>
          <Txt align="center">{after.length ? `Then ${listWords(after)}.` : 'One day at a time.'}</Txt>
          <Button kind="soft" label="Look at it now" onPress={() => turn('confirm')} testID="on4-open-later" />
          <View style={s.center}><Out label="Start over" onPress={restart} testID="on4-restart" /></View>
        </>
      ) : null}
    </Scene>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center' },
  days: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: sp.s8, marginBottom: sp.s4 },
  day: { minWidth: card.day, minHeight: card.day, borderRadius: round.pill, borderWidth: edge.bold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s8 },
  list: { gap: sp.s6, marginBottom: sp.s8 },
  words: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp.s8 },
  name: { flexGrow: 1 },
  move: { minHeight: sizes.dot, flexDirection: 'row', alignItems: 'center', gap: sp.s8, borderRadius: round.m, borderWidth: edge.thin, paddingVertical: sp.s2, paddingLeft: sp.s8, paddingRight: sp.s12 },
  outs: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  outsTall: { alignItems: 'flex-start' },
});
