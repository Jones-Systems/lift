// The answers for each question. A tap selects, another tap takes it back, and nothing moves on until Next.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../shared/icons';
import { bodyLine, cameIn, notIn } from './copy';
import { heightScale, TIME, weightScale } from './measures';
import { AGES, CARE_AREAS, DAY_KEYS, DAY_SHORT, EXPERIENCES, GOALS, HOWS, KITS, LIMITS, MINUTE_CHOICES, PLACES, sore, toggle, type DayKey, type Limit } from './model';
import { Answer, Btn, T, TalkProvider, Tick, Tile, focusRing, useTalk, useTypeScale } from './parts';
import { Ruler } from './Ruler';
import { bandOf, gearPlace, tapCare, tapCondition, tapGear, tapGoal, tapLimit, tapPlace, type Slot, type StepId, type Told } from './told';
import { talkLayout as L, talkSpace as sp, talkStroke as stroke, talkType, topicColor, type Look } from './tokens';

export type ControlProps = Readonly<{
  step: StepId; t: Told; look: Look; onLook: (look: Look) => void;
  /** A change to what has been chosen. `slot` and `from` are given when words should travel to the sentence. */
  put: (next: Told, slot?: Slot, from?: View | null) => void;
  onPrivate: () => void; onUrgent: () => void; onEnough: () => void;
}>;

