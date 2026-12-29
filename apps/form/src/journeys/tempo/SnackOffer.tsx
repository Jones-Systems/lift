import React from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { k } from './snack.tokens';
import { suggestSnack } from './SnackModel';
import { todayOf } from './SnackCredits';
import { useStage } from './stage';
import { useExtras } from './store';
import { deep, s } from './tokens';
import { T } from './ui';

/** Today's invitation to a five-minute snack. One tap and it is running. */
export function SnackOffer({ j }: { j: Journey }) {
  const stage = useStage();
  const { snacks, views } = useExtras();
  if (!j.data.sample) return null;
  const bare = typeof views.snackBare === 'boolean' ? views.snackBare : j.data.sample.setup.gear === 'bodyweight';
  const next = suggestSnack(snacks, bare);
  const done = snacks.filter(row => row.day === todayOf(j)), minutes = done.reduce((sum, row) => sum + row.minutes, 0);
  return <Arrive index={2} from="below" style={[s.deepCard, k.offer]}>
    <Squeeze accessibilityRole="button" accessibilityLabel={`${done.length ? 'Another 5 minutes?' : 'Have 5 minutes?'} Start ${next.name}`} accessibilityHint={`${next.line}. It starts right away.`}
      onPress={() => stage.play(next.id)} style={k.offerMain}>
      <View style={k.offerText}>
        {done.length ? <View style={s.inline}><Icon name="check" size={18} tint={deep.honey} /><T kind="action" style={s.shrink}>{count(minutes, 'snack minute')} done today</T></View>
          : <T kind="action">Have 5 minutes?</T>}
        <T kind="detail" style={s.soft}>{done.length ? `Another? ${next.name}: ` : `${next.name}: `}{next.line.toLowerCase()}</T>
      </View>
      <View style={k.offerGo}><Icon name="play" size={20} tint={deep.honey} /></View>
    </Squeeze>
    <Squeeze accessibilityRole="button" accessibilityLabel="Other snacks" onPress={stage.snack} style={k.offerMore}>
      <T kind="label" style={s.honey}>Other snacks</T><Icon name="next" size={16} tint={deep.honey} />
    </Squeeze>
  </Arrive>;
}
