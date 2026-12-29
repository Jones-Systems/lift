// 6. Tomorrow, around your training. The evening before, tomorrow is laid out hour by hour with the workout in it and food
// on either side. Move the training and the meals move with it. Learned from travel itineraries, where one change re-plans
// the rest of the day and says what it did.
import { Button, Chip, Did, Frame, Head, Ico, Link, Rise, Side, Steps, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { cap, MEALS, mealRange, say, START_PREFS, type Base, type MealId } from './model';
import type { TakeProps } from '.';

type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
type When = 'early' | 'noon' | 'evening' | 'rest';
type Out = 'out';
type State = Base & Readonly<{ when: When; meals: Readonly<Partial<Record<Slot, MealId | Out | 'milk'>>>; people: number; ready: boolean; tonight: boolean; after: null | 'had' | 'other'; swapped: boolean }>;
type Row = Readonly<{ at: string; slot: Slot | 'train'; why?: string }>;
const DAY: Record<When, readonly Row[]> = {
  early: [{ at: '7:00', slot: 'snack', why: 'if you like' }, { at: '7:30', slot: 'train' }, { at: '8:30', slot: 'breakfast', why: 'moved to after training' }, { at: '12:30', slot: 'lunch' }, { at: '6:30', slot: 'dinner' }],
  noon: [{ at: '7:30', slot: 'breakfast' }, { at: '12:00', slot: 'train' }, { at: '1:00', slot: 'lunch', why: 'moved to after training' }, { at: '6:30', slot: 'dinner' }],
  evening: [{ at: '7:30', slot: 'breakfast' }, { at: '12:30', slot: 'lunch' }, { at: '3:30', slot: 'snack', why: 'since dinner’s late' }, { at: '5:45', slot: 'train' }, { at: '7:00', slot: 'dinner' }],
  rest: [{ at: '8:30', slot: 'breakfast' }, { at: '12:30', slot: 'lunch' }, { at: '6:30', slot: 'dinner' }],
};
const WHEN: Record<When, string> = { early: '7:30 in the morning', noon: 'Noon', evening: '5:45 in the evening', rest: 'No training' };
const OPTIONS: Record<Slot, readonly (MealId | Out | 'milk')[]> = { breakfast: ['yogurt', 'eggs', 'oats', 'peanut'], lunch: ['lentil', 'chicken', 'tuna', 'out'], dinner: ['salmon', 'tofu', 'pasta', 'out'], snack: ['milk', 'yogurt', 'peanut'] };
const name = (id: MealId | Out | 'milk') => (id === 'out' ? 'Eating out' : id === 'milk' ? 'A glass of milk and a banana' : MEALS[id].name);
const shortName = (id: MealId | Out | 'milk') => (id === 'out' ? 'Eating out' : id === 'milk' ? 'Milk and a banana' : MEALS[id].short);
const range = (id: MealId | Out | 'milk') => (id === 'milk' ? [7, 11] as const : id === 'out' ? null : mealRange(id));
const TONIGHT: Partial<Record<MealId | Out | 'milk', string>> = { salmon: 'Take the salmon out of the freezer', tofu: 'Press the tofu, or don’t', pasta: 'Take the ground beef out of the freezer', out: 'Nothing to get ready' };

function launch(start: string | null): State {
  const base: State = { prefs: { ...START_PREFS, lead: 'palms', aim: null }, view: 'home', open: null, when: 'evening', meals: { breakfast: 'yogurt', lunch: 'lentil', dinner: 'salmon', snack: 'milk' }, people: 1, ready: false, tonight: false, after: null, swapped: false };
  switch (start) {
    case 'plan': return { ...base, view: 'plan' };
    case 'moved': return { ...base, view: 'plan', when: 'early' };
    case 'two': return { ...base, view: 'plan', open: 'dinner', people: 2 };
    case 'empty': return { ...base, view: 'plan', when: 'rest', meals: {} };
    case 'after': return { ...base, view: 'after', ready: true, tonight: true };
    case 'week': return { ...base, view: 'week' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}

export function Tomorrow({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="plan" place="Food is part of tomorrow on Plan, either side of your training.">
      {now.view === 'plan' ? <Day kept={kept} /> : now.view === 'after' ? <After kept={kept} /> : now.view === 'week' ? <Week kept={kept} /> : <Home kept={kept} />}
    </Frame>
  );
}

function Home({ kept }: { kept: Kept<State> }) {
  const { big } = useLook(), { now, go } = kept, dinner = now.meals.dinner;
  return (
    <V s="px22 pt18 pb24 g26">
      <Head note="Wednesday evening" title="Tomorrow is a training day." choices={() => go('choices')} />
      <T r="lead">{`Lower body at 5:45. ${now.ready && dinner ? `${name(dinner)} after.` : 'Dinner would be around seven.'}`}</T>
      {now.ready ? (
        <Rise s="bg:tint r28 px20 py18 g8"><T r="small" c="soft">The one thing for tonight</T><Job kept={kept} /></Rise>
      ) : <Button id="v6-open" label="Plan the food around it" onPress={() => go('plan')} />}
      <V s="row wrap gx24">{now.ready ? <Link id="v6-again" label="See tomorrow" icon="chevron-right" onPress={() => go('plan')} /> : null}{now.ready ? <Link id="v6-after" label="Tomorrow, after training" icon="chevron-right" onPress={() => go('after')} /> : null}<Link id="v6-week" label="Last week’s dinners" icon="chevron-right" onPress={() => go('week')} /></V>
      <V s="g14 pt4">
        <T r="head">After that</T>
        {[['Friday', 'Rest', 'Dinner is wide open'], ['Saturday', 'Full body, 9:00 AM', 'Breakfast comes after']].map(([d, what, food]) => <V key={d} s={big ? 'g2' : 'row g14'}><V s={big ? '' : 'w86'}><T r="strong">{d}</T></V><V s={big ? '' : 'f1'}><T>{what}</T><T r="small" c="soft">{food}</T></V></V>)}
      </V>
    </V>
  );
}
function Job({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept, job = TONIGHT[now.meals.dinner ?? 'out'] ?? 'Nothing to get ready';
  return <Tap id="v6-job" label={job} role="checkbox" on={now.tonight} onPress={() => change({ tonight: !now.tonight })} s="row center g12"><V s={`w28 h28 r14 center mid ${now.tonight ? 'bg:main' : 'bd2:edge'}`}>{now.tonight ? <Ico n="check" c="onMain" px={16} /> : null}</V><T r="head" style={{ flexShrink: 1 }} c={now.tonight ? 'soft' : 'ink'}>{job}</T></Tap>;
}

/** The day in order. Training is the fixed point; everything else can be touched and changed where it stands. */
function Day({ kept }: { kept: Kept<State> }) {
  const { big, short } = useLook(), { now, change, go } = kept, { when, meals } = now, lead = now.prefs.lead, blank = !meals.breakfast && !meals.lunch && !meals.dinner;
  const move = (to: When) => change({ when: to, open: null }, { at: 'train', text: to === 'rest' ? 'Training off. Meals back to usual times' : to === 'early' ? 'Breakfast now comes after' : to === 'noon' ? 'Lunch now comes after' : 'Dinner now comes after' });
  return (
    <V s="pt18 pb24 g14">
      <V s="px22"><Head back="Plan" onBack={() => go('home')} choices={() => go('choices')} title="Thursday" /></V>
      {blank ? <V s="mx22 bg:quiet r24 px18 py16 g10"><T>No training and nothing planned. It can stay that way.</T><V s="row wrap g8"><Chip id="v6-last" icon="repeat" label="Same as last Thursday" onPress={() => change({ meals: { breakfast: 'eggs', lunch: 'tuna', dinner: 'pasta' } }, { at: 'train', text: 'Filled from last Thursday' })} /></V></V> : null}
      <V s="g4">{DAY[when].map((row) => {
        if (row.slot === 'train') return (
          <Rise key="train"><V s="bg:tint px22 py16 g6">
            <V s={big ? 'g2' : 'row g14'}><V s={big ? '' : 'w72'}><T r="head" c="main">{row.at}</T></V><V s="f1 g2"><T r="head">Lower body</T><T c="soft">35 minutes. You start it.</T></V></V>
            <V s={big ? '' : 'ml86'}><Link id="v6-move" label={now.open === 'train' ? 'Leave it there' : 'Move training'} onPress={() => change({ open: now.open === 'train' ? null : 'train' })} /></V>
            {now.open === 'train' ? <Rise s="row wrap g8">{(Object.keys(WHEN) as When[]).filter((w) => w !== when).map((w) => <Chip key={w} id={`v6-when-${w}`} label={WHEN[w]} onPress={() => move(w)} />)}</Rise> : null}
            <Did at="train" />
          </V></Rise>
        );
        const slot = row.slot, id = meals[slot], open = now.open === slot, r = id ? range(id) : null;
        if (!id) return <Tap key={slot} id={`v6-${slot}`} label={`${cap(slot)}, nothing planned`} onPress={() => change({ meals: { ...meals, [slot]: OPTIONS[slot][0] }, open: slot })} s="row g14 px22 py8"><V s={big ? '' : 'w72'}><T r="head" c="soft">{row.at}</T></V><T c="soft">{`${cap(slot)}, whatever you like`}</T></Tap>;
        return (
          <Rise key={slot}>
            <Tap id={`v6-${slot}`} label={`${row.at}, ${slot}: ${name(id)}. Change`} onPress={() => change({ open: open ? null : slot })} s={`px22 py10 ${big ? 'g2' : 'row g14'}`}>
              <V s={big ? '' : 'w72'}><T r="head" c="soft">{row.at}</T></V>
              <V s="f1 g2"><T r="strong">{short ? shortName(id) : name(id)}</T><T r="small" c="soft">{[r ? cap(say(r, lead)) : 'Fish, chicken, tofu or beans if you see them', row.why].filter(Boolean).join(', ')}</T></V>
              {big ? null : <V s="pt4"><Ico n={open ? 'chevron-up' : 'chevron-down'} c="soft" px={18} /></V>}
            </Tap>
            {open ? (
              <Rise s="px22 pb10 g12">
                <Side>{OPTIONS[slot].filter((x) => x !== id).map((x) => <Chip key={x} id={`v6-to-${x}`} label={shortName(x)} onPress={() => change({ meals: { ...meals, [slot]: x }, open: null, tonight: false }, { at: slot, text: `${name(x)} instead` })} />)}</Side>
                {slot === 'dinner' && id !== 'out' ? <V s="bg:quiet r24 px16 py14 g8"><V s="row wrap center between g8"><T r="strong">Cooking for</T><Steps id="v6-people" what="people" value={['', 'one', 'two', 'three', 'four'][now.people]} less={now.people > 1} more={now.people < 4} onLess={() => change({ people: now.people - 1 })} onMore={() => change({ people: now.people + 1 })} /></V><T>{shopping(id as MealId, now.people)}</T>{now.people > 1 ? <T r="small" c="soft">Only your own plate is kept. Theirs isn’t noted anywhere.</T> : null}</V> : null}
              </Rise>
            ) : null}
            <V s={big ? 'px22' : 'px22 ml86'}><Did at={slot} /></V>
          </Rise>
        );
      })}</V>
      {blank ? null : <V s="px22 pt4"><Button id="v6-ready" label={now.ready ? 'Back to Plan' : 'That’s tomorrow'} onPress={() => change({ ready: true, view: 'home', open: null })} /></V>}
    </V>
  );
}
function shopping(id: MealId, n: number): string {
  if (id === 'salmon') return `${n * 5} oz of salmon, ${n === 1 ? 'a potato' : `${n} potatoes`}, ${n === 1 ? 'one pepper' : `${n} peppers`}.`;
  if (id === 'tofu') return `${n === 1 ? 'A third of a block' : n === 2 ? 'Two thirds of a block' : n === 3 ? 'A block' : 'A block and a third'} of firm tofu, ${n * 2} oz of dry noodles, broccoli.`;
  return `${n * 3} oz of ground beef, ${n * 3} oz of dry spaghetti, tomatoes.`;
}

function After({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, id = now.meals.dinner ?? 'salmon', r = range(id);
  return (
    <V s="px22 pt18 pb24 g22">
      <Head choices={() => go('choices')} note="Thursday, 6:25 PM" back="Plan" onBack={() => go('home')} title={now.after ? 'Enjoy the evening.' : 'Training’s done. Dinner’s next.'} />
      {now.after ? <><Did at="after" /><T c="soft">{now.after === 'had' ? 'That’s all. Saturday is the next training day, so the next question is on Friday evening.' : 'No need to say what. Plans are allowed to change.'}</T><Link id="v6-to-week" label="Last week’s dinners" icon="chevron-right" onPress={() => go('week')} /></> : (
        <>
          <V s="bg:tint r28 px20 py18 g6"><T r="head">{name(id)}</T>{r ? <T c="soft">{cap(say(r, now.prefs.lead))}</T> : null}<T r="small" c="soft">{now.tonight ? 'You got it ready last night.' : 'Not ready? Eggs on toast takes five minutes.'}</T></V>
          <V s="g10"><Button id="v6-had" label="Having it" onPress={() => change({ after: 'had' }, { at: 'after', text: 'Dinner as planned' })} /><Button id="v6-other" tone="line" label="Something else tonight" onPress={() => change({ after: 'other' }, { at: 'after', text: 'Changed, and that’s fine' })} /></V>
        </>
      )}
    </V>
  );
}
function Week({ kept }: { kept: Kept<State> }) {
  const { go, change } = kept;
  return (
    <V s="px22 pt18 pb24 g20">
      <Head back="Plan" onBack={() => go('home')} choices={() => go('choices')} title="Dinners after training" />
      {[['Saturday', 'Chicken salad bowl', 'As planned'], ['Monday', 'Tofu and broccoli noodles', 'As planned'], ['Thursday', 'Eating out', 'The plan was spaghetti']].map(([d, what, how]) => <V key={d} s="g2"><T r="small" c="soft">{d}</T><T r="head">{what}</T><T c="soft">{how}</T></V>)}
      <V s="bg:quiet r24 px18 py14 g8"><T>Spaghetti never got its turn. Try it Saturday?</T><V s="row wrap g8"><Chip id="v6-sat" label="Put it on Saturday" onPress={() => change({ swapped: true }, { at: 'sat', text: 'Spaghetti on Saturday' })} /><Chip id="v6-sat-no" label="Let it go" onPress={() => change({ swapped: false }, { at: 'sat', text: 'Gone' })} /></V><Did at="sat" /></V>
    </V>
  );
}