export function Controls(p: ControlProps) {
  const { step, t, put } = p;
  const { c } = useTalk();
  const quiet = (on: boolean, i: number) => <Answer index={i} plain label="I’d rather not say" on={on} testID="talk-private" onPress={p.onPrivate} />;
  switch (step) {
    case 'name': return <NameField {...p} />;
    case 'goal': return <View style={s.answers}>{GOALS.map((g, i) => <Answer key={g.id} index={i} multi label={g.say} on={t.goals.includes(g.id)} testID={`talk-goal-${g.id}`} onPress={(from) => put(tapGoal(t, g.id), t.goals.includes(g.id) ? undefined : 'goal', from)} />)}</View>;
    case 'first': return <View style={s.answers} accessibilityRole="radiogroup">{GOALS.filter((g) => t.goals.includes(g.id)).map((g, i) => <Answer key={g.id} index={i} label={g.say} on={t.goals[0] === g.id} testID={`talk-first-${g.id}`} onPress={() => put({ ...t, goals: [g.id, ...t.goals.filter((x) => x !== g.id)] })} />)}</View>;
    case 'look': return <LookChoice look={p.look} onLook={p.onLook} />;
    case 'experience': return <View style={s.answers} accessibilityRole="radiogroup">{EXPERIENCES.map((o, i) => <Answer key={o.id} index={i} label={o.say} on={t.experience === o.id} testID={`talk-experience-${o.id}`} onPress={(from) => put({ ...t, experience: t.experience === o.id ? null : o.id }, t.experience === o.id ? undefined : 'experience', from)} />)}</View>;
    case 'care': return (
      <View style={s.answers}>
        <Answer index={0} multi label="Nothing right now" on={t.care.state === 'none'} testID="talk-care-none" onPress={(from) => put({ ...t, care: t.care.state === 'none' ? { state: 'unasked', areas: [], worsening: null } : { state: 'none', areas: [], worsening: null } }, t.care.state === 'none' ? undefined : 'care', from)} />
        <Answer index={1} multi label="A health condition" on={!!t.care.condition} testID="talk-care-condition" onPress={(from) => put(tapCondition(t), t.care.condition ? undefined : 'care', from)} />
        {CARE_AREAS.map((o, i) => <Answer key={o.id} index={i + 2} multi label={o.say} on={t.care.areas.includes(o.id)} testID={`talk-care-${o.id}`} onPress={(from) => put(tapCare(t, { areas: toggle(t.care.areas, o.id) }), t.care.areas.includes(o.id) ? undefined : 'care', from)} />)}
        {quiet(t.care.state === 'skipped', 11)}
      </View>
    );
    case 'check': {
      const say = (worsening: 'no' | 'yes' | 'unsure') => () => put({ ...t, care: { ...t.care, worsening: t.care.worsening === worsening ? null : worsening } });
      return (
        <View style={s.answers} accessibilityRole="radiogroup">
          <Answer index={0} label="No, it’s been like this a while" on={t.care.worsening === 'no'} testID="talk-check-no" onPress={say('no')} />
          <Answer index={1} label="Yes" on={t.care.worsening === 'yes'} testID="talk-check-yes" onPress={say('yes')} />
          <Answer index={2} label="Not sure" on={t.care.worsening === 'unsure'} testID="talk-check-unsure" onPress={say('unsure')} />
        </View>
      );
    }
    case 'pause': return (
      <>
        <Tile careful><T role="strong" color={c.carefulInk}>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load ${sore(t.care.areas)}.`}</T></Tile>
        <T>We’ve left those out of your first plan. Tell us once you’ve been seen and we’ll bring them back.</T>
        <Btn kind="quiet" label="When to get urgent care" onPress={p.onUrgent} testID="talk-urgent-open" style={s.start} />
      </>
    );
    case 'condition': {
      const say = (cleared: boolean) => () => put({ ...t, care: { ...t.care, cleared: t.care.cleared === cleared ? null : cleared } });
      return (
        <>
          <View style={s.answers} accessibilityRole="radiogroup">
            <Answer index={0} label="Yes, they’ve agreed" on={t.care.cleared === true} testID="talk-cleared-yes" onPress={say(true)} />
            <Answer index={1} label="Not yet, I’ll ask" on={t.care.cleared === false} testID="talk-cleared-no" onPress={say(false)} />
          </View>
          <T role="small" color={c.soft}>Either way, your first plan uses no weights. You can see it now and start once they agree.</T>
          <Btn kind="quiet" label="When to get urgent care" onPress={p.onUrgent} testID="talk-urgent-open" style={s.start} />
        </>
      );
    }
    case 'limits': return (
      <>
        <View style={s.answers}>
          <Answer index={0} multi label="None of these are hard" on={t.limits.state === 'none'} testID="talk-limit-none" onPress={(from) => put({ ...t, limits: { ...t.limits, how: {}, state: t.limits.state === 'none' ? 'unasked' : 'none' } }, t.limits.state === 'none' ? undefined : 'limits', from)} />
          {LIMITS.map((o, i) => <Answer key={o.id} index={i + 1} multi label={o.say} on={o.id in t.limits.how} testID={`talk-limit-${o.id}`} onPress={(from) => put(tapLimit(t, o.id), o.id in t.limits.how ? undefined : 'limits', from)} />)}
          {quiet(t.limits.state === 'skipped', 10)}
        </View>
        {'doctor' in t.limits.how ? <Line label="What did they say to avoid?" value={t.limits.doctor} onChange={(doctor) => put({ ...t, limits: { ...t.limits, doctor } })} placeholder="Heavy lifting, for example" testID="talk-limit-doctor-words" /> : null}
      </>
    );
    case 'how': return (
      <>
        {LIMITS.filter((o) => o.id in t.limits.how && o.id !== 'doctor').map((o) => (
          <View key={o.id} style={s.tight} accessibilityRole="radiogroup" accessibilityLabel={o.say}>
            <T role="strong">{o.say}</T>
            <View style={s.answers}>{HOWS.map((h, i) => <Answer key={h.id} index={i} label={h.say} spoken={`${o.say}: ${h.say}`} on={t.limits.how[o.id] === h.id} testID={`talk-how-${o.id}-${h.id}`} onPress={() => put({ ...t, limits: { ...t.limits, how: { ...t.limits.how, [o.id as Limit]: t.limits.how[o.id] === h.id ? null : h.id } } })} />)}</View>
          </View>
        ))}
      </>
    );
    case 'health': return (
      <>
        <View style={s.answers} accessibilityRole="radiogroup">
          <Answer index={0} label="Fill this in from Apple Health" on={t.health === 'use'} testID="talk-health-use" onPress={() => put({ ...t, health: t.health === 'use' ? 'unasked' : 'use' })} />
          <Answer index={1} label="I’ll tell you myself" on={t.health === 'skip'} testID="talk-health-skip" onPress={() => put({ ...t, health: t.health === 'skip' ? 'unasked' : 'skip' })} />
        </View>
        <Tile title="What happens next">
          {['Your iPhone shows its own screen. You choose what to share there.', 'You see what came in, and change anything that’s off.', 'We only ask for what’s missing.'].map((x, i) => <View key={x} style={s.row}><T role="strong">{`${i + 1}.`}</T><T style={s.fill}>{x}</T></View>)}
        </Tile>
      </>
    );
    case 'body': return <Body {...p} />;
    case 'age': return (
      <>
        <View style={s.answers} accessibilityRole="radiogroup">{AGES.map((o, i) => <Answer key={o.id} index={i} label={o.say} on={t.age === o.id} testID={`talk-age-${o.id}`} onPress={(from) => put({ ...t, age: t.age === o.id ? null : o.id, years: null }, t.age === o.id ? undefined : 'age', from)} />)}</View>
        <View style={s.start}>{quiet(t.age === 'private', 6)}</View>
      </>
    );
    case 'height': return <><HeightRuler t={t} put={put} /><View style={s.mid}>{quiet(t.height === 'private', 0)}</View></>;
    case 'weight': return <><WeightRuler t={t} put={put} /><View style={s.mid}>{quiet(t.weight === 'private', 0)}</View></>;
    case 'place': return <View style={s.answers}>{PLACES.map((o, i) => <Answer key={o.id} index={i} multi label={o.say} on={t.places.includes(o.id)} testID={`talk-place-${o.id}`} onPress={(from) => put(tapPlace(t, o.id), t.places.includes(o.id) ? undefined : 'place', from)} />)}</View>;
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': {
      const at = gearPlace(step) ?? 'home', now = t.gear[at] ?? [];
      return (
        <>
          <View style={s.answers}>{KITS[at].map((g, i) => <Answer key={g.id} index={i} multi label={g.say} on={now.includes(g.id)} testID={`talk-gear-${g.id}`} onPress={(from) => put(tapGear(t, at, g.id), now.includes(g.id) ? undefined : step, from)} />)}</View>
          {now.includes('other') ? <Line label="What else is there?" value={t.other[at] ?? ''} onChange={(text) => put({ ...t, other: { ...t.other, [at]: text } })} placeholder="A rowing machine, for example" testID="talk-gear-other-words" /> : null}
        </>
      );
    }
    case 'days': return <Days {...p} />;
    case 'minutes': return <View style={s.answers} accessibilityRole="radiogroup">{MINUTE_CHOICES.map((o, i) => <Answer key={o.id} index={i} label={o.say} on={t.minutes === o.id} testID={`talk-minutes-${o.id}`} onPress={(from) => put({ ...t, minutes: t.minutes === o.id ? null : o.id }, t.minutes === o.id ? undefined : 'minutes', from)} />)}</View>;
    case 'remind': {
      const on = !!t.remind?.on, at = t.remind?.at ?? TIME.start * 15;
      return (
        <>
          <Pressable testID="talk-remind" accessibilityRole="switch" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel="Remind me on workout days" onPress={() => put({ ...t, remind: { on: !on, at } })}
            style={(state) => [s.toggle, { borderColor: on ? c.ink : c.chipLine, backgroundColor: on ? topicColor.remind : c.paper }, (state as { focused?: boolean }).focused && focusRing(c)]}>
            <Tick on={on} /><T role="strong" style={s.fill}>Remind me on workout days</T><T role="smallStrong">{on ? 'On' : 'Off'}</T>
          </Pressable>
          <Ruler {...TIME} value={on ? at / 15 : null} start={at / 15} off={!on} label="Reminder time" testID="talk-time" onChange={(v) => put({ ...t, remind: { on: true, at: v * 15 } })} />
        </>
      );
    }
  }
}

/* ---------------- a line to write on ---------------- */

function Line({ label, value, onChange, placeholder, testID, title, autoCapitalize }: { label: string; value: string; onChange: (text: string) => void; placeholder: string; testID: string; title?: boolean; autoCapitalize?: 'words' }) {
  const { c, forced } = useTalk();
  const [focused, setFocused] = useState(false);
  const role = title ? 'title' : 'body', scale = useTypeScale(role), { fontFamily, fontSize, cap } = talkType[role];
  return (
    <View style={s.tight}>
      <T role="smallStrong" color={c.soft}>{label}</T>
      <TextInput testID={testID} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.soft} accessibilityLabel={label} allowFontScaling={!forced} maxFontSizeMultiplier={cap / Math.min(scale, cap)} maxLength={80} autoCapitalize={autoCapitalize} returnKeyType="done"
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[s.input, { fontFamily, fontSize: fontSize * scale, color: c.ink, backgroundColor: c.paper, borderColor: focused ? c.action : c.chipLine }]} />
    </View>
  );
}
function NameField({ t, put, onPrivate }: ControlProps) {
  const { c } = useTalk();
  return (
    <>
      <Line title label="First name, or what people call you" value={t.name} onChange={(name) => put({ ...t, name, noName: false })} placeholder="Your name" testID="talk-name" autoCapitalize="words" />
      <View style={s.start}><Answer plain label="I’d rather not say" on={t.noName} testID="talk-private" onPress={onPrivate} /></View>
    </>
  );
}

/* ---------------- numbers ---------------- */

type PutProps = Pick<ControlProps, 't' | 'put'>;
const UNITS = (t: Told, put: ControlProps['put'], a: readonly [string, string], b: readonly [string, string]) => ({ now: t.units, options: [['lb', ...a], ['kg', ...b]] as [string, string, string][], onPick: (id: string) => put({ ...t, units: id as Told['units'] }) });
function WeightRuler({ t, put }: PutProps) {
  const m = weightScale(t.units);
  return <Ruler {...m.ruler} value={typeof t.weight === 'number' ? m.to(t.weight) : null} label="Your weight" testID="talk-weight" onChange={(v) => put({ ...t, weight: m.from(v) })} units={UNITS(t, put, ['lb', 'Pounds'], ['kg', 'Kilograms'])} />;
}
function HeightRuler({ t, put }: PutProps) {
  const m = heightScale(t.units);
  return <Ruler {...m.ruler} value={typeof t.height === 'number' ? m.to(t.height) : null} label="Your height" testID="talk-height" onChange={(v) => put({ ...t, height: m.from(v) })} units={UNITS(t, put, ['ft', 'Feet and inches'], ['cm', 'Centimeters'])} />;
}
const kindName = (k: string) => `${k[0].toUpperCase()}${k.slice(1)}`;
/** What came in from Apple Health, each number there to be changed on the spot. */
function Body(p: ControlProps) {
  const { t, put } = p;
  const { c } = useTalk();
  const [open, setOpen] = useState<'age' | 'height' | 'weight' | null>(null);
  const missing = notIn(t);
  return (
    <>
      {cameIn(t).map((k) => (
        <View key={k} style={[s.came, { borderColor: open === k ? c.ink : c.chipLine, backgroundColor: c.paper }]}>
          <Pressable testID={`talk-body-${k}`} accessibilityRole="button" accessibilityState={{ expanded: open === k }} aria-expanded={open === k} accessibilityLabel={`${kindName(k)}, ${bodyLine(t, k)}. Change this`} onPress={() => setOpen(open === k ? null : k)} style={(state) => [s.cameHead, (state as { focused?: boolean }).focused && focusRing(c)]}>
            <T color={c.soft} style={s.fill}>{kindName(k)}</T><T role="title">{bodyLine(t, k)}</T><Icon name={open === k ? 'chevron-up' : 'pencil'} size={sp.xl} color={c.action} />
          </Pressable>
          {open === k ? <View style={s.cameBody}>{k === 'weight' ? <WeightRuler t={t} put={put} /> : k === 'height' ? <HeightRuler t={t} put={put} />
            : <Ruler value={t.years} start={55} min={13} max={110} major={5} mark={String} show={String} type={String} read={(x) => { const n = Number(x.replace(/\D/g, '')); return n >= 13 && n <= 110 ? n : null; }} label="Your age" testID="talk-years" onChange={(years) => put({ ...t, years, age: bandOf(years) })} />}</View> : null}
          {k === 'weight' && open !== k ? <T role="small" color={c.soft} style={s.cameNote}>Last recorded December 12</T> : null}
        </View>
      ))}
      {missing.length && cameIn(t).length ? <T testID="talk-body-missing">{`We didn’t get your ${missing.length === 2 ? missing.join(' or ') : missing.join(', ')} from Apple Health. We’ll ask you next.`}</T> : null}
      {cameIn(t).length ? null : <Tile title="We’ll ask you for"><T testID="talk-body-missing">Your age, your height and your weight: three short questions.</T></Tile>}
    </>
  );
}

/* ---------------- days ---------------- */

const DAY_NAME: Readonly<Record<DayKey, string>> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const SETS: readonly { label: string; days: readonly DayKey[]; id: string }[] = [
  { id: 'three', label: 'Choose three for me', days: ['mon', 'wed', 'fri'] }, { id: 'two', label: 'Two to start', days: ['tue', 'fri'] },
];
/** What the choice means for rest. Six or seven days are allowed: we say what we'd suggest and leave it to them. */
export function restLine(n: number): string {
  if (n === 0) return 'Tap the days you’d like to train. The others are for rest.';
  if (n === 1) return 'One day is a good start. Add a second when you’re ready.';
  if (n <= 5) return `${n} days to train, ${7 - n} to rest and recover.`;
  return `That leaves ${n === 7 ? 'no rest day' : 'one rest day'}. We suggest at least two, because muscles recover between workouts. It’s your choice.`;
}
/** The week itself: every day says whether you train or rest. */
function Days({ t, put, onEnough }: ControlProps) {
  const { c, scale } = useTalk();
  const [room, setRoom] = useState<number>(362);
  const across = room >= L.dayRoom * Math.min(scale, 1.5);
  const n = t.days.length;
  return (
    <>
      <View style={across ? s.week : s.weekList} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
        {DAY_KEYS.map((d) => {
          const on = t.days.includes(d);
          return (
            <Pressable key={d} testID={`talk-day-${d}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${DAY_NAME[d]}, ${on ? 'train' : 'rest'}`} onPress={() => put({ ...t, days: DAY_KEYS.filter((x) => (x === d ? !on : t.days.includes(x))) })}
              style={(state) => [across ? s.day : s.dayRow, { backgroundColor: on ? topicColor.days : c.paper, borderColor: on ? c.ink : c.chipLine }, (state as { focused?: boolean }).focused && focusRing(c)]}>
              {across ? <><T role="smallStrong">{DAY_SHORT[d]}</T><Tick on={on} /><T role="small" color={on ? c.ink : c.soft} maxFontSizeMultiplier={1.2} style={s.dayWord}>{on ? 'Train' : 'Rest'}</T></> : <><Tick on={on} /><T role="strong" style={s.fill}>{DAY_NAME[d]}</T><T color={on ? c.ink : c.soft}>{on ? 'Train' : 'Rest'}</T></>}
            </Pressable>
          );
        })}
      </View>
      <T role={n > 5 ? 'strong' : 'body'} testID="talk-rest" accessibilityLiveRegion="polite">{restLine(n)}</T>
      <View style={s.answers}>{SETS.map((o) => <Btn key={o.id} kind="second" label={o.label} testID={`talk-days-${o.id}`} onPress={() => put({ ...t, days: o.days })} style={s.shrink} />)}</View>
      <Btn kind="quiet" label="How much is enough?" onPress={onEnough} testID="talk-enough-open" style={s.start} />
    </>
  );
}

/* ---------------- the two looks ---------------- */

/** Each look shown as itself. The whole screen follows the tap, so the choice is made by eye. */
export function LookChoice({ look, onLook }: { look: Look; onLook: (look: Look) => void }) {
  return (
    <View style={s.looks} accessibilityRole="radiogroup">
      <LookCard id="standard" on={look === 'standard'} title="Just right" body="The usual look" onLook={onLook} />
      <LookCard id="clear" on={look === 'clear'} title="Easier to see" body="Bigger and bolder" onLook={onLook} />
    </View>
  );
}
type LookCardProps = { id: Look; on: boolean; title: string; body: string; onLook: (look: Look) => void };
const LookCard = (p: LookCardProps) => <TalkProvider look={p.id}><LookFace {...p} /></TalkProvider>;
function LookFace({ id, on, title, body, onLook }: LookCardProps) {
  const { c } = useTalk();
  return (
    <Pressable testID={`talk-look-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${title}. ${body}`} onPress={() => onLook(id)}
      style={(state) => [s.look, { backgroundColor: on || state.pressed ? topicColor.days : c.paper, borderColor: on ? c.ink : c.chipLine }, (state as { focused?: boolean }).focused && focusRing(c)]}>
      <Tick on={on} round />
      <View style={s.lookText}><T role="title">{title}</T><T>{body}</T></View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  start: { alignSelf: 'flex-start', marginLeft: -sp.lg },
  mid: { alignSelf: 'center' },
  tight: { gap: sp.sm },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.sm + 2 },
  row: { flexDirection: 'row', gap: sp.sm },
  input: { minHeight: L.buttonHeight, borderWidth: stroke.strong, borderRadius: L.radius.tile, paddingHorizontal: sp.lg, paddingVertical: sp.sm, outlineStyle: 'none' } as object,
  toggle: { flexDirection: 'row', alignItems: 'center', gap: sp.md, minHeight: L.buttonHeight, borderWidth: stroke.strong, borderRadius: L.radius.tile, paddingHorizontal: sp.lg, paddingVertical: sp.sm },
  came: { borderWidth: stroke.strong, borderRadius: L.radius.tile },
  cameHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.md, minHeight: L.buttonHeight, paddingHorizontal: sp.lg, paddingVertical: sp.sm, borderRadius: L.radius.tile },
  cameBody: { paddingHorizontal: sp.md, paddingBottom: sp.md },
  cameNote: { paddingHorizontal: sp.lg, paddingBottom: sp.md, marginTop: -sp.sm },
  week: { flexDirection: 'row', gap: sp.xs + 2 },
  weekList: { gap: sp.sm },
  day: { flex: 1, minWidth: 0, alignItems: 'center', gap: sp.sm, paddingVertical: sp.md, borderWidth: stroke.strong, borderRadius: L.radius.tile - sp.xs },
  dayWord: { fontSize: L.dayWord },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: sp.md, minHeight: L.target, borderWidth: stroke.strong, borderRadius: L.radius.tile, paddingHorizontal: sp.lg, paddingVertical: sp.sm },
  looks: { gap: sp.md },
  look: { flexDirection: 'row', alignItems: 'center', gap: sp.md, borderWidth: stroke.strong, borderRadius: L.radius.look, paddingVertical: sp.md, paddingHorizontal: sp.lg },
  lookText: { flex: 1 },
});
