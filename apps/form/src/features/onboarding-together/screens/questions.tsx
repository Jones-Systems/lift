// The questions the plan needs, each with something that visibly changes as you answer: the first movement, the
// week, what is on the shelf, gentler versions, the first weight, and the look of the app itself.
import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Thing, type ThingName } from '../art/things';
import { useLook, Txt } from '../look';
import {
  areasIntro, BAGS, buildWorkout, CARE_LIST, CHECK_NOTICE, CHECKS, DAY_KEYS, DAY_NAMES, dayShort, EXPERIENCE_LIST, FLOORS, GOAL_LIST,
  kitFor, KITS, MINUTE_LIST, PLACES, toggle, toggleDay, toggleGoal, toggleKit, weekLine,
  type GoalId, type Kit, type Place,
} from '../model';
import { geo, looks, questionGeo as G, round, sp, stroke, thread, type LookName } from '../tokens';
import { Btn, Chip, Choice, Figure, Hand, Heading, Knot, Pop, SubHeading, TiedMark } from '../ui';
import type { StepProps } from './company';

/* ---------------- what it is for ---------------- */

const GOAL_ART: Record<GoalId, ThingName> = { independent: 'stairs', 'keep-up-family': 'hands', 'less-pain': 'spark', stronger: 'tree', 'build-muscle': 'barbell' };

export function GoalStep({ a, set }: StepProps) {
  const { large, width, easy } = useLook();
  // Little room beside the words: the note goes under them instead.
  const under = large || easy || width < G.tagFits;
  const leads = (id: GoalId) => a.goals.length > 1 && a.goals[0] === id;
  return (
    <>
      <Heading title="What would you like?" info="goal" lead="Pick up to three. Your first pick leads." />
      <View style={s.list}>
        {GOAL_LIST.map((g, i) => (
          <Hand key={g.id} index={i + 1}>
            <Choice multi title={g.title} picked={a.goals.includes(g.id)} onPress={() => set({ goals: toggleGoal(a.goals, g.id) })}
              art={<Thing name={GOAL_ART[g.id]} size={G.goalArt} />} detail={under && leads(g.id) ? 'This one leads' : undefined} right={!under && leads(g.id) ? <Pop><LeadTag /></Pop> : null} testID={`together-goal-${g.id}`} />
          </Hand>
        ))}
      </View>
    </>
  );
}

function LeadTag() {
  const { c } = useLook();
  return <View style={[s.lead, { backgroundColor: c.action }]}><Txt t="label" tone="onAction">Leads</Txt></View>;
}

/* ---------------- where you are starting ---------------- */

export function ExperienceStep({ a, set }: StepProps) {
  const { c, large } = useLook();
  const first = useMemo(() => buildWorkout(a).moves[0], [a]);
  return (
    <>
      <Heading title="New to this?" info="experience" />
      <View style={s.list} accessibilityRole="radiogroup">
        {EXPERIENCE_LIST.map((e, i) => (
          <Hand key={e.value} index={i + 1}>
            <Choice title={e.title} detail={e.detail} picked={a.experience === e.value} onPress={() => set({ experience: e.value })} testID={`together-experience-${e.value}`} />
          </Hand>
        ))}
      </View>
      <Hand index={4}>
        <View style={[s.first, large && s.firstLarge]} accessibilityLiveRegion="polite">
          <View style={s.standing}>
            <View style={[s.floor, { backgroundColor: c.sunken }]} />
            <Figure figure={a.experience ? first.id : 'march'} size={G.firstArt} playing={!!a.experience} />
          </View>
          <View style={large ? undefined : s.fill}>
            <Txt t="label" tone="soft">{a.experience ? 'Your first movement' : 'Every start is a good one'}</Txt>
            <Txt t="heading">{a.experience ? first.name : 'Pick the one that fits'}</Txt>
            {a.experience ? <SetDots count={first.sets.length} text={first.sets.map((x) => x.count.replace(' times', '')).join(', then ')} /> : null}
          </View>
        </View>
      </Hand>
    </>
  );
}

