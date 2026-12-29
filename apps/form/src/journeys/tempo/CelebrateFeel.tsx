import React from 'react';
import { View } from 'react-native';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { r } from './receipt.tokens';
import { useExtras } from './store';
import { chosenState } from './todayBand';
import { color, s } from './tokens';
import { T } from './ui';

/** How a workout felt, from lightest to heaviest. */
export const feelings = [
  { id: 'easy', label: 'Easy', reply: 'Saved. You could try a little more next time.' },
  { id: 'right', label: 'Just right', reply: 'Saved. A good level to stay at.' },
  { id: 'hard', label: 'Hard', reply: 'Saved. Take the rest you need before the next one.' },
  { id: 'rough', label: 'Not my day', reply: 'Saved. You can make the next one lighter in Plan.' },
] as const;

/** One tap says how it felt. A second choice simply replaces the first. */
export function CelebrateFeel({ session }: { session: string }) {
  const { feel, setFeel } = useExtras();
  const chosen = feelings.find(item => item.id === feel[session]);
  return <View>
    <T kind="sub" accessibilityRole="header">How did it feel?</T>
    <View style={r.feelings}>
      {feelings.map(item => {
        const on = item === chosen;
        return <Squeeze key={item.id} accessibilityRole="button" accessibilityLabel={item.label} {...chosenState(on)}
          onPress={() => setFeel(session, item.id)} style={[r.feeling, on && r.feelingOn]}>
          {on && <Icon name="check" size={18} tint={color.surface} />}
          <T kind="label" style={on && s.white}>{item.label}</T>
        </Squeeze>;
      })}
    </View>
    {chosen && <Arrive key={chosen.id} from="below" style={r.reply}><T kind="detail" accessibilityLiveRegion="polite" style={s.muted}>{chosen.reply}</T></Arrive>}
  </View>;
}
