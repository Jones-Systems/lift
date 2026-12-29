// 8. The day as a range. An honest estimate is a band, not a number, so the band is the feature: it widens when a meal is a
// guess, tightens when you answer one question, and stretches as you try out dinner before cooking it. Learned from electric
// car trip planners, which show the range you will likely have and what one stop would add.
import { Animated } from 'react-native';
import { Button, Chip, Did, Frame, Guess, Head, Ico, Link, Rise, Side, Steps, T, Tap, useGlide, useKept, useLook, V, type Kept } from './kit';
import { add, cap, FOODS, grams, guess, MEALS, middle, palms, portion, say, START_PREFS, total, TRAINING, WEEK, type Base, type Item, type Lead, type Range as Span } from './model';
import { box } from './tokens';
import type { TakeProps } from '.';

type Time = 'breakfast' | 'lunch' | 'dinner';
type State = Base & Readonly<{ meals: Readonly<Partial<Record<Time, readonly Item[]>>>; trying: readonly Item[]; planned: boolean }>;
const EARLY = { breakfast: MEALS.yogurt.items, lunch: MEALS.tuna.items };

function launch(start: string | null): State {
  const base: State = { prefs: START_PREFS, view: 'home', open: null, meals: EARLY, trying: [], planned: false };
  switch (start) {
    case 'empty': return { ...base, meals: {} };
    case 'dinner': return { ...base, trying: [{ food: 'salmon', n: 1 }, { food: 'potato', n: 1 }] };
    case 'planned': return { ...base, trying: [{ food: 'salmon', n: 1 }, { food: 'potato', n: 1 }], planned: true };
    case 'fix': return { ...base, open: 'lunch' };
    case 'hidden': return { ...base, prefs: { ...base.prefs, lead: 'words' } };
    case 'week': return { ...base, view: 'week' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}
const TIMES: readonly Time[] = ['breakfast', 'lunch', 'dinner'];
/** The one question worth asking about a food served by eye. */
const ASK: Readonly<Record<string, Readonly<{ q: string; a: readonly (readonly [string, number])[] }>>> = {
  tuna: { q: 'Was that half a can of tuna, or the whole can?', a: [['Half', 0.5], ['Whole can', 1]] },
  greek: { q: 'Was the yogurt a small pot, or more?', a: [['Small pot', 1], ['More like a bowl', 1.5]] },
  cheese: { q: 'How much cheese?', a: [['One slice', 1], ['Two', 2]] },
  salmon: { q: 'How big was the salmon?', a: [['Palm-size', 0.75], ['Small fillet', 1], ['Large', 1.5]] },
};
const spread = ([a, b]: Span) => b - a;

export function Range({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return <Frame kept={kept} home="today" place="Food is a range at the top of Today.">{now.view === 'week' ? <Week kept={kept} /> : <Day kept={kept} />}</Frame>;
}

/** What is likely so far as a solid band, the uncertain part paler, dinner outlined until it is eaten. */
function Band({ sure, extra, aim, lead }: { sure: Span; extra: Span; aim: number | null; lead: Lead }) {
  const { c } = useLook(), top = Math.max(120, (aim ?? 0) * 1.25, sure[1] + extra[1] + 8), share = (n: number) => Math.min(1, n / top);
  const low = useGlide(share(sure[0])), high = useGlide(share(sure[1])), reach = useGlide(share(sure[1] + extra[1])), wide = (v: Animated.Value) => ({ width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) });
  return (
    <V s="g6">
      <V s="h34 r17 bg:quiet hide">
        {extra[1] ? <Animated.View style={[box(c, 'abs h34 r17 bd2:mark bg:tint'), wide(reach)]} /> : null}
        <Animated.View style={[box(c, 'abs h34 r17 bg:mark'), wide(high)]} />
        <Animated.View style={[box(c, 'abs h34 r17 bg:main'), wide(low)]} />
        {aim ? <V s="abs w3 h34 bg:ink" style={{ left: `${share(aim) * 100}%` }} /> : null}
      </V>
      <V s="row wrap gx16 gy2">
        <Key tone="bg:main" words="Very likely" /><Key tone="bg:mark" words="Maybe" />{extra[1] ? <Key tone="bg:tint bd2:mark" words="With dinner" /> : null}
        {aim ? <Key tone="bg:ink w3" words={lead === 'grams' ? `Yours, ${aim} g` : 'Your own amount'} /> : null}
      </V>
    </V>
  );
}
const Key = ({ tone, words }: { tone: string; words: string }) => <V s="row center g6"><V s={`w12 h12 r6 ${tone}`} /><T r="small" c="soft">{words}</T></V>;

function Day({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, { meals, trying, planned } = now, lead = now.prefs.lead, eaten = add(...TIMES.map((t) => total(meals[t] ?? []))), extra = total(trying), aim = now.prefs.aim, any = eaten[1] > 0;
  // The widest guess that one answer would tighten.
  const widest = TIMES.flatMap((t) => (meals[t] ?? []).map((item, i) => ({ t, i, item }))).filter(({ item }) => !item.sure && item.food in ASK).sort((a, b) => spread(guess(b.item)) - spread(guess(a.item)))[0];
  const answer = (n: number) => { const items = [...(meals[widest.t] ?? [])]; items[widest.i] = { ...widest.item, n, sure: true }; change({ meals: { ...meals, [widest.t]: items } }, { at: 'ask', text: 'Tighter now' }); };
  const big = lead === 'grams' ? grams(eaten) : lead === 'palms' ? cap(palms(eaten)) : aim ? shareWord(middle(eaten) / aim) : cap(say(eaten, 'words'));
  return (
    <V s={`px22 pt18 pb20 ${short ? 'g14' : 'g18'}`}>
      <Head note={`Thursday. ${TRAINING.today}, ${TRAINING.at}`} choices={() => go('choices')} />
      <V s="g2">
        {any ? <T r={lead === 'grams' ? 'big' : 'title'} accessibilityLiveRegion="polite">{big}</T> : <T r="title">Nothing noted yet</T>}
        <T c="soft">{any ? `${lead === 'grams' ? 'protein so far, a guess' : 'so far, a guess'}` : 'Start anywhere, even with dinner. Earlier meals can stay blank.'}</T>
      </V>
      <Band sure={eaten} extra={extra} aim={aim} lead={lead} />
      {any ? (
        <V s="row g8">{TIMES.filter((t) => meals[t]).map((t) => { const r = total(meals[t]!), on = now.open === t; return (
          <Tap key={t} id={`v8-${t}`} label={`${cap(t)}: ${say(r, lead)}. Open`} onPress={() => change({ open: on ? null : t })} s={`f1 px14 py10 r20 g2 ${on ? 'bg:tint' : 'bg:quiet'}`}><T r="small" c="soft">{cap(t)}</T><T r="strong">{lead === 'grams' ? grams(r) : cap(say(r, lead, false).replace('about ', ''))}</T></Tap>
        ); })}</V>
      ) : <V s="row wrap g8"><Chip id="v8-copy" icon="repeat" label="Same breakfast and lunch as Friday" onPress={() => change({ meals: EARLY }, { at: 'ask', text: 'Copied from Friday' })} /></V>}
      {now.open && meals[now.open as Time] ? <Opened kept={kept} time={now.open as Time} /> : null}
      {widest && !now.open && !trying.length ? (
        <V s="g8"><T><T r="strong">{ASK[widest.item.food].q}</T>{` It’s the widest guess today.`}</T><V s="row wrap g8">{ASK[widest.item.food].a.map(([words, n]) => <Chip key={words} id={`v8-ask-${n}`} label={words} onPress={() => answer(n)} />)}</V></V>
      ) : null}
      <Did at="ask" />
      <Dinner kept={kept} />
      <Link id="v8-week" label="The last week, as ranges" icon="chevron-right" onPress={() => go('week')} />
    </V>
  );
}
const shareWord = (x: number) => (x < 0.2 ? 'Just started' : x < 0.42 ? 'About a third of the way' : x < 0.58 ? 'About half way' : x < 0.8 ? 'About two thirds of the way' : x < 1 ? 'Nearly there' : 'There, by a fair guess');

/** One meal, food by food. Every amount can be changed; confirming one tightens the band. */
function Opened({ kept, time }: { kept: Kept<State>; time: Time }) {
  const { now, change } = kept, items = now.meals[time]!, put = (next: readonly Item[], text: string) => change({ meals: { ...now.meals, [time]: next } }, { at: 'meal', text });
  return (
    <Rise key={time} s="bg:quiet r24 px16 py14 g10">
      {items.map((item, i) => <V key={item.food} s="g4"><V s="row wrap between center g8"><T r="strong">{cap(FOODS[item.food].name)}</T><Guess range={guess(item)} lead={now.prefs.lead} tail={false} /></V>
        <Steps id={`v8-item-${item.food}`} what={FOODS[item.food].name} value={portion(item)} onLess={() => put(item.n <= 0.5 ? items.filter((_, k) => k !== i) : items.map((x, k) => (k === i ? { ...x, n: x.n - 0.5, sure: true } : x)), item.n <= 0.5 ? `${cap(FOODS[item.food].name)} taken off` : 'Changed')} onMore={() => put(items.map((x, k) => (k === i ? { ...x, n: x.n + 0.5, sure: true } : x)), 'Changed')} more={item.n < 5} /></V>)}
      <Did at="meal" />
      <Link id="v8-close" label="Done" onPress={() => change({ open: null })} />
    </Rise>
  );
}

const TRY = ['salmon', 'chicken', 'tofu', 'lentils', 'egg', 'beans', 'potato', 'rice', 'greek'] as const;
/** Try dinner on before cooking it: each addition stretches the band above. */
function Dinner({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept, { trying, planned } = now, lead = now.prefs.lead;
  if (now.meals.dinner) return <Did at="dinner" />;
  const set = (next: readonly Item[]) => change({ trying: next, planned: false });
  return (
    <V s="g10">
      <V s="row wrap base between g8"><T r="head">{planned ? 'Dinner, planned' : 'What would dinner add?'}</T>{trying.length ? <T r="strong" c="main">{lead === 'grams' ? `+ ${grams(total(trying))}` : cap(say(total(trying), lead, false))}</T> : null}</V>
      {trying.map((item, i) => <Rise key={item.food} s="row wrap center between g8"><T r="strong">{cap(FOODS[item.food].name)}</T><Steps id={`v8-try-${item.food}`} what={FOODS[item.food].name} value={portion(item)} onLess={() => set(item.n <= 0.5 ? trying.filter((_, k) => k !== i) : trying.map((x, k) => (k === i ? { ...x, n: x.n - 0.5 } : x)))} onMore={() => set(trying.map((x, k) => (k === i ? { ...x, n: x.n + 0.5 } : x)))} more={item.n < 4} /></Rise>)}
      {planned ? (
        <Rise s="row wrap center g10"><Button id="v8-ate" label="Had it" onPress={() => change({ meals: { ...now.meals, dinner: trying }, trying: [], planned: false }, { at: 'dinner', text: 'Dinner’s in' })} /><Link mid id="v8-replan" label="Change it" onPress={() => change({ planned: false })} /></Rise>
      ) : <Side gap="g8">{TRY.filter((f) => !trying.some((x) => x.food === f)).map((f) => <Chip key={f} id={`v8-add-${f}`} icon="plus" label={cap(FOODS[f].name)} onPress={() => set([...trying, { food: f, n: f === 'egg' ? 2 : 1 }])} />)}</Side>}
      <Did at="plan" />
      {trying.length && !planned ? <Button id="v8-plan" label="Plan this dinner" onPress={() => change({ planned: true }, { at: 'plan', text: 'On Today until you’ve had it' })} /> : null}
    </V>
  );
}

/** A week of ranges. A day with nothing noted has no bar and no comment. */
function Week({ kept }: { kept: Kept<State> }) {
  const { big } = useLook(), { now, change, go } = kept, lead = now.prefs.lead, aim = now.prefs.aim, days = WEEK.map((d) => ({ ...d, r: d.meals.length ? add(...d.meals.map((m) => total(MEALS[m].items))) : null }));
  const high = Math.max(...days.map((d) => d.r?.[1] ?? 0), aim ?? 0) * 1.1, tall = 210, noted = days.filter((d) => d.r), mean: Span = [noted.reduce((n, d) => n + d.r![0], 0) / noted.length, noted.reduce((n, d) => n + d.r![1], 0) / noted.length], open = days.find((d) => d.day === now.open);
  return (
    <V s="px22 pt18 pb24 g16">
      <Head choices={() => go('choices')} back="Today" onBack={() => go('home')} />
      <V s="g2"><T r={lead === 'grams' ? 'big' : 'title'}>{lead === 'grams' ? grams(mean) : cap(say(mean, lead, false))}</T><T c="soft">on a day you noted, five days of the last six</T></V>
      <V style={{ height: tall }}>
        {aim ? <V s="abs left0 right0 h2 bg:mark" style={{ bottom: (aim / high) * tall }} /> : null}
        <V s="row f1 g6">{days.map((d) => (
          <Tap key={d.day} id={`v8-day-${d.day.toLowerCase()}`} label={`${d.day}: ${d.r ? say(d.r, lead) : 'nothing noted'}`} disabled={!d.r} onPress={() => change({ open: now.open === d.day ? null : d.day })} s="f1 mw0" style={{ height: tall, opacity: 1 }}>
            {d.r ? <V s={`abs left6 right6 r12 ${now.open === d.day ? 'bg:ink' : 'bg:main'}`} style={{ bottom: (d.r[0] / high) * tall, height: Math.max(16, ((d.r[1] - d.r[0]) / high) * tall) }} /> : null}
          </Tap>
        ))}</V>
      </V>
      <V s="row g6">{days.map((d) => <V key={d.day} s="f1 center"><T r="small" c="soft" center numberOfLines={1}>{d.day.slice(0, big ? 1 : 3)}</T></V>)}</V>
      {aim ? <V s="row center g8"><V s="w18 h2 bg:mark" /><T r="small" c="soft">{lead === 'grams' ? `Your own amount, ${aim} g` : 'Your own amount'}</T></V> : null}
      {open?.r ? <Rise key={open.day} s="bg:quiet r24 px16 py14 g2"><T r="strong">{`${open.day}: ${say(open.r, lead)}`}</T>{open.meals.map((m) => <T key={m} c="soft">{MEALS[m].name}</T>)}</Rise> : <T c="soft">Taller bars are wider guesses, not better days. Tap one for its meals.</T>}
      <V s="row g8"><Ico n="info" c="soft" px={18} /><V s="f1"><T r="small" c="soft">{`Dinner brings the most on most days. ${lead === 'grams' ? 'A glass of milk at breakfast adds about 8 g.' : 'A glass of milk at breakfast adds a little.'}`}</T></V></V>
    </V>
  );
}
