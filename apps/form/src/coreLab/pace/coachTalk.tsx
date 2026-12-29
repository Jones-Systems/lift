import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { Button, Choice, laneFor, p, Txt, useLarge } from './kit';
import { plural, type PacePlan } from './model';
import { Stride, Tap } from './motion';
import { changeRest, leftOf } from './coachSession';
import { compare, pictureFor, type Guard, type Offer, type Reply } from './coachWords';
import { raised } from './setupMoves';
import { Fact } from './setupParts';
import { MoveThumb } from './Still';
import { FigureCredit, TurnFigure } from './TurnFigure';
import { c } from './coach.tokens';

export type Message = {
  id: number;
  /** Set for something the person said. */
  you?: { text: string };
  reply?: Reply;
  /** The coach is still writing this one. */
  waiting?: boolean;
  /** What happened to the offer, for the workout that is open and for the next one. */
  used?: { now?: Used; next?: Used };
};
/** The plan before and after an offer was used. `at` counts the sets that were logged by then. */
export type Used = { before: PacePlan; after: PacePlan; undone?: boolean; at?: number };
export type When = 'now' | 'next';

/** What the person said, on the right. */
export function Yours({ text }: { text: string }) {
  return (
    <Stride from="right" far={18} style={s.yours}>
      <View style={s.bubble} accessible accessibilityLabel={`You said: ${text}`}><Txt>{text}</Txt></View>
    </Stride>
  );
}

/** What the coach says: plain words on the page. */
export function Theirs({ children, live }: { children: ReactNode; live?: boolean }) {
  return <View style={s.theirs} accessibilityLiveRegion={live ? 'polite' : undefined}>{children}</View>;
}

/** Everything that belongs to one answer: words, an exercise to watch, a change to try, a way onward. */
export function Answer({ reply, used, guard, playing, use, undo, go, onPlace }: {
  onPlace?(y: number, high: number): void; reply: Reply; used?: Message['used']; guard: Guard; playing: boolean; use(offer: Offer, when: When): void; undo(when: When): void; go(to: NonNullable<Reply['link']>['to']): void;
}) {
  const { offer, choices, show, link } = reply;
  return (
    <View style={s.answer} onLayout={event => onPlace?.(event.nativeEvent.layout.y, event.nativeEvent.layout.height)}>
      <Stride from="below" far={10}><Theirs live>{reply.lines.map(line => <Txt key={line}>{line}</Txt>)}</Theirs></Stride>
      {show && <Show move={show} playing={playing} />}
      {offer && <Change offer={offer} used={used} guard={guard} use={when => use(offer, when)} undo={undo} />}
      {choices && <Pick {...choices} used={used} guard={guard} use={use} undo={undo} />}
      {link && <Button kind="plain" compact icon={link.to === 'move' ? 'calendar-clock' : undefined} trail={link.to === 'move' ? undefined : 'arrow-right'} label={link.label} onPress={() => go(link.to)} style={s.link} />}
    </View>
  );
}

/** The person doing one exercise, beside its reminders. Only the newest one moves; earlier ones become a picture. */
function Show({ move, playing }: { move: NonNullable<Reply['show']>; playing: boolean }) {
  const large = useLarge();
  return (
    <Stride from="below" index={1} far={14}>
      <View style={[s.show, large && s.stack]}>
        <View style={raised(move, c.show)}>{playing ? <TurnFigure move={move} size={c.show} playing label={`${move.name}, shown by a person. Drag to turn`} />
          : <MoveThumb movement={move.movement} goblet={move.id === 'goblet' && move.kg > 0} size={c.show} />}</View>
        <View style={s.cues}>
          {(move.cues ?? [move.cue]).map(cue => <Txt key={cue} role="detail">{cue}</Txt>)}
        </View>
      </View>
      {playing && <View style={s.credit}><FigureCredit /></View>}
    </Stride>
  );
}

/** Two numbers of the plan side by side: how it is, and how it would be. Left out when they stay the same. The rest of an open workout has only its sets. */
function Totals({ before, after, sets }: { before: PacePlan; after: PacePlan; sets?: boolean }) {
  if (before.total === after.total && (sets || before.minutes === after.minutes)) return null;
  const time = (plan: PacePlan) => sets ? '' : `${plural(plan.minutes, 'minute')} and `;
  return (
    <View style={s.totals} accessible accessibilityLabel={`From ${time(before)}${plural(before.total, 'set')} to ${time(after)}${plural(after.total, 'set')}`}>
      <Txt color={p.theme.muted}>{`${sets ? '' : `${before.minutes} min, `}${plural(before.total, 'set')}`}</Txt>
      <Icon name="arrow-right" size={p.size.iconS} color={p.theme.muted} />
      <View style={s.now}>
        {!sets && <Fact n={after.minutes} word="min" size={c.dot.size * 3} />}
        <Fact n={after.total} word={after.total === 1 ? 'set' : 'sets'} size={c.dot.size * 3} />
      </View>
    </View>
  );
}

