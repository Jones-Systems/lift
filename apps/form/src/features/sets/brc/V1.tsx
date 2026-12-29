// 1. Standard: the workout answers back. Nothing is asked. A line under today's workout takes one word, and the workout
// itself changes where it stands: old numbers struck through, new ones beside them, Undo in the same place.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fullBody, levelName, minutesAt, movesAt, planFor, saidFor, TODAY, wayBack, weekOf, whyFor, wordFor, easyTen, dose, load, understand, type Level, type Move, type Plan, type Reason, type Sign } from './data';
import { Btn, CarePage, Chip, Enter, Go, Page, Row, s, Say, SignCheck, T, useGlide, useLook, useRoomy, useStory } from './kit';

type Story = { reason: Reason | null; plan: Plan; care: Sign[]; view: 'today' | 'monday' };
const words: Reason[] = ['sleep', 'ill', 'worn', 'life'];
const short: Record<string, string> = { sleep: 'Slept badly', ill: 'A cold', worn: 'Worn out', life: 'Hard time' };
const START: Story = { reason: null, plan: planFor('fine'), care: [], view: 'today' };
function first(state: string): Story {
  if (state === 'lighter') return { ...START, reason: 'sleep', plan: planFor('sleep') };
  if (state === 'easy') return { ...START, reason: 'worn', plan: planFor('worn') };
  if (state === 'rest' || state === 'back') return { ...START, reason: 'ill', plan: planFor('ill'), view: state === 'back' ? 'monday' : 'today' };
  if (state === 'care') return { ...START, care: ['fever'] };
  return START;
}

export function V1({ state }: { state: string }) {
  const story = useStory(first(state)), look = useLook(), [open, setOpen] = useState(state === 'open'), [checking, setChecking] = useState(state === 'check'), [lost, setLost] = useState('');
  const { reason, plan, care, view } = story.now, level = plan.today;
  const say = (word: Reason) => { setLost(''); if (word === 'ill') { setChecking(true); return; } setOpen(false); story.change({ reason: word, plan: planFor(word) }); };
  const typed = (text: string) => { const heard = understand(text); if (heard.signs.length) story.change({ care: heard.signs }); else if (heard.reason) say(heard.reason); else setLost(text); };
  const pick = (next: Level) => story.change({ plan: { ...plan, today: next } });
  const undo = () => { story.undo(); setOpen(false); setChecking(false); };

  if (care.length) return <CarePage reported={care} onMistake={() => story.undo()} onDone={() => story.set({ ...START, reason: 'ill', plan: planFor('ill') })} />;
  if (view === 'monday') return <Monday onBack={() => story.change({ view: 'today' })} />;

  const week = weekOf(plan), later = week.find((d) => d.key === 'Sat');
  const resting = level === 'rest';
  return (
    <Page name={resting ? 'Today: resting' : reason ? 'Today, changed' : 'Today'} tab="today" color={resting ? look.quiet : undefined}
      foot={resting ? <Btn kind="quiet" label="See Monday" onPress={() => story.change({ view: 'monday' })} style={st.onQuiet} testID="see-monday" /> : <Btn label={level === 'easy' ? 'Start the ten minutes' : 'Start'} testID="start" />}>
      <View style={s.gap4}>
        <T r="small" color={look.soft}>{TODAY}</T>
        <T r="title" header live>{resting ? 'Rest today' : level === 'easy' ? 'Ten easy minutes' : 'Full-body strength'}</T>
        {resting ? null : (
          <Row gap={8} style={st.length}>
            {level !== 'planned' ? <T struck color={look.soft}>42 minutes</T> : null}
            <T r="strong">{`${minutesAt(level)} minutes`}</T>
          </Row>
        )}
      </View>

      {reason ? (
        <Enter key={`${reason}${level}`} style={[st.why, { backgroundColor: resting ? look.card : look.wash, borderRadius: look.round }]}>
          <T testID="why"><T r="strong">{`You said ${saidFor[reason]}. `}</T>{level === plan.today && level === planFor(reason).today ? whyFor(reason) : level === 'planned' ? 'You kept the full workout. That’s your call.' : 'You picked this one. The rest of the week stays as shown.'}</T>
          <Go label="Undo" icon="undo-2" onPress={undo} testID="undo" />
        </Enter>
      ) : null}

      {level === 'planned' || level === 'lighter' ? <Moves level={level} /> : level === 'easy' ? <Easy /> : (
        <View style={st.block}>
          <T r="head">Nothing to make up</T>
          <T>Both workouts are let go, not saved up. Your plan carries on from here when you do.</T>
        </View>
      )}

      {reason ? (
        <View style={st.block}>
          <T r="strong">Rather have</T>
          <Row wrap gap={8}>{(['planned', 'lighter', 'easy', 'rest'] as const).filter((x) => x !== level && !(reason === 'ill' && x === 'planned')).map((x) => <Chip key={x} label={x === 'easy' ? 'Ten easy' : levelName[x]} onPress={() => pick(x)} testID={`pick-${x}`} style={resting ? st.onQuiet : null} />)}</Row>
          {later ? <T color={look.soft}>{`Saturday: ${later.title}${later.minutes ? `, ${later.minutes} minutes` : ''}${later.note ? `, ${later.note}` : ''}.`}</T> : null}
        </View>
      ) : (
        <View style={st.block}>
          {open || checking ? null : <Go label="Not up to it today?" icon="chevron-down" onPress={() => setOpen(true)} testID="open" />}
          {open && !checking ? (
            <Enter style={s.gap12}>
              <T r="strong">Say it in a word</T>
              <Row wrap>{words.map((w) => <Chip key={w} label={short[w]} onPress={() => say(w)} testID={`say-${w}`} />)}</Row>
              <Say placeholder="Or in your own words" onSend={typed} testID="typed" />
              {lost ? <T color={look.soft} live>{`I couldn’t place “${lost}”. Pick the nearest word, or just choose Rest.`}</T> : null}
              {lost ? <Row><Chip label="Rest" onPress={() => { setLost(''); setOpen(false); story.change({ reason: 'life', plan: planFor('life') }); }} /></Row> : null}
            </Enter>
          ) : null}
          {open || checking ? null : <T color={look.soft}>Saturday: Upper body, 30 minutes.</T>}
          {checking ? <Enter><SignCheck title={`${wordFor.ill}. Any of these too?`} onDone={(found) => { setChecking(false); story.change({ care: found }); }} onNone={() => { setChecking(false); setOpen(false); story.change({ reason: 'ill', plan: planFor('ill') }); }} /></Enter> : null}
        </View>
      )}
    </Page>
  );
}

