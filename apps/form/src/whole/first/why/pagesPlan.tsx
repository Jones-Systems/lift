// Where, with what, on which days and for how long; then the plan itself, keeping it, and your name.
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { movementById } from '../../../movements';
import { Credits, Person } from './figure';
import { useFlow } from './flow';
import { kitArt } from './kitArt';
import { n, useC, useZ } from './tokens';
import { amountOf, buildPlan, dayMoves, DAYS, GEAR, gearOf, goalOf, daySays, inOrder, list, MOVES_IN, onHold, opens, placeOf, PLACES, sentence, SUGGESTED, toggle, weekSays, type DayKey, type Minutes, type Place } from './model';
import { Ask, Chip, Choice, Field, Frame, Icon, Link, Push, Switch, Tick, Txt, useRoomy } from './parts';

const PLACE_ART: Record<Place, string> = { home: 'home', gym: 'gym', outdoors: 'parkbench' };
export function Places() {
  const z = useZ();
  const { a, set } = useFlow(), roomy = useRoomy(), at = a.places.map((p) => placeOf(p).at);
  const says = a.places.length > 1 ? `Your plan can move between them. Train ${at.slice(0, -1).join(', ')} or ${at[at.length - 1]}, and the exercises change to fit.` : a.places.length ? `Next, tell us what you have ${at[0]}. An empty list still makes a good plan.` : null;
  return (
    <Frame title="Where will you train?" why="Choose all that apply. We’ll ask about equipment for each one, and plan around what’s really there." says={says}>
      <View style={[z.places, roomy && z.stacked]}>
        {PLACES.map((p) => { const on = a.places.includes(p.id); return (
          <Pressable key={p.id} testID={`on6-place-${p.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => set((x) => ({ places: PLACES.map((q) => q.id).filter((q) => (q === p.id ? !on : x.places.includes(q))) }))} style={({ pressed }) => [z.place, roomy && z.placeWide, on && z.chosen, pressed && z.pressed]}>
            <View style={roomy ? z.placePicWide : z.placePic}>
              <Image source={kitArt[PLACE_ART[p.id]]} resizeMode="contain" accessible={false} style={roomy ? z.fillPic : [z.placeThing, on ? z.placeThingOn : z.placeThingOff]} />
              {on && !roomy ? <Person move={p.move} size={150} style={z.placePerson} testID={`on6-place-person-${p.id}`} /> : null}
            </View>
            <View style={z.placeWords}><Txt role="bodyStrong">{p.label}</Txt><Tick on={on} /></View>
          </Pressable>
        ); })}
      </View>
      <Ask testID="on6-ask-place" ask="Do I need a gym?">No. Your legs, hips, chest and middle can all be trained with your own body, a chair and a wall. A pair of dumbbells or a band adds pulling, which is hard to train without anything.</Ask>
    </Frame>
  );
}

export function Gear({ place }: { place: Place }) {
  const z = useZ();
  const { a, set, talk } = useFlow(), roomy = useRoomy(), [last, setLast] = useState<string | null>(null), mine = a.gear[place], none = mine.includes('none'), item = last && mine.includes(last) ? gearOf(last) : mine.length && !none ? gearOf(mine[mine.length - 1]) : null;
  const put = (next: readonly string[]) => set((x) => ({ gear: { ...x.gear, [place]: next } }));
  const press = (id: string) => { put(toggle(mine.filter((x) => x !== 'none'), id)); setLast(id); };
  const count = opens(mine), says = none ? `That’s enough to begin. ${opens([])} of our exercises need no equipment at all.` : item ? `${item.says} You can do ${count} of our exercises here.` : a.gearNote[place] ? 'We’ll pass that on to your coach.' : null;
  const title = place === 'home' ? 'What do you have at home?' : place === 'gym' ? 'What does your gym have?' : 'What can you use outdoors?';
  return (
    <Frame title={title} why="Tap everything you can use. Each one opens up more exercises, and nothing here is needed." says={says} picture={item?.move} thing={item?.id}>
      <Choice label={place === 'outdoors' ? 'Nothing, just space' : place === 'gym' ? 'I’m not sure yet' : 'Nothing yet'} on={none} onPress={() => { put(none ? [] : ['none']); setLast(null); }} testID="on6-gear-none" />
      {GEAR[place].map((g) => (
        <View key={g.title} style={z.group}>
          <Txt role="bodyStrong" accessibilityRole="header">{g.title}</Txt>
          <View style={z.grid}>{g.items.map((id) => { const on = mine.includes(id), it = gearOf(id); return (
            <Pressable key={id} testID={`on6-gear-${id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={it.label} onPress={() => press(id)} style={({ pressed }) => [z.item, roomy && z.itemWide, on && z.chosen, pressed && z.pressed]}>
              <Image source={kitArt[id]} style={z.itemPic} resizeMode="contain" accessible={false} /><Txt role="body" style={roomy ? z.fill : z.centre}>{it.label}</Txt>{on ? <View style={z.itemTick}><Tick on /></View> : null}
            </Pressable>
          ); })}</View>
        </View>
      ))}
      <View style={z.group}>
        <Txt role="bodyStrong">Something else?</Txt>
        <Field value={a.gearNote[place]} onChangeText={(t) => set((x) => ({ gearNote: { ...x.gearNote, [place]: t } }))} placeholder="Type what it is" accessibilityLabel="Other equipment" testID="on6-gear-other" />
        <Link label="Say it instead" onPress={talk} testID="on6-gear-say" />
      </View>
    </Frame>
  );
}

