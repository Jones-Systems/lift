// 9. Clinical. Learn the lift in four steps. Help has a finish line: four short steps from a filmed set to training it alone,
// paid one at a time, each with checks a person signs off. You can stop, repeat or change trainer after any step.
// Learned from driving lessons: named skills, signed off one by one, and the file goes with you to another teacher.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { example, MOVE, TRAINERS, trainerOf, useAsk, wayOf, whenOf, type Ask, type Trainer, type Way } from './data';
import { AppMark, Btn, By, Checks, Disc, Enter, Fold, H, Hurts, Icon, Later, Line, Lnk, Screen, Shares, Sheet, T, Tag, Top, Undo, useNav, usePhone, useRoomy, V } from './kit';
import { Person } from './Person';
import { useSkin } from './skin';
import { Thumb } from './Still';
import { px, sp } from './tokens';

export const states = ['lifts', 'course', 'trainer', 'agree', 'booked', 'step', 'result', 'repeat', 'learned', 'hurts'] as const;
type At = (typeof states)[number];
type Step = { name: string; way: Way; long: string; goal: string; cue: string; checks: readonly { by: 'person' | 'app'; text: string }[] };
const STEPS: readonly Step[] = [
  { name: 'The hinge', way: 'video', long: '1 set', goal: 'Bend at the hips without a bar', cue: 'Hips back, knees soft.', checks: [{ by: 'person', text: 'Hips move before the knees' }, { by: 'person', text: 'Back stays long' }, { by: 'app', text: '10 reps logged' }] },
  { name: 'With the bar', way: 'call', long: '15 min', goal: '3 sets of 8 at 20 kg', cue: 'Keep the bar on your legs.', checks: [{ by: 'person', text: 'Bar stays close' }, { by: 'person', text: 'Same lowest point each rep' }, { by: 'app', text: '3 × 8 at 20 kg logged' }] },
  { name: 'Your weight', way: 'video', long: '1 set', goal: '3 sets of 10 at 30 kg', cue: 'Finish with three left in you.', checks: [{ by: 'person', text: 'Last rep looks like the first' }, { by: 'app', text: 'Two workouts at 30 kg' }] },
  { name: 'On your own', way: 'message', long: '1 question', goal: 'Know when to add and when to stop', cue: 'Add 2 kg when it stays steady.', checks: [{ by: 'person', text: 'You can say what you look out for' }, { by: 'app', text: 'Four weeks without a flag' }] },
];
const total = STEPS.reduce((n, x) => n + wayOf(x.way).price, 0);
const begin = (at?: string): Partial<Ask> => ({ need: 'start', way: 'video', shares: ['sets', 'camera'], ...(at && !['lifts', 'course', 'trainer', 'hurts'].includes(at) ? { who: 'b' as const } : {}), ...(at && ['booked', 'step', 'result', 'repeat', 'learned'].includes(at) ? { agreed: 12, status: 'booked' as const } : {}) });

