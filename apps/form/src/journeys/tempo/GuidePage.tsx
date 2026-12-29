import React, { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import type { Guide } from '../port';
import { useCuePlayer } from '../shared/speech';
import { Credit } from './Credit';
import { hasFigure } from './Figure';
import { Icon } from './Icon';
import { FigureStage, Steps, useShort, main } from './Movement';
import { Arrive, Pop, Squeeze } from './motion';
import { color, s } from './tokens';
import { Action, CircleButton, Page, T, useLayout } from './ui';
import { w } from './workout.tokens';

/** Someone on the floor fills the width, not the height, so these take less of the page. */
const low: (string | undefined)[] = ['forearm-plank', 'glute-bridge', 'dead-bug', 'push-up', 'floor-press'];

/** One cue leads. It greets every set of this exercise, so choosing it takes a single tap. */
function Cues({ j, guide }: { j: Journey; guide: Guide }) {
  const { data } = j;
  const first = data.primary[guide.id] ?? guide.cues[0];
  const [chosen, choose] = useState('');
  const { play, stop, speaking } = useCuePlayer(data.prefs.rate, j.notify);
  if (!guide.cues.length) return null;
  const spoken = [first, ...guide.cues.filter(cue => cue !== first), ...guide.constraints];
  return <View style={w.part}>
    <T kind="sub" accessibilityRole="header">Which cue helps you most?</T>
    <T style={s.muted}>It shows first during your sets.</T>
    <View style={w.cueChoices} accessibilityRole="radiogroup" accessibilityLabel="Which cue helps you most?">
      {guide.cues.map((cue, i) => {
        const on = cue === first;
        return <Arrive key={cue} index={i}><Squeeze accessibilityRole="radio" accessibilityLabel={cue} accessibilityState={{ checked: on, disabled: data.busy }}
          aria-checked={on} aria-disabled={data.busy} style={[w.cueChoice, on && w.cueChosen]}
          onPress={() => { if (on || data.busy) return; choose(cue); data.pin(guide.id, cue); }}>
          <Pop mark={on}><View style={[w.cueDot, on && w.cueDotOn]}>{on && <Icon name="check" size={18} tint={color.surface} />}</View></Pop>
          <T kind="label" style={s.fill}>{cue}</T>
        </Squeeze></Arrive>;
      })}
    </View>
    {!!chosen && chosen === first && <T kind="small" style={s.accent} accessibilityLiveRegion="polite">Saved. You’ll see this one first.</T>}
    <View style={s.inline}>
      <Action kind="chip" icon={speaking ? 'pause' : 'play'} label={speaking ? 'Stop playback' : 'Play cues'} hint="Reads the cues aloud with your device’s voice."
        onPress={() => { if (speaking) stop(); else play(spoken); }} />
      {data.account && <Action kind="link" label="Manage saved cues" onPress={() => data.account?.cues(guide.id)} />}
    </View>
  </View>;
}

function Safety({ guide }: { guide: Guide }) {
  if (!guide.constraints.length) return null;
  return <View style={w.safety}>{guide.constraints.map(text => <T key={text}>{text}</T>)}</View>;
}

function GuideView({ j, guide }: { j: Journey; guide: Guide }) {
  const short = useShort();
  const { large } = useLayout();
  const cueFirst = j.route.page === 'cues';
  const working = !!j.run?.session.routine.moves.some(move => move.id === guide.id);
  const facts = [guide.focus, guide.equipment || guide.loadLabel, /per side/i.test(guide.loadLabel) ? 'Reps per side' : ''].filter(Boolean);
  const cues = <Cues j={j} guide={guide} />;
  const figure = !!guide.movement && <FigureStage j={j} move={guide}
    style={[w.guideArt, short && w.guideArtShort, low.includes(guide.movement) && w.guideArtLow, (cueFirst || short && large) && w.guideArtSmall]} />;
  return <Page id="tempo-guide" footer={working && <Action label="Back to workout" testID="primary" onPress={() => j.go('workout')} />}>
    <View style={s.header}><CircleButton icon="back" label="Back" onPress={j.back} /></View>
    <Arrive>
      <T kind={short ? 'title' : 'page'} testID="heading" accessibilityRole="header" {...main}>{guide.name}</T>
      <T style={s.muted}>{facts.join(' · ')}</T>
    </Arrive>
    {figure}
    {cueFirst ? <>{cues}<Safety guide={guide} /></> : <>
      <Safety guide={guide} />
      {!!guide.steps.length && <View style={w.part}>
        <T kind="sub" accessibilityRole="header">How to do it</T>
        <Steps steps={guide.steps} />
      </View>}
      {cues}
    </>}
    {!working && <Action kind="link" style={s.top16} label="See all exercises" onPress={() => j.go('library')} />}
    {hasFigure(guide.movement) && <Credit />}
  </Page>;
}

/** One exercise, explained: the figure to turn, the steps and the cues. Anything without its own guide keeps the shared page. */
export function GuidePage({ j, children }: { j: Journey; children: ReactNode }) {
  const asked = j.route.guide ?? j.run?.move;
  const guide = asked && (j.data.catalog.find(item => item.id === asked.id) ?? asked);
  if (!guide || !guide.movement && !guide.steps.length && !guide.cues.length) return children;
  return <GuideView key={guide.id + j.route.page} j={j} guide={guide} />;
}
