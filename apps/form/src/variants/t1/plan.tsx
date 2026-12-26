// Plan: the week, then today's workout as short lines that open like folded pages. Editing happens in the same place, in
// sentences: pick a set, then say how many and how heavy.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { FULL_BODY, MOVE_IDS, movement, UPCOMING, WEEK, type Day, type MoveId, type PlanItem, type SetSpec } from '../lab/data';
import { useDevice } from '../lab/device';
import { isLogged, itemSummary, kgStep, minutesFor, repStep, setCount, setText, weightText, type Action, type Session } from '../lab/model';
import { RevealScroll } from '../lab/reveal';
import { ArchWindow, BandEdge, Paper, plural, Posed, Unfold, Unfurl, Week } from './art';
import { paper } from './art.tokens';
import { ease, glide, Lay, LinkBtn, Primary, Quiet, RoundBtn, SetLine, Txt } from './kit';
import { plan as s, planSize } from './plan.tokens';
import { Plant, Steps } from './today';
import { c } from './tokens';

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'] as const;
const sentence = (items: readonly PlanItem[]) => `${minutesFor(items)}\u00A0minutes, ${plural(items.length, 'movement')}, ${plural(setCount(items), 'set')}.`;
const sameAs = (a: readonly PlanItem[], b: readonly PlanItem[]) => JSON.stringify(a.map((x) => [x.move, x.sets])) === JSON.stringify(b.map((x) => [x.move, x.sets]));

/** A swap renames an item's key by putting the new movement in front. This finds the original, so the row stays the same row. */
function rootKey(key: string): string {
  const rest = key.slice(key.indexOf('-') + 1);
  return rest !== key && MOVE_IDS.some((id) => rest === id || rest.startsWith(`${id}-`)) ? rootKey(rest) : key;
}