/** Several exercises to choose from, with what the chosen one would change under them. */
function Pick({ label, offers: all, used, ...rest }: {
  label: string; offers: Offer[]; used?: Message['used']; guard: Guard; use(offer: Offer, when: When): void; undo(when: When): void;
}) {
  const { height } = useWindowDimensions();
  const [at, setAt] = useState(0);
  // A short phone shows three, so the button stays in sight.
  const offers = height < c.short ? all.slice(0, 3) : all;
  const offer = offers[at] ?? offers[0];
  const done = [used?.now, used?.next].some(made => made && !made.undone);
  return (
    <Change {...rest} offer={offer} used={used} use={when => rest.use(offer, when)}>
      {!done && <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.choices}>
        <Txt role="strong">{label}</Txt>
        <View style={s.picks}>{offers.map(({ name = '' }, i) => <Choice key={name} label={name} selected={i === at} onPress={() => setAt(i)} testID={`coach-choice-${i}`} />)}</View>
      </View>}
    </Change>
  );
}

/** Shows exactly what would change, makes the change, and can take it back while nothing else has touched the plan. */
function Change({ offer, used, guard, use, undo, children }: {
  offer: Offer; used?: Message['used']; guard: Guard; use(when: When): void; undo(when: When): void; children?: ReactNode;
}) {
  const { plan, active, profile } = usePace();
  const open = active?.plan as PacePlan | undefined;
  // A choice that was undone gives way to a new one. The workout has an Undo of its own, so a change can also be taken back there.
  const madeNow = used?.now && !used.now.undone && open !== used.now.before ? used.now : undefined;
  const madeNext = used?.next && !used.next.undone ? used.next : undefined;
  // A change that was made keeps showing what it meant at that moment.
  const logged = (active?.entries ?? []).slice(0, madeNow?.at);
  const now = madeNow ?? (active && open && { before: open, after: changeRest(active, offer, guard) });
  const next = madeNext ?? { before: plan, after: offer.make(plan, guard) };
  const left = now && { before: leftOf(now.before, logged), after: leftOf(now.after, logged) };
  const nowRows = left ? compare(left.before, left.after, profile.unit) : [];
  const nextRows = compare(next.before, next.after, profile.unit);
  const canNow = !!madeNow || nowRows.length > 0;
  const canNext = !!madeNext || nextRows.length > 0;
  const nothing = !canNow && !canNext;
  // The open workout comes first, unless only the next one was changed.
  const onNow = canNow && !!left && !(madeNext && !madeNow);
  const { before, after } = onNow ? left : next;
  const both = !!open || !!madeNow;
  const rows = onNow ? nowRows : nextRows;
  const same = after.moves.some(move => !rows.some(row => row.id === move.id));
  return (
    <Stride from="below" index={1} far={14}>
      <View style={s.change}>
        {children}
        {nothing && <Txt role="strong">{open ? 'Nothing would change, in this workout or the next.' : 'Nothing would change. Your workout is already like that.'}</Txt>}
        {!nothing && both && !children && <Txt role="strong">{onNow ? 'The rest of this workout' : 'Your next workout'}</Txt>}
        {!nothing && !!open && !canNow && <Txt role="detail" color={p.theme.muted}>Nothing left in this workout would change.</Txt>}
        {!nothing && <Totals before={before} after={after} sets={onNow} />}
        {!nothing && <View style={s.rows}>
          {rows.map((row, i) => (
            <View key={row.id} style={s.row} accessible accessibilityLabel={`${row.name}, ${row.words}${row.was ? `, was ${row.was}` : ''}${row.fresh ? ', new' : ''}`}>
              <View style={[s.dot, { backgroundColor: row.out ? p.theme.line : laneFor(row.move).fill }]} />
              <Txt role="strong" color={row.out ? p.theme.muted : p.theme.ink} style={[s.fill, row.out && s.out]}>{row.name}</Txt>
              <Stride from="right" index={i} far={10}><View style={s.words}>
                {row.was && <Txt role="detail" color={p.theme.muted}>{row.was}</Txt>}
                {row.was && <Icon name="arrow-right" size={p.space.m} color={p.theme.muted} />}
                <Txt role="detail" color={row.out ? p.theme.muted : p.theme.accent} style={!row.out && s.strong}>{row.fresh ? `New, ${row.words}` : row.words}</Txt>
              </View></Stride>
            </View>
          ))}
          {same && !children && <Txt role="detail" color={p.theme.muted}>Everything else stays the same.</Txt>}
        </View>}
        {canNow && now && <Choose used={!!madeNow} undone={!!used?.now && !madeNow} label="Change the rest of this workout" done="The rest is changed." testID="coach-now"
          canUndo={!!madeNow && open === madeNow.after && active?.entries.length === madeNow.at} use={() => use('now')} undo={() => undo('now')} />}
        {canNext && <Choose used={!!madeNext} undone={!!used?.next?.undone} label={both ? 'Use this for my next workout' : offer.button} done={both ? 'Saved for next time.' : offer.done} testID="coach"
          second={canNow} canUndo={plan === next.after} use={() => use('next')} undo={() => undo('next')} />}
      </View>
    </Stride>
  );
}

