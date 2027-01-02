// Two lengths of the body, drawn on the same person as thin lines. Height against a wall first, then a picture. Optional, always a range,
// sometimes nothing, and the plan never uses it. The person is a drawing, not someone's own shape.
// The numbers are made up and no camera opens.
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Amount } from '../Amount';
import { SCAN, scanSample } from '../results';
import { ARMS_OUT, scanAt } from './body';
import { Sky, Top } from './parts';
import { Standing, useAngle, useTurn } from './Standing';
import { k, sizes } from './tokens';
import { useMap } from './useMap';

type Step = 'ask' | 'height' | 'wall' | 'look' | 'found' | 'nothing';
const words: Record<Step, [string, string]> = {
  ask: ['Measure two lengths?', 'Your arm span, and your leg from hip to ankle. You get a range for each. Your plan stays the same.'],
  height: ['How tall are you?', SCAN.before],
  wall: ['Mark your reach on a wall', 'Stand with your back to it, arms straight out. Have someone mark both fingertips, then measure between the marks.'],
  look: ['Step back until your feet show', 'Stand tall with your arms out. Ask someone to hold the phone, or prop it up.'],
  found: ['About this much', `${SCAN.ranges} The drawing isn’t your own shape.`],
  nothing: ['We couldn’t tell this time', 'Loose clothes or low light can do that. Nothing is missing from your plan.'],
};
const feet = (n: number) => `${Math.floor(n / 12)} ft ${n % 12} in`;
export function Scan({ p }: { p: Params }) {
  const { back } = useForm(), map = useMap(), styles = useStyles(), { bottom } = useSpot(), { width } = useWindowDimensions(), { c, narrow, short } = useLook(), [step, setStep] = useState<Step>((p.step as Step) ?? 'ask'), hand = useTurn(), angle = useAngle(hand.turn), h = narrow ? k.scanHighNarrow : k.scanHigh, at = scanAt(width, h, angle), [title, line] = words[step], [tall, setTall] = useState(map.more.tall ?? k.tall), [mark, setMark] = useState(map.more.marked ?? k.tall), asks = step === 'height' || step === 'wall';
  const to = (next: Step) => { if (next === 'found' || next === 'nothing') map.remember({ scan: next }); setStep(next); }, y = at.top[1] - k.scanUp, out = narrow ? k.scanOutNarrow : k.scanOut, x = Math.max(at.hip[0], at.ankle[0]) + out, [from, end] = [at.middle - at.span / 2, at.middle + at.span / 2], tick = space.s8;
  return <Sky testID="check-scan" tone="room"><Top coach={false} onBack={step === 'height' ? () => setStep('ask') : step === 'wall' || step === 'look' ? () => setStep('height') : back} middle={step === 'ask' || asks ? null : <Txt role="bodyStrong">A sample</Txt>} />
    <ScrollView contentContainerStyle={[styles.all, { paddingBottom: bottom }]}>
      <View style={styles.room}>{step === 'found' ? <View style={styles.span} accessible><Txt role="bodyStrong" maxFontSizeMultiplier={1.4}>{scanSample.armSpan.name}</Txt><Txt tone="action" role="bodyStrong" maxFontSizeMultiplier={1.4}>{`${scanSample.armSpan.from} to ${scanSample.armSpan.to}`}</Txt>{map.more.marked ? <Txt role="meta" maxFontSizeMultiplier={1.4}>{`On your wall: ${feet(map.more.marked)}`}</Txt> : null}</View> : null}
        <Standing w={width} h={asks ? (short ? k.scanLowShort : k.scanLow) : h} hand={hand} marks={[]} words={false} figure={step === 'wall' || step === 'look' || step === 'found' ? ARMS_OUT : undefined}>{step === 'found' ? <><Svg pointerEvents="none" width={width} height={h} style={styles.lines}><Path d={`M${from} ${y}H${end}M${from} ${y - tick}V${y + tick}M${end} ${y - tick}V${y + tick}M${x} ${at.hip[1]}V${at.ankle[1]}M${x - tick} ${at.hip[1]}H${x + tick}M${x - tick} ${at.ankle[1]}H${x + tick}`} stroke={c.action} strokeWidth={k.line + 0.5} strokeLinecap="round" fill="none" /></Svg>
          <View accessible style={[styles.leg, { left: x + space.s12, top: (at.hip[1] + at.ankle[1]) / 2 - space.s24 }]}><Txt role="bodyStrong" maxFontSizeMultiplier={1}>{scanSample.hipToAnkle.name}</Txt><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={1}>{`${scanSample.hipToAnkle.from} to${narrow ? '\n' : ' '}${scanSample.hipToAnkle.to}`}</Txt></View></> : null}</Standing></View>
      <Arrive key={step} style={styles.body}><View style={styles.say}><Txt role="exerciseTitle" accessibilityRole="header">{title}</Txt><Txt tone="soft">{line}</Txt></View>
        {step === 'ask' ? <><Button testID="scan-yes" kind="quiet" style={styles.white} label="Try it" onPress={() => to('height')} /><Button testID="scan-no" kind="quiet" style={styles.white} label="Skip it" onPress={back} /></>
          : step === 'height' ? <><Txt role="stat" digits style={styles.mid}>{feet(tall)}</Txt><View style={styles.amount}><Amount testID="tall" value={tall} min={k.tallFrom} max={k.tallTo} unit="inches" label="Your height" onChange={setTall} /></View><Button testID="tall-next" label="I checked it on a wall" onPress={() => { map.remember({ tall }); to('look'); }} /><Button kind="plain" small testID="scan-wall" label={SCAN.wall.split('?')[0].concat('?')} onPress={() => { map.remember({ tall }); to('wall'); }} /></>
          : step === 'wall' ? <><Txt role="stat" digits style={styles.mid}>{feet(mark)}</Txt><View style={styles.amount}><Amount testID="marked" value={mark} min={k.tallFrom} max={k.tallTo} unit="inches" label="Between the two marks" onChange={setMark} /></View><Button testID="marked-next" label="Use my marks" onPress={() => { map.remember({ marked: mark }); to('look'); }} /><Button kind="plain" small testID="marked-skip" label="Go on without them" onPress={() => to('look')} /></>
          : step === 'look' ? <><Button testID="scan-take" label="I’m in the picture" onPress={() => to('found')} /><Button kind="plain" small testID="scan-cant" label="I can’t get it to work" onPress={() => to('nothing')} /></>
          : step === 'found' ? <><Button testID="scan-done" label="Done" onPress={back} /><Button kind="plain" small testID="scan-again" label="Measure again" onPress={() => to('look')} /></>
          : <><Button testID="scan-skip" kind="quiet" style={styles.white} label="Leave it" onPress={back} /><Button testID="scan-retry" kind="quiet" style={styles.white} label="Try once more" onPress={() => to('look')} /></>}
      </Arrive>
    </ScrollView></Sky>;
}
const useStyles = makeStyles(({ c }) => ({ all: { flexGrow: 1, justifyContent: 'space-between' }, room: { alignItems: 'center' }, span: { alignItems: 'center' }, lines: { position: 'absolute', top: 0, left: 0 }, leg: { position: 'absolute', right: space.s8 }, body: { paddingHorizontal: size.gutter, gap: space.s8, paddingTop: space.s16 }, say: { gap: space.s8, paddingBottom: space.s12 }, mid: { textAlign: 'center' }, amount: { ...sizes.well, flexDirection: 'row', zIndex: 2, backgroundColor: c.panel }, white: { backgroundColor: c.panel } }));
