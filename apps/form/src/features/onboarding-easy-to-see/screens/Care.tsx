// Anything to go gently with. Optional, says why it is asked, and never diagnoses. Naming an area leads to the
// "new, severe or getting worse" check; if it is, or might be, the plan rests the moves that load it.
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Cushions } from '../art/Cushions';
import { COVERS } from '../art/pillow';
import { Say, useLook } from '../look';
import { AREAS, buildPlan, SLOTS, soreWords, toggle, type InjuryArea } from '../model';
import { Ask, BigButton, type Explain } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { URGENT } from '../urgent';
import { Heading, So } from './bits';
import { CheckAnswer } from './CheckAnswer';
import { pick as P } from './choicetokens';
import { NoCushion, SoreCushion } from './SoreCushion';
import { Tucked } from './Tucked';

const WHY: Explain = {
  title: 'Why we ask',
  body: [
    'So the first plan suits you. We choose gentler versions of moves that use a sore spot.',
    'It’s your choice to answer, and you can change it later. This isn’t a diagnosis, and this app can’t assess symptoms.',
    'Your answers stay on this phone unless you save your plan to an account.',
  ],
};
const CHECKS = [
  { id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' },
] as const;

/** Every sore spot keeps its own cushion cover, wherever it turns up. */
const KEYS: readonly InjuryArea[] = AREAS.map((area) => area.key);
const coverOf = (area: InjuryArea) => COVERS[KEYS.indexOf(area) % COVERS.length];
type Box = Readonly<{ x: number; y: number; width: number; height: number }>;

export function CareStep({ a, set, ask, open }: StepProps) {
  const look = useLook();
  const { c } = look;
  const phrase = soreWords(a.areas);
  const pile = look.small ? P.pileSmall : P.pile;
  /** Where each cushion lies, so a tapped one hops onto the stack from its own place. */
  const [spots, setSpots] = useState<Readonly<Partial<Record<InjuryArea | 'grid', Box>>>>({});
  const place = (key: InjuryArea | 'grid') => (e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    setSpots((now) => (now[key] && now[key].x === x && now[key].y === y ? now : { ...now, [key]: { x, y, width, height } }));
  };
  const from = (label: string) => {
    const area = KEYS.find((key) => key === label);
    const spot = area && spots[area];
    return spot && spots.grid ? { x: spot.x + spot.width / 2, y: spots.grid.y + spot.y + spot.height / 2 } : undefined;
  };

  if (open === 'care-check') {
    return (
      <View>
        <Heading title="Is any of it new, severe or getting worse?" lead={`${phrase ? `About your ${phrase}. ` : ''}If it is, we’ll suggest getting it checked first.`} />
        {/* Where room is short the answers come first; each one already wears the picked cushion's cover. */}
        {look.small || look.roomy ? null : <Cushions labels={a.areas} all={KEYS} width={look.width * P.pileWide} height={pile} />}
        <View accessibilityRole="radiogroup" style={s.answers}>
          {CHECKS.map((check, i) => (
            <CheckAnswer key={check.id} id={check.id} title={check.title} cover={coverOf(a.areas[0] ?? KEYS[0])} on={a.worsening === check.id} indent={P.indent[(i + 1) % P.indent.length]}
              onPress={() => set({ worsening: check.id })} testID={`ets-check-${check.id}`} />
          ))}
        </View>
      </View>
    );
  }
  if (open === 'care-pause') {
    const built = buildPlan(a);
    return (
      <View>
        <Heading title="Let’s get that checked first." />
        <View style={[s.notice, { backgroundColor: c.care, borderColor: c.edge, borderWidth: c.edgeWidth }]}>
          <Say role="strong" color={c.onCare}>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`}</Say>
        </View>
        <BigButton quiet glyph={null} label="When to get urgent care" onPress={() => ask(URGENT)} testID="ets-urgent-open" />
        <View style={s.asleep}><Tucked names={built.resting.map((slot) => SLOTS[slot].plain)} covers={a.areas.map(coverOf)} /></View>
        <So text={built.moves.length ? 'Your plan now leaves those moves out. Everything else is ready.' : 'Your plan now rests every move until you’ve been seen.'} />
        <Say style={s.para}>Once you’ve been seen, change your answer and they come back.</Say>
      </View>
    );
  }
  return (
    <View>
      <View style={s.stack}><Cushions labels={a.areas} all={KEYS} from={from} width={look.width * P.pileWide} height={pile} /></View>
      <Heading title="Anything sore?" lead="Old injuries, sore spots or surgeries. We’ll go gently there." />
      <View style={s.heap} onLayout={place('grid')}>
        <NoCushion label="Nothing right now" on={a.careNone} testID="ets-area-none" onPress={() => set({ careNone: !a.careNone, areas: [], worsening: null })} />
        {AREAS.map((area, i) => (
          <SoreCushion key={area.key} index={i} label={area.label} on={a.areas.includes(area.key)} testID={`ets-area-${area.key}`} onLayout={place(area.key)}
            onPress={() => set({ areas: toggle(a.areas, area.key), careNone: false, worsening: null })} />
        ))}
      </View>
      <View style={s.why}><Ask label="Why do you ask?" onPress={() => ask(WHY)} testID="ets-ask-care" /></View>
    </View>
  );
}

const s = StyleSheet.create({
  /** Over the words, so a cushion on its way up is not cut off by them. */
  stack: { zIndex: 1, alignItems: 'flex-start' },
  answers: { paddingTop: M.gap, gap: P.rowGap },
  heap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: P.cushionGapX, rowGap: P.cushionGapY },
  why: { paddingTop: M.tight },
  notice: { borderRadius: P.notice, padding: M.gutter, marginBottom: M.gap },
  asleep: { paddingTop: M.wide },
  para: { paddingBottom: M.gap },
});