export function Plan() {
  const { state, act, reduceMotion, openSheet } = useApp();
  const { large } = useDevice();
  const live = state.session;
  const items = live ? live.items : state.workout.items;
  const [editing, setEditing] = useState(state.launch === 'edit');
  // Several movements can stay open, so nothing above the one you tap ever folds away and moves it.
  const [open, setOpen] = useState<readonly string[]>(state.launch === 'open' || state.launch === 'edit' ? [rootKey(items[0].key)] : []);
  const flip = (key: string) => setOpen((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]));
  const doneToday = state.history.some((entry) => entry.kind === 'workout' && entry.ago === 0);
  const day = WEEK.find((d) => d.id === state.day) ?? WEEK[2];
  const isToday = day.kind === 'today';
  // The bar under the page always says what the workout has become, so the passing note would only cover it.
  const edit = (action: Action) => { act(action); act({ type: 'dismiss-notice' }); };
  const toggleEdit = () => {
    // One at a time to begin with: the one you had open last, or the one you are on.
    const last = open.at(-1);
    setOpen(editing ? [] : [last !== undefined && items.some((it) => rootKey(it.key) === last) ? last : rootKey(items[live ? live.at.item : 0].key)]);
    setEditing(!editing);
  };
  // A movement that was just added opens, ready to be set.
  const keys = items.map((it) => rootKey(it.key)).join(' ');
  const adding = useRef(false);
  useEffect(() => {
    if (!adding.current) return;
    adding.current = false;
    const added = keys.split(' ').pop();
    if (added) setOpen((now) => [...now, added]);
  }, [keys]);
  return (
    <View style={s.screen}>
      <RevealScroll reduceMotion={reduceMotion} testID="t1-plan">
        <Heading key={isToday && editing ? 'edit' : 'week'} small={isToday && editing} title={isToday && editing ? 'Make it yours' : 'Your week'}
          aside={isToday && editing ? 'just for today' : doneToday ? 'two done, one to go' : 'one done, two to go'} />
        {isToday && editing ? null : <Week picked={state.day} doneToday={doneToday} onPick={(id) => act({ type: 'day', day: id })} />}
        {isToday ? (
          <View style={editing ? undefined : s.body}>
            {editing ? null : (
              <View style={s.title}>
                <Txt kind="title" accessibilityRole="header">{live ? live.title : state.workout.title}</Txt>
                <View style={[s.titleRow, large && s.titleRowLarge]}>
                  <Txt kind="body" tone={c.soft} style={large ? undefined : s.titleText}>{`${minutesFor(items)} minutes,${large ? ' ' : '\n'}${plural(setCount(items), 'set').replace(' ', '\u00A0')}`}</Txt>
                  <Quiet testID="t1-edit" label="Edit workout" icon="pencil" hint="Change the movements, sets, reps and weights" onPress={toggleEdit} />
                </View>
              </View>
            )}
            {live ? (
              <View style={s.liveNote}>
                <Txt kind="aside" tone={c.clayInk}>You’re in the middle of this one. Changes count from your next set.</Txt>
                {editing ? null : <LinkBtn testID="t1-back-to-workout" label="Carry on" onPress={() => act({ type: 'go', to: 'workout' })} />}
              </View>
            ) : null}
            {editing ? <Shortcuts items={items} live={live !== null} edit={edit} /> : null}
            {items.map((it, i) => (
              <Row key={rootKey(it.key)} item={it} index={i} count={items.length} live={live} open={open.includes(rootKey(it.key))} moving={open.slice(-2).includes(rootKey(it.key))} editing={editing} edit={edit} onToggle={() => flip(rootKey(it.key))} />
            ))}
            <View style={s.after}>
              {editing && !live ? <Quiet testID="t1-add-movement" label="Add a movement" icon="plus" onPress={() => openSheet({ title: 'Add a movement', testID: 't1-add-sheet', body: <Gallery onAdd={() => { adding.current = true; }} /> })} /> : null}
              {editing && live ? <Txt kind="body" tone={c.soft}>Moving, adding and removing movements can wait until this workout is done.</Txt> : null}
              {editing ? null : <Primary testID="t1-plan-start" label={live ? 'Carry on' : doneToday ? 'Do it once more' : 'Start today’s workout'} hint={live ? undefined : 'Shows what is in it first'} onPress={() => act({ type: 'go', to: 'workout' })} />}
            </View>
          </View>
        ) : <OtherDay key={day.id} day={day} />}
        <Upcoming />
        <View style={s.foot} />
      </RevealScroll>
      {editing && isToday ? <EditBar items={items} canUndo={state.before !== null && !live} live={live !== null} onUndo={() => edit({ type: 'undo-edit' })} onDone={toggleEdit} /> : null}
    </View>
  );
}

/** The page's headline with its aside set in the margin. */
function Heading({ title, aside, small }: { title: string; aside: string; small: boolean }) {
  const { short, large } = useDevice();
  return (
    <View style={[s.head, large && s.headLarge]}>
      <SetLine><Txt kind={short || small ? 'title' : 'cover'} accessibilityRole="header">{title}</Txt></SetLine>
      <SetLine order={1} style={large ? undefined : s.headAside}><Txt kind="aside" tone={c.clayInk}>{aside}</Txt></SetLine>
    </View>
  );
}

/* ---------------- editing: the whole workout ---------------- */

