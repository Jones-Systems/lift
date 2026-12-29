import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { Button, laneFor, p, Txt, useLarge } from './kit';
import { plural, type PacePlan } from './model';
import { Stride, Tap } from './motion';
import { compare, pictureFor, type Offer, type Reply } from './coachWords';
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
  /** What happened to the offer: the plan before and after it was used. */
  used?: { before: PacePlan; after: PacePlan; undone?: boolean };
};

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
  onPlace?(y: number, high: number): void; reply: Reply; used?: Message['used']; playing: boolean; use(offer: Offer): void; undo(): void; go(to: NonNullable<Reply['link']>['to']): void;
}) {
  const { offer, show, link } = reply;
  return (
    <View style={s.answer} onLayout={event => onPlace?.(event.nativeEvent.layout.y, event.nativeEvent.layout.height)}>
      <Stride from="below" far={10}><Theirs live>{reply.lines.map(line => <Txt key={line}>{line}</Txt>)}</Theirs></Stride>
      {show && <Show move={show} playing={playing} />}
      {offer && <Change offer={offer} used={used} use={() => use(offer)} undo={undo} />}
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

/** Shows exactly what would change, makes the change, and can take it back while nothing else has touched the plan. */
function Change({ offer, used, use, undo }: { offer: Offer; used?: Message['used']; use(): void; undo(): void }) {
  const { plan, active, profile } = usePace();
  const large = useLarge();
  const done = !!used && !used.undone;
  const before = used?.before ?? plan;
  const after = used?.after ?? offer.make(plan);
  const same = !used && JSON.stringify(after.moves) === JSON.stringify(plan.moves);
  if (same) return <Txt role="detail" color={p.theme.muted}>Your workout is already like that.</Txt>;
  return (
    <Stride from="below" index={1} far={14}>
      <View style={s.change}>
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
        {done ? (
          <View style={[s.done, large && s.stacked]}>
            <View style={s.tick}><Icon name="check" size={p.size.iconS} color={p.theme.onAction} /></View>
            <View style={!large && s.fill}><Txt role="strong" live>{active ? 'Ready for your next workout.' : offer.done}</Txt></View>
            {plan === used.after && <Button kind="plain" compact icon="undo-2" label="Undo" onPress={undo} testID="coach-undo" style={s.undo} />}
          </View>
        ) : <>
          {used?.undone && <Txt role="detail" color={p.theme.muted} live>Back to how it was.</Txt>}
          {(!used || plan === before) && <Button compact label={active ? `${offer.button}, next time` : offer.button} onPress={use} testID="coach-apply" />}
        </>}
      </View>
    </Stride>
  );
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
  undo: { paddingHorizontal: p.space.xs },
  tick: { width: p.space.xxl, height: p.space.xxl, borderRadius: p.space.xxl, backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center' },
  chip: { backgroundColor: p.theme.card, minHeight: p.size.touch, borderRadius: p.radius.pill, paddingHorizontal: p.space.ml, paddingVertical: p.space.s, justifyContent: 'center' },
  opener: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: c.row, paddingHorizontal: p.space.ml, paddingVertical: p.space.xs },
});
