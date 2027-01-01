// What is hard, what hurts, and the two strict health steps. The health wording follows features/onboarding.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { movementById } from '../../../movements';
import { Person } from './figure';
import { useFlow } from './flow';
import { n, useC, useZ } from './tokens';
import { AREAS, areasPhrase, LIMIT_WORDS, limitOf, LIMITS, toggle, type InjuryArea, type LimitId } from './model';
import { Chip, Choice, Field, Frame, Icon, Link, Push, Txt, useRoomy } from './parts';

/** Each row opens on the movement itself. The answer changes the picture to what they get instead. */
export function Limits() {
  const z = useZ(), c = useC();
  const { a, set } = useFlow(), roomy = useRoomy(), [open, setOpen] = useState<LimitId | null>(() => (Object.keys(a.limits)[0] as LimitId) ?? null), last = open && a.limits[open] ? limitOf(open) : null;
  const says = a.limitsNone ? 'Good. Every kind of exercise is open to you, and you can tell your coach any time that changes.' : last ? (a.limits[last.id] === 'help' ? `We’ll keep it, with ${last.help}.` : `The ${movementById[last.move].name.toLowerCase()} is out. You get the ${movementById[last.instead].name.toLowerCase()}, which ${last.why}.`) : null;
  return (
    <Frame title="Is any of this hard for you?" why="Tap one to see what we mean. Whatever you can’t do, we swap for something that trains the same muscles." says={says}>
      <Choice many label="None of these" on={a.limitsNone} onPress={() => { set((x) => ({ limitsNone: !x.limitsNone, limits: {} })); setOpen(null); }} testID="on6-limit-none" />
      {LIMITS.map((l) => {
        const answer = a.limits[l.id], shown = open === l.id, swapped = answer === 'cant' || answer === 'rather', move = swapped ? l.instead : l.move;
        return (
          <View key={l.id} style={[z.limit, answer && z.chosen]}>
            <Pressable testID={`on6-limit-${l.id}`} accessibilityRole="button" accessibilityState={{ expanded: shown }} onPress={() => setOpen(shown ? null : l.id)} style={({ pressed }) => [z.limitHead, pressed && z.pressed]}>
              <View style={z.fill}><Txt role="bodyStrong">{l.label}</Txt>{answer ? <Txt role="body" style={z.green}>{LIMIT_WORDS.find((w) => w.id === answer)!.label}</Txt> : null}</View><Icon name={shown ? 'chevron-up' : 'chevron-down'} size={n.icon} color={c.ink} />
            </Pressable>
            {shown ? <>
              <View style={[z.limitOpen, roomy && z.stacked]}>
                <Person big move={move} style={roomy ? z.picWide : z.limitPic} testID="on6-person" />
                <View style={z.limitWords}><Txt role="bodyStrong">{swapped ? `Instead: ${movementById[move].name}` : movementById[move].name}</Txt><Txt role="body">{swapped ? `It ${l.why}.` : answer === 'help' ? `You’ll have ${l.help}.` : `This one asks for ${l.echo}.`}</Txt></View>
              </View>
              <View style={z.limitPills} accessibilityRole="radiogroup" accessibilityLabel={l.label}>{LIMIT_WORDS.map((w) => <Chip key={w.id} label={w.label} on={answer === w.id} testID={`on6-limit-${l.id}-${w.id}`} onPress={() => set((x) => { const limits = { ...x.limits }; if (limits[l.id] === w.id) delete limits[l.id]; else limits[l.id] = w.id; return { limits, limitsNone: false }; })} />)}</View>
            </> : null}
          </View>
        );
      })}
      <View style={[z.group, z.apart]}>
        <Txt role="bodyStrong">Has a doctor or therapist told you to avoid anything?</Txt>
        <Field tall value={a.avoid} onChangeText={(avoid) => set({ avoid, ...(avoid ? { limitsNone: false } : null) })} placeholder="Type it in your own words, or leave this empty" accessibilityLabel="What a doctor or therapist told you to avoid" testID="on6-avoid" />
        {a.avoid ? <Txt role="body" style={z.soft}>Your coach will go through this with you before your first workout. Until then, skip anything in the plan that goes against it.</Txt> : null}
      </View>
    </Frame>
  );
}

