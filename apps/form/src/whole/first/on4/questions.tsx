// The questions about the person. Each screen is only the answer control and, right under it, what the answer changes.
// The title, the reason and the row for typing, talking and Next are the same on every question (see OnboardingOn4).
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { Dial, Measure } from './dial';
import { FACTS, GOAL_FACTS } from './facts';
import { KitIcon } from './kitIcons';
import { nameOf } from '../../core/facts';
import { areaWords, AREAS, GOALS, heightWords, KIT_GROUPS, KIT_NAMES, LB_PER_KG, LEVELS, LIMITS, listWords, PLACES, placeOf, STARTS, toggle, USUAL_GYM, weightIn, type Answers, type Goal, type Kit, type Limit, type Step } from './model';
import { careEffect, floorPush, kitAdds, LIMIT_EFFECT, pushUpLoad, restFor, seatInches, swapFor } from './plan';
import { PROVIDERS } from './signin';
import { BACK, FRONT } from './stills';
import { makeStyles } from '../../look';
import { paint, round, see, size, sp, useColor } from './tokens';
import { Ask, Button, Chip, Effect, FactLine, Figure, Mark, noOutline, Option, Segments, Sheet, Tap, Txt, useType, useUi } from './ui';

export type Q = { step: Step; a: Answers; /** Saves an answer that was tapped. */ set: (patch: Partial<Answers>) => void; go: (to: Step) => void };

export function NameQ({ a, set }: Q) { const s = useS(), color = useColor();
  const look = useType('title'), [focus, setFocus] = useState(false);
  return (
    <>
      <TextInput testID="on4-name" accessibilityLabel="Your name" value={a.name} onChangeText={(name) => set({ name, nameFrom: null })} placeholder="First name" placeholderTextColor={color.soft} autoComplete="given-name" textContentType="givenName" autoCapitalize="words" maxLength={40} allowFontScaling={false} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={[look, s.name, noOutline, focus && s.focus]} />
      {a.nameFrom ? <Txt role="small" tone="soft">{`From your ${PROVIDERS[a.nameFrom]} account. Tap it to change it.`}</Txt> : null}
      <Effect title="Tap, type or talk">You can answer every question your way. To talk, tap the microphone below. It’s always in the same place, and it only listens after you tap it.</Effect>
    </>
  );
}

export function GoalsQ({ a, set }: Q) { const s = useS();
  const [last, setLast] = useState<Goal | null>(null), shown = last && a.goals.includes(last) ? last : a.goals[a.goals.length - 1], info = shown ? GOAL_FACTS[shown] : null;
  const pick = (id: Goal) => { setLast(id); set({ goals: toggle(a.goals, id) }); };
  return (
    <View style={s.gap8}>
      {GOALS.map((g) => {
        const open = info && shown === g.id;
        return (
          <View key={g.id} style={s.gap8}>
            <Option title={g.title} detail={g.detail} on={a.goals.includes(g.id)} onPress={() => pick(g.id)} testID={`on4-goal-${g.id}`} />
            {open ? <Effect testID="on4-goal-why" title="Why strength helps" art={<Figure id={info.move} box={size.still} />}><><Txt role="small">{info.doing}</Txt><FactLine fact={info.fact} /></></Effect> : null}
          </View>
        );
      })}
      {a.goalNote ? <Effect title="In your words">{a.goalNote}</Effect> : null}
    </View>
  );
}

export function BeforeQ({ a, set }: Q) { const s = useS();
  const now = STARTS.find((x) => x.id === a.start);
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Strength work before" style={s.gap8}>{STARTS.map((x) => <Option one key={x.id} title={x.title} detail={x.detail} on={a.start === x.id} onPress={() => set({ start: x.id })} testID={`on4-start-${x.id}`} />)}</View>
      {now ? <Effect testID="on4-start-change" art={<Figure id={now.id === 'new' ? 'sit-to-stand' : now.id === 'returning' ? 'hip-hinge' : 'goblet-squat'} box={size.still} />}>{now.change}</Effect> : null}
      <Txt role="small" tone="soft">We don’t ask what you can lift. Your first workouts find the right starting weights with you.</Txt>
      <FactLine fact={a.start === 'returning' ? FACTS.pause : a.start === 'regular' ? FACTS.overview : FACTS.fifty} />
    </>
  );
}

