import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Arrive, Pop, Squeeze } from './motion';
import { r } from './receipt.tokens';
import { useExtras } from './store';
import { chosenState } from './todayBand';
import { color, s } from './tokens';
import { T, useLayout } from './ui';

/** How a workout felt, from lightest to heaviest. */
export const feelings = [
  { id: 'easy', label: 'Easy', reply: 'Lovely. Saved with this workout.', mouth: 'M8.5 14c1.5 2.2 5.5 2.2 7 0' },
  { id: 'right', label: 'Just right', reply: 'That’s the sweet spot. Saved.', mouth: 'M7.5 13.3c1.2 4.6 7.8 4.6 9 0Z' },
  { id: 'hard', label: 'Hard', reply: 'Hard work, well done. Saved.', mouth: 'M8.8 15h6.4' },
  { id: 'rough', label: 'Rough day', reply: 'Thanks for telling us. Showing up still counts.', mouth: 'M8.5 16.4c1.5-2.2 5.5-2.2 7 0' },
] as const;

function Face({ mouth, on }: { mouth: string; on: boolean }) {
  const ink = on ? color.ink : color.action;
  return <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" accessible={false}>
    <Circle cx={12} cy={12} r={11} fill={on ? color.done : color.tint} />
    <Circle cx={8.7} cy={9.6} r={1.3} fill={ink} /><Circle cx={15.3} cy={9.6} r={1.3} fill={ink} />
    <Path d={mouth} stroke={ink} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill={mouth.endsWith('Z') ? ink : 'none'} />
  </Svg>;
}

/** One tap says how it felt. A second choice simply replaces the first. */
export function CelebrateFeel({ session }: { session: string }) {
  const { feel, setFeel } = useExtras();
  const { large } = useLayout();
  const chosen = feelings.find(item => item.id === feel[session]);
  return <View style={r.feel}>
    <T kind="sub" accessibilityRole="header">How did that feel?</T>
    <View style={[r.faces, large && s.wrap]}>
      {feelings.map(item => {
        const on = item === chosen;
        return <Squeeze key={item.id} accessibilityRole="button" accessibilityLabel={item.label} {...chosenState(on)}
          onPress={() => setFeel(session, item.id)} style={[r.face, large && r.faceWide]}>
          <Pop mark={on}><Face mouth={item.mouth} on={on} /></Pop>
          <T kind="small" style={s.centered}>{item.label}</T>
        </Squeeze>;
      })}
    </View>
    {chosen && <Arrive key={chosen.id} from="below"><T kind="detail" accessibilityLiveRegion="polite" style={s.centered}>{chosen.reply}</T></Arrive>}
  </View>;
}
