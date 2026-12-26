import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { Button, laneOf, p, Txt, useLarge } from './kit';
import { plural, type PacePlan } from './model';
import { Hop, Stride, Tap } from './motion';
import { Stage, Steps } from './planMove';
import { compare, pictureFor, type Offer, type Reply } from './coachWords';
import { c } from './coach.tokens';

export type Message = {
  id: number;
  /** Set for something the person said, with the lane colour it keeps. */
  you?: { text: string; tone: number };
  reply?: Reply;
  /** The coach is still on the way with this one. */
  waiting?: boolean;
  /** What happened to the offer: the plan before and after it was used. */
  used?: { before: PacePlan; after: PacePlan; undone?: boolean };
};

/** The person's words come in along a lane from the right edge of the page. */
export function Yours({ text, tone }: { text: string; tone: number }) {
  return (
    <Stride from="right" far={90} style={s.yours}>
      <View style={[s.lane, s.fromRight, { backgroundColor: laneOf(tone).bed }]} accessible accessibilityLabel={`You said: ${text}`}><Txt>{text}</Txt></View>
    </Stride>
  );
}

/** The coach's words come in from the left. */
export function Theirs({ children, live }: { children: ReactNode; live?: boolean }) {
  return (
    <Stride from="left" far={90} style={s.theirs}>
      <View style={[s.lane, s.fromLeft]} accessibilityLiveRegion={live ? 'polite' : undefined}>{children}</View>
    </Stride>
  );
}

/** Everything that belongs to one answer: words, an exercise to watch, a change to try, a way onward. */
export function Answer({ reply, used, playing, use, undo, go, onPlace }: {
  onPlace?(y: number, high: number): void; reply: Reply; used?: Message['used']; playing: boolean; use(offer: Offer): void; undo(): void; go(to: NonNullable<Reply['link']>['to']): void;
}) {
  const { plan } = usePace();
  const { offer, show, link } = reply;
  return (
    <View style={s.answer} onLayout={event => onPlace?.(event.nativeEvent.layout.y, event.nativeEvent.layout.height)}>
      <Theirs live>{reply.lines.map(line => <Txt key={line}>{line}</Txt>)}</Theirs>
      {show && <Show move={show} index={Math.max(0, plan.moves.findIndex(move => move.id === show.id))} playing={playing} />}
      {offer && <Change offer={offer} used={used} use={() => use(offer)} undo={undo} />}
      {link && <Button kind="plain" compact icon={link.to === 'move' ? 'calendar-clock' : undefined} trail={link.to === 'move' ? undefined : 'arrow-right'} label={link.label} onPress={() => go(link.to)} style={s.start} />}
    </View>
  );
}

function Show({ move, index, playing }: { move: NonNullable<Reply['show']>; index: number; playing: boolean }) {
  const large = useLarge();
  const tone = laneOf(index);
  return (
    <Stride from="left" index={1} far={50}>
      <View style={[s.show, large && s.stack]}>
        <Stage move={move} tone={tone} size={c.show} moving={playing} />
        <View style={s.cues}>
          {(move.cues ?? [move.cue]).map(cue => (
            <View key={cue} style={s.cue}><View style={s.print}><Steps color={tone.deep} /></View><Txt role="detail" style={s.fill}>{cue}</Txt></View>
          ))}
        </View>
      </View>
    </Stride>
  );
}