/** What came from Apple Health. It never tells an app what was left off, so neither do we claim to know. */
function FromHealth({ a }: { a: Answers }) {
  if (a.health === null || a.health === 'skipped') return null;
  const got = a.fromHealth, missing = (['age', 'height', 'weight'] as const).filter((k) => !got.includes(k));
  return <Effect testID="on4-from-health" title="From Apple Health">{`${got.length ? `We got your ${listWords(got)}. Check ${got.length > 1 ? 'they’re' : 'it’s'} right.` : ''}${missing.length ? `${got.length ? ' ' : ''}We didn’t get your ${listWords(missing, 'or')} from Apple Health. Add ${missing.length > 1 ? 'them' : 'it'} here.` : ''}`}</Effect>;
}
export function BodyQ({ a, set }: Q) { const s = useS();
  const kg = a.unit === 'kg', seat = seatInches(a), weight = a.weightLb === null ? null : weightIn(a.weightLb, a.unit), lift = a.weightLb === null ? 0 : pushUpLoad(a.weightLb);
  const lifted = kg ? `${Math.round(lift / LB_PER_KG)} kg` : `${lift} lb`;
  return (
    <>
      <FromHealth a={a} />
      <Measure title="Age" value={a.age === null ? null : `${a.age}`} empty="Slide to set" why={a.age === null ? 'Sets your rest between sets, and how much balance work you get.' : `You’ll rest ${restFor(a)} seconds between sets${a.age >= 65 ? ', and get balance work every time' : ''}.`}>
        <Dial id="age" name="age" spoken={a.age === null ? 'Not set' : `${a.age} years`} value={a.age} start={50} min={18} max={100} onChange={(age) => set({ age })} />
      </Measure>
      <Measure title="Height" value={a.heightIn === null ? null : heightWords(a.heightIn)} empty="Slide to set" why={seat === null ? 'Sets the seat height for standing up from a chair.' : `A seat about ${seat} inches high suits you for standing up.`}>
        <Dial id="height" name="height" spoken={a.heightIn === null ? 'Not set' : heightWords(a.heightIn)} value={a.heightIn} start={66} min={48} max={84} major={6} onChange={(heightIn) => set({ heightIn })} />
      </Measure>
      <Measure title="Weight" value={weight === null ? null : `${weight} ${a.unit}`} empty="Slide to set" why={weight === null ? 'In many exercises the weight you move is your own.' : `A push-up on the floor moves about ${lifted}. ${!floorPush(a) ? 'You start standing at a wall, where it’s much less.' : a.start === 'regular' ? 'You can start there.' : 'You can start there from your knees, where it’s less.'}`}
        aside={<Tap label={kg ? 'Use pounds' : 'Use kilograms'} onPress={() => set({ unit: kg ? 'lb' : 'kg' })} testID="on4-unit" style={s.unit}><Txt role="smallStrong" tone="accent">{kg ? 'Use lb' : 'Use kg'}</Txt></Tap>}>
        <Dial id="weight" name="weight" spoken={weight === null ? 'Not set' : `${weight} ${kg ? 'kilograms' : 'pounds'}`} value={weight} start={kg ? 75 : 165} min={kg ? 32 : 70} max={kg ? 205 : 450} onChange={(x) => set({ weightLb: kg ? x * LB_PER_KG : x })} />
      </Measure>
      <FactLine fact={FACTS.pushUp} />
    </>
  );
}

export function WhereQ({ a, set }: Q) { const s = useS();
  const art = { home: 'sit-to-stand', gym: 'goblet-squat', outdoors: 'step-up' } as const, does = { home: 'At home: standing up from a chair, and push-ups at a wall.', gym: 'At your gym: weights and machines, if you like them.', outdoors: 'Outdoors: step-ups on a step or curb.' } as const;
  return (
    <>
      <View style={s.gap8}>{PLACES.map((p) => <Option key={p.id} title={p.title} detail={p.detail} on={a.places.includes(p.id)} onPress={() => { const next = toggle(a.places, p.id); set({ places: PLACES.map((x) => x.id).filter((x) => next.includes(x)) }); }} testID={`on4-place-${p.id}`} />)}</View>
      {a.places.length ? <Effect testID="on4-where-change"><View style={s.gap12}><View style={s.row}>{a.places.map((p) => <Figure key={p} id={art[p]} box={size.swap} />)}</View>{a.places.map((p) => <Txt key={p} role="small">{does[p]}</Txt>)}{a.places.length > 1 ? <Txt role="small">We ask about equipment for each one separately, so nothing gets mixed up.</Txt> : null}</View></Effect>
        : <Effect title="Any place works">You can get stronger with machines, with dumbbells, or with a chair and a wall.</Effect>}
    </>
  );
}

