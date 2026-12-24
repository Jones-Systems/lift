// Tape scrubber: a measuring tape that slides under a fixed needle. One tick is 0.1 of the unit, so the
// value can only land on a real step; every step gives one selection haptic. Drag the tape, or use the
// minus and plus controls for one step at a time. The last saved value is marked on the tape when it is in
// view, below the numbers; the needle stays in the tick band, so no number is ever struck through or covered.
// One adjustable control for assistive tech: swipe up or down moves a step.
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { IconButton, useFlowEnv } from '../kit';
import { flow } from '../tokens';
import { formatValue, stepBy, unitName, UNIT_RANGE, type LengthUnit } from './measureModel';

const P = flow.tape;
const tenths = (value: number) => Math.round(value * 10);

export function TapeScrubber({ label, value, unit, prior, onChange, testID, children }: {
  label: string; value: number; unit: LengthUnit; prior?: number | null; onChange: (value: number) => void; testID: string;
  /** Sits between the step controls (under them at large text): the saved value this entry is compared with. */
  children?: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { stacked } = useFlowEnv();
  const [width, setWidth] = useState(0);
  const live = useRef({ value, unit, onChange });
  live.current = { value, unit, onChange };
  const origin = useRef(value);

  const move = (next: number) => {
    const current = live.current;
    const stepped = stepBy(next, 0, current.unit);
    if (stepped === current.value) return;
    haptic('selection');
    current.onChange(stepped);
  };
  const nudge = (steps: number) => move(stepBy(live.current.value, steps, live.current.unit));

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: () => { origin.current = live.current.value; },
    // Dragging the tape left brings larger numbers under the needle.
    onPanResponderMove: (_event, gesture) => move(origin.current + Math.round(-gesture.dx / P.stepWidth) / 10),
    onPanResponderTerminationRequest: () => false,
  }), []);

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const centre = width / 2;
  const base = tenths(value);
  const [low, high] = UNIT_RANGE[unit];
  const reach = Math.ceil(centre / P.stepWidth) + 1;
  const ticks: { step: number; x: number }[] = [];
  if (width > 0) {
    for (let step = base - reach; step <= base + reach; step += 1) {
      if (step < tenths(low) || step > tenths(high)) continue;
      ticks.push({ step, x: centre + (step - base) * P.stepWidth });
    }
  }
  const priorX = prior === null || prior === undefined ? null : centre + (tenths(prior) - base) * P.stepWidth;
  const priorVisible = priorX !== null && priorX > P.fadeWidth && priorX < width - P.fadeWidth && tenths(prior ?? value) !== base;
  const spoken = `${formatValue(value)} ${unitName(unit)}`;

  return (
    <View style={s.block}>
      <View testID={testID} style={s.tape} onLayout={onLayout} {...responder.panHandlers}
        accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: spoken }}
        accessibilityHint="Swipe up or down to change by 0.1"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? P.fineStep : -P.fineStep)}>
        {width > 0 ? (
          <Svg width={width} height={P.height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Defs>
              <LinearGradient id={`${id}-left`} x1="0" y1="0" x2="1" y2="0">
                {flow.gradient.tapeFade.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
              </LinearGradient>
              <LinearGradient id={`${id}-right`} x1="1" y1="0" x2="0" y2="0">
                {flow.gradient.tapeFade.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
              </LinearGradient>
            </Defs>
            {ticks.map(({ step, x }) => {
              const whole = step % 10 === 0;
              const half = step % 5 === 0;
              return (
                <G key={step}>
                  <Line x1={x} x2={x} y1={0} y2={whole ? P.major : half ? P.half : P.minor} strokeLinecap="round"
                    stroke={whole ? flow.color.tapeMajor : flow.color.tapeTick} strokeWidth={whole ? P.majorWidth : P.tickWidth} />
                  {whole ? (
                    <SvgText x={x} y={P.major + P.labelGap} fontSize={P.labelSize} fontFamily={flow.font.numeral} fill={flow.color.tapeMajor} textAnchor="middle">
                      {String(step / 10)}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
            {priorVisible && priorX !== null ? (
              <G testID={`${testID}-prior`}>
                <Line x1={priorX} x2={priorX} y1={0} y2={P.major} stroke={flow.color.tapePrior} strokeWidth={P.priorWidth} strokeDasharray="2 3" />
                <Path d={`M ${priorX} ${P.priorY - P.priorSize} l ${P.priorSize} ${P.priorSize} l ${-P.priorSize} ${P.priorSize} l ${-P.priorSize} ${-P.priorSize} Z`}
                  fill={flow.color.tapeSurface} stroke={flow.color.tapePrior} strokeWidth={P.priorWidth} strokeLinejoin="round" />
                <SvgText x={priorX} y={P.priorLabelY} fontSize={P.labelSize} fontFamily={flow.font.label}
                  fill={flow.color.tapePrior} textAnchor="middle">last</SvgText>
              </G>
            ) : null}
            <Rect x={0} y={0} width={P.fadeWidth} height={P.height} fill={`url(#${id}-left)`} />
            <Rect x={width - P.fadeWidth} y={0} width={P.fadeWidth} height={P.height} fill={`url(#${id}-right)`} />
            <Line x1={centre} x2={centre} y1={0} y2={P.needleLength} stroke={flow.color.tapeNeedle} strokeWidth={P.needleWidth} strokeLinecap="round" />
            <Path d={`M ${centre - P.needleCap} 0 L ${centre + P.needleCap} 0 L ${centre} ${P.needleCap * 1.6} Z`} fill={flow.color.tapeNeedle} />
            <Circle cx={centre} cy={P.needleLength} r={P.needleDot} fill={flow.color.tapeNeedle} />
          </Svg>
        ) : null}
      </View>
      <View style={s.steps}>
        <IconButton icon="minus" label={`Decrease ${label} by 0.1`} testID={`${testID}-minus`} onPress={() => nudge(-P.fineStep)} disabled={value <= low} />
        {stacked ? null : <View style={s.between}>{children}</View>}
        <IconButton icon="plus" label={`Increase ${label} by 0.1`} testID={`${testID}-plus`} onPress={() => nudge(P.fineStep)} disabled={value >= high} />
      </View>
      {stacked ? children : null}
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: P.gap },
  tape: {
    height: P.height, borderRadius: P.radius, borderCurve: 'continuous', borderWidth: P.borderWidth, borderColor: flow.color.control,
    backgroundColor: flow.color.tapeSurface, overflow: 'hidden', cursor: 'pointer', userSelect: 'none',
  },
  steps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: P.gap },
  between: { flex: 1, minWidth: 0, alignItems: 'center' },
});
