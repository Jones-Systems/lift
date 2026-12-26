// A dial for one number. An arc of dots stands for it, one dot for each rep or kilo, and the number sits inside. Each
// tap adds or takes one dot; holding a button keeps going.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { Align } from './motion';
import { C, G, R, SIZE } from './tokens';
import { Tap, Txt } from './ui';
import { W } from './workout.tokens';

const D = W.dial;
type DialProps = { value: number; unit: string; name: string; least: number; most: number; width: number; onStep: (by: 1 | -1) => void };

/** Where dot `index` of the arc sits: an open ring that starts low on the left and ends low on the right. */
function arc(index: number, width: number) {
  const radius = (width - D.dot * D.lead) / 2;
  const turn = ((-90 - D.sweep / 2 + (index / (D.slots - 1)) * D.sweep) * Math.PI) / 180;
  return { x: width / 2 + Math.cos(turn) * radius, y: width / 2 + Math.sin(turn) * radius };
}

export function Dial({ value, unit, name, least, most, width, onStep }: DialProps) {
  const { compact, fontScale } = useStage();
  const before = useRef(value);
  const last = before.current;
  useEffect(() => { before.current = value; }, [value]);
  // One dot is one until there would be too many to count, then it stands for two, and so on.
  const each = Math.max(1, Math.ceil(value / D.slots));
  const lit = Math.round(value / each);
  const wasLit = Math.min(D.slots, Math.round(last / each));
  const word = value === 0;
  const number = compact ? D.numberSmall : D.number;
  const button = compact ? D.buttonSmall : D.button;
  const buttonTop = width * D.buttonDrop - button / 2;
  const grow = Math.min(fontScale, 1.15);
  return (
    <View style={{ width, height: buttonTop + button }}>
      {Array.from({ length: D.slots }, (_, index) => {
        const at = arc(index, width);
        const on = index < lit;
        // A single step answers at once; a bigger change runs along the arc from where it was.
        const delay = Math.max(0, Math.abs(index - wasLit) - 1) * D.step;
        return <Dot key={index} size={D.dot} scale={on ? (index === lit - 1 ? D.lead : 1) : D.rest} color={on ? C.ink : C.planned} enter delay={last === value ? index * D.step : delay}
          style={[s.dot, { left: at.x - D.dot / 2, top: at.y - D.dot / 2 }]} />;
      })}
      <View accessible accessibilityLabel={`${name}, ${word ? unit : `${value} ${unit}`}`} style={[s.middle, { top: width * D.numberDrop, paddingHorizontal: G.m3 }]}>
        {word ? <Txt as="lead" center style={{ paddingTop: G.m5 }}>{unit}</Txt> : (
          <Align key={value} y={value >= last ? D.tick : -D.tick}>
            <Txt as="figure" center style={{ fontSize: number.fontSize * grow, lineHeight: number.lineHeight * grow, letterSpacing: number.letterSpacing }}>{value}</Txt>
          </Align>
        )}
        {word ? null : <Txt as="small" center color={C.quiet}>{unit}</Txt>}
      </View>
      <Step by={-1} name={name} size={button} disabled={value <= least} onStep={onStep} style={{ left: 0, top: buttonTop }} />
      <Step by={1} name={name} size={button} disabled={value >= most} onStep={onStep} style={{ right: 0, top: buttonTop }} />
    </View>
  );
}

/** The same choice for large text: the number between its two buttons, a line of its own. */
export function WideDial({ value, unit, name, least, most, onStep }: Omit<DialProps, 'width'>) {
  return (
    <View style={s.wide}>
      <Step by={-1} name={name} size={D.button} disabled={value <= least} onStep={onStep} />
      <View accessible accessibilityLabel={`${name}, ${value === 0 ? unit : `${value} ${unit}`}`} style={s.wideText}>
        {value === 0 ? null : <Txt as="figure" center>{value}</Txt>}
        <Txt as={value === 0 ? 'lead' : 'body'} center color={value === 0 ? C.ink : C.quiet}>{unit}</Txt>
      </View>
      <Step by={1} name={name} size={D.button} disabled={value >= most} onStep={onStep} />
    </View>
  );
}

function Step({ by, name, size, disabled, onStep, style }: { by: 1 | -1; name: string; size: number; disabled: boolean; onStep: (by: 1 | -1) => void; style?: object }) {
  const [held, setHeld] = useState(false);
  const step = useRef(onStep);
  step.current = onStep;
  useEffect(() => {
    if (!held || disabled) return undefined;
    const id = setInterval(() => step.current(by), D.repeat);
    return () => clearInterval(id);
  }, [held, disabled, by]);
  return (
    <Tap accessibilityLabel={`${by === 1 ? 'More' : 'Less'} ${name.toLowerCase()}`} accessibilityState={{ disabled }} disabled={disabled} delayLongPress={D.hold}
      onPress={() => onStep(by)} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)}
      hold={style ? [s.step, style] : undefined} style={[s.round, { width: size, height: size }, disabled && s.off]}>
      <Icon name={by === 1 ? 'plus' : 'minus'} size={SIZE.icon} color={C.ink} />
    </Tap>
  );
}

const s = StyleSheet.create({
  dot: { position: 'absolute' },
  middle: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  step: { position: 'absolute' },
  round: { borderRadius: R.full, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: SIZE.offOpacity },
  wide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: G.m2 },
  wideText: { flex: 1, alignItems: 'center' },
});