export function KitQ({ step, a, set }: Q) { const s = useS(), color = useColor();
  const ui = useUi(), look = useType('field'), place = placeOf(step)!, had = a.kit[place], note = a.kitNote[place] ?? '', [last, setLast] = useState<Kit | null>(null), [other, setOther] = useState(!!note), at = PLACES.find((p) => p.id === place)!.at;
  const put = (kit: readonly Kit[]) => set({ kit: { ...a.kit, [place]: kit }, kitNone: { ...a.kitNone, [place]: false } });
  const wide = ui.large ? 1 : 2, shown = last && had.includes(last) ? last : had[had.length - 1];
  return (
    <>
      <View style={s.tray} testID="on4-tray" accessibilityLiveRegion="polite">
        <Txt role="smallStrong">{had.length || note ? `You have ${at}` : a.kitNone[place] ? `Nothing ${at} yet. That’s fine.` : `Nothing ticked yet`}</Txt>
        {had.length || note ? <View style={s.shelf}>{had.map((k) => <View key={k} style={s.trayItem}><KitIcon kit={k} size={size.trayIcon} color={color.accent} /></View>)}{note ? <Txt role="small">{note}</Txt> : null}</View> : null}
        <Txt role="small" tone="soft">{shown ? kitAdds(shown) : 'You can start with a chair and a wall.'}</Txt>
      </View>
      {place === 'gym' ? <Button kind="soft" icon="check" label="Tick what most gyms have" onPress={() => { setLast(null); put([...new Set([...had, ...USUAL_GYM])]); }} testID="on4-usual" /> : null}
      {KIT_GROUPS[place].map((g) => (
        <View key={g.title} style={s.gap8}>
          <Txt role="heading" accessibilityRole="header">{g.title}</Txt>
          <View style={s.grid}>{g.items.map((k) => { const on = had.includes(k); return (
            <Tap key={k} role="checkbox" on={on} label={`I have: ${KIT_NAMES[k]}`} onPress={() => { setLast(on ? null : k); put(toggle(had, k)); }} testID={`on4-kit-${k}`} style={[s.tile, { width: (Math.min(ui.width, size.maxWidth) - size.gutter * 2 - sp.s8 * (wide - 1)) / wide }, on && s.on]}>
              <KitIcon kit={k} size={size.trayIcon} color={on ? color.accent : color.soft} /><Txt role="smallStrong" style={s.fill}>{KIT_NAMES[k]}</Txt><Mark on={on} />
            </Tap>); })}</View>
        </View>
      ))}
      <View style={s.gap8}>
        <Option title="Something else" detail="Say what it is, in your own words" on={other || !!note} onPress={() => { if (other) set({ kitNote: { ...a.kitNote, [place]: '' } }); setOther(!other); }} testID="on4-kit-other" />
        {other || note ? <TextInput testID="on4-kit-note" accessibilityLabel="What else do you have?" value={note} onChangeText={(x) => set({ kitNote: { ...a.kitNote, [place]: x }, kitNone: { ...a.kitNone, [place]: false } })} placeholder="For example, a weighted vest" placeholderTextColor={color.soft} allowFontScaling={false} maxLength={60} style={[look, s.note, noOutline]} /> : null}
        {note ? <Txt role="small" tone="soft">We’ll keep it with your equipment. Your first plan doesn’t use it yet.</Txt> : null}
        <Option title="Nothing yet" detail="We’ll plan with body weight" on={!!a.kitNone[place]} onPress={() => { setOther(false); set({ kit: { ...a.kit, [place]: [] }, kitNote: { ...a.kitNote, [place]: '' }, kitNone: { ...a.kitNone, [place]: !a.kitNone[place] } }); }} testID="on4-kit-none" />
      </View>
    </>
  );
}