/** Shows exactly what would change, makes the change, and can take it back while nothing else has touched the plan. */
function Change({ offer, used, use, undo }: { offer: Offer; used?: Message['used']; use(): void; undo(): void }) {
  const { plan, active } = usePace();
  const done = !!used && !used.undone;
  const before = used?.before ?? plan;
  const after = used?.after ?? offer.make(plan);
  const rows = compare(before, after);
  const same = !used && JSON.stringify(after.moves) === JSON.stringify(plan.moves);
  if (same) return <Txt role="detail" color={p.theme.muted}>Your workout is already like that.</Txt>;
  return (
    <Stride from="left" index={1} far={50}>
      <View style={s.change}>
        <Txt role="lead" style={s.sum}>{`${before.minutes} min, ${plural(before.total, 'set')}`}</Txt>
        <View style={s.becomes}>
          <Icon name="arrow-right" size={p.size.icon} color={p.theme.accent} />
          <Txt role="lead" color={p.theme.accent}>{`${after.minutes} min, ${plural(after.total, 'set')}`}</Txt>
        </View>
        <View style={s.rows}>
          {rows.map(row => {
            const tone = laneOf(row.index);
            return (
              <Hop key={row.id} beat={done} height={row.index % 2 ? 6 : 10} style={s.whole}>
                <View accessible accessibilityLabel={`${row.name}, ${row.words}${row.was ? `, was ${row.was}` : ''}${row.fresh ? ', new' : ''}`}
                  style={[s.bit, { backgroundColor: row.out ? p.color.clear : tone.bed }]}>
                  <View style={[s.dot, { backgroundColor: row.out ? p.theme.line : tone.fill }]} />
                  <Txt role="detail" color={row.out ? p.theme.muted : p.theme.ink} style={row.out ? s.out : s.strong}>{row.name}</Txt>
                  <Txt role="small" color={row.out ? p.theme.muted : tone.deep}>{row.fresh ? `new, ${row.words}` : row.was ? `${row.was} to ${row.words}` : row.words}</Txt>
                </View>
              </Hop>
            );
          })}
        </View>
        {done ? (
          <View style={s.done}>
            <View style={s.said}>
              <Icon name="circle-check" size={p.size.icon} color={p.theme.action} />
              <Txt role="strong" live style={s.fill}>{active ? 'Ready for your next workout.' : offer.done}</Txt>
            </View>
            {plan === used.after && <Button kind="plain" compact label="Undo" onPress={undo} testID="coach-undo" />}
          </View>
        ) : used?.undone ? <Txt role="detail" color={p.theme.muted} live>Back to how it was.</Txt>
          : <Button kind="sun" label={active ? `${offer.button}, next time` : offer.button} onPress={use} testID="coach-apply" style={s.start} />}
      </View>
    </Stride>
  );
}

/** Something to say, ready to tap. */
export function Suggestion({ text, tone, onPress, lane }: { text: string; tone: number; onPress(): void; /** Runs off the right edge. */ lane?: boolean }) {
  return (
    <Tap label={text} hint="Asks the coach" feel="selection" onPress={onPress} give={lane ? 0.985 : 0.95} testID="coach-chip"
      style={[s.chip, lane && s.laneChip, { backgroundColor: laneOf(tone).bed }]}>
      {lane && <View pointerEvents="none" style={[s.past, { backgroundColor: laneOf(tone).bed }]} />}
      <Txt role="strong" style={s.shrink}>{text}</Txt>
      {lane && <Icon name={pictureFor(text)} size={p.size.iconS} color={laneOf(tone).deep} />}
    </Tap>
  );
}

const s = StyleSheet.create({
  yours: { alignSelf: 'flex-end', maxWidth: `${c.say.most}%` as const, marginRight: -p.space.l - c.say.spare },
  theirs: { alignSelf: 'flex-start', maxWidth: `${c.say.wide}%` as const, marginLeft: -p.space.l - c.say.spare },
  lane: { paddingVertical: p.space.m, paddingHorizontal: p.space.l, gap: p.space.s },
  // Both reach past the page edge, so a lane never comes loose from it while it settles.
  fromRight: { paddingRight: p.space.l + c.say.spare, borderTopLeftRadius: c.say.bend, borderBottomLeftRadius: c.say.bend },
  fromLeft: { backgroundColor: p.color.sunBed, borderTopRightRadius: c.say.bend, borderBottomRightRadius: c.say.bend, paddingLeft: p.space.l + c.say.spare, paddingRight: p.space.xl },
  answer: { gap: p.space.m },
  start: { alignSelf: 'flex-start', maxWidth: '100%' },
  whole: { maxWidth: '100%' },
  show: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  cues: { flex: 1, gap: p.space.s },
  cue: { flexDirection: 'row', gap: p.space.s },
  print: { paddingTop: p.space.xxs },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  change: { gap: p.space.sm, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  sum: { flexShrink: 1 },
  becomes: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, flexShrink: 1 },
  rows: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  bit: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: p.space.s, borderRadius: p.radius.xl, paddingVertical: p.space.s, paddingLeft: p.space.sm, paddingRight: p.space.ml },
  dot: { width: p.size.bead, height: p.size.bead, borderRadius: p.size.bead / 2 },
  out: { textDecorationLine: 'line-through' },
  strong: { fontFamily: p.theme.bold },
  done: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  said: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  chip: { minHeight: p.size.touch, borderRadius: p.radius.xl, paddingHorizontal: p.space.ml, paddingVertical: p.space.s, flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  laneChip: { minHeight: p.size.button, justifyContent: 'space-between', borderTopRightRadius: 0, borderBottomRightRadius: 0, marginRight: -p.space.l, paddingLeft: p.space.xl, paddingRight: p.space.xl },
  past: { position: 'absolute', top: 0, bottom: 0, right: -c.say.spare, width: c.say.spare + p.space.m },
});