/** Each movement keeps its place. What changed is struck through with the new number beside it. */
function Moves({ level, base = fullBody, next = movesAt(level) }: { level: Level; base?: readonly Move[]; next?: readonly Move[] }) {
  const look = useLook(), glide = useGlide(), roomy = useRoomy();
  return (
    <View style={st.moves}>
      {base.map((m) => {
        const now = next.find((x) => x.id === m.id), changed = !!now && (now.sets !== m.sets || now.kg !== m.kg);
        return (
          <View key={m.id} style={[roomy ? s.gap4 : s.between, st.move, { opacity: now ? 1 : 0.55 }, glide('opacity')]}>
            <T r="strong" struck={!now} style={s.shrink}>{m.name}</T>
            {now ? (
              <Row gap={8} wrap style={roomy ? null : st.right}>
                {changed ? <T r="small" struck color={look.soft}>{now.kg !== m.kg ? `${m.sets} × ${m.reps} · ${m.kg}` : dose(m)}</T> : null}
                <T r={changed ? 'smallStrong' : 'small'} color={changed ? look.accent : look.ink}>{`${dose(now)} · ${load(now)}`}</T>
              </Row>
            ) : <T r="small" color={look.soft}>left out today</T>}
          </View>
        );
      })}
    </View>
  );
}
function Easy() {
  const look = useLook();
  return <View style={st.moves}>{easyTen.map((m) => <View key={m.name} style={[s.between, st.move]}><T r="strong" style={s.shrink}>{m.name}</T><T r="small" color={look.soft}>{`${m.minutes} min`}</T></View>)}</View>;
}

/** Later: Monday, the first workout back, shown in the same way as any changed workout. */
function Monday({ onBack }: { onBack: () => void }) {
  const look = useLook(), step = wayBack(5)[0], [how, setHow] = useState<'ask' | 'better' | 'more' | 'doctor'>('ask');
  return (
    <Page name="Monday: first one back" onBack={onBack} backLabel="Today" foot={how === 'better' ? <Btn label="Start" /> : undefined}>
      <View style={s.gap4}>
        <T r="small" color={look.soft}>Monday 18 January</T>
        <T r="title" header>{how === 'more' ? 'Take the time you need' : 'First one back'}</T>
      </View>
      {how === 'ask' ? (
        <Enter style={st.block}>
          <T>You rested since Thursday with a cold. A date doesn’t decide this, you do. How is it now?</T>
          <Btn label="I’m better" onPress={() => setHow('better')} testID="better" />
          <Btn kind="quiet" label="Not yet" onPress={() => setHow('more')} testID="not-yet" />
          <Go label="It turned into something serious" onPress={() => setHow('doctor')} testID="serious" />
        </Enter>
      ) : how === 'better' ? (
        <Enter style={st.block}>
          <T>{`${step.minutes} minutes, with lighter weights. Your usual weights come back over the next three workouts.`}</T>
          <Moves level="lighter" next={step.moves} />
          <T color={look.soft}>Stop if you feel worse than when you began. Resting again is fine.</T>
        </Enter>
      ) : how === 'more' ? (
        <Enter style={st.block}><T>Workouts stay put away. No reminders. The line on Today will still be here.</T><Btn kind="quiet" label="Back to Today" onPress={onBack} /></Enter>
      ) : (
        <Enter style={st.block}><T r="strong">Ask your doctor before you train again.</T><T>After a serious illness or a hospital stay, they can tell you when and how to start. Form keeps workouts away until you say they’ve agreed.</T><Btn kind="quiet" label="Back to Today" onPress={onBack} /></Enter>
      )}
    </Page>
  );
}

const st = StyleSheet.create({
  length: { minHeight: 28 }, why: { padding: 18, paddingBottom: 6, marginTop: 14, gap: 0 }, moves: { marginTop: 16, gap: 0 }, move: { minHeight: 44 }, right: { justifyContent: 'flex-end' },
  block: { marginTop: 20, gap: 12 }, onQuiet: { backgroundColor: '#ffffff' },
});
