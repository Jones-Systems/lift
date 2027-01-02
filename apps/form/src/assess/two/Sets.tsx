// Today's sets: one line for each movement, changing in front of someone as they answer. The same lines show in the list, after the checks, and at the finish.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { nameOf, plural, sayMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { PlannedMove } from '../../whole/core/types';
import { Button, Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { checkById } from '../checks';
import { shortAnswer } from '../results';
import { enough, linesFor, minutesFor, setsLeft, useFlow, carry, type Line } from './flow';
import { Bar, Big, Frame, Later, Trail, Ask } from './parts';
import { k, sizes, soft } from './tokens';

export const sayPlain = (m: PlannedMove) => sayMove({ ...m, find: undefined });
/** One line. `fresh` shows the old one first, then the new one takes its place. */
export function LineRow({ x, fresh, onPut, act, quiet, plain }: { x: Line; fresh?: boolean; /** Puts it back, or takes the new one. */ onPut?: (back: boolean) => void; /** Words for the two. */ act?: readonly [back: string, use: string]; /** Without the reason. */ quiet?: boolean; /** Without what the check already did. */ plain?: boolean }) {
  const styles = useStyles(), { calm, roomy } = useLook(), [on, setOn] = useState(!fresh || calm), moved = x.state === 'changed', back = x.state === 'back', out = x.state === 'out', show = moved && on ? x.now : x.state === 'changed' ? x.was : x.now;
  useEffect(() => { if (on) return undefined; const timer = setTimeout(() => setOn(true), k.hold); return () => clearTimeout(timer); }, [on]);
  const words = <View style={styles.grow}>
    {moved && on ? <Txt role="meta" tone="soft" style={sizes.old} accessibilityLabel={`It was ${nameOf(x.was.id)}, ${sayPlain(x.was)}`}>{`${nameOf(x.was.id)}, ${sayPlain(x.was)}`}</Txt> : null}
    <Later key={on ? 'new' : 'old'} wait={fresh && on && !calm ? 1 : 0}><Txt role={fresh ? 'sectionTitle' : 'bodyStrong'} tone={x.state === 'waiting' && !quiet ? 'soft' : 'ink'} style={out ? sizes.old : undefined}>{nameOf(show.id)}</Txt><Txt role={fresh ? 'bodyStrong' : 'meta'} tone={fresh ? 'ink' : 'soft'} digits>{[sayPlain(show), !plain && x.did && on ? 'the check was your first' : ''].filter(Boolean).join('. ').replace('. the', '. The')}</Txt></Later>
    {x.state === 'waiting' && x.check && !quiet ? <Txt role="caption" tone="action">{`Set by ${checkById[x.check].name}`}</Txt> : null}
    {back ? <Txt role="caption" tone="soft">Back to what was planned</Txt> : null}
    {(!quiet || out) && on && x.check && x.state !== 'waiting' && !back ? <Later wait={fresh ? k.swap / 2 : 0}><Txt role="meta" style={styles.why}>{x.why}</Txt></Later> : null}
    {onPut && on && (moved || back) ? <Button kind="plain" small icon={back ? 'check' : 'undo-2'} testID={`line-${back ? 'use' : 'back'}-${x.key}`} label={back ? act?.[1] ?? 'Use the new one' : act?.[0] ?? 'Put it back'} spoken={`${back ? act?.[1] ?? 'Use the new one' : act?.[0] ?? 'Put it back'}, ${nameOf(x.was.id)}`} onPress={() => onPut(!back)} style={styles.put} /> : null}
  </View>;
  return <View testID={`line-${x.key}`} accessibilityLiveRegion={fresh ? 'polite' : 'none'} style={[styles.row, fresh && styles.fresh, fresh && back && styles.freshBack]}>{roomy ? null : <Pic id={show.id} box={k.pic} playing={!!fresh} plain={fresh} />}{words}</View>;
}
/** Every line, a hairline between them. */
export function Lines({ list, fresh, quiet, onPut, act, plain, onFresh }: { /** Where the new line sits, so it can be scrolled to. */ onFresh?: (y: number) => void; list: readonly Line[]; fresh?: string; quiet?: boolean; plain?: boolean; onPut?: (key: string, back: boolean) => void; act?: readonly [string, string] }) {
  const styles = useStyles(), only = (x: Line): ReactNode => <LineRow x={x} fresh={x.key === fresh} quiet={quiet && x.key !== fresh} plain={plain} onPut={onPut ? (back) => onPut(x.key, back) : undefined} act={act} />;
  return <View>{list.map((x, i) => <View key={x.key} onLayout={x.key === fresh && onFresh ? (e) => onFresh(e.nativeEvent.layout.y) : undefined} style={i && x.key !== fresh && list[i - 1].key !== fresh ? styles.hair : undefined}>{only(x)}</View>)}</View>;
}

/** Today's sets and every check, from any point of the checks. */
export function SetsSheet() {
  const { s, back } = useForm(), flow = useFlow(), styles = useStyles(), list = linesFor(s), out = Object.entries(flow.out).filter(([id, why]) => why && !flow.said[id as 'hips']);
  // The checks are already open under this sheet, so a tap only moves to another one.
  const to = (id: 'hips', edit: boolean) => { flow.keep({ at: { id, side: 'left', step: edit ? 'answer' : 'show', edit } }); back(); };
  return <SheetBody testID="check-sets-sheet" footer={<Button label="Back to the check" testID="sets-done" onPress={back} />}>
    <View><Lines list={list} onPut={flow.put} /></View>
    <View style={styles.checks}><Txt role="sectionTitle" accessibilityRole="header">Checks</Txt>
      {flow.mine.map((c, i) => { const said = flow.said[c.id], words = !said ? 'Not yet' : said.state !== 'done' ? 'Starts easy' : c.sided ? `Left: ${shortAnswer(c.id, said.left)}. Right: ${shortAnswer(c.id, said.right)}` : typeof said.count === 'number' ? `${said.count} times` : 'Not sure';
        return <Tap key={c.id} testID={`sets-${c.id}`} label={`${c.name}. ${words}. ${said?.state === 'done' ? 'Change your answer' : said?.state === 'hurt' ? 'Left alone for today' : 'Do it now'}`} disabled={said?.state === 'hurt'} onPress={() => to(c.id as 'hips', said?.state === 'done')} style={[styles.check, i > 0 && styles.hair]}><View style={styles.grow}><Txt role="bodyStrong">{c.name}</Txt><Txt role="meta" tone="soft" digits>{words}</Txt></View>{said?.state === 'hurt' ? null : <Icon name={said?.state === 'done' ? 'pencil' : 'chevron-right'} tone="soft" box={size.iconSmall} />}</Tap>; })}
      {out.map(([id, why]) => <View key={id} style={[styles.check, styles.hair]}><View style={styles.grow}><Txt role="bodyStrong" tone="soft">{checkById[id as 'hips'].name}</Txt><Txt role="meta" tone="soft">{`Left out. ${why}.`}</Txt></View></View>)}</View>
  </SheetBody>;
}

/** The checks are over. The rest of the workout fits now, and it is fine to end here. */
export function Carry() {
  const { s, set, go, home } = useForm(), flow = useFlow(), { showing } = useSpot(), { short, roomy } = useLook(), list = linesFor(s, true), left = list.reduce((n, x) => n + setsLeft(x), 0), did = list.reduce((n, x) => n + x.did, 0), some = flow.left.length > 0, next = list.find((x) => x.state !== 'out');
  if (!showing) return <View testID="check-carry" />;
  const on = () => { set((f) => carry(f, Date.now())); go('workout'); }, stop = () => { if (!did) { home('today'); return; } set((f) => enough(f, Date.now())); go('finish'); };
  return <Frame testID="check-carry" tone="strength" tall bar={<Bar spent={flow.more.spent} onPause={() => go('check-stop')} onSets={undefined} />} trail={<Trail flow={flow} later={list.length} />} stage={short || roomy ? undefined : <Big id={next?.now.id ?? 'sit-to-stand'} />}
    foot={left ? <><Button icon="play" label="Start the rest" spoken={`Start the rest, ${plural(left, 'set')}, about ${minutesFor(left)} minutes`} testID="carry-on" onPress={on} /></> : <Button label="Finish for today" testID="carry-stop" onPress={stop} />} second={left ? <><Button kind="plain" label="That’s enough for today" testID="carry-stop" onPress={stop} /></> : undefined}>
    <Ask title={some ? 'The rest starts easy' : 'The rest fits you now'}><Txt tone="soft" digits>{left ? `${plural(left, 'set')} to go, about ${minutesFor(left)} minutes.${did ? ` ${did === 1 ? 'One is' : `${did} are`} done already.` : ''}` : 'Everything left uses the part that hurt. Leave it for today.'}</Txt></Ask>
    <Lines list={list} quiet onPut={flow.put} />
  </Frame>;
}

const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start', paddingVertical: short ? space.s8 : space.s12 }, fresh: { backgroundColor: soft.changed, paddingHorizontal: space.s16, paddingVertical: space.s16, marginHorizontal: -space.s8, ...sizes.row }, freshBack: { backgroundColor: soft.back },
  why: { paddingTop: space.s4 }, put: { alignSelf: 'flex-start', marginLeft: -space.s8 }, hair: { borderTopWidth: size.line, borderTopColor: c.line }, checks: { gap: space.s4 }, check: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 },
}));