function SetDots({ count, text }: { count: number; text: string }) {
  const { c } = useLook();
  return (
    <View style={s.dots}>
      <View style={s.beads}>
        <View style={[s.beadLine, { backgroundColor: thread.coral }]} />
        {Array.from({ length: count }, (_, i) => <Pop key={`${count}-${i}`} delay={i * G.dotDelay} style={s.beadGap}><View style={[s.dot, { backgroundColor: c.action }]} /></Pop>)}
      </View>
      <Txt t="small" tone="soft">{`${count} sets: ${text}`}</Txt>
    </View>
  );
}

/* ---------------- the week ---------------- */

export function WeekStep({ a, set }: StepProps) {
  const { c, large, width } = useLook();
  const company = a.company === 'friend' || a.company === 'group';
  const bead = Math.min(G.dayMax, (width - geo.gutter * 2) / 7 - G.dayGap);
  return (
    <>
      <Heading title="Pick your days" info="week" />
      <Hand index={1}>
        <View style={large ? s.wrap : s.days}>
          {large ? null : <View style={[s.dayThread, { backgroundColor: c.threadOff }]} />}
          {DAY_KEYS.map((d) => {
            const on = a.days.includes(d);
            const both = a.together.includes(d);
            if (large) return <Chip key={d} label={dayShort(d)} picked={on} onPress={() => set({ days: toggleDay(a.days, d) })} testID={`together-day-${d}`} />;
            return (
              <Knot key={d} on={on}>
                <Pressable testID={`together-day-${d}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${DAY_NAMES[d]}${both ? ', a together day' : ''}`}
                  onPress={() => set({ days: toggleDay(a.days, d) })} style={s.day}>
                  <View style={[s.dayBead, { width: bead, height: bead, backgroundColor: on ? c.action : c.raised, borderColor: on ? c.action : c.edge }]}>
                    <Txt t="strong" tone={on ? 'onAction' : 'ink'} allowFontScaling={false}>{dayShort(d).slice(0, d === 'thu' || d === 'sun' ? 2 : 1)}</Txt>
                  </View>
                  <View style={s.dayFoot}>{both ? <Pop><View style={[s.dayBoth, { backgroundColor: c.good }]} /></Pop> : null}</View>
                </Pressable>
              </Knot>
            );
          })}
        </View>
        <Txt center tone="soft" accessibilityLiveRegion="polite">{weekLine(a.days)}</Txt>
      </Hand>
      <Hand index={2} style={s.tight}>
        <SubHeading title="How long each time?" />
        <View style={[s.trio, large && s.column]} accessibilityRole="radiogroup">
          {MINUTE_LIST.map((m) => (
            <Oval key={m.id} title={`${m.id} min`} detail={`${m.moves} moves`} picked={a.minutes === m.id} onPress={() => set({ minutes: m.id })} testID={`together-minutes-${m.id}`} />
          ))}
        </View>
      </Hand>
      {company && a.days.length ? (
        <Hand index={3} style={s.tight}>
          <SubHeading title="Any days you’d like company?" info="together" />
          <View style={s.wrapLeft}>
            {a.days.map((d) => <Chip key={d} label={dayShort(d)} picked={a.together.includes(d)} onPress={() => set({ together: toggleDay(a.together, d) })} testID={`together-both-${d}`} />)}
          </View>
        </Hand>
      ) : null}
    </>
  );
}

/** One of three choices side by side, art above words, with soft oval sides. */
function Oval({ title, detail, art, picked, onPress, testID }: { title: string; detail?: string; art?: ReactNode; picked: boolean; onPress: () => void; testID: string }) {
  const { c, large } = useLook();
  return (
    <Knot on={picked} style={large ? undefined : s.fill}>
      <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: picked }} aria-checked={picked} accessibilityLabel={detail ? `${title}, ${detail}` : title} onPress={onPress}
        style={({ pressed }) => [s.oval, { backgroundColor: picked ? c.pick : pressed ? c.sunken : c.raised, borderColor: picked ? c.action : c.line }]}>
        {art}
        <Txt t="strong" center tone={picked ? 'pickInk' : 'ink'}>{title}</Txt>
        {detail ? <Txt t="small" center tone="soft">{detail}</Txt> : null}
        {picked ? <Pop style={s.corner}><TiedMark /></Pop> : null}
      </Pressable>
    </Knot>
  );
}

