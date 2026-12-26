// One way to answer "Have you trained with weights?": one, two or three plates standing beside the words. The chosen
// one gets a dark band behind its words and a tick.
import { Pressable, StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';
import { steel } from '../art/arttokens';
import { Cut, Mark, PenProvider } from '../art/pen';
import { round } from '../art/shapes';
import { Say, useLook } from '../look';
import { measure as M } from '../tokens';
import { Flag, Hub } from './answer';
import { pick as P } from './choicetokens';

/** Plates seen from the front, the nearest one printed with its weight, the others just behind its shoulder. */
function Plates({ count, size }: { count: 1 | 2 | 3; size: number }) {
  const { art } = useLook().c;
  const r = P.plateRound[count - 1];
  const unit = size / P.plateBox;
  const cy = P.plateFloor - r;
  const behind = [[art.tomatoDeep, art.tomato], [art.skyDeep, art.sky]].slice(3 - count);
  const print = r * P.platePrint;
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <Svg width={size} height={size} viewBox={`0 0 ${P.plateBox} ${P.plateBox}`}>
        <PenProvider unit={unit}>
          {behind.map(([main, edge], i) => {
            const far = behind.length - i, back = r - far * 1.5, x = r + 2 + far * P.plateStep;
            return <Cut key={main} d={round(x, P.plateFloor - back, back)} fill={main}><Mark d={round(x, P.plateFloor - back, back - 4)} color={edge} thick={1.4} /></Cut>;
          })}
          <Cut d={round(r + 2, cy, r)} fill={art.plumDeep}>
            <Mark d={round(r + 2, cy, r - 3.6)} color={art.plum} thick={1.6} />
            <Mark d={round(r + 2, cy, r * 0.76)} color={art.shade} />
            <Mark d={round(r + 2, cy, r * 0.76)} color={art.plum} thick={1.1} />
          </Cut>
          <Cut d={round(r + 2, cy, r * 0.22)} fill={steel.main}><Mark d={round(r + 2, cy - 1, r * 0.165)} color={steel.light} /></Cut>
          <Mark d={round(r + 2, cy, r * 0.1)} color={steel.dark} />
        </PenProvider>
      </Svg>
      <View style={[s.print, { left: 0, width: (r + 2) * 2 * unit, top: (cy - r * 0.49) * unit - print * unit * 0.5 }]}>
        <Say role="number" color={steel.light} align="center" style={{ fontSize: print * unit, lineHeight: print * unit, letterSpacing: P.printSpace }}>{P.plateKg[count - 1]}</Say>
      </View>
    </View>
  );
}

export function PlateChoice({ plates, title, detail, on, onPress, testID }: { plates: 1 | 2 | 3; title: string; detail: string; on: boolean; onPress: () => void; testID: string }) {
  const look = useLook();
  const { c } = look;
  const size = P.plateSize * (look.roomy ? P.plateRoomy : look.small ? P.plateSmall : 1);
  const ink = on ? c.onChosen : c.ink;
  // The biggest words get the whole width beside the plates, so the tick moves under them.
  const hub = <Hub on={on} size={P.hub} hole="transparent" loose={look.roomy} />;
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${title}. ${detail}`} onPress={onPress}
      style={({ pressed }) => [s.row, { minHeight: size, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      <View style={s.plates}>
        <Plates count={plates} size={size} />
        {look.roomy ? <View style={s.under}>{hub}</View> : null}
      </View>
      <View style={s.answer}>
        {on ? <Flag left={0} /> : null}
        <View style={s.words}>
          <Say role="strong" color={ink}>{title}</Say>
          <Say role="small" color={ink}>{detail}</Say>
        </View>
        {look.roomy ? null : hub}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: M.tight },
  plates: { justifyContent: 'center' },
  under: { alignItems: 'center' },
  print: { position: 'absolute' },
  answer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: M.tight, paddingLeft: M.gap - 4, paddingRight: M.gap - 4 },
  words: { flex: 1, paddingVertical: M.gap - 4 },
});
