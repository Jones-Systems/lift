import React, { useState } from 'react';
import { View } from 'react-native';
import { elapsed } from '../dates';
import type { Journey, Training } from '../model';
import { count } from '../progress/records';
import { displayNumber } from '../wheel/model';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Squeeze } from './motion';
import { Sheet } from './Sheet';
import { useStage } from './stage';
import { color, s } from './tokens';
import { Action, pending, T, useLayout } from './ui';
import { w } from './workout.tokens';

/** One plate-sized step down, or half of a very light weight. */
export function lighter(load: number, unit: 'lb' | 'kg') {
  const step = unit === 'kg' ? 2.5 : 5;
  if (load <= step) return Math.floor(load / 2);
  return Math.ceil(load / step) * step - step;
}

function Choice({ icon, label, detail, tint, onPress, index, open, reason }: {
  icon: SymbolName; label: string; detail?: string; tint: string; onPress(): void; index: number; open?: boolean; reason?: string;
}) {
  return <Arrive index={index}>
    <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason ?? detail}
      accessibilityState={{ disabled: !!reason, ...(open === undefined ? {} : { expanded: open }) }}
      onPress={() => { if (!reason) onPress(); }} style={[w.choice, { backgroundColor: tint }]}>
      <View style={w.choiceMark}><View style={w.upright}><Icon name={icon} size={22} /></View></View>
      <View style={s.fill}><T kind="label">{label}</T>{!!detail && <T kind="detail" style={s.muted}>{detail}</T>}</View>
      <Icon name={open === undefined ? 'next' : open ? 'up' : 'down'} size={18} tint={color.muted} />
    </Squeeze>
  </Arrive>;
}

/** A warm stop: the workout is safe, and help is one tap away. */
export function PauseSheet({ j, run, open, onClose, load, lighten }: {
  j: Journey; run: Training; open: boolean; onClose(): void;
  /** The weight planned for the current set, in display units, or null when nothing is held. */
  load: number | null; lighten(value: number): void;
}) {
  const stage = useStage();
  const { large } = useLayout();
  const [stuck, setStuck] = useState(false);
  const { unit } = j.data.prefs;
  const reason = pending(j.data);
  const { sets } = run.session, minutes = Math.floor(elapsed(run.session) / 60);
  const leave = (then: () => void) => () => { setStuck(false); onClose(); then(); };
  const less = load === null ? 0 : lighter(load, unit);
  const working = run.needsSet && !run.editing;
  return <Sheet open={open} onClose={leave(() => {})} name="pause" title="Take your time."
    footer={<Action label="Keep going" icon="play" onPress={leave(() => {})} />}>
    <View style={w.saved}>
      <Icon name="check" size={20} />
      <T style={s.fill}>{sets.length ? `Your workout is saved: ${count(sets.length, 'set')}${minutes ? ' in ' + count(minutes, 'minute') : ''} so far.`
        : 'Your workout is saved and will wait for you.'}</T>
    </View>
    <View style={w.choices}>
      <Choice index={0} icon="heart" tint={color.peachSoft} label="I’m not feeling well" detail="Stop, sit down, and we’ll sort it out together."
        onPress={leave(() => stage.coach('unwell'))} />
      <Choice index={1} icon="swap" tint={color.tint} label="This isn’t working for me" open={stuck} detail="Make this one easier, or leave it out."
        onPress={() => setStuck(value => !value)} />
      {stuck && <View style={w.help}>
        {working && load !== null && load > 0 && <Action kind="chip" style={w.helpKey} label={`Use ${displayNumber(less)} ${unit} for this set`} reason={reason}
          onPress={leave(() => lighten(less))} />}
        {working && <Action kind="chip" style={w.helpKey} label={'Skip ' + run.move.name} reason={reason} onPress={leave(run.skipMove)} />}
        <Action kind="chip" style={w.helpKey} label="Ask the coach" onPress={leave(() => stage.coach('not-working'))} />
      </View>}
    </View>
    <View style={[w.leaveRow, large ? s.stack : s.pair]}>
      <Action kind="link" label="Finish early" style={!large && s.expand} onPress={leave(() => j.go('finish'))} />
      <Action kind="link" label="Save and come back later" style={!large && w.wider} onPress={leave(j.leave)} reason={reason} />
    </View>
  </Sheet>;
}