/** Where each area sits on the person, as shares of the picture, and the side its name stands on. */
const SPOTS: readonly { key: InjuryArea; side: 'left' | 'right'; /** Seen from behind only. */ behind?: boolean; at: readonly [number, number][] }[] = [
  { key: 'neck', side: 'left', at: [[0.5, 0.2]] }, { key: 'shoulder', side: 'left', at: [[0.24, 0.255], [0.76, 0.255]] }, { key: 'elbow-wrist', side: 'left', at: [[0.17, 0.38], [0.83, 0.38]] }, { key: 'hip', side: 'left', at: [[0.34, 0.485], [0.66, 0.485]] },
  { key: 'upper-back', side: 'right', behind: true, at: [[0.5, 0.28]] }, { key: 'lower-back', side: 'right', behind: true, at: [[0.5, 0.41]] }, { key: 'knee', side: 'right', at: [[0.37, 0.665], [0.64, 0.665]] }, { key: 'ankle-foot', side: 'right', at: [[0.37, 0.85], [0.64, 0.85]] },
];
/** The calf raise is seen from the side. This far round, the person faces you, or has their back to you. */
const FACING = 60, BEHIND = 240;
const labelOf = (key: InjuryArea) => AREAS.find((x) => x.key === key)!.label;
/** The places on the body are the answers. */
export function Careful() {
  const z = useZ();
  const { a, set, open, close } = useFlow(), roomy = useRoomy(), isBack = (key?: InjuryArea) => !!SPOTS.find((s) => s.key === key)?.behind, [behind, setBehind] = useState(() => isBack(a.areas[a.areas.length - 1]));
  // Choosing part of the back turns the person round to show it.
  const press = (key: InjuryArea) => { setBehind(isBack(key)); set((x) => ({ areas: toggle(x.areas, key), areasNone: false, areasPrivate: false, worsening: null })); };
  const button = (key: InjuryArea) => { const on = a.areas.includes(key); return <Pressable key={key} testID={`on6-area-${key}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => press(key)} style={({ pressed }) => [z.area, on && z.areaOn, pressed && z.pressed]}><Txt role="bodyStrong">{key === 'other' ? 'Somewhere else' : labelOf(key)}</Txt></Pressable>; };
  const skip = () => open({ title: 'Leave this out?', body: (
    <View style={z.group}>
      <Txt role="body">Then we can’t leave out movements that might hurt you. Start light, and stop any movement that causes pain. You can tell your coach later.</Txt>
      <Push label="Leave it out" onPress={() => { set({ areas: [], areasNone: false, areasPrivate: true, worsening: null }); close(); }} testID="on6-skip-yes" /><Push tone="quiet" label="I’ll answer it" onPress={close} testID="on6-skip-no" />
    </View>
  ) });
  const says = a.areas.length ? `We’ll choose gentler versions for your ${areasPhrase(a.areas)}. One more question about that next.` : a.areasNone ? 'Good. If something starts to hurt, tell your coach and the plan changes that day.' : a.areasPrivate ? 'Left out. Stop any movement that causes pain.' : null;
  const map = (
    <View style={z.mapPic}>
      <Person big turn={behind ? BEHIND : FACING} move="calf-raise" phase={0} style={z.fill} label="A person standing, with the areas marked" testID="on6-person" />
      {SPOTS.filter((s) => behind || !s.behind).flatMap((s) => s.at.map(([x, y], i) => <View key={`${s.key}${i}`} pointerEvents="none" style={[z.spot, { left: `${x * 100}%`, top: `${y * 100}%` }, a.areas.includes(s.key) && z.spotOn]} />))}
    </View>
  );
  return (
    <Frame title="Anything to be careful about?" why="Old injuries, sore spots or surgeries. This isn’t a diagnosis." says={says} quiet={a.areas.length || a.areasNone || a.areasPrivate ? undefined : { label: 'I’d rather not say', onPress: skip }}>
      {roomy ? <><View style={z.mapAlone}>{map}</View><View style={z.pills}>{SPOTS.map((s) => button(s.key))}</View></> : (
        <View style={z.map}><View style={z.mapSide}>{SPOTS.filter((s) => s.side === 'left').map((s) => button(s.key))}</View>{map}<View style={z.mapSide}>{SPOTS.filter((s) => s.side === 'right').map((s) => button(s.key))}</View></View>
      )}
      <View style={z.pills}>{button('other')}<Chip many label="Nothing right now" on={a.areasNone} onPress={() => set((x) => ({ areas: [], areasNone: !x.areasNone, areasPrivate: false, worsening: null }))} testID="on6-area-none" /></View>
    </Frame>
  );
}

const WORSE = [{ id: 'no', label: 'No, it’s been like this a while' }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: 'I’m not sure' }] as const;
export function Check() {
  const z = useZ();
  const { a, set } = useFlow();
  return (
    <Frame title="Is any of it new, severe or getting worse?" why={`About your ${areasPhrase(a.areas)}. If it is, we’ll suggest getting it checked first.`} says={a.worsening === 'no' ? `Then we’ll train around your ${areasPhrase(a.areas)}, gently to begin with.` : a.worsening ? 'Then the next page matters. Please read it.' : null}>
      <View style={z.group} accessibilityRole="radiogroup">{WORSE.map((w) => <Choice key={w.id} label={w.label} on={a.worsening === w.id} onPress={() => set({ worsening: w.id })} testID={`on6-worse-${w.id}`} />)}</View>
      <Urgent />
    </Frame>
  );
}
const RED_FLAGS = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'] as const;
function Urgent() {
  const z = useZ();
  const { open } = useFlow();
  return <Link label="When to get urgent care" testID="on6-urgent" onPress={() => open({ title: 'Get help now', body: (
    <View style={z.group}>
      <Txt role="body">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
      {RED_FLAGS.map((f) => <View key={f} style={z.flag}><Txt role="bodyStrong" style={z.amber}>•</Txt><Txt role="body" style={z.fill}>{f}</Txt></View>)}
      <Txt role="body" style={z.soft}>Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
    </View>
  ) })} />;
}
export function Pause() {
  const z = useZ();
  const { a } = useFlow(), areas = areasPhrase(a.areas);
  return (
    <Frame title="Let’s get that checked first." next="Go on" bare ready>
      <View style={z.warn}><Txt role="body">{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areas}.`}</Txt></View>
      <Txt role="body">You can still see your plan. We’ll leave those movements out, and it won’t offer to start until you tell us you’ve been seen.</Txt>
      <Urgent />
    </Frame>
  );
}
