import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { k } from './snack.tokens';
import { isBare, suggestSnack } from './SnackModel';
import { todayOf } from './SnackCredits';
import { useStage } from './stage';
import { useExtras } from './store';
import { heroShape } from './today.tokens';
import { mist, s } from './tokens';
import { T, useLayout } from './ui';

/** The snack to suggest next, and what has been done today. */
export function useSnack(j: Journey) {
  const { snacks, views } = useExtras();
  const bare = typeof views.snackBare === 'boolean' ? views.snackBare : j.data.sample?.setup.gear === 'bodyweight';
  const done = snacks.filter(row => row.day === todayOf(j));
  return { next: suggestSnack(snacks, bare), done, minutes: done.reduce((sum, row) => sum + row.minutes, 0) };
}

/** Today's invitation to a five-minute snack. The round button starts it at once; the words open the others. */
export function SnackOffer({ j }: { j: Journey }) {
  const stage = useStage();
  const { large } = useLayout();
  // A short phone keeps one line each, so the whole offer stays above the tabs.
  const short = useWindowDimensions().height < heroShape.shortScreen, tight = large && short, lines = large && !short ? 2 : 1;
  const { next, done, minutes } = useSnack(j);
  if (!j.data.sample) return null;
  const more = <View style={k.offerMore}><T kind="small" style={s.accent}>More</T><Icon name="next" size={14} tint={mist.accent} /></View>;
  return <Arrive index={2} from="below" style={[s.mistCard, k.offer, short && k.offerShort]}>
    <Squeeze accessibilityRole="button" accessibilityLabel="Other snacks" accessibilityHint={`${done.length ? `${count(minutes, 'minute')} done today. ` : ''}See every five-minute snack.`} onPress={stage.snack} style={k.offerWords}>
      <View style={k.offerHead}>
        {done.length > 0 && <Icon name="check" size={18} tint={mist.accent} />}
        <T kind="action" numberOfLines={lines} style={s.shrink}>{done.length ? `${minutes} min done today` : 'Have 5 minutes?'}</T>
        {!tight && more}
      </View>
      {tight ? more : <T kind="detail" numberOfLines={lines} style={s.soft}>{done.length ? `Another? ${next.name}` : `${next.name}, ${isBare(next) ? 'no equipment' : 'with dumbbells'}`}</T>}
    </Squeeze>
    <Squeeze accessibilityRole="button" accessibilityLabel={`Start ${next.name} now`} accessibilityHint={`${next.line}. About 5 minutes.`} onPress={() => stage.play(next.id)} style={k.offerGo}>
      <Icon name="play" size={20} tint={mist.accent} />
    </Squeeze>
  </Arrive>;
}
