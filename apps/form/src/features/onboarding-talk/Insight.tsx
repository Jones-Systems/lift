// What an answer changes, drawn from the same plan the app will build, right under the question. Every picture here is the
// thing being asked about, and it changes with the answer. Health facts name their source; nothing promises a result.
import { Fragment } from 'react';
import { Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../shared/icons';
import { CDC_ARTHRITIS, CDC_BENEFITS, type Source } from './copy';
import { CARE_AREAS, LIMITS, ORDER, PLACES, firstPlan, limitWords, list, notYet, type Answers, type Limit, type Pattern } from './model';
import { T, Tile, useTalk } from './parts';
import { CARE_CHANGE } from './replies';
import { forPlace, gearPlace, type StepId, type Told } from './told';
import { Pic } from '../../whole/person';
import { talkLayout as L, talkSpace as sp, topicColor } from './tokens';

/** The picture beside each one. */
const SHOWS: Readonly<Record<Pattern, string>> = { sit: 'sit-to-stand', hinge: 'hip-hinge', push: 'wall-push-up', pull: 'supported-row', calf: 'calf-raise', carry: 'suitcase-carry' };
/** What each movement is like in ordinary life. */
const LIKE: Readonly<Record<Pattern, readonly [string, string]>> = {
  sit: ['Squats', 'getting up from a chair'], hinge: ['Hip hinges', 'picking things up'], push: ['Presses', 'pushing a heavy door'], pull: ['Rows', 'pulling and lifting bags'],
  calf: ['Calf raises', 'stairs and steady steps'], carry: ['Carries', 'walking with the shopping'],
};
/** What happens to movements that ask for something hard, before anyone's equipment is known. True of every plan we build. */
export const INSTEAD: Readonly<Record<Limit, readonly [string, string]>> = {
  floor: ['Floor exercises', 'Pushing at a wall'], kneel: ['Kneeling exercises', 'Standing ones'], lie: ['Exercises lying down', 'Standing ones'], overhead: ['Lifting overhead', 'Pushing at chest height'],
  bend: ['Bending to lift', 'Side leg lifts, standing tall'], grip: ['Holding weights', 'Moves that don’t need a grip'], stand: ['Long spells on your feet', 'A shorter plan, starting from a chair'],
  balance: ['Standing on one leg', 'Both hands on a chair'], doctor: ['Weights', 'Bodyweight, until you’ve shown them your plan'],
};

export function Fact({ text, source }: { text: string; source: Source }) {
  const { c } = useTalk();
  return <T role="small" color={c.soft}>{text} <T role="small" color={c.action} style={s.link} accessibilityRole="link" onPress={() => void Linking.openURL(source.url)}>{`${source.publisher}: ${source.title}`}</T></T>;
}
/** Too little room, or too large a text, for words side by side. */
function useStacked() { const { large, look } = useTalk(), { width } = useWindowDimensions(); return large || (look === 'clear' && width < 360); }
/** A session, or one movement in it, as blocks in the order they happen. Wider means longer. */
function Blocks({ parts, label }: { parts: readonly { text: string; /** With room for only one in a row. */ long?: string; wide: number; tone: string }[]; label: string }) {
  const large = useStacked();
  return (
    <View style={[s.blocks, large && s.stacked]} accessible accessibilityLabel={label}>
      {parts.map((p, i) => <View key={i} style={[s.block, large ? null : { flexGrow: p.wide, flexBasis: 0 }, { backgroundColor: p.tone }]}><T role="small" center>{large ? p.long ?? p.text : p.text}</T></View>)}
    </View>
  );
}
function Swap({ from, to }: { from: string; to: string }) {
  const { c, large } = useTalk();
  return (
    <View style={[s.swap, large && s.stacked]} accessible accessibilityLabel={`Instead of ${from.toLowerCase()}: ${to.toLowerCase()}`}>
      <T role="small" color={c.soft} style={[s.half, large && s.whole, s.struck]}>{from}</T>
      {large ? null : <Icon name="arrow-right" size={sp.lg + 2} color={c.soft} />}
      <T role="smallStrong" style={[s.half, large && s.whole]}>{to}</T>
    </View>
  );
}

/** What changed in this plan because of a hard movement: what would have been there, and what is there instead. */
export function limitSwaps(a: Answers): { from: string; to: string }[] {
  if (!a.limits) return [];
  const without = firstPlan({ ...a, limits: undefined }).moves, now = firstPlan(a).moves;
  return without.flatMap((m) => { const to = now.find((x) => x.pattern === m.pattern); return to && to.clip !== m.clip ? [{ from: m.name, to: to.name }] : []; });
}

export function Insight({ step, t }: { step: StepId; t: Told }) {
  const { c } = useTalk();
  const stacked = useStacked();
  const place = gearPlace(step), a = forPlace(t, place ?? undefined);
  switch (step) {
    case 'goal': case 'first': {
      const goal = t.goals[0];
      if (!goal) return null;
      return (
        <Tile title="These usually come first" testID="talk-insight">
          {ORDER[goal].slice(0, 3).map((p, i) => <View key={p} style={s.row}><Pic id={SHOWS[p]} box={L.picSmall} playing={false} plain /><T style={s.fill}><T role="strong">{LIKE[p][0]}</T>, {LIKE[p][1]}</T></View>)}
          {step === 'goal' && t.goals.includes('sore') ? <Fact text="Activity can ease joint pain for people with arthritis." source={CDC_ARTHRITIS} />
            : step === 'goal' && t.goals.includes('steady') ? <Fact text="For older adults, a mix of activities lowers the risk of falls." source={CDC_BENEFITS} /> : null}
        </Tile>
      );
    }
    case 'experience': {
      if (!t.experience) return null;
      const sets = t.experience === 'regular' ? 3 : 2;
      return (
        <Tile title="How each movement goes at first" testID="talk-insight">
          <Blocks label={`${sets} sets with a rest between`} parts={Array.from({ length: sets * 2 - 1 }, (_, i) => (i % 2 ? { text: 'Rest', wide: 2, tone: c.paper } : { text: `Set ${i / 2 + 1}`, wide: 3, tone: topicColor.experience }))} />
          <T role="small">{t.experience === 'new' ? 'We start squats and hinges without weight, with a longer warm-up.' : t.experience === 'returning' ? 'Two sets each, so you can find your way back in.' : 'Three sets when you have half an hour or more.'} You won’t have to guess your weights: your first workouts find them.</T>
        </Tile>
      );
    }
    case 'care': {
      if (t.care.state !== 'some') return null;
      return (
        <Tile title="What changes in your plan" testID="talk-insight">
          {t.care.areas.map((id) => <View key={id} style={s.row}><Icon name="check" size={sp.xl} color={c.action} /><T style={s.fill}><T role="strong">{CARE_AREAS.find((o) => o.id === id)?.say}: </T>{lower(CARE_CHANGE[id])}</T></View>)}
          {t.care.condition ? <View style={s.row}><Icon name="check" size={sp.xl} color={c.action} /><T style={s.fill}>Your first plan uses no weights, and waits for your doctor or nurse.</T></View> : null}
        </Tile>
      );
    }
    case 'limits': case 'how': {
      const ids = LIMITS.map((o) => o.id).filter((id) => id in t.limits.how);
      if (t.limits.state !== 'some' || !ids.length) return null;
      return <Tile title="Instead, you’ll get" testID="talk-insight">{ids.map((id) => <Swap key={id} from={INSTEAD[id][0]} to={INSTEAD[id][1]} />)}</Tile>;
    }
    case 'age': {
      if (!t.age || t.age === 'private') return null;
      const plan = firstPlan(a);
      return (
        <Tile title="What your age sets" testID="talk-insight">
          <Blocks label={`A ${plan.warmup}-minute warm-up, then ${plan.restSeconds} seconds of rest between sets`} parts={[{ text: `${plan.warmup} min warm-up`, wide: plan.warmup, tone: topicColor.age }, { text: 'Set', wide: 2, tone: c.paper }, { text: `${plan.restSeconds} sec rest`, wide: plan.restSeconds / 20, tone: topicColor.age }, { text: 'Set', wide: 2, tone: c.paper }]} />
        </Tile>
      );
    }
    case 'place': {
      if (t.places.length < 2) return null;
      return <Tile title="A plan for each place" testID="talk-insight"><T role="small">{`Next we’ll ask what you have ${list(PLACES.filter((o) => t.places.includes(o.id)).map((o) => o.phrase))}, and plan around it.`}</T></Tile>;
    }
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': {
      if (!place || !t.gear[place]?.length) return null;
      const moves = firstPlan({ ...a, minutes: 45 }).moves;
      if (!moves.length) return null;
      return <Tile title={`With that, ${place === 'home' ? 'at home' : place === 'gym' ? 'at the gym' : 'outdoors'} you could do`} testID="talk-insight"><View style={s.pills}>{moves.map((m) => <View key={m.pattern} style={[s.pill, { backgroundColor: m.because.includes('gear') || (place === 'gym' && m.weighted) ? topicColor.gear : c.paper }]}><T role="smallStrong">{m.name}</T></View>)}</View>{notYet(t.gear[place] ?? []) ? <T role="small">{`Your first plan doesn’t use ${notYet(t.gear[place] ?? [])} yet.`}</T> : null}</Tile>;
    }
    case 'minutes': {
      if (!t.minutes) return null;
      const plan = firstPlan(a);
      if (!plan.moves.length) return null;
      return (
        <Tile title={`Your ${t.minutes} minutes`} testID="talk-insight">
          <Blocks label={`A ${plan.warmup}-minute warm-up, then ${plan.moves.length} movements`} parts={[{ text: 'Warm-up', wide: 2, tone: c.paper }, ...plan.moves.map((m, i) => ({ text: String(i + 1), long: `${i + 1}\u00a0${m.name}`, wide: 1, tone: topicColor.minutes }))]} />
          {stacked ? null : <T role="small">{plan.moves.map((m, i) => <Fragment key={m.pattern}>{i ? ' · ' : ''}{`${i + 1}\u00a0${m.name}`}</Fragment>)}</T>}
        </Tile>
      );
    }
    default: return null;
  }
}
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export const hardWords = (a: Answers) => limitWords(Object.keys(a.limits ?? {}) as Limit[]);

const s = StyleSheet.create({
  fill: { flex: 1 },
  link: { textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp.md },
  blocks: { flexDirection: 'row', gap: sp.xs },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  block: { borderRadius: L.radius.word + sp.xs, paddingVertical: sp.sm, paddingHorizontal: sp.xs, justifyContent: 'center', minWidth: 0 },
  swap: { flexDirection: 'row', alignItems: 'center', gap: sp.sm },
  half: { flex: 1 },
  whole: { flex: 0, flexBasis: 'auto' },
  struck: { textDecorationLine: 'line-through' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.sm },
  pill: { borderRadius: L.radius.word, paddingHorizontal: sp.sm + 2, paddingVertical: sp.xs },
});