/** The week itself is the answer: a training day has someone training in it, and a rest day has someone sitting down. */
export function Week() {
  const z = useZ();
  const { a, set } = useFlow(), roomy = useRoomy(), many = a.days.length >= 6, order = inOrder(a.days), [last, setLast] = useState<DayKey | null>(null), shown = last ?? order[0], about = shown ? daySays(shown, a.days) : null;
  const press = (id: DayKey) => { set((x) => ({ days: inOrder(toggle(x.days, id)), keepDays: false })); setLast(id); };
  return (
    <Frame title="Which days suit you?" why="Tap a day to train on it. We suggest at least two rest days a week, because your muscles rebuild between workouts." says={many && a.keepDays ? 'Your week, your call. Worn out one day? Skip it or tell your coach, and the plan carries on.' : weekSays(a.days)}>
      <View style={roomy ? z.group : z.week}>
        {DAYS.map((d) => {
          const on = a.days.includes(d.id), move = on ? dayMoves[order.indexOf(d.id)] : 'sit-to-stand', label = `${d.name}, ${on ? 'training' : 'rest'}`;
          const person = <Person move={move} phase={on ? undefined : 0} playing={false} size={roomy ? 72 : 84} style={roomy ? z.dayLinePic : z.dayPic} label={label} />;
          return (
            <Pressable key={d.id} testID={`on6-day-${d.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={() => press(d.id)} style={({ pressed }) => [roomy ? z.dayLine : z.day, on && (roomy ? z.chosen : z.dayOn), pressed && z.pressed]}>
              {roomy ? <>{person}<View style={z.fill}><Txt role="bodyStrong">{d.name}</Txt><Txt role="body" style={on ? z.green : z.soft}>{on ? 'Train' : 'Rest'}</Txt></View><Tick on={on} /></> : <><Txt role="bodyStrong" maxFontSizeMultiplier={1.1}>{d.short}</Txt>{person}<Txt role="body" maxFontSizeMultiplier={1.05} style={on ? z.green : z.soft}>{on ? 'Train' : 'Rest'}</Txt></>}
            </Pressable>
          );
        })}
      </View>
      {many && !a.keepDays ? (
        <View style={z.note} testID="on6-week-many">
          <Txt role="body">{a.days.length === 7 ? 'Seven days is a lot of training.' : 'Six days is a lot of training.'} Walking, stretching and sport still fit on rest days.</Txt>
          <Push small label="Make it five days" onPress={() => { set({ days: SUGGESTED }); setLast(null); }} testID="on6-week-five" />
          <Link label={`Keep all ${a.days.length === 7 ? 'seven' : 'six'}`} onPress={() => set({ keepDays: true })} testID="on6-week-keep" />
        </View>
      ) : null}
      {shown && about ? (
        <View style={z.dayAbout} testID="on6-day-about">
          <Person big move={about.train ? dayMoves[order.indexOf(shown)] : 'sit-to-stand'} phase={about.train ? undefined : 0} label={`${about.name}, ${about.train ? 'training' : 'rest'}`} style={z.dayAboutPic} testID="on6-person" />
          <View style={z.limitWords}><Txt role="bodyStrong">{`${about.name}: ${about.train ? 'train' : 'rest'}`}</Txt><Txt role="body">{about.says}</Txt></View>
        </View>
      ) : null}
      <Ask testID="on6-ask-enough" ask="How much is enough?" source={{ name: 'CDC activity guidance for adults', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' }}>The CDC says adults need muscle-strengthening activity on at least two days a week. Two good workouts count. A third gives you more practice.</Ask>
      <Ask testID="on6-ask-rest" ask="Why do rest days matter?" source={{ name: 'Phillips and others, 1997', url: 'https://doi.org/10.1152/ajpendo.1997.273.1.E99' }}>After you lift weights, your muscles go on rebuilding for up to two days. That was measured in a small study of eight people. Resting at least two days a week is our own suggestion.</Ask>
    </Frame>
  );
}

const TIMES: readonly Minutes[] = [20, 30, 45];
/** The time is shown as what fits in it: the very exercises, one by one. */
export function Time() {
  const z = useZ();
  const { a, set } = useFlow(), roomy = useRoomy(), minutes = a.minutes ?? 30, plan = buildPlan(a, minutes), before = minutes === 20 ? [] : buildPlan(a, minutes === 30 ? 20 : 30).moves.map((m) => m.id), added = plan.moves.filter((m) => !before.includes(m.id));
  const says = !a.minutes ? null : minutes === 20 ? 'The ones that matter most to you come first, so a short day still counts.' : added.length ? `The extra time adds ${list(added.map((m) => `the ${m.name.toLowerCase()}`))}.` : 'The extra time gives you longer rests and no rush.';
  return (
    <Frame title="How long do you have for a workout?" why="Choose the time you’ll really have on a normal day. On a busy one, you can always ask for the short version." says={says}>
      <View style={[z.times, roomy && z.stacked]} accessibilityRole="radiogroup">{TIMES.map((m) => { const on = a.minutes === m; return <Pressable key={m} testID={`on6-time-${m}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${m} minutes`} onPress={() => set({ minutes: m })} style={({ pressed }) => [z.time, on && z.chosen, pressed && z.pressed]}><Txt role="bodyStrong">{`${m} min`}</Txt><Txt role="body" style={z.soft}>{`${MOVES_IN[m]} exercises`}</Txt></Pressable>; })}</View>
      <View style={z.group}>
        <Txt role="bodyStrong">{`What fits in ${minutes} minutes`}</Txt>
        <View style={z.fits} testID="on6-fits">{plan.moves.map((m, i) => <View key={m.id} style={[z.fit, roomy && z.fitWide]}><Person move={m.id} playing={i === plan.moves.length - 1} size={roomy ? 96 : 110} style={roomy ? z.fitPicWide : z.fitPic} /><Txt role="body" style={roomy ? z.fill : z.centre}>{m.name}</Txt></View>)}</View>
      </View>
      <Ask testID="on6-ask-short" ask="Is a short workout worth it?" source={{ name: 'Gjestvang and others, 2021', url: 'https://doi.org/10.3389/fpsyg.2021.638928' }}>Yes, if it’s the one you’ll do. In a study of 250 new gym members, enjoying it was the strongest sign of who kept coming.</Ask>
    </Frame>
  );
}

/** The plan as it is, in order. The one being looked at opens, with the person doing it. */
export function PlanPage() {
  const z = useZ(), c = useC();
  const { a, set } = useFlow(), roomy = useRoomy(), plan = buildPlan(a), [open, setOpen] = useState<string | null>(plan.moves[0]?.id ?? null), [swap, setSwap] = useState(false);
  const days = inOrder(a.days).map((d) => DAYS.find((x) => x.id === d)!.name);
  const made = [a.goals.length ? `led by ${goalOf(a.goals[0]).echo}` : null, a.places.length ? `for training ${list(a.places.map((p) => placeOf(p).at))}` : null].filter(Boolean).join(', ');
  return (
    <Frame title={plan.name} why={`${days.length ? `${list(days)}, ` : ''}${plan.minutes} minutes each. ${made ? `${sentence(made)}.` : ''}`} next={plan.onHold ? 'Keep this plan for later' : 'Keep this plan'} bare ready>
      {plan.onHold ? <View style={z.warn} testID="on6-hold"><Txt role="bodyStrong">Get checked before you start</Txt><Txt role="body">You can read this plan now. It won’t offer to start until you tell us a clinician has seen you.</Txt>{plan.leftOut.map((l) => <Txt key={l.name} role="body">{`${l.name}: ${l.why.charAt(0).toLowerCase()}${l.why.slice(1)}`}</Txt>)}</View> : null}
      <View style={z.planList}>
        {plan.moves.map((x) => { const on = x.id === open, original = Object.keys(a.swaps).find((key) => a.swaps[key] === x.id) ?? x.id; return (
          <View key={x.id} style={[z.limit, on && z.chosen]}>
            <Pressable testID={`on6-move-${x.id}`} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => { setOpen(on ? null : x.id); setSwap(false); }} style={({ pressed }) => [z.move, pressed && z.pressed]}>
              {on ? null : <Person move={x.id} playing={false} size={56} style={z.movePic} />}
              <View style={z.fill}><Txt role="bodyStrong">{x.name}</Txt><Txt role="body" style={z.soft}>{amountOf(x)}</Txt></View><Icon name={on ? 'chevron-up' : 'chevron-down'} size={n.icon} color={c.ink} />
            </Pressable>
            {on ? <>
              <View style={[z.limitOpen, roomy && z.stacked]}>
                <Person big move={x.id} style={roomy ? z.picWide : z.planPic} testID="on6-person" />
                <View style={z.limitWords}><Txt role="body">{x.why}</Txt><Txt role="body">{x.weighted ? 'Your weight is found in your first workout.' : 'No weight needed.'}</Txt></View>
              </View>
              <View style={z.planMore}>
                {x.instead ? <Txt role="body" style={z.green}>{x.instead}</Txt> : null}
                {x.gentler ? <Txt role="body" style={z.green}>{x.gentler}</Txt> : null}
                {x.swaps.length ? swap ? <><Txt role="bodyStrong">Swap it for</Txt><View style={z.pills}>{x.swaps.map((to) => <Chip key={to} label={movementById[to].name} on={false} onPress={() => { set((was) => { const swaps = { ...was.swaps }; if (to === original) delete swaps[original]; else swaps[original] = to; return { swaps }; }); setSwap(false); setOpen(to); }} testID={`on6-swap-${to}`} />)}</View></> : <Link label="Swap this one" onPress={() => setSwap(true)} testID="on6-swap" /> : null}
              </View>
            </> : null}
          </View>
        ); })}
      </View>
      <View style={z.note}>
        <Txt role="bodyStrong">We don’t guess your weights</Txt><Txt role="body">A short assessment and your first workouts find your starting weights, so you never begin with something too heavy.</Txt>
        <Txt role="bodyStrong" style={z.apart}>The plan moves with you</Txt><Txt role="body">After each workout you say how hard it felt. The next one goes up, stays, or eases off. Sore, busy or traveling? Tell your coach and that day changes.</Txt>
      </View>
      {a.avoid ? <View style={z.note}><Txt role="bodyStrong">Told to avoid</Txt><Txt role="body">{`“${a.avoid}” Your coach goes through this with you first. Skip anything here that goes against it.`}</Txt></View> : null}
      <Credits />
    </Frame>
  );
}

const BUTTONS = [
  { id: 'apple', label: 'Continue with Apple', art: require('./assets/continue-with-apple.png'), ratio: 660 / 132 }, { id: 'google', label: 'Sign in with Google', art: require('./assets/sign-in-with-google.png'), ratio: 564 / 132 }, { id: 'facebook', label: 'Continue with Facebook', art: require('./assets/continue-with-facebook.png'), ratio: 568 / 124 },
] as const;
/** Each company's own button, as it supplies it. */
export function SignIn({ onDone }: { onDone: (id: (typeof BUTTONS)[number]['id']) => void }) {
  const z = useZ();
  return <View style={z.signIn}>{BUTTONS.map((b) => <Pressable key={b.id} testID={`on6-sign-${b.id}`} accessibilityRole="button" accessibilityLabel={b.label} onPress={() => onDone(b.id)} style={({ pressed }) => (pressed ? z.pressed : null)}><Image source={b.art} style={{ width: n.official, height: Math.round(n.official / b.ratio) }} resizeMode="contain" accessible={false} /></Pressable>)}<Txt role="body" style={[z.soft, z.centre]}>This preview doesn’t sign you in or save anything.</Txt></View>;
}
export function Save() {
  const z = useZ();
  const { a, set, next } = useFlow(), hold = onHold(a), health = a.areas.length > 0 || !!a.avoid;
  return (
    <Frame title="Keep your plan" why="Sign in and your plan, your workouts and your coach follow you to any phone. We get your name and email, nothing else." next="Look around first" tone="quiet" ready bare>
      {health ? (
        <View style={z.note}>
          <View style={z.consent}><View style={z.fill}><Txt role="bodyStrong">Save what I need to be careful with, too</Txt></View><Switch on={a.keepHealth} onPress={() => set((x) => ({ keepHealth: !x.keepHealth }))} label="Save what I need to be careful with, too" testID="on6-consent" /></View>
          <Txt role="body">Form keeps it privately in your account to prepare and explain your training choices. It isn’t advertised with, sold or shared. It doesn’t provide medical clearance.</Txt>
          <Txt role="body" style={z.soft}>{a.keepHealth ? 'It will be saved.' : hold ? 'If it’s off, it stays on this phone. Your plan still waits until you’ve been seen.' : 'If it’s off, it stays on this phone, so Form can still leave out what’s hard or sore.'}</Txt>
        </View>
      ) : null}
      <SignIn onDone={(id) => { set({ signedIn: id, name: a.name || 'Alex' }); next(); }} />
    </Frame>
  );
}
export function Name() {
  const { a, set } = useFlow();
  return (
    <Frame title={a.signedIn ? `Shall we call you ${a.name || '…'}?` : 'What should we call you?'} why={a.signedIn ? 'This came from your sign-in. Change it here if you go by something else.' : 'Your coach uses it to talk to you.'} next="Open my plan">
      <Field value={a.name} onChangeText={(name) => set({ name })} placeholder="Your first name" autoCapitalize="words" autoComplete="given-name" accessibilityLabel="Your name" testID="on6-name" />
    </Frame>
  );
}