/** What someone does instead, as two pictures of the same person. */
function Swap({ a, limit }: { a: Answers; limit: Limit }) { const s = useS(), color = useColor();
  const ui = useUi(), x = swapFor(a, limit); if (!x) return null;
  const side = (title: string, id: string, off?: boolean, how?: string | null) => <View style={s.side}><Txt role="tiny" tone="soft">{title}</Txt><Figure id={id} box={size.swap} style={off ? s.dim : null} /><Txt role="smallStrong" align="center">{nameOf(id)}</Txt>{how ? <Txt role="tiny" tone="soft" align="center">{how}</Txt> : null}</View>;
  return <View style={[s.swap, ui.large && s.stack]} testID="on4-swap">{side('Left out', x.from, true)}{ui.large ? null : <Icon name="arrow-right" color={color.accent} />}{side('You do this', x.to, false, x.how)}</View>;
}
export function MovesQ({ a, set }: Q) { const s = useS(), color = useColor();
  const [open, setOpen] = useState<Limit | null>(null);
  return (
    <>
      <View style={s.list}>{LIMITS.map((l, i) => {
        const level = a.limits[l.id] ?? null, shown = open === l.id || level !== null;
        return (
          <View key={l.id} style={[s.limit, i > 0 && s.rule]}>
            <Tap label={`${l.title}${level ? `. ${LEVELS.find((x) => x.id === level)!.title}` : ''}`} hint={level ? 'Tap to clear' : 'Tap to say how hard it is'} onPress={() => { if (level) { const { [l.id]: _, ...rest } = a.limits; set({ limits: rest }); setOpen(null); } else setOpen(open === l.id ? null : l.id); }} testID={`on4-limit-${l.id}`} style={s.limitHead}>
              <Txt role="strong" style={s.fill}>{l.title}</Txt>{level ? <Mark on /> : <Icon name={shown ? 'chevron-up' : 'chevron-down'} size={size.small} color={color.soft} />}
            </Tap>
            {shown ? <View style={level ? null : s.levels}><Segments label={l.title} items={LEVELS.map((x) => ({ id: x.id, title: x.title, spoken: `${l.title}: ${x.title}` }))} value={level} onChange={(x) => set({ limits: { ...a.limits, [l.id]: x }, limitsNone: false })} testID={`on4-level-${l.id}`} /></View> : null}
            {level ? <View style={s.effect} testID={`on4-effect-${l.id}`}><Txt role="small">{LIMIT_EFFECT[l.id]}</Txt>{open === l.id || Object.keys(a.limits).length === 1 ? <Swap a={a} limit={l.id} /> : null}</View> : null}
          </View>
        );
      })}</View>
      <Option title="None of these" on={a.limitsNone} onPress={() => { setOpen(null); set({ limits: {}, limitsNone: !a.limitsNone }); }} testID="on4-limits-none" />
    </>
  );
}

