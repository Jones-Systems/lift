import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { elapsed } from '../dates';
import type { Journey, Training } from '../model';
import type { Move } from '../port';
import { count } from '../progress/records';
import { displayNumber } from '../wheel/model';
import { OnLight } from './Ground';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Squeeze } from './motion';
import type { Ease } from './Rest';
import { Sheet } from './Sheet';
import { useStage } from './stage';
import { color, s } from './tokens';
import { needOf, setsOf, totalOf } from './Track';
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

/** What to do about an exercise that is not working today. */
export type Help = { kind: 'ease' } & Ease | { kind: 'fewer' } | { kind: 'skip' } | { kind: 'other'; move: Move };

function Choice({ icon, label, detail, care, onPress, index, open }: {
  icon: SymbolName; label: string; detail?: string; care?: boolean; onPress(): void; index: number; open?: boolean;
}) {
  return <Arrive index={index} from="below">
    <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail}
      accessibilityState={open === undefined ? undefined : { expanded: open }} aria-expanded={open} onPress={onPress} style={[w.choice, care && w.choiceCare]}>
      <Icon name={icon} size={24} tint={care ? color.alert : color.action} />
      <View style={s.fill}><T kind="label">{label}</T>{!!detail && <T kind="detail" style={s.muted}>{detail}</T>}</View>
      <Icon name={open === undefined ? 'next' : open ? 'up' : 'down'} size={18} tint={color.muted} />
    </Squeeze>
  </Arrive>;
}

/** Everything is saved, and help is one tap away. */
export function PauseSheet({ j, run, move, number, others, open, onClose, load, reps, help }: {
  j: Journey; run: Training; /** The exercise being worked on, or up next, and which of its sets. */ move: Move; number: number;
  /** Exercises that still have sets, for doing another one first. */ others: Move[]; open: boolean; onClose(): void;
  /** What the coming set asks for: its weight in display units, or null when nothing is held, and its reps. */
  load: number | null; reps: number | null; help(choice: Help): void;
}) {
  const stage = useStage();
  const { large } = useLayout();
  const [stuck, setStuck] = useState(false);
  const options = useRef<View>(null);
  useEffect(() => {
    if (!stuck || Platform.OS !== 'web') return;
    // The options open below the fold on small phones, so bring them up.
    const show = setTimeout(() => (options.current as unknown as Element | null)?.scrollIntoView?.({ block: 'nearest', behavior: j.quiet ? 'auto' : 'smooth' }));
    return () => clearTimeout(show);
  }, [j.quiet, stuck]);
  const { unit } = j.data.prefs;
  const reason = pending(j.data);
  const { sets } = run.session, minutes = Math.floor(elapsed(run.session) / 60);
  const total = totalOf(run.session), need = needOf(run.session, move);
  const leave = (then: () => void) => () => { setStuck(false); onClose(); then(); };
  const less = load === null ? 0 : lighter(load, unit);
  const working = run.needsSet && !run.editing;
  const held = load !== null && load > 0;
  const softer = j.data.catalog.find(guide => guide.id === gentler[move.id]);
  const left = need - setsOf(run.session, move).length;
  const change = (label: string, choice: Help) => <Action kind="chip" style={w.helpKey} label={label} reason={reason} onPress={leave(() => help(choice))} />;
  return <OnLight><Sheet open={open} onClose={leave(() => {})} name="pause" title="Workout paused"
    footer={<Action label="Keep going" icon="play" onPress={leave(() => {})} />}>
    <View style={w.state}>
      <T>{working ? `${move.name}, set ${number} of ${need}.` : run.editing ? `Changing a set of ${run.move.name}.` : 'Every exercise is done.'}</T>
      <T style={s.muted}>{sets.length ? `${sets.length} of ${count(total, 'set')} saved${minutes ? ', ' + count(minutes, 'minute') + ' in' : ''}.` : 'Nothing logged yet. Your place is kept.'}</T>
    </View>
    <View style={w.choices}>
      <Choice index={0} icon="heart" care label="I’m not feeling well" detail="Stop and sit down first. The coach helps from there."
        onPress={leave(() => stage.coach('unwell'))} />
      {working && <Choice index={1} icon="swap" label="This isn’t working for me" open={stuck} detail="Go lighter, do one set fewer, do another exercise first, or skip this one."
        onPress={() => setStuck(value => !value)} />}
      {working && stuck && <View ref={options} style={w.help}>
        {held && change(`Use ${displayNumber(less)} ${unit} for this set`, { kind: 'ease', load: less })}
        {!held && reps !== null && reps > 1 && change(`Do ${count(fewer(reps), 'rep')} this time`, { kind: 'ease', reps: fewer(reps) })}
        {left > 1 && change('Do one set fewer', { kind: 'fewer' })}
        {others[0] && change(`Do ${others[0].name} first`, { kind: 'other', move: others[0] })}
        {softer && <Action kind="chip" style={w.helpKey} label={`See ${softer.name}, a gentler version`} onPress={leave(() => j.go('guide', { guide: softer }))} />}
        {change('Skip ' + move.name, { kind: 'skip' })}
      </View>}
      <Choice index={2} icon="coach" label="Ask the coach" onPress={leave(() => stage.coach())} />
    </View>
    <View style={[w.leaveRow, large ? s.stack : s.pair]}>
      <Action kind="link" label="End workout" hint="Look over your sets, then save the workout." style={!large && s.expand} onPress={leave(() => j.go('finish'))} />
      <Action kind="link" label="Save and come back later" style={!large && w.wider} onPress={leave(j.leave)} reason={reason} />
    </View>
  </Sheet></OnLight>;
}
