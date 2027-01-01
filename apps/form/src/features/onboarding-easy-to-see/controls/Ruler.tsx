// One control for every amount: the value in large type, which can be typed over where it stands, and a ruler to slide
// left and right under a fixed marker, with a smaller and a larger step at each end. Used for weight, height, age and
// the time of a reminder. Until someone answers, nothing is filled in and the marker only shows where sliding starts.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { Say, useLook } from '../look';
import { RoundButton } from '../parts';
import { face, M, ruler as R } from '../tokens';

type Props = {
  label: string; testID: string;
  value: number | null;
  /** Where sliding begins before there is an answer. */
  start: number;
  min: number; max: number; step?: number;
  /** A longer mark, with its number, every so many steps. */
  major: number; markLabel: (value: number) => string;
  format: (value: number) => string; spoken: (value: number) => string;
  parse: (text: string) => number | null;
  /** Said when typed words are not an amount this can be. */
  expects: string;
  placeholder: string;
  onChange: (value: number) => void;
  /** Stands right beside the value, such as the pounds and kilograms switch. */
  beside?: ReactNode;
  keyboard?: 'number-pad' | 'default';
};

export function Ruler({ label, testID, value, start, min, max, step = 1, major, markLabel, format, spoken, parse, expects, placeholder, onChange, beside, keyboard = 'default' }: Props) {
  const look = useLook();
  const { c } = look;
  const [width, setWidth] = useState(0);
  const [typed, setTyped] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  /** The marker's place in steps, between whole ones while a finger is down. */
  const [drag, setDrag] = useState<number | null>(null);
  const from = useRef(0);
  const first = min / step, last = max / step;
  const at = drag ?? (value ?? start) / step;
  const clamp = (n: number) => Math.min(last, Math.max(first, n));
  const latest = useRef({ at, clamp, onChange, step });
  latest.current = { at, clamp, onChange, step };
  useEffect(() => { setDrag(null); }, [step, min]);

  const gesture = useMemo(() => {
    const begin = () => { from.current = latest.current.at; setTyped(null); setWrong(false); };
    const move = (x: number, done: boolean, speed: number) => {
      const now = latest.current, next = now.clamp(from.current - (x + (done ? speed * R.fling : 0)) / R.step);
      setDrag(done ? null : next); now.onChange(Math.round(next) * now.step);
    };
    const tap = (x: number, wide: number) => { const now = latest.current; now.onChange(Math.round(now.clamp(now.at + (x - wide / 2) / R.step)) * now.step); };
    return Gesture.Exclusive(
      Gesture.Pan().activeOffsetX([-4, 4]).failOffsetY([-14, 14]).onStart(() => { runOnJS(begin)(); }).onUpdate((e) => { runOnJS(move)(e.translationX, false, 0); }).onEnd((e) => { runOnJS(move)(e.translationX, true, e.velocityX); }),
      Gesture.Tap().onEnd((e) => { runOnJS(tap)(e.x, width); }),
    );
  }, [width]);

  const by = (d: number) => { setTyped(null); setWrong(false); onChange(clamp(value === null ? Math.round(at) : d > 0 ? Math.floor(value / step) + 1 : Math.ceil(value / step) - 1) * step); };
  const change = (text: string) => { setTyped(text); setWrong(false); const found = parse(text); if (found !== null && found >= min && found <= max) onChange(found); };
  const finish = () => {
    const found = typed === null ? value : parse(typed);
    setWrong(typed !== null && typed.trim() !== '' && (found === null || found < min || found > max));
    setTyped(null);
  };
  const shown = typed ?? (value === null ? '' : format(value));
  const size = Math.min(look.px('number'), look.width * 0.62 / Math.max(3.2, (shown || placeholder).length * 0.56));
  const half = Math.ceil(width / 2 / R.step) + 1, middle = Math.round(at);
  const marks = Array.from({ length: half * 2 + 1 }, (_, i) => middle - half + i).filter((n) => n >= first && n <= last);
  const mark = (n: number) => (n % major === 0 ? R.major : n % (major / 2) === 0 ? R.mid : R.minor);
  return (
    <View style={s.all}>
      <View style={s.top}>
        <View style={[s.value, { borderColor: wrong ? c.onCare : c.action }]}>
          <TextInput testID={testID} accessibilityLabel={label} value={shown} placeholder={placeholder} placeholderTextColor={c.soft} onChangeText={change} onBlur={finish} onSubmitEditing={finish} selectTextOnFocus keyboardType={keyboard} returnKeyType="done" allowFontScaling={false}
            style={[s.input, { color: c.ink, fontFamily: value === null && typed === null ? face.body : face.number, fontSize: value === null && typed === null ? look.px('title') : size, height: look.px('number') * 1.25 }]} />
        </View>
        {beside}
      </View>
      {wrong ? <Say role="strong" color={c.onCare} accessibilityLiveRegion="polite">{expects}</Say> : null}
      <View style={s.row}>
        <RoundButton glyph="minus" label={`Less: ${label}`} onPress={() => by(-1)} testID={`${testID}-less`} />
        <GestureDetector gesture={gesture}>
          <View testID={`${testID}-ruler`} accessible accessibilityRole="adjustable" accessibilityLabel={`${label}, ruler`} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value ?? undefined} aria-valuetext={value === null ? 'Not answered' : spoken(value)}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => by(e.nativeEvent.actionName === 'increment' ? 1 : -1)} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
            style={[s.ruler, { backgroundColor: c.tile, borderColor: c.line, borderWidth: c.lineWidth }]}>
            {width ? (
              <Svg width={width} height={R.height}>
                {marks.map((n) => <Path key={n} d={`M${width / 2 + (n - at) * R.step} ${R.top}v${mark(n)}`} stroke={c.soft} strokeWidth={R.width} strokeLinecap="round" />)}
                {marks.filter((n) => n % major === 0).map((n) => <SvgText key={n} x={width / 2 + (n - at) * R.step} y={R.labelDrop} fontSize={Math.min(R.labelMost, look.px('small'))} fontFamily={face.body} fill={c.soft} textAnchor="middle">{markLabel(n * step)}</SvgText>)}
                <Path d={`M${width / 2} 1v${R.needleTall}`} stroke={value === null ? c.soft : c.action} strokeWidth={R.needle} strokeLinecap="round" />
              </Svg>
            ) : null}
          </View>
        </GestureDetector>
        <RoundButton glyph="plus" label={`More: ${label}`} onPress={() => by(1)} testID={`${testID}-more`} />
      </View>
      <Say role="small" soft>Slide the ruler, tap the number to type, or say it.</Say>
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: M.gap - M.hair }, top: { flexDirection: 'row', alignItems: 'center', gap: M.gap }, value: { flex: 1, borderBottomWidth: M.chosenRing }, input: { width: '100%', padding: 0, outlineStyle: 'solid', outlineWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: M.tight }, ruler: { flex: 1, height: R.height, borderRadius: M.tile, overflow: 'hidden' },
});