export function V9({ start }: { start?: string }) {
  const nav = useNav<At>('lifts', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { calm, tall } = usePhone(), roomy = useRoomy();
  const [at, setAt] = useState(nav.at === 'learned' ? 4 : nav.at === 'step' || nav.at === 'result' || nav.at === 'repeat' ? 1 : 0), [see, setSee] = useState(Math.min(at, 3)), [sheet, setSheet] = useState<'stop' | 'way' | null>(null), [own, setOwn] = useState<Partial<Record<number, Way>>>({}), [going, setGoing] = useState(nav.at !== 'lifts');
  const who = trainerOf(a.who), step = STEPS[Math.min(at, 3)], shown = STEPS[see], wayAt = (i: number): Way => own[i] ?? STEPS[i].way, way = wayOf(wayAt(Math.min(at, 3)));
  const book = () => { act({ type: 'set', patch: { way: wayAt(at) } }); act({ type: 'agree', price: way.price }); act({ type: 'book' }); setGoing(true); nav.land('booked'); };

  /** The four steps as one line: done, now, to come. Tapping one shows it below. */
  const rail = (
    <View style={s.rail} accessibilityRole="tablist">
      <View style={[s.track, { backgroundColor: skin.deep }]} />
      {STEPS.map((x, i) => {
        const done = i < at, now = i === see;
        return (
          <Pressable key={x.name} testID={`step-${i + 1}`} accessibilityRole="tab" accessibilityState={{ selected: now }} accessibilityLabel={`Step ${i + 1}: ${x.name}${done ? ', done' : ''}`} onPress={() => setSee(i)} style={s.stop}>
            <View style={[s.knot, { backgroundColor: done ? skin.go : now ? skin.ink : skin.paper, borderColor: done ? skin.go : now ? skin.ink : skin.deep }]}>{done ? <Icon name="check" size={px.iconSmall} color={skin.onGo} /> : <T k="strong" c={now ? 'on' : 'ink'}>{String(i + 1)}</T>}</View>
            <T k="tag" c={now ? 'ink' : 'soft'} center>{x.name}</T>
          </Pressable>
        );
      })}
    </View>
  );
  const checks = (x: Step, marks?: readonly boolean[]) => <V g={2.5}>{x.checks.map((c, i) => <H key={c.text} g={3}>{marks ? <Icon name={marks[i] ? 'circle-check' : 'circle-dashed'} size={px.icon} color={marks[i] ? skin.go : skin.soft} /> : c.by === 'app' ? <AppMark size={px.discSmall} /> : <Disc who={a.who ?? 'b'} size={px.discSmall} />}<View style={s.grow}><T k="strong">{c.text}</T><T k="small" c="soft">{c.by === 'app' ? 'Counted by the app' : 'Judged by your trainer, a person'}</T></View></H>)}</V>;

  switch (nav.at) {
    case 'lifts': return (
      <Screen name="lifts" tabs="progress">
        <V g={5} style={s.first}>
          <V g={1}><T k="title" head>Your lifts</T><T k="small" c="soft">Reps × kg, best recent set</T></V>
          <V>{([['back-squat', 'Back squat', '10 × 40'], ['bench-press', 'Bench press', '10 × 30'], ['bent-over-row', 'Bent-over row', '12 × 30']] as const).map(([id, name, best]) => <Line key={id} left={<Thumb move={id} size={px.thumbSmall} />} title={name} right={<T k="number">{best}</T>} />)}</V>
          <V g={3} style={[s.panel, { backgroundColor: skin.person, borderRadius: skin.radius }]}>
            <H g={3}><Thumb move="romanian-deadlift" size={px.thumbSmall} /><View style={s.grow}><T k="head">{MOVE.name}</T><T k="small" c="soft">{going && at > 0 ? `Step ${at + 1} of 4 with ${who.name}` : 'In your plan since Monday. Not logged yet'}</T></View></H>
            <T>{going && at > 0 ? `Next: ${STEPS[Math.min(at, 3)].goal.toLowerCase()}.` : 'Learn it with a trainer in four short steps, then do it alone.'}</T>
            <Btn small label={going && at > 0 ? 'Go on' : 'See the four steps'} onPress={() => { setSee(Math.min(at, 3)); nav.go('course'); }} id="to-course" />
          </V>
          {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land('booked')} /> : null}
          <Lnk label="Something hurts" onPress={() => nav.go('hurts')} />
        </V>
      </Screen>
    );
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('lifts')))()} /></Screen>;
    case 'course': return (
      <Screen name="course" top={<Top onBack={nav.back ?? (() => nav.land('lifts'))} title={MOVE.name} />} foot={<Btn label={a.who ? `Step ${at + 1} for ${example(way.price)}` : 'Choose your trainer'} onPress={() => nav.go(a.who ? 'agree' : 'trainer')} id="go" />}>
        <V g={5}>
          {rail}
          <Enter key={see}><V g={4}>
            <V g={1}><T k="title" head>{shown.goal}</T><T k="small" c="soft">{see < at ? 'Done' : see === at ? 'Your next step' : `Opens after step ${see}`}</T></V>
            <H g={5} wrap><View><T k="number">{shown.long}</T><T k="small" c="soft">{wayOf(wayAt(see)).name}</T></View><View><T k="number">{`$${wayOf(wayAt(see)).price}`}</T><T k="small" c="soft">example price</T></View></H>
            {see >= at ? <Lnk label="Do this step another way" onPress={() => setSheet('way')} id="way" /> : null}
            <V g={2}><T k="head" head>Done when</T>{checks(shown)}</V>
          </V></Enter>
          <T k="small" c="soft">{`All four come to $${total} (example). You pay one step at a time and can stop after any of them.`}</T>
          {a.who ? <Lnk label={`Change from ${who.name}`} onPress={() => nav.go('trainer')} id="change-trainer" /> : null}
        </V>
        <Sheet open={sheet === 'way'} onClose={() => setSheet(null)} title={shown.name}>{(['message', 'video', 'call', 'visit'] as const).map((id) => { const w = wayOf(id); return <Line key={id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} on={wayAt(see) === id} onPress={() => { setOwn({ ...own, [see]: id }); setSheet(null); }} id={`way-${id}`} />; })}</Sheet>
      </Screen>
    );
    case 'trainer': return (
      <Screen name="trainer" pad={false} top={<Top onBack={nav.back ?? (() => nav.land('course'))} title="Compare trainers" />} foot={<Btn disabled={!a.who} label={a.who ? `Go on with ${who.name}` : 'Choose one'} onPress={() => nav.go('agree')} id="to-agree" />}>
        {roomy ? <View style={{ paddingHorizontal: skin.gutter }}>{TRAINERS.map((x) => <Line key={x.id} left={<Disc who={x.id} />} title={x.name} detail={`${x.works}. ${x.style}. Next free: ${x.free.toLowerCase()}`} on={a.who === x.id} onPress={() => act({ type: 'set', patch: { who: x.id } })} id={`who-${x.id}`} />)}</View> : <View style={s.table}>
          <View style={[s.heads, { paddingLeft: skin.gutter }]}><View style={s.headTop} />{['Teaches', 'Style', 'Next free'].map((x) => <View key={x} style={s.cell}><T k="tag" c="soft">{x}</T></View>)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: skin.gutter }}>
            {TRAINERS.map((x) => { const on = a.who === x.id; return (
              <Pressable key={x.id} testID={`who-${x.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => act({ type: 'set', patch: { who: x.id as Trainer } })} style={[s.column, { backgroundColor: on ? skin.person : 'transparent', borderRadius: skin.radius }]}>
                <View style={s.headTop}><Disc who={x.id} /><T k="strong">{x.name}</T></View><View style={s.cell}><T k="small">{x.works}</T></View><View style={s.cell}><T k="small">{x.style}</T></View><View style={s.cell}><T k="small">{x.free}</T></View>
              </Pressable>); })}
          </ScrollView>
        </View>}
        <V g={2} style={{ paddingHorizontal: skin.gutter, paddingTop: sp(4) }}><H g={2} wrap={roomy}><Tag>Sample trainers</Tag><T k="small" c="soft" style={s.grow}>Listed in no order. Nobody pays to be first.</T></H><Fold label="How trainers are checked"><Checks version={9} /></Fold></V>
      </Screen>
    );
    case 'agree': return (
      <Screen name="agree" top={<Top onBack={nav.back ?? (() => nav.land('course'))} title={`Step ${at + 1} of 4`} />} foot={<Btn label={`Book this step for ${example(way.price)}`} onPress={book} id="book" />}>
        <V g={5}><V g={3}><T k="title" head>{`${step.name}, with ${who.name}`}</T><H g={6} wrap><View><T k="huge">{`$${way.price}`}</T><T k="small" c="soft">example, this step only</T></View><View><T k="huge">{step.long.split(' ')[0]}</T><T k="small" c="soft">{`${step.long.split(' ').slice(1).join(' ')}, ${way.name.toLowerCase()}`}</T></View></H></V>
          <V g={1}><T>{`${way.when}. ${way.cancel}.`}</T><T>If the checks aren’t met, you do the step again for half the price, or stop.</T></V>
          <V><T k="head" head>{`${who.name} can see`}</T><Shares api={api} ids={['sets', 'camera', 'history']} /></V></V>
      </Screen>
    );
    case 'booked': return (
      <Screen name="booked" tabs="plan" foot={<Later label={wayAt(at) === 'video' ? 'filmed and checked' : 'it is time'} onPress={() => { if (wayAt(at) === 'call') nav.go('step'); else { act({ type: 'answer' }); nav.land('result'); } }} />}>
        <V g={5} style={s.first}><V g={1}><T k="title" head>{`Step ${at + 1} is in your plan`}</T><T k="small" c="soft">{`${whenOf(a)} · ${way.name.toLowerCase()} with ${who.name}`}</T></V>
          <By who={who.id} note="A person. Teaches all four steps" /><T k="lead">{step.goal}</T>
          <V g={1}><By who="app" note="The app. Shows the cue and counts" size={px.discSmall} /><T>{step.cue}</T></V>
          {a.undo ? <Undo api={api} /> : null}
          <H g={5} wrap>{wayAt(at) === 'call' || wayAt(at) === 'visit' ? <Lnk label="Another time" onPress={() => act({ type: 'move', slot: a.slot === 'fri' ? 'sat' : 'fri' })} id="move" /> : null}<Lnk label="Cancel this step" onPress={() => { act({ type: 'cancel' }); nav.land('lifts'); }} id="cancel" /></H></V>
      </Screen>
    );
    case 'step': return (
      <Screen name="step" pad={false} foot={<Later label="the call ends" onPress={() => { act({ type: 'answer' }); nav.land('result'); }} />}>
        <View style={{ paddingHorizontal: skin.gutter }}><By who={who.id} note="A person, on a live call. 15 min" right={<Tag>Sample</Tag>} /></View>
        <Person room={skin.quiet} label="What this step looks like" playing={!calm} at={0.45} style={[s.stage, { height: tall ? px.clip : px.stageLeast }]} />
        <V g={4} style={{ paddingHorizontal: skin.gutter }}><V g={1}><T k="title" head>{step.goal}</T><T>{step.cue}</T></V>{checks(step, step.checks.map((_, i) => i !== 1))}<Lnk label="Something hurts" onPress={() => nav.go('hurts')} /></V>
      </Screen>
    );
    case 'result': case 'repeat': {
      const again = nav.at === 'repeat';
      return (
        <Screen name={nav.at} top={<Top onBack={again ? nav.back ?? (() => nav.land('result')) : undefined} title={`Step ${Math.min(at, 3) + 1} of 4`} />} foot={again ? <Btn label={`Do it again for ${example(way.price / 2)}`} onPress={() => { act({ type: 'agree', price: way.price / 2 }); act({ type: 'book' }); nav.land('booked'); }} id="repeat-pay" /> : <Btn label={at >= 3 ? 'Finish' : 'Go on to the next step'} onPress={() => { const next = at + 1; setAt(next); setSee(Math.min(next, 3)); if (next > 3) nav.land('learned'); else { act({ type: 'reset', to: { ...a, status: 'draft', agreed: null, undo: null } }); nav.land('course'); } }} id="next-step" />}>
          <V g={5}>
            <By who={who.id} note="A person. Checked this step" right={<Tag>Sample</Tag>} />
            {again ? <><T k="title" head>One check is still open</T><T>{at === 1 ? '“Your lowest point moved from rep to rep. Stay at 20 kg for another week and stop at the same spot each time.”' : '“Nearly there. Give the open one another week, then show me again.”'}</T>{checks(step, step.checks.map((_, i) => i !== 1))}<V><Line title="Go on anyway" detail="Your choice. The open check moves to the next step" onPress={() => { setAt(Math.min(at + 1, 3)); setSee(Math.min(at + 1, 3)); act({ type: 'reset', to: { ...a, status: 'draft', agreed: null, undo: null } }); nav.land('course'); }} id="anyway" /><Line title="Practise with the app only" detail="Free. Form’s coach shows the same cue" onPress={() => nav.land('lifts')} id="app-only" /></V></>
              : <><T k="title" head>{`${step.name}: done`}</T>{checks(step, step.checks.map(() => true))}<V g={1} style={[s.panel, { backgroundColor: skin.person, borderRadius: skin.radius }]}><T k="small" c="soft">New on your set screen</T><T k="head">{step.cue}</T><T k="small" c="soft">{`From ${who.name}. The app’s coach uses it from now on.`}</T></V>
                <V><Lnk label="If a check isn’t met" onPress={() => nav.go('repeat')} id="to-repeat" /><Lnk label="Stop, or change trainer" onPress={() => setSheet('stop')} id="stop" /></V></>}
          </V>
          <Sheet open={sheet === 'stop'} onClose={() => setSheet(null)} title="After this step"><Line title="Go on with someone else" detail="They get your checks and cues, so you don’t start over" onPress={() => { setSheet(null); setAt(Math.min(at + 1, 3)); setSee(Math.min(at + 1, 3)); act({ type: 'swap' }); nav.land('trainer'); }} id="someone-else" /><Line title="Stop here" detail="You keep your cues. Nothing more to pay" onPress={() => { setSheet(null); setAt(at + 1); act({ type: 'clear-undo' }); nav.land('lifts'); }} id="stop-here" /></Sheet>
        </Screen>
      );
    }
    case 'learned': return (
      <Screen name="learned" tabs="progress" room={skin.person} foot={<Btn label="Back to your lifts" onPress={() => { setGoing(false); nav.land('lifts'); }} id="to-lifts" />}>
        <V g={5} style={s.first}><T k="title" head>You do this one on your own now.</T><H g={6} wrap><View><T k="huge">10 × 30</T><T k="small" c="soft">reps × kg</T></View><View><T k="huge">4 of 4</T><T k="small" c="soft">steps</T></View></H>
          <V g={2}><T k="head" head>What stays with you</T>{STEPS.map((x) => <T key={x.name}>{x.cue}</T>)}</V>
          <T k="small" c="soft">{`${who.name} no longer sees your sets. If the movement changes, the app will ask whether you want them to look again.`}</T><Lnk label="Learn another lift this way" onPress={() => { setAt(0); setSee(0); act({ type: 'reset', to: { need: 'start', way: 'video' } }); nav.land('course'); }} id="another" /></V>
      </Screen>
    );
  }
}
const s = StyleSheet.create({
  grow: { flex: 1 }, first: { paddingTop: sp(3) }, panel: { padding: sp(4) }, rail: { flexDirection: 'row', paddingTop: sp(2) }, track: { position: 'absolute', left: px.eighth, right: px.eighth, top: sp(2) + px.day / 2 - 1, height: px.rail }, stop: { flex: 1, alignItems: 'center', gap: sp(1.5), minHeight: px.target }, knot: { width: px.day, height: px.day, borderRadius: px.day, borderWidth: px.ring, alignItems: 'center', justifyContent: 'center' },
  table: { flexDirection: 'row' }, heads: { width: px.columnHead }, headTop: { height: px.face, justifyContent: 'center', gap: sp(1) }, cell: { height: px.columnHead * 0.9, justifyContent: 'flex-start', paddingTop: sp(2) }, column: { width: px.column, paddingHorizontal: sp(3) }, stage: { marginVertical: sp(3) },
});
