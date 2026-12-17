import React, { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import type { Journey } from '../model';
import { clockText } from '../dates';
import { Icon } from './Icon';
import { s } from './tokens';
import { Copy, Link, useColors } from './ui';

/** A local reminder. It never logs sets, replaces a prescription or ends a workout. */
export function BlockReminder({ j }: { j: Journey }) {
  const { block } = j;
  if (!block) return null;
  return <Reminder key={block.endsAt} endsAt={block.endsAt} dismiss={block.dismiss}
    review={() => j.go('finish')} canReview={!j.data.locked && !j.run?.editing} />;
}

type Props = { endsAt: number; dismiss(): void; review(): void; canReview: boolean };
function Reminder({ endsAt, dismiss, review, canReview }: Props) {
  const p = useColors();
  const remaining = () => Math.max(0, Math.min(300, Math.ceil((endsAt - Date.now()) / 1000)));
  const [left, set] = useState(remaining);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function tick() {
      clearTimeout(timer);
      const value = remaining();
      set(value);
      if (value) timer = setTimeout(tick, Math.min(1000, Math.max(50, endsAt - Date.now() - (value - 1) * 1000)));
    }
    tick();
    const watch = AppState.addEventListener('change', state => {
      if (state === 'active') tick(); else clearTimeout(timer);
    });
    return () => { clearTimeout(timer); watch.remove(); };
  }, [endsAt]);
  return <View style={[s.pair, s.wrap]}>
    <View style={s.row}>
      <Icon name="clock" color={p.action} />
      {left > 0 ? <Copy color={p.action} variant="label" style={s.tabular}>{clockText(left)} left in this block</Copy>
        : <Copy color={p.action} variant="label" live>Five minutes in. How do you feel?</Copy>}
    </View>
    {left === 0 && canReview && <Link label="Review workout" onPress={review} />}
    <Link label={left > 0 ? 'Hide timer' : 'Keep going'} onPress={dismiss} />
  </View>;
}