/** One way to use an offer: its button, and once it is used, what happened with Undo beside it. */
function Choose({ used, undone, label, done, second, canUndo, use, undo, testID }: {
  used: boolean; undone: boolean; label: string; done: string; second?: boolean; canUndo: boolean; use(): void; undo(): void; testID: string;
}) {
  const large = useLarge();
  if (used) return (
    <View style={[s.done, large && s.stacked]}>
      <View style={s.tick}><Icon name="check" size={p.size.iconS} color={p.theme.onAction} /></View>
      <View style={!large && s.fill}><Txt role="strong" live>{done}</Txt></View>
      {canUndo && <Button kind="plain" compact icon="undo-2" label="Undo" onPress={undo} testID={`${testID}-undo`} style={s.undo} />}
    </View>
  );
  return <>
    {undone && <Txt role="detail" color={p.theme.muted} live>Back to how it was.</Txt>}
    <Button compact kind={second ? 'soft' : 'primary'} label={label} onPress={use} testID={`${testID}-apply`} style={s.use} />
  </>;
}

/** Something to say next, ready to tap. */
export function Suggestion({ text, onPress }: { text: string; onPress(): void }) {
  return (
    <Tap label={text} hint="Asks the coach" feel="selection" onPress={onPress} testID="coach-chip" style={s.chip}>
      <Txt role="strong">{text}</Txt>
    </Tap>
  );
}

/** One line of the opening list. */
export function Opener({ text, onPress }: { text: string; onPress(): void }) {
  return (
    <Tap label={text} hint="Asks the coach" feel="selection" give={0.985} onPress={onPress} testID="coach-chip" style={s.opener}>
      <Icon name={pictureFor(text)} size={p.size.iconS} color={p.theme.accent} />
      <Txt role="strong" style={s.fill}>{text}</Txt>
    </Tap>
  );
}

const s = StyleSheet.create({
  yours: { alignSelf: 'flex-end', maxWidth: `${c.say.most}%` as const },
  bubble: { backgroundColor: p.theme.card, borderRadius: c.say.bend, borderBottomRightRadius: p.radius.s, paddingVertical: p.space.sm, paddingHorizontal: p.space.ml },
  theirs: { gap: p.space.s, paddingRight: p.space.xl },
  answer: { gap: p.space.m },
  link: { alignSelf: 'flex-start', maxWidth: '100%', paddingHorizontal: 0 },
  show: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  credit: { alignItems: 'flex-end', paddingTop: p.space.s },
  cues: { flex: 1, gap: p.space.s },
  fill: { flex: 1, minWidth: 0 },
  change: { gap: p.space.m, padding: p.space.ml, backgroundColor: p.theme.card, borderRadius: p.radius.l },
  totals: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: p.space.s },
  now: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.s },
  choices: { gap: p.space.s },
  picks: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  rows: { gap: p.space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, minHeight: p.space.xl },
  words: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  dot: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot },
  out: { textDecorationLine: 'line-through', fontFamily: p.theme.body },
  strong: { fontFamily: p.theme.bold },
  done: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, minHeight: p.size.touch },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  use: { paddingHorizontal: p.space.s },
  undo: { paddingHorizontal: p.space.xs },
  tick: { width: p.space.xxl, height: p.space.xxl, borderRadius: p.space.xxl, backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center' },
  chip: { backgroundColor: p.theme.card, minHeight: p.size.touch, borderRadius: p.radius.pill, paddingHorizontal: p.space.ml, paddingVertical: p.space.s, justifyContent: 'center' },
  opener: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: c.row, paddingHorizontal: p.space.ml, paddingVertical: p.space.xs },
});