/** Where each place is on the standing figure, as shares of the picture. */
const SPOTS: Record<(typeof AREAS)[number]['id'], readonly (readonly [number, number])[]> = { neck: [[0.5, 0.155]], shoulders: [[0.25, 0.21], [0.75, 0.21]], elbows: [[0.14, 0.38], [0.86, 0.38]], wrists: [[0.075, 0.485], [0.925, 0.485]], back: [[0.5, 0.415]], hips: [[0.33, 0.5], [0.67, 0.5]], knees: [[0.36, 0.72], [0.65, 0.72]], ankles: [[0.34, 0.925], [0.67, 0.925]] };
export function CareQ({ a, set }: Q) { const s = useS();
  // The lower back is shown from behind; everything else is in the same place from both sides.
  const ui = useUi(), [last, setLast] = useState<string | null>(null), behind = a.care.includes('back') && (last === 'back' || a.care.length === 1), pick = (id: (typeof AREAS)[number]['id']) => { setLast(id); put(id); }, put = (id: (typeof AREAS)[number]['id']) => set({ care: toggle(a.care, id), careNone: false, worsening: null }), high = ui.short ? size.figure * 0.8 : size.figure, wide = high * (196 / 562);
  return (
    <>
      <View style={[s.care, ui.large && s.stack]}>
        {ui.large ? null : <View style={{ width: wide, height: high }}><Image source={behind ? BACK : FRONT} resizeMode="contain" style={s.full} accessible={false} />{AREAS.map((x) => SPOTS[x.id].map(([l, t], i) => { const on = a.care.includes(x.id) && (x.id !== 'back' || behind); return <Pressable key={`${x.id}${i}`} accessible={false} tabIndex={-1} aria-hidden importantForAccessibility="no" onPress={() => pick(x.id)} style={[s.spotHit, { left: l * wide - size.target / 2, top: t * high - size.target / 2 }]}>{on ? <View style={s.spot} /> : null}</Pressable>; }))}</View>}
        <View style={[s.areas, ui.large && s.fullWidth]}>{AREAS.map((x) => <Tap key={x.id} role="checkbox" on={a.care.includes(x.id)} label={x.title} onPress={() => pick(x.id)} testID={`on4-care-${x.id}`} style={[s.area, a.care.includes(x.id) && s.on]}><Txt role="strong" style={s.fill}>{x.title}</Txt><Mark on={a.care.includes(x.id)} /></Tap>)}</View>
      </View>
      <Option title="Nothing right now" on={a.careNone} onPress={() => set({ care: [], careNone: !a.careNone, worsening: null })} testID="on4-care-none" />
      {a.care.length ? <Effect testID="on4-care-change"><View style={s.gap4}>{a.care.slice(-3).map((x) => <Txt key={x} role="small">{careEffect(a, x)}</Txt>)}</View></Effect> : null}
    </>
  );
}
export function CareCheckQ({ a, set }: Q) { const s = useS();
  const [help, setHelp] = useState(false);
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Is any of it new, severe or getting worse?" style={s.gap8}>
        {([['no', 'No, it’s been like this a while'], ['yes', 'Yes'], ['unsure', 'Not sure']] as const).map(([id, title]) => <Option one key={id} title={title} on={a.worsening === id} onPress={() => set({ worsening: id })} testID={`on4-worse-${id}`} />)}
      </View>
      {a.worsening ? <Effect>{a.worsening === 'no' ? `Good to know. We’ll go gently with your ${areaWords(a.care)} from the start.` : `Exercises that load your ${areaWords(a.care)} stay out of your plan until it’s been checked.`}</Effect> : null}
      <Ask label="When should I get urgent care?" onPress={() => setHelp(true)} testID="on4-urgent-open" />
      {help ? <UrgentSheet onClose={() => setHelp(false)} /> : null}
    </>
  );
}
// Safety wording kept exactly as it was in the earlier onboarding.
const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb',
] as const;
function Urgent() { const s = useS();
  return (
    <View style={s.gap12} testID="on4-urgent">
      <Txt role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
      {RED_FLAGS.map((flag) => <View key={flag} style={s.bullet}><Txt>•</Txt><Txt style={s.fill}>{flag}</Txt></View>)}
      <Txt role="small" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
    </View>
  );
}
export function UrgentSheet({ onClose }: { onClose: () => void }) { const host = useRef(onClose); host.current = onClose; return <Portal><Sheet title="When to get urgent care" testID="on4-urgent-sheet" onClose={onClose} actions={<Button label="Close" onPress={onClose} testID="on4-urgent-close" />}><Urgent /></Sheet></Portal>; }

export function DoctorQ({ a, set }: Q) { const s = useS(), color = useColor();
  const look = useType('field'), yes = a.doctor === 'yes';
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Has a doctor told you to avoid anything?" style={s.gap8}>
        <Option one title="No" on={a.doctor === 'no'} onPress={() => set({ doctor: 'no', doctorNote: '', doctorLimits: [], doctorAreas: [] })} testID="on4-doctor-no" />
        <Option one title="Yes" detail="Tell us what they said" on={yes} onPress={() => set({ doctor: 'yes' })} testID="on4-doctor-yes" />
      </View>
      {yes ? <View style={s.gap8}><Txt role="strong">What did they say?</Txt><TextInput testID="on4-doctor-note" accessibilityLabel="What did they say?" multiline value={a.doctorNote} onChangeText={(x) => set({ doctorNote: x })} placeholder="For example, no lifting overhead" placeholderTextColor={color.soft} allowFontScaling={false} maxLength={200} style={[look, s.note, noOutline, { minHeight: look.lineHeight! * 2 + sp.s24 }]} /></View> : null}
      {yes && a.doctorNote.trim() ? <Effect>{a.doctorLimits.length || a.doctorAreas.length ? `We’ll keep clear of ${listWords([...a.doctorLimits.map((x) => LIMITS.find((y) => y.id === x)!.words), ...(a.doctorAreas.length ? [`loading your ${areaWords(a.doctorAreas)}`] : [])])}.` : 'We’ve kept it with your plan, but we can’t turn it into changes ourselves. Show them the plan before you start.'}</Effect>
        : a.doctor === 'no' ? <Effect>Nothing to leave out. If you have a heart condition, high blood pressure or a recent operation, check with your doctor before you start.</Effect> : null}
    </>
  );
}