function Shortcuts({ items, live, edit }: { items: readonly PlanItem[]; live: boolean; edit: (action: Action) => void }) {
  const short = minutesFor(items) <= 20;
  const light = items.every((it) => it.sets.every((set) => set.kg <= 1));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tools}>
      <Quiet testID="t1-shorter" label="Make it 20 minutes" icon="clock" disabled={short} onPress={() => edit({ type: 'offer', id: 'shorten', now: Date.now() })} />
      <Quiet testID="t1-lighter" label="Make it lighter" icon="weight" disabled={light} onPress={() => edit({ type: 'offer', id: 'lighter', now: Date.now() })} />
      {!live && !sameAs(items, FULL_BODY.items) ? <Quiet testID="t1-original" label="Back to the original" onPress={() => edit({ type: 'reset-workout' })} /> : null}
    </ScrollView>
  );
}
/** Always in reach while editing: what the workout has become, a way back and a way out. */
function EditBar({ items, canUndo, live, onUndo, onDone }: { items: readonly PlanItem[]; canUndo: boolean; live: boolean; onUndo: () => void; onDone: () => void }) {
  const { large } = useDevice();
  return (
    <View style={s.barWrap}>
      <BandEdge tone={c.sage} height={12} />
      <View style={s.bar}>
        {live ? null : <RoundBtn testID="t1-undo" icon="undo-2" label="Undo the last change" disabled={!canUndo} onPress={onUndo} fill={c.page} style={s.edged} />}
        <View style={s.barText} accessibilityLiveRegion="polite"><Txt kind="strong">{`${minutesFor(items)}\u00A0${large ? 'min' : 'minutes'}`}</Txt>{large ? null : <Txt kind="small">{`${items.length}\u00A0movements, ${setCount(items)}\u00A0sets`}</Txt>}</View>
        <Primary testID="t1-edit-done" label="Done" onPress={onDone} style={s.barDone} />
      </View>
    </View>
  );
}
function Gallery({ onAdd }: { onAdd: () => void }) {
  const { state, act, closeSheet } = useApp();
  const { large } = useDevice();
  const here = new Set(state.workout.items.map((it) => it.move));
  const add = (move: MoveId) => { onAdd(); act({ type: 'add-item', move }); act({ type: 'dismiss-notice' }); closeSheet(); };
  return <View style={s.gallery}>{MOVE_IDS.filter((id) => !here.has(id)).map((id) => <MovePlate key={id} move={id} label={`Add ${movement(id).name}`} testID={`t1-add-${id}`} onPress={() => add(id)} style={[s.galleryItem, large && s.galleryItemLarge]} />)}</View>;
}
function MovePlate({ move, label, testID, onPress, style }: { move: MoveId; label: string; testID: string; onPress: () => void; style: StyleProp<ViewStyle> }) {
  const m = movement(move);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}. ${m.why}`} onPress={onPress} style={({ pressed }) => [style, pressed && s.rowPressed]}>
      <Paper />
      <View aria-hidden style={s.altFigure}><Posed move={move} {...planSize.alt} weight={m.start.kg > 0} /></View>
      <Txt kind="strong">{m.name}</Txt>
    </Pressable>
  );
}

/* ---------------- one movement ---------------- */

type RowProps = { item: PlanItem; index: number; count: number; live: Session | null; open: boolean; /** Only the two opened last keep moving. */ moving: boolean; editing: boolean; edit: (action: Action) => void; onToggle: () => void };

function Row(props: RowProps) {
  const { item, index, live, open, editing, onToggle } = props;
  const { reduceMotion } = useApp();
  const { large } = useDevice();
  const m = movement(item.move);
  const { sets, reps, weight } = itemSummary(item);
  const done = live !== null && item.sets.every((_, set) => isLogged(live, { item: index, set }));
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => { turn.value = reduceMotion ? (open ? 1 : 0) : withTiming(open ? 1 : 0, glide(420, ease)); }, [open, reduceMotion, turn]);
  const point = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  // The first movement leads the page, or the one you are on while a workout runs; the rest step in and out around it.
  const lead = index === (live ? live.at.item : 0) && !editing;
  // A movement that changes places slides in from the side, so two lines of words never cross.
  const was = useRef(index);
  const shift = useSharedValue(0);
  useEffect(() => {
    const from = was.current;
    was.current = index;
    if (from === index || reduceMotion) return;
    shift.value = Math.sign(from - index) * planSize.shift;
    shift.value = withTiming(0, glide(planSize.shiftMs));
  }, [index, reduceMotion, shift]);
  const placed = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));
  return (
    <Reanimated.View testID={`t1-row-${index}`} style={placed}>
      <Lay order={index} tilt={index % 2 ? 1 : -1}>
        <Pressable testID={`t1-open-${index}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${m.name}. ${sets}, ${reps}, ${weight}${done ? '. Done' : ''}`} accessibilityHint={open ? 'Closes it' : editing ? 'Opens it to change' : 'Shows how to do it'}
          onPress={onToggle} style={({ pressed }) => [s.row, large ? s.rowLarge : lead ? s.rowLead : index % 2 ? s.rowIn : null, pressed && s.rowPressed]}>
          {large ? null : <View aria-hidden style={[s.thumb, lead ? s.thumbLead : index % 2 ? s.thumbWide : null]}><Paper /><Posed move={item.move} {...(lead ? planSize.thumbLead : planSize.thumb)} weight={item.sets[0].kg > 0} /></View>}
          <View style={s.rowText}>
            {lead && !large ? <Txt kind="aside" tone={c.clayInk}>{live ? 'You’re here' : 'First up'}</Txt> : null}
            <Txt kind={lead ? 'heading' : 'lead'}>{m.name}</Txt>
            <Txt kind="small" tone={c.soft}>{done ? 'Done for today' : facts([sets, reps, weight])}</Txt>
          </View>
          <Reanimated.View style={[s.chevron, point]}><Icon name="chevron-down" size={22} color={c.green} /></Reanimated.View>
        </Pressable>
      </Lay>
      <Unfold open={open}>{editing ? <EditItem {...props} /> : <ReadItem {...props} />}</Unfold>
    </Reanimated.View>
  );
}

/** Numbers stay on the line with their unit, so "kg" or "each" never stands alone. */
const facts = (parts: readonly string[]) => parts.map((part) => part.replace(/^Bodyweight/, 'bodyweight').replace(/(\d) /g, '$1\u00A0').replace(' each', '\u00A0each').replace(/–/g, '\u2060–\u2060')).join('\u00A0· ');

function ReadItem({ item, index, live, moving, edit }: RowProps) {
  const { short, large } = useDevice();
  const [swapping, setSwapping] = useState(false);
  const m = movement(item.move);
  const scene = short ? planSize.sceneShort : planSize.scene;
  const begun = live !== null && item.sets.some((_, set) => isLogged(live, { item: index, set }));
  return (
    <View style={s.detail}>
      <View style={[s.spread, large && s.spreadLarge]}>
        <ArchWindow {...scene} sun={null} cloud style={large ? s.sceneLarge : s.scene}>
          <View style={s.inScene}><Posed move={item.move} width={scene.width * planSize.sceneFigure} height={scene.height * planSize.sceneFigure} mode={moving ? 'loop' : 'still'} weight={item.sets[0].kg > 0} /></View>
        </ArchWindow>
        <View key={item.move} style={large ? s.whyLarge : s.why}><Txt kind="heading">{m.cue}</Txt><Txt kind="aside" tone={c.clayInk}>{m.why}</Txt></View>
      </View>
      <View style={s.padded}><Steps steps={m.steps} /></View>
      <Sets item={item} index={index} live={live} />
      <View style={s.padded}>
        {begun ? <Txt kind="body" tone={c.soft}>You’ve already begun this one, so it stays.</Txt>
          : <LinkBtn testID={`t1-swap-${index}`} label={swapping ? 'Keep this movement' : 'Swap this movement'} icon={swapping ? 'chevron-up' : 'repeat'} onPress={() => setSwapping(!swapping)} />}
      </View>
      {swapping ? <Swaps item={item} onSwap={(move) => { setSwapping(false); edit({ type: 'swap', item: index, move }); }} /> : null}
    </View>
  );
}
function Swaps({ item, onSwap }: { item: PlanItem; onSwap: (move: MoveId) => void }) {
  const { large } = useDevice();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.alts}>
      {movement(item.move).swaps.map((id, i) => <Lay key={id} order={i} tilt={i % 2 ? -3 : 3}><MovePlate move={id} label={`Swap to ${movement(id).name}`} testID={`t1-swap-to-${id}`} onPress={() => onSwap(id)} style={[s.alt, large && s.altLarge]} /></Lay>)}
    </ScrollView>
  );
}

type SetsProps = { item: PlanItem; index: number; live: Session | null; picked?: number; onPick?: (set: number) => void; onAdd?: () => void };
/** Every set on its own slip of paper, side by side. */
function Sets({ item, index, live, picked, onPick, onAdd }: SetsProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
      {item.sets.map((planned, set) => {
        const did = live?.logged[`${index}:${set}`];
        const spec = did ?? planned;
        const on = picked === set;
        const words = `${ORDINALS[set]} set${did ? ', done' : ''}: ${setText(item.move, spec)}`;
        const body = (
          <>
            <Paper tone={on || did ? c.sage : c.wash} cut="deckle" flip={set % 2 === 1} edge={on ? paper.edgeStrong : undefined} />
            <Txt kind="small" tone={c.soft}>{ORDINALS[set]}</Txt>
            <Txt kind="heading">{movement(item.move).timed ? `${spec.reps} sec` : `${spec.reps} reps`}</Txt>
            <Txt kind="small">{spec.kg === 0 ? 'bodyweight' : weightText(item.move, spec.kg)}</Txt>
            {did ? <View style={s.setLeaf}><Unfurl shown order={set} size={17} turn={26} /></View> : null}
          </>
        );
        return onPick
          ? <Pressable key={set} testID={`t1-set-${set}`} disabled={Boolean(did)} accessibilityRole="button" aria-selected={on} aria-disabled={Boolean(did)} accessibilityLabel={words} onPress={() => onPick(set)} style={[s.set, on && s.setPicked]}>{body}</Pressable>
          : <View key={set} accessible accessibilityLabel={words} style={s.set}>{body}</View>;
      })}
      {onAdd && item.sets.length < 6 ? <Pressable testID="t1-add-set" accessibilityRole="button" accessibilityLabel="Add a set" onPress={onAdd} style={({ pressed }) => [s.addSet, pressed && s.rowPressed]}><Paper tone={c.page} cut="deckle" /><View style={s.addWords}><Icon name="plus" size={24} color={c.greenDeep} /><Txt kind="strong" tone={c.greenDeep}>Add</Txt></View></Pressable> : null}
    </ScrollView>
  );
}

function EditItem({ item, index, count, live, edit }: RowProps) {
  const logged = (set: number) => live !== null && isLogged(live, { item: index, set });
  const firstOpen = item.sets.findIndex((_, set) => !logged(set));
  const [chosen, setChosen] = useState(0);
  const [swapping, setSwapping] = useState(false);
  // The picked set can disappear (removed) or be recorded meanwhile.
  const at = chosen < item.sets.length && !logged(chosen) ? chosen : firstOpen;
  const last = item.sets.length - 1;
  const spec: SetSpec | undefined = item.sets[at];
  const m = movement(item.move);
  const change = (patch: Partial<SetSpec>) => edit({ type: 'edit-set', item: index, set: at, patch });
  return (
    <View style={s.detail}>
      <Sets item={item} index={index} live={live} picked={at} onPick={setChosen} onAdd={() => { edit({ type: 'add-set', item: index }); setChosen(item.sets.length); }} />
      {spec ? (
        <View style={s.sentence}>
          <Txt kind="aside" tone={c.clayInk}>{`${ORDINALS[at]} set, I’ll do`}</Txt>
          <Amount what={m.timed ? 'seconds' : 'reps'} value={`${spec.reps}`} unit={m.timed ? 'seconds' : spec.reps === 1 ? 'rep' : 'reps'} down={spec.reps > 1} onStep={(by) => change({ reps: repStep(item.move, spec.reps, by) })} testID="t1-reps" />
          <Amount what="weight" value={spec.kg === 0 ? 'bodyweight' : `${spec.kg}`} unit={spec.kg === 0 ? '' : `kg${m.each ? ' each' : ''}`} lead={spec.kg === 0 ? 'with my' : 'with'} small={spec.kg === 0} down={spec.kg > 0} onStep={(by) => change({ kg: kgStep(spec.kg, by) })} testID="t1-kg" />
        </View>
      ) : <View style={s.padded}><Txt kind="body" tone={c.soft}>Every set here is done. Add another if you like.</Txt></View>}
      <View style={s.moves}>
        {item.sets.length > 1 && !logged(last) ? <Quiet testID="t1-remove-set" label="One set fewer" icon="minus" onPress={() => { edit({ type: 'remove-set', item: index }); setChosen(Math.max(0, Math.min(at, last - 1))); }} /> : null}
        {live && item.sets.some((_, set) => logged(set)) ? null : <Quiet testID={`t1-edit-swap-${index}`} label={swapping ? 'Keep this movement' : 'Swap it'} icon="repeat" onPress={() => setSwapping(!swapping)} />}
        {!live && index > 0 ? <Quiet testID="t1-move-up" label="Earlier" icon="chevron-up" hint={`Moves ${m.name} up`} onPress={() => edit({ type: 'move-item', item: index, by: -1 })} /> : null}
        {!live && index < count - 1 ? <Quiet testID="t1-move-down" label="Later" icon="chevron-down" hint={`Moves ${m.name} down`} onPress={() => edit({ type: 'move-item', item: index, by: 1 })} /> : null}
        {!live && count > 1 ? <Quiet testID="t1-remove" label="Take it out" icon="x" hint={`Removes ${m.name}`} onPress={() => edit({ type: 'remove-item', item: index })} /> : null}
      </View>
      {swapping ? <Swaps item={item} onSwap={(move) => { setSwapping(false); edit({ type: 'swap', item: index, move }); }} /> : null}
    </View>
  );
}
/** One amount said large, with less and more beside it. */
function Amount({ what, lead, value, unit, small, down, onStep, testID }: { what: string; lead?: string; value: string; unit: string; small?: boolean; down: boolean; onStep: (by: -1 | 1) => void; testID: string }) {
  const { reduceMotion } = useApp();
  const nudge = useSharedValue(0);
  const step = (by: -1 | 1) => {
    onStep(by);
    if (!reduceMotion) { nudge.value = by * 14; nudge.value = withTiming(0, glide(320, ease)); }
  };
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: nudge.value }] }));
  return (
    <View style={s.amount}>
      <View style={s.amountWords} accessible accessibilityLabel={`${lead ?? ''} ${value} ${unit}`.trim()} accessibilityLiveRegion="polite">
        {lead ? <Txt kind="lead">{lead}</Txt> : null}
        <Reanimated.View style={moved}><Txt kind={small ? 'title' : 'figure'}>{value}</Txt></Reanimated.View>
        {unit ? <Txt kind="heading">{unit}</Txt> : null}
      </View>
      <RoundBtn testID={`${testID}-less`} icon="minus" label={what === 'weight' ? 'Less weight' : `Fewer ${what}`} disabled={!down} onPress={() => step(-1)} style={s.edged} />
      <RoundBtn testID={`${testID}-more`} icon="plus" label={what === 'weight' ? 'More weight' : `More ${what}`} onPress={() => step(1)} style={s.edged} />
    </View>
  );
}

/* ---------------- other days ---------------- */

function OtherDay({ day }: { day: Day }) {
  const { state, act } = useApp();
  const back = <LinkBtn testID="t1-plan-back-today" label="Back to today" onPress={() => act({ type: 'day', day: 'wed' })} />;
  if (!day.workout) {
    return (
      <View style={[s.body, s.restDay]}>
        <ArchWindow {...planSize.sceneShort} sun={0.7} cloud><View style={s.inScene}><Plant width={planSize.sceneShort.width * 0.62} height={planSize.sceneShort.height * 0.72} /></View></ArchWindow>
        <Txt kind="title" center accessibilityRole="header">{`${day.long} is a rest day`}</Txt>
        {back}
      </View>
    );
  }
  const entry = day.kind === 'done' ? state.history.find((e) => e.kind === 'workout' && e.ago === 2) : undefined;
  return (
    <View style={s.body}>
      <View style={s.title}>
        <Txt kind="title" accessibilityRole="header">{day.workout.title}</Txt>
        <Txt kind="body" tone={c.soft}>{entry ? `Done on ${day.long} in ${entry.minutes} minutes.` : `On ${day.long}. ${sentence(day.workout.items)}`}</Txt>
      </View>
      <Contents items={entry ? entry.moves.map((x, i) => ({ key: `${x.move}${i}`, move: x.move, sets: x.sets })) : day.workout.items} />
      <View style={s.padded}>
        {entry ? <Quiet label="Open it in your history" onPress={() => act({ type: 'open-entry', id: entry.id })} /> : null}
        {back}
      </View>
    </View>
  );
}
/** What is in a workout, to read rather than change. */
function Contents({ items }: { items: readonly PlanItem[] }) {
  return (
    <View style={s.comeList}>
      {items.map((it) => {
        const { sets, reps, weight } = itemSummary(it);
        return (
          <View key={it.key} accessible accessibilityLabel={`${movement(it.move).name}. ${sets}, ${reps}, ${weight}`} style={s.comeItem}>
            <View aria-hidden style={s.comeFigure}><Posed move={it.move} {...planSize.peek} weight={it.sets[0].kg > 0} /></View>
            <View style={s.rowText}><Txt kind="strong">{movement(it.move).name}</Txt><Txt kind="small" tone={c.soft}>{facts([sets, reps, weight])}</Txt></View>
          </View>
        );
      })}
    </View>
  );
}

function Upcoming() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={s.laterWrap}>
      <BandEdge tone={c.sage} height={28} />
      <View style={s.later}>
        <View style={s.laterHead}><SetLine><Txt kind="title" accessibilityRole="header">Coming up</Txt></SetLine></View>
        {UPCOMING.map(({ id, when, workout }, i) => {
          const [weekday, date] = when.split(', ');
          return (
            <View key={id}>
              <Lay order={i} tilt={i % 2 ? -1 : 1}>
                <Pressable testID={`t1-upcoming-${id}`} accessibilityRole="button" aria-expanded={open === id} accessibilityLabel={`${when}: ${workout.title}. ${workout.note} ${sentence(workout.items)}`} onPress={() => setOpen(open === id ? null : id)} style={({ pressed }) => [s.come, pressed && s.rowPressed]}>
                  <View style={s.comeDate}><Txt kind="figure" tone={c.green}>{date.split(' ')[1]}</Txt></View>
                  <View style={s.comeText}>
                    <Txt kind="aside" tone={c.clayInk}>{weekday}</Txt>
                    <Txt kind="heading">{workout.title}</Txt>
                    <Txt kind="small" tone={c.soft}>{`${workout.note} ${minutesFor(workout.items)}\u00A0minutes.`}</Txt>
                  </View>
                  <Icon name={open === id ? 'chevron-up' : 'chevron-down'} size={22} color={c.green} />
                </Pressable>
              </Lay>
              <Unfold open={open === id}><Contents items={workout.items} /></Unfold>
            </View>
          );
        })}
      </View>
      <BandEdge tone={c.sage} height={24} under />
    </View>
  );
}
