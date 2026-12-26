import React from 'react';
import { View } from 'react-native';
import { Arrive, Pop, Squeeze } from './motion';
import { r } from './receipt.tokens';
import { useExtras } from './store';
import { chosenState } from './todayBand';
import { s } from './tokens';
import { T, useLayout } from './ui';

/** How a workout felt, from lightest to heaviest. */
export const feelings = [
  { id: 'easy', label: 'Easy', reply: 'Good to know. Saved with this workout.' },
  { id: 'right', label: 'Just right', reply: 'That’s a good place to train. Saved.' },
  { id: 'hard', label: 'Hard', reply: 'Hard work, well done. Saved.' },
  { id: 'rough', label: 'Not my day', reply: 'Thanks for telling us. Showing up still counts.' },
] as const;

/** Form's slanted marks as an effort scale: one is light, three is heavy, and a tough day is an open one. */
function Effort({ level, on }: { level: number; on: boolean }) {
  return <View style={[r.effort, on && r.effortOn]}>
    {Array.from({ length: Math.min(3, level) }, (_, i) => <View key={i} style={[r.effortMark, { height: r.effortMark.height + i * r.effortMark.width },
      level > 3 && r.effortOpen, on && (level > 3 ? r.effortOpenOn : r.effortMarkOn)]} />)}
  </View>;
}

/** One tap says how it felt. A second choice simply replaces the first. */
export function CelebrateFeel({ session }: { session: string }) {
  const { feel, setFeel } = useExtras();
  const { large } = useLayout();
  const chosen = feelings.find(item => item.id === feel[session]);
  return <View style={r.feel}>
    <T kind="sub" accessibilityRole="header">How did that feel?</T>
    <View style={[r.faces, large && s.wrap]}>
      {feelings.map((item, i) => {
        const on = item === chosen;
        return <Squeeze key={item.id} accessibilityRole="button" accessibilityLabel={item.label} {...chosenState(on)}
          onPress={() => setFeel(session, item.id)} style={[r.face, large && r.faceWide]}>
          <Pop mark={on}><Effort level={i + 1} on={on} /></Pop>
          <T kind="small" style={s.centered}>{item.label}</T>
        </Squeeze>;
      })}
    </View>
    {chosen && <Arrive key={chosen.id} from="below"><T kind="detail" accessibilityLiveRegion="polite" style={s.centered}>{chosen.reply}</T></Arrive>}
  </View>;
}