/* ---------------- place and equipment ---------------- */

const PLACE_ART: Record<Place, ThingName> = { home: 'home', gym: 'gym', both: 'both' };
const KIT_ART: Record<Kit, ThingName> = { dumbbells: 'dumbbells', kettlebell: 'kettlebell', bands: 'bands', machines: 'machines', body: 'body' };

export function PlaceStep({ a, set }: StepProps) {
  const { large, c } = useLook();
  const usual = a.place !== null && a.place !== 'home' && a.kit.join() === kitFor('gym', []).join();
  const kits = KITS.filter((k) => k.id !== 'machines' || a.place !== 'home');
  return (
    <>
      <Heading title="Where will you move?" />
      <Hand index={1} style={[s.trio, large && s.column]}>
        {PLACES.map((p) => (
          <Oval key={p.id} title={p.title} art={<Thing name={PLACE_ART[p.id]} size={G.placeArt} />} picked={a.place === p.id}
            onPress={() => set({ place: p.id, kit: kitFor(p.id, a.kit) })} testID={`together-place-${p.id}`} />
        ))}
      </Hand>
      <Hand index={2} style={s.tight}>
        <SubHeading title="What can you use there?" info="kit" />
        <View style={s.kits}>
          {kits.map((k) => {
            const on = a.kit.includes(k.id);
            return (
              <Knot key={k.id} on={on}>
                <Pressable testID={`together-kit-${k.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={k.title} onPress={() => set({ kit: toggleKit(a.kit, k.id) })}
                  style={({ pressed }) => [s.kit, { backgroundColor: on ? c.pick : pressed ? c.sunken : c.raised, borderColor: on ? c.action : c.line }]}>
                  <Thing name={KIT_ART[k.id]} size={G.kitArt} />
                  <Txt t="strong" tone={on ? 'pickInk' : 'ink'}>{k.title}</Txt>
                </Pressable>
              </Knot>
            );
          })}
        </View>
      </Hand>
      <Hand index={3}><Txt t="small" tone="soft" center accessibilityLiveRegion="polite">{usual ? 'We’ve ticked what most gyms have. Change anything.' : 'A wall and a sturdy chair are all you ever need.'}</Txt></Hand>
    </>
  );
}

/* ---------------- going gently ---------------- */

export function CareStep({ a, set }: StepProps) {
  return (
    <>
      <Heading title="Any sore spots?" info="care" lead="Old injuries, aches or feeling unsteady. Skip it if you’d rather not say." />
      <Hand index={1}>
        <Choice title="Nothing right now" picked={a.careNone} onPress={() => set({ careNone: !a.careNone, care: [] })} testID="together-care-none" />
      </Hand>
      <Hand index={2} style={s.wrap}>
        {CARE_LIST.map((x) => (
          <Chip key={x.id} label={x.title} picked={a.care.includes(x.id)} onPress={() => set({ care: toggle(a.care, x.id), careNone: false })} testID={`together-care-${x.id}`} />
        ))}
      </Hand>
    </>
  );
}

export function CareCheckStep({ a, set }: StepProps) {
  return (
    <>
      <Heading title="Is any of it new, severe or getting worse?" lead={`${areasIntro(a.care)} If it is, we’ll suggest getting it checked first.`} />
      <View style={s.list} accessibilityRole="radiogroup">
        {CHECKS.map((x, i) => (
          <Hand key={x.id} index={i + 1}><Choice title={x.title} picked={a.worsening === x.id} onPress={() => set({ worsening: x.id })} testID={`together-check-${x.id}`} /></Hand>
        ))}
      </View>
    </>
  );
}

export function CarePauseStep({ a, onUrgent }: StepProps & { onUrgent: () => void }) {
  const { c } = useLook();
  const w = buildWorkout(a);
  return (
    <>
      <Heading title="Let’s get that checked first" />
      <Hand index={1}>
        <View style={[s.notice, { borderLeftColor: c.care }]}><Txt tone="care">{CHECK_NOTICE(a.care)}</Txt></View>
      </Hand>
      <Hand index={2} style={s.tight}>
        <Txt center>{w.moves.length ? 'We’ve left those out for now. You can finish setting up, and add them back once you’ve been seen.' : 'You can still finish setting up. Your workouts will wait until you’ve been seen.'}</Txt>
        <Btn kind="plain" label="When to get urgent care" onPress={onUrgent} testID="together-urgent" />
      </Hand>
    </>
  );
}

/* ---------------- what feels right ---------------- */

export function FeelStep({ a, set }: StepProps) {
  const { large, c } = useLook();
  const row = [s.trio, large && s.column];
  return (
    <>
      <Heading title="What feels right?" info="body" />
      <Hand index={0}><SubHeading title="Getting down to the floor is…" info="floor" /></Hand>
      <Hand index={1} style={row}>
        {FLOORS.map((f) => <Oval key={f.id} title={f.title} art={<Thing name={`floor-${f.id}`} size={G.feelArt} />} picked={a.floor === f.id} onPress={() => set({ floor: a.floor === f.id ? null : f.id })} testID={`together-floor-${f.id}`} />)}
      </Hand>
      <Hand index={2}><SubHeading title="A comfy bag in one hand has…" info="bag" /></Hand>
      <Hand index={3} style={row}>
        {BAGS.map((b) => <Oval key={b.id} title={b.title} art={<Thing name={`bag-${b.id}`} size={G.feelArt} />} picked={a.bag === b.id} onPress={() => set({ bag: a.bag === b.id ? null : b.id })} testID={`together-bag-${b.id}`} />)}
      </Hand>
      {a.bag ? <Hand index={0} style={s.units}>
        <Txt t="strong" style={s.unitText}>Show weights in</Txt>
        <View accessibilityRole="radiogroup" style={[s.unitPair, { backgroundColor: c.sunken }]}>
          {(['kg', 'lb'] as const).map((u) => (
            <Pressable key={u} testID={`together-unit-${u}`} accessibilityRole="radio" accessibilityState={{ checked: a.unit === u }} aria-checked={a.unit === u} accessibilityLabel={u === 'kg' ? 'Kilograms' : 'Pounds'} onPress={() => set({ unit: u })}
              style={[s.unit, { backgroundColor: a.unit === u ? c.raised : c.clear, borderColor: a.unit === u ? c.action : c.clear }]}><Txt t="strong" tone={a.unit === u ? 'pickInk' : 'soft'}>{u}</Txt></Pressable>
          ))}
        </View>
      </Hand> : null}
    </>
  );
}

/* ---------------- easy on the eyes ---------------- */

export function LookStep({ a, set }: StepProps) {
  const { large } = useLook();
  return (
    <>
      <Heading title="Easy on your eyes?" info="look" lead="Tap one. The whole app changes with it." />
      <Hand index={1} style={[s.looks, large && s.column]}>
        <LookSample name="standard" title="Standard" picked={a.look === 'standard'} onPress={() => set({ look: 'standard' })} />
        <LookSample name="easy" title="Easier to see" picked={a.look === 'easy'} onPress={() => set({ look: 'easy' })} />
      </Hand>
    </>
  );
}

/** A small piece of a real workout drawn in each look, so the choice is seen and not described. */
function LookSample({ name, title, picked, onPress }: { name: LookName; title: string; picked: boolean; onPress: () => void }) {
  const { c, large } = useLook();
  const p = looks[name];
  const big = name === 'easy';
  return (
    <Knot on={picked} style={large ? undefined : s.fill}>
      <Pressable testID={`together-look-${name}`} accessibilityRole="radio" accessibilityState={{ checked: picked }} aria-checked={picked} accessibilityLabel={title} onPress={onPress}>
        <View style={[s.sample, { borderColor: picked ? c.action : c.line, backgroundColor: big ? p.cloth : p.raised }]}>
        <View style={[s.sampleSky, { backgroundColor: big ? G.sampleCalm : G.sampleWarm }]}><Figure figure="sit-to-stand" size={big ? G.sampleArtBig : G.sampleArt} playing={false} /></View>
        <Txt t={big ? 'title' : 'heading'} center style={{ color: p.ink }}>Sit to stand</Txt>
        <Txt t={big ? 'strong' : 'small'} center style={{ color: big ? p.ink : p.soft }}>2 sets of 8</Txt>
        <View style={[s.sampleBtn, { backgroundColor: p.action }]}><Txt t={big ? 'button' : 'label'} style={{ color: p.onAction }}>Next</Txt></View>
        {picked ? <Pop style={s.corner}><TiedMark /></Pop> : null}
        </View>
        <Txt t="strong" center style={s.sampleTitle}>{title}</Txt>
      </Pressable>
    </Knot>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  list: { gap: sp.s8 },
  lead: { borderRadius: round.full, paddingHorizontal: sp.s10, paddingVertical: sp.s2 },
  tight: { gap: sp.s6 },
  first: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, paddingHorizontal: sp.s8, minHeight: G.first },
  standing: { alignItems: 'center', justifyContent: 'flex-end' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: G.ground * 3, borderRadius: round.full },
  firstLarge: { flexDirection: 'column' },
  beads: { flexDirection: 'row', alignItems: 'center' },
  beadLine: { position: 'absolute', left: 0, right: 0, height: sp.s4, borderRadius: round.full },
  beadGap: { paddingHorizontal: sp.s6 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: sp.s6, flexWrap: 'wrap' },
  dot: { width: G.dot, height: G.dot, borderRadius: round.full },
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: sp.s4 },
  dayThread: { position: 'absolute', left: sp.s16, right: sp.s16, top: G.dayThreadTop, height: sp.s4, borderRadius: round.full },
  day: { minHeight: G.dayTarget, alignItems: 'center', justifyContent: 'flex-start' },
  dayBead: { borderRadius: round.full, borderWidth: stroke.line, alignItems: 'center', justifyContent: 'center' },
  dayFoot: { height: sp.s12, justifyContent: 'center' },
  dayBoth: { width: sp.s8, height: sp.s8, borderRadius: round.full },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, justifyContent: 'center' },
  wrapLeft: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  trio: { flexDirection: 'row', gap: sp.s8 },
  column: { flexDirection: 'column' },
  oval: { flexGrow: 1, borderRadius: G.oval, borderWidth: stroke.pick, minHeight: G.ovalMin, paddingVertical: sp.s10, paddingHorizontal: sp.s6, alignItems: 'center', justifyContent: 'center', gap: sp.s2 },
  corner: { position: 'absolute', top: -sp.s6, right: -sp.s2 },
  kits: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, justifyContent: 'center' },
  kit: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, minHeight: G.kit, borderRadius: round.full, borderWidth: stroke.pick, paddingLeft: sp.s10, paddingRight: sp.s16 },
  notice: { borderLeftWidth: sp.s4, paddingLeft: sp.s16, paddingVertical: sp.s4 },
  units: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: sp.s8 },
  unitText: { flexShrink: 1 },
  unitPair: { flexDirection: 'row', borderRadius: round.full, padding: sp.s2 },
  unit: { minWidth: geo.target, minHeight: geo.target - sp.s4, borderRadius: round.full, borderWidth: stroke.line, alignItems: 'center', justifyContent: 'center' },
  looks: { flexDirection: 'row', gap: sp.s12 },
  sample: { borderRadius: round.card, borderWidth: stroke.pick, minHeight: G.sample, paddingBottom: sp.s14, paddingHorizontal: sp.s8, alignItems: 'center', gap: sp.s4 },
  sampleSky: { alignSelf: 'stretch', marginHorizontal: -sp.s8, marginBottom: sp.s8, height: G.sampleSky, borderTopLeftRadius: round.card - stroke.pick, borderTopRightRadius: round.card - stroke.pick, alignItems: 'center', justifyContent: 'flex-end' },
  sampleBtn: { borderRadius: round.full, paddingHorizontal: sp.s24, paddingVertical: sp.s8, marginTop: sp.s6 },
  sampleTitle: { paddingTop: sp.s8 },
});
