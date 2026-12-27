import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Movement } from '../athlete/contract';
import type { Journey, Training } from '../model';
import { cueSwap, swapSlot, useCueSwap } from '../shared/cueSwapState';
import { CueSwap } from '../shared/CueSwap';
import { useDemo } from '../shared/demo';
import { Icon } from './Icon';
import { floorOf, noteAcross, PlayKey, Standing, TurnNote, useShort, useTurnNote } from './Movement';
import { Squeeze } from './motion';
import { color, s } from './tokens';
import { setsOf } from './Track';
import { Action, T, useLayout } from './ui';
import { corner, sizes, w, words } from './workout.tokens';

/** The cues this movement has, and how the leading one is said aloud. */
function cuesOf(j: Journey, { move, cue }: Training) {
  const options = move.cues.includes(cue) ? move.cues : [cue];
  const place = options.length > 1 ? ` · ${options.indexOf(cue) + 1} of ${options.length}` : '';
  return { options, spoken: (j.data.primary[move.id] ? 'Your cue' : 'Cue') + place + '. ' + cue };
}

/** The cue to keep in mind, as large as the space allows, with the others close by. A tap makes another one lead. */
function Cues({ j, run, guard }: { j: Journey; run: Training; guard(act: () => void): void }) {
  const { move, cue } = run;
  const short = useShort();
  const { large } = useLayout();
  const { options, spoken } = cuesOf(j, run);
  // The ones that follow the leading cue, going round, so tapping on reaches every cue even when only one fits.
  const place = options.indexOf(cue), others = [...options.slice(place + 1), ...options.slice(0, place)];
  const near = others.slice(0, short && large ? corner.othersLeast : corner.others);
  // Already far above reading size, so larger text gives its room to the smaller cues instead.
  const face = short ? (large ? words.leadLeast : words.leadShort) : near.length < corner.others && !large ? words.leadAlone : words.lead;
  const beside = short ? corner.short : corner.full;
  return <View style={[w.cues, short && w.cuesShort, large && w.cuesLarge, large && short && w.cuesLeast]}>
    <View style={[w.leadBox, { minHeight: beside.height, [cueSwap.corner === 'right' ? 'paddingRight' : 'paddingLeft']: beside.width + corner.gap }]}>
      <T testID="cue" accessible kind="page" maxFontSizeMultiplier={large ? corner.grow : undefined} accessibilityLiveRegion="polite"
        accessibilityLabel={spoken}
        style={face}>{cue}</T>
    </View>
    {near.length > 0 && <View>
      {near.map(option => <Squeeze key={option} accessibilityRole="button" accessibilityLabel={option} accessibilityHint="Makes this your main cue."
        accessibilityState={{ disabled: j.data.busy }} aria-disabled={j.data.busy} onPress={() => { if (!j.data.busy) guard(() => j.data.pin(move.id, option)); }}
        style={[w.follow, large && w.followLarge]}>
        <View style={w.followMark} />
        <T kind="label" style={[s.fill, !short && !large && words.follow]}>{option}</T>
      </Squeeze>)}
      {others.length > corner.others && <Action kind="link" label={`All ${options.length} cues`} style={s.start} onPress={() => j.go('cues', { guide: move })} />}
    </View>}
  </View>;
}

/**
 * One exercise during a workout: the figure shows the movement, then steps aside for the cues.
 * When and how it does is decided in `shared/cueSwapState`; this is how it looks in Tempo.
 */
export function CueStage({ j, run, movement, after, held }: {
  j: Journey; run: Training; movement: Movement; /** Milliseconds to wait before building the figure. */ after?: number;
  /** Something covers the workout, so the figure waits. */ held: boolean;
}) {
  const { move, cue, editing } = run;
  const quiet = useReduceMotion(), short = useShort();
  const { large } = useLayout();
  const done = setsOf(run.session, move).length;
  const swap = useCueSwap({ slot: swapSlot(run.session.id, move.key, editing?.id ?? run.number), later: done > 0, quiet, held });
  const small = swap.view === 'cues';
  const demo = useDemo(quiet);
  const [note, turnedOnce] = useTurnNote();
  const [enter] = useState(!small);
  // Bringing the figure back is a wish to see it move, even if it was held still before.
  useEffect(() => { if (!small && swap.by === 'person' && demo.held && !quiet) demo.toggle(); }, [small]);
  const studied = () => { turnedOnce(); swap.send('studied'); };
  const top = short ? corner.topShort : large ? corner.topLarge : corner.top;
  const { options, spoken } = cuesOf(j, run);
  const showCues = options.length > 1 ? 'Show cues' : 'Show cue';
  return <CueSwap swap={swap} style={[w.swap, short && w.swapShort, large && (short ? w.swapLeast : w.swapLarge)]}
    size={{ corner: short ? corner.short : corner.full, top, bleed: corner.bleed }}
    focus={stage => { const { x, rx } = floorOf(movement, stage.width, stage.height - sizes.floor.below); return { x, width: rx * 2 * corner.air }; }}
    label={{ figure: move.name + ', exercise view', cues: move.name + ', cues view', hint: spoken, showCues,
      showFigure: `Show ${move.name} larger`, changed: 'Showing your cues.' }}
    figure={<Standing movement={movement} name={move.name} demo={demo} loops={done} after={after} onTurn={studied} style={s.fill} enter={enter}
      playing={demo.playing && !held && !(small && !cueSwap.cornerSpeed)} speed={small ? cueSwap.cornerSpeed || 1 : 1}
      onLap={() => swap.send('played')} onFail={() => swap.send('failed')} />}
    controls={<>
      <PlayKey demo={demo} onStep={() => swap.send('studied')} />
      {note && !short && !large && <TurnNote style={noteAcross(movement)} />}
    </>}
    hint={<View style={[w.glimpse, large && w.glimpseLarge]}>
      <Icon name="cue" size={short ? 18 : 20} tint={color.action} />
      <T kind={short ? 'small' : 'label'} numberOfLines={2} style={[s.fill, s.accent]}>{cue}</T>
    </View>}
    cues={<Cues j={j} run={run} guard={swap.settled} />}
    corner={{
      key: <View style={[w.key, w.keyWide, w.showCues]}><T kind="small" style={s.accent}>{showCues}</T></View>,
      place: <View style={w.standing} />,
      mark: <View style={w.larger}><Icon name="larger" size={16} tint={color.action} /></View>,
    }} />;
}
