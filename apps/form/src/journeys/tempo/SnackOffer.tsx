import React from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { k } from './snack.tokens';
import { isBare, suggestSnack } from './SnackModel';
import { todayOf } from './SnackCredits';
import { useStage } from './stage';
import { useExtras } from './store';
import { deep, s } from './tokens';
import { T, useLayout } from './ui';

/** Today's invitation to a five-minute snack. The round button starts it at once; the words open the others. */
export function SnackOffer({ j }: { j: Journey }) {
  const stage = useStage();
  const lines = useLayout().large ? 2 : 1;
  const { snacks, views } = useExtras();
  if (!j.data.sample) return null;
  const bare = typeof views.snackBare === 'boolean' ? views.snackBare : j.data.sample.setup.gear === 'bodyweight';
  const next = suggestSnack(snacks, bare);
  const done = snacks.filter(row => row.day === todayOf(j)), minutes = done.reduce((sum, row) => sum + row.minutes, 0);
  return <Arrive index={2} from="below" style={[s.deepCard, k.offer]}>
    <Squeeze accessibilityRole="button" accessibilityLabel="Other snacks" accessibilityHint={`${done.length ? `${count(minutes, 'minute')} done today. ` : ''}See every five-minute snack.`} onPress={stage.snack} style={k.offerWords}>
      <View style={k.offerHead}>
        {done.length > 0 && <Icon name="check" size={18} tint={deep.honey} />}
        <T kind="action" numberOfLines={lines} style={s.shrink}>{done.length ? `${minutes} min done today` : 'Have 5 minutes?'}</T>
        <View style={k.offerMore}><T kind="small" style={s.honey}>More</T><Icon name="next" size={14} tint={deep.honey} /></View>
      </View>
      <T kind="detail" numberOfLines={lines} style={s.soft}>{done.length ? `Another? ${next.name}` : `${next.name}, ${isBare(next) ? 'no equipment' : 'with dumbbells'}`}</T>
    </Squeeze>
    <Squeeze accessibilityRole="button" accessibilityLabel={`Start ${next.name} now`} accessibilityHint={`${next.line}. About 5 minutes.`} onPress={() => stage.play(next.id)} style={k.offerGo}>
      <Icon name="play" size={20} tint={deep.honey} />
    </Squeeze>
  </Arrive>;
}
