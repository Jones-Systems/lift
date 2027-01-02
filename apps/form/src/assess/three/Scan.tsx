// Two lengths of the body, drawn on the same person as thin lines. Optional, always a range, sometimes nothing, and the plan never uses it.
// The numbers are made up and no camera opens.
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { scanSample } from '../results';
import { scanAt } from './body';
import { Sky, Top } from './parts';
import { Standing, useAngle, useTurn } from './Standing';
import { k } from './tokens';
import { useMap } from './useMap';

type Step = 'ask' | 'look' | 'found' | 'nothing';
const words: Record<Step, [string, string]> = {
  ask: ['Measure two lengths?', 'With the camera we can estimate your arm span, and your leg from hip to ankle. You get a range. Your plan stays the same.'],
  look: ['Step back until your feet show', 'Stand tall with your arms out. Ask someone to hold the phone, or prop it up.'],
  found: ['About this long', 'A camera can’t measure to the inch, so this is a range. It changes nothing in your plan.'],
  nothing: ['We couldn’t tell this time', 'Loose clothes or low light can do that. Nothing is missing from your plan.'],
};
export function Scan({ p }: { p: Params }) {
  const { back } = useForm(), map = useMap(), styles = useStyles(), { bottom } = useSpot(), { width } = useWindowDimensions(), { c, narrow } = useLook(), [step, setStep] = useState<Step>((p.step as Step) ?? 'ask'), hand = useTurn(), angle = useAngle(hand.turn), h = narrow ? k.scanHighNarrow : k.scanHigh, at = scanAt(width, h, angle), [title, line] = words[step];
  const to = (next: Step) => { if (next === 'found' || next === 'nothing') map.remember({ scan: next }); setStep(next); }, y = at.top[1] - k.scanUp, out = narrow ? k.scanOutNarrow : k.scanOut, x = Math.max(at.hip[0], at.ankle[0]) + out, [from, end] = [at.middle - at.span / 2, at.middle + at.span / 2], tick = space.s8;
  return <Sky testID="check-scan"><Top coach={false} onBack={back} middle={step === 'ask' ? null : <Txt role="bodyStrong">A sample</Txt>} />
    <ScrollView contentContainerStyle={[styles.all, { paddingBottom: bottom }]}>
      <View style={styles.room}>{step === 'found' ? <View style={styles.span} accessible><Txt role="bodyStrong" maxFontSizeMultiplier={1.4}>{scanSample.armSpan.name}</Txt><Txt tone="action" role="bodyStrong" maxFontSizeMultiplier={1.4}>{`${scanSample.armSpan.from} to ${scanSample.armSpan.to}`}</Txt></View> : null}
        <Standing w={width} h={h} hand={hand} marks={[]} words={false}>{step === 'found' ? <><Svg pointerEvents="none" width={width} height={h} style={styles.lines}><Path d={`M${from} ${y}H${end}M${from} ${y - tick}V${y + tick}M${end} ${y - tick}V${y + tick}M${x} ${at.hip[1]}V${at.ankle[1]}M${x - tick} ${at.hip[1]}H${x + tick}M${x - tick} ${at.ankle[1]}H${x + tick}`} stroke={c.action} strokeWidth={k.line + 0.5} strokeLinecap="round" fill="none" /></Svg>
          <View accessible style={[styles.leg, { left: x + space.s12, top: (at.hip[1] + at.ankle[1]) / 2 - space.s24 }]}><Txt role="bodyStrong" maxFontSizeMultiplier={1}>{scanSample.hipToAnkle.name}</Txt><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={1}>{`${scanSample.hipToAnkle.from} to${narrow ? '\n' : ' '}${scanSample.hipToAnkle.to}`}</Txt></View></> : null}</Standing></View>
      <Arrive key={step} style={styles.body}><View style={styles.say}><Txt role="exerciseTitle" accessibilityRole="header">{title}</Txt><Txt tone="soft">{line}</Txt></View>
        {step === 'ask' ? <><Button testID="scan-yes" kind="quiet" style={styles.white} label="Try it" onPress={() => to('look')} /><Button testID="scan-no" kind="quiet" style={styles.white} label="Skip it" onPress={back} /></>
          : step === 'look' ? <><Button testID="scan-take" label="I’m in the picture" onPress={() => to('found')} /><Button kind="plain" small testID="scan-cant" label="I can’t get it to work" onPress={() => to('nothing')} /></>
          : step === 'found' ? <><Button testID="scan-done" label="Done" onPress={back} /><Button kind="plain" small testID="scan-again" label="Measure again" onPress={() => to('look')} /></>
          : <><Button testID="scan-skip" kind="quiet" style={styles.white} label="Leave it" onPress={back} /><Button testID="scan-retry" kind="quiet" style={styles.white} label="Try once more" onPress={() => to('look')} /></>}
      </Arrive>
    </ScrollView></Sky>;
}
const useStyles = makeStyles(({ c }) => ({ all: { flexGrow: 1, justifyContent: 'space-between' }, room: { alignItems: 'center' }, span: { alignItems: 'center' }, lines: { position: 'absolute', top: 0, left: 0 }, leg: { position: 'absolute', right: space.s8 }, body: { paddingHorizontal: size.gutter, gap: space.s8, paddingTop: space.s16 }, say: { gap: space.s8, paddingBottom: space.s12 }, white: { backgroundColor: c.panel } }));