/* ---------------- a place for sheets above everything ---------------- */
let hold: ((node: React.ReactNode) => void) | null = null;
/** The flow gives one place for sheets, so a sheet opened deep in a page covers the whole phone. */
export function PortalHost() { const [node, setNode] = useState<React.ReactNode>(null); useEffect(() => { hold = setNode; return () => { if (hold === setNode) hold = null; }; }, []); return <>{node}</>; }
export function Portal({ children }: { children: React.ReactNode }) { useEffect(() => { hold?.(children); }); useEffect(() => () => hold?.(null), []); return null; }

const useS = makeStyles(({ c }) => { const color = paint(c); return {
  fill: { flex: 1 }, full: { width: '100%', height: '100%' }, gap4: { gap: sp.s4 }, gap8: { gap: sp.s8 }, gap12: { gap: sp.s12 }, row: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' }, stack: { flexDirection: 'column' },
  name: { color: color.ink, minHeight: size.field + sp.s12, borderRadius: round.m, borderWidth: size.edge, borderColor: color.clear, backgroundColor: color.sunk, paddingHorizontal: sp.s16, paddingVertical: sp.s10 }, focus: { borderColor: color.accent },
  unit: { minHeight: size.kg, minWidth: size.kg, justifyContent: 'center', alignItems: 'center', paddingHorizontal: sp.s8, borderRadius: round.button, backgroundColor: color.tint },
  tray: { borderRadius: round.m, backgroundColor: color.sunk, padding: sp.s16, gap: sp.s8 }, shelf: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, alignItems: 'center' }, trayItem: { backgroundColor: color.card, borderRadius: round.s, padding: sp.s6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, tile: { minHeight: size.option, borderRadius: round.m, borderWidth: size.line, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: sp.s10, paddingVertical: sp.s8, gap: sp.s8, flexDirection: 'row', alignItems: 'center' }, on: { borderColor: color.accent, backgroundColor: color.tint },
  note: { color: color.ink, minHeight: size.field, borderRadius: round.m, backgroundColor: color.sunk, paddingHorizontal: sp.s16, paddingVertical: sp.s12, textAlignVertical: 'top' },
  list: { borderRadius: round.m, borderWidth: size.line, borderColor: color.line, backgroundColor: color.card, overflow: 'hidden' }, limit: { paddingHorizontal: sp.s16, gap: sp.s8 }, rule: { borderTopWidth: size.line, borderTopColor: color.line }, limitHead: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s8 },
  effect: { gap: sp.s8, paddingBottom: sp.s12 }, levels: { paddingBottom: sp.s10 }, swap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s8, paddingVertical: sp.s8 }, side: { alignItems: 'center', gap: sp.s6, flex: 1 }, dim: { opacity: see.off },
  care: { flexDirection: 'row', gap: sp.s16, alignItems: 'center' }, areas: { flex: 1, gap: sp.s6 }, fullWidth: { width: '100%' }, area: { minHeight: size.target - sp.s4, borderRadius: round.s, borderWidth: size.line, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: sp.s12, flexDirection: 'row', alignItems: 'center', gap: sp.s8, paddingVertical: sp.s4 },
  spotHit: { position: 'absolute', width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' }, spot: { width: size.spot, height: size.spot, borderRadius: round.full, backgroundColor: color.accent, borderWidth: size.needle, borderColor: color.card },
  bullet: { flexDirection: 'row', gap: sp.s8 },
}; });
