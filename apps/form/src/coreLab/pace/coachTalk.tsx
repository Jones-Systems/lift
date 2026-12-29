import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { Button, laneFor, p, Txt, useLarge } from './kit';
import { plural, type PacePlan } from './model';
import { Stride, Tap } from './motion';
import { changeRest, compare, pictureFor, type Offer, type Reply } from './coachWords';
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
export function Answer({ reply, used, playing, use, undo, go, onPlace }: {
  onPlace?(y: number, high: number): void; reply: Reply; used?: Message['used']; playing: boolean; use(offer: Offer, when: When): void; undo(when: When): void; go(to: NonNullable<Reply['link']>['to']): void;
}) {
  const { offer, show, link } = reply;
  return (
    <View style={s.answer} onLayout={event => onPlace?.(event.nativeEvent.layout.y, event.nativeEvent.layout.height)}>
      <Stride from="below" far={10}><Theirs live>{reply.lines.map(line => <Txt key={line}>{line}</Txt>)}</Theirs></Stride>
      {show && <Show move={show} playing={playing} />}
      {offer && <Change offer={offer} used={used} use={when => use(offer, when)} undo={undo} />}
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

/** Two numbers of the plan side by side: how it is, and how it would be. Left out when they stay the same. */
function Totals({ before, after }: { before: PacePlan; after: PacePlan }) {
  if (before.minutes === after.minutes && before.total === after.total) return null;
  return (
    <View style={s.totals} accessible accessibilityLabel={`From ${before.minutes} minutes and ${plural(before.total, 'set')} to ${after.minutes} minutes and ${plural(after.total, 'set')}`}>
      <Txt color={p.theme.muted}>{`${before.minutes} min, ${plural(before.total, 'set')}`}</Txt>
      <Icon name="arrow-right" size={p.size.iconS} color={p.theme.muted} />
      <View style={s.now}><Fact n={after.minutes} word="min" size={c.dot.size * 3} /><Fact n={after.total} word={after.total === 1 ? 'set' : 'sets'} size={c.dot.size * 3} /></View>
    </View>
  );
}

const sameMoves = (a: PacePlan, b: PacePlan) => JSON.stringify(a.moves) === JSON.stringify(b.moves);

/** Shows exactly what would change, makes the change, and can take it back while nothing else has touched the plan. */
function Change({ offer, used, use, undo }: { offer: Offer; used?: Message['used']; use(when: When): void; undo(when: When): void }) {
  const { plan, active, profile } = usePace();
  const open = active?.plan as PacePlan | undefined;
  const now = used?.now ?? (active && open && { before: open, after: changeRest(active, offer) });
  const next = used?.next ?? { before: plan, after: offer.make(plan) };
  const canNow = !!now && (!!used?.now || !sameMoves(now.before, now.after));
  const canNext = !!used?.next || !sameMoves(next.before, next.after);
  if (!canNow && !canNext) return <Txt role="detail" color={p.theme.muted}>Your workout is already like that.</Txt>;
  // The open workout comes first, unless only the next one was changed.
  const onNow = canNow && !!now && !(used?.next && !used.next.undone && (!used.now || used.now.undone));
  const { before, after } = onNow ? now : next;
  const both = !!open || !!used?.now;
  return (
    <Stride from="below" index={1} far={14}>
      <View style={s.change}>
        {both && <Txt role="strong">{onNow ? 'This workout' : 'Your next workout'}</Txt>}
        <Totals before={before} after={after} />
        <View style={s.rows}>
          {compare(before, after, profile.unit).map((row, i) => (
            <View key={row.id} style={s.row} accessible accessibilityLabel={`${row.name}, ${row.words}${row.was ? `, was ${row.was}` : ''}${row.fresh ? ', new' : ''}`}>
              <View style={[s.dot, { backgroundColor: row.out ? p.theme.line : laneFor(row.move).fill }]} />
              <Txt role="strong" color={row.out ? p.theme.muted : p.theme.ink} style={[s.fill, row.out && s.out]}>{row.name}</Txt>
              <Stride from="right" index={i} far={10}><View style={s.words}>
                {row.was && <Txt role="detail" color={p.theme.muted}>{row.was}</Txt>}
                {row.was && <Icon name="arrow-right" size={p.space.m} color={p.theme.muted} />}
                <Txt role="detail" color={row.was || row.fresh ? p.theme.accent : p.theme.muted} style={(row.was || row.fresh) && s.strong}>{row.fresh ? `New, ${row.words}` : row.words}</Txt>
              </View></Stride>
            </View>
          ))}
        </View>
        {canNow && now && <Choose used={used?.now} label="Change the rest of this workout" done="The rest is changed." testID="coach-now"
          canUse={open === now.before} canUndo={open === now.after && active?.entries.length === used?.now?.at} use={() => use('now')} undo={() => undo('now')} />}
        {canNext && <Choose used={used?.next} label={both ? 'Use this for my next workout' : offer.button} done={both ? 'Saved for next time.' : offer.done} testID="coach"
          second={canNow} canUse={plan === next.before} canUndo={plan === next.after} use={() => use('next')} undo={() => undo('next')} />}
      </View>
    </Stride>
  );
}

/** One way to use an offer: its button, and once it is used, what happened with Undo beside it. */
function Choose({ used, label, done, second, canUse, canUndo, use, undo, testID }: {
  used?: Used; label: string; done: string; second?: boolean; canUse: boolean; canUndo: boolean; use(): void; undo(): void; testID: string;
}) {
  const large = useLarge();
  if (used && !used.undone) return (
    <View style={[s.done, large && s.stacked]}>
      <View style={s.tick}><Icon name="check" size={p.size.iconS} color={p.theme.onAction} /></View>
      <View style={!large && s.fill}><Txt role="strong" live>{done}</Txt></View>
      {canUndo && <Button kind="plain" compact icon="undo-2" label="Undo" onPress={undo} testID={`${testID}-undo`} style={s.undo} />}
    </View>
  );
  return <>
    {used?.undone && <Txt role="detail" color={p.theme.muted} live>Back to how it was.</Txt>}
    {canUse && <Button compact kind={second ? 'soft' : 'primary'} label={label} onPress={use} testID={`${testID}-apply`} style={s.use} />}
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
