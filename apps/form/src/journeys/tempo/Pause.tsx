import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { elapsed } from '../dates';
import type { Journey, Training } from '../model';
import type { Move } from '../port';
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

/** About a quarter fewer, and always at least one fewer when there is one to give up. */
export const fewer = (reps: number) => Math.max(1, Math.min(reps - 1, Math.round(reps * 0.75)));

/** Exercises in the library that ask for the same thing more gently. */
const gentler: Record<string, string> = {
  'push-up': 'wall-push-up', 'split-squat': 'bodyweight-squat', 'goblet-squat': 'bodyweight-squat',
};

function Choice({ icon, label, detail, tint, onPress, index, open, reason }: {
  icon: SymbolName; label: string; detail?: string; tint: string; onPress(): void; index: number; open?: boolean; reason?: string;
}) {
  return <Arrive index={index}>
    <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason ?? detail}
      accessibilityState={{ disabled: !!reason, ...(open === undefined ? {} : { expanded: open }) }} aria-disabled={!!reason} aria-expanded={open}
      onPress={() => { if (!reason) onPress(); }} style={[w.choice, { backgroundColor: tint }]}>
      <View style={w.choiceMark}><View style={w.upright}><Icon name={icon} size={22} /></View></View>
      <View style={s.fill}><T kind="label">{label}</T>{!!detail && <T kind="detail" style={s.muted}>{detail}</T>}</View>
      <Icon name={open === undefined ? 'next' : open ? 'up' : 'down'} size={18} tint={color.muted} />
    </Squeeze>
  </Arrive>;
}

/** A warm stop: the workout is safe, and help is one tap away. */
export function PauseSheet({ j, run, move, open, onClose, load, reps, ease, skip }: {
  j: Journey; run: Training; /** The exercise being worked on, or up next. */ move: Move; open: boolean; onClose(): void;
  /** What the coming set asks for: its weight in display units, or null when nothing is held, and its reps. */
  load: number | null; reps: number | null;
  ease(change: { load?: number; reps?: number }): void; skip?(): void;
}) {
  const stage = useStage();
  const { large } = useLayout();
  const [stuck, setStuck] = useState(false);
  const help = useRef<View>(null);
  useEffect(() => {
    if (!stuck || Platform.OS !== 'web') return;
    // The options open below the fold on small phones, so bring them up.
    const show = setTimeout(() => (help.current as unknown as Element | null)?.scrollIntoView?.({ block: 'nearest', behavior: j.quiet ? 'auto' : 'smooth' }));
    return () => clearTimeout(show);
  }, [j.quiet, stuck]);
  const { unit } = j.data.prefs;
  const reason = pending(j.data);
  const { sets } = run.session, minutes = Math.floor(elapsed(run.session) / 60);
  const leave = (then: () => void) => () => { setStuck(false); onClose(); then(); };
  const less = load === null ? 0 : lighter(load, unit);
  const working = run.needsSet && !run.editing;
  const held = load !== null && load > 0;
  const softer = j.data.catalog.find(guide => guide.id === gentler[move.id]);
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
      {stuck && <View ref={help} style={w.help}>
        {working && held && <Action kind="chip" style={w.helpKey} label={`Use ${displayNumber(less)} ${unit} for this set`} reason={reason}
          onPress={leave(() => ease({ load: less }))} />}
        {working && !held && reps !== null && reps > 1 && <Action kind="chip" style={w.helpKey} label={`Do ${count(fewer(reps), 'rep')} this time`} reason={reason}
          onPress={leave(() => ease({ reps: fewer(reps) }))} />}
        {working && softer && <Action kind="chip" style={w.helpKey} label={`See ${softer.name}, a gentler version`} onPress={leave(() => j.go('guide', { guide: softer }))} />}
        {working && skip && <Action kind="chip" style={w.helpKey} label={'Skip ' + move.name} reason={reason} onPress={leave(skip)} />}
        <Action kind="chip" style={w.helpKey} label="Ask the coach" onPress={leave(() => stage.coach('not-working'))} />
      </View>}
    </View>
    <View style={[w.leaveRow, large ? s.stack : s.pair]}>
      <Action kind="link" label="End workout" hint="Look over your sets, then save the workout." style={!large && s.expand} onPress={leave(() => j.go('finish'))} />
      <Action kind="link" label="Save and come back later" style={!large && w.wider} onPress={leave(j.leave)} reason={reason} />
    </View>
  </Sheet>;
}
