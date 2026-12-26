// Anything to go gently with. Optional, says why it is asked, and never diagnoses. Naming an area leads to the
// "new, severe or getting worse" check; if it is, or might be, the plan rests the moves that load it.
import { StyleSheet, View } from 'react-native';
import { Cushions } from '../art/Cushions';
import { Say, useLook } from '../look';
import { AREAS, areasPhrase, toggle } from '../model';
import { Ask, BigButton, Tile, type Explain } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { URGENT } from '../urgent';
import { Chip, Heading, So } from './bits';
import { page as P } from './screentokens';

const WHY: Explain = {
  title: 'Why we ask',
  body: [
    'So the first plan suits you. We choose gentler versions of moves that use a sore spot.',
    'It’s your choice to answer, and you can change it later. This isn’t a diagnosis, and this app can’t assess symptoms.',
  ],
};
const CHECKS = [
  { id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' },
] as const;

export function CareStep({ a, set, ask, open }: StepProps) {
  const look = useLook();
  const { c } = look;
  const phrase = areasPhrase(a.areas);

  if (open === 'care-check') {
    return (
      <View>
        <Heading title="Is any of it new, severe or getting worse?" lead={`${phrase ? `About your ${phrase}. ` : ''}If it is, we’ll suggest getting it checked first.`} />
        <View accessibilityRole="radiogroup" style={s.list}>
          {CHECKS.map((check) => <Tile key={check.id} across title={check.title} on={a.worsening === check.id} onPress={() => set({ worsening: check.id })} testID={`ets-check-${check.id}`} />)}
        </View>
        <View style={s.under}><Cushions labels={a.areas} width={look.width * 0.62} height={P.careHero} /></View>
      </View>
    );
  }
  if (open === 'care-pause') {
    return (
      <View>
        <Heading title="Let’s get that checked first." />
        <View style={[s.notice, { backgroundColor: c.care, borderColor: c.edge, borderWidth: c.edgeWidth }]}>
          <Say role="strong" color={c.onCare}>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`}</Say>
        </View>
        <View style={s.gap} />
        <So text="Your plan now leaves those moves out. Everything else is ready." />
        <Say style={s.para}>Once you’ve been seen, change your answer and they come back.</Say>
        <BigButton quiet glyph={null} label="When to get urgent care" onPress={() => ask(URGENT)} testID="ets-urgent-open" />
        <View style={s.under}><Cushions labels={a.areas} width={look.width * 0.62} height={P.careHero} /></View>
      </View>
    );
  }
  return (
    <View>
      <View style={s.hero}>
        <Cushions labels={a.areas} width={look.width * 0.62} height={look.small ? P.careHero * 0.6 : P.careHero} />
      </View>
      <Heading title="Anything sore?" lead="Old injuries, sore spots or surgeries. We’ll go gently there." />
      <View style={s.chips}>
        <Chip label="Nothing right now" on={a.careNone} testID="ets-area-none" onPress={() => set({ careNone: !a.careNone, areas: [], worsening: null })} />
        {AREAS.map((area) => (
          <Chip key={area.key} label={area.label} on={a.areas.includes(area.key)} testID={`ets-area-${area.key}`}
            onPress={() => set({ areas: toggle(a.areas, area.key), careNone: false, worsening: null })} />
        ))}
      </View>
      <View style={s.why}><Ask label="Why do you ask?" onPress={() => ask(WHY)} testID="ets-ask-care" /></View>
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: M.gap - 4 },
  hero: { alignItems: 'flex-start' },
  under: { alignItems: 'center', paddingTop: M.wide },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: P.chipGap },
  why: { paddingTop: M.tight },
  notice: { borderRadius: P.noticeRadius, padding: M.gutter },
  gap: { height: M.tight },
  para: { paddingBottom: M.gap },
});
