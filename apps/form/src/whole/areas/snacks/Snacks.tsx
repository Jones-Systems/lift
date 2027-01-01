// Short sessions: where you are, how long you have, and Start. Then how small ones add up.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { sayDay } from '../../core/dates';
import { nameOf, plural } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import { Arrive, Button, Chip, Chips, Empty, IconButton, Note, Page, Row, Rows, Section, Segments, SetLines, Slide, Stack, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person } from '../../person';
import { first, type Minutes, type Where } from './keep';
import { ahead, choicesFor, minutesOf, NUMBER, places, sayShort, sayTime, shortFor, shortOnes, thisWeek, wheres, whyNone } from './sessions';
import { sizes } from './tokens';
import { partName, roomFor } from './week';

const lengths = ([2, 3, 5] as const).map((n) => ({ id: `${n}` as `${Minutes}`, label: `${n} min` }));
export function Snacks() {
  const { s, go, mine } = useForm(), { start } = useWorkout(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy, narrow } = useLook(), here = wheres(s), where = here.includes(k.where) ? k.where : here[0];
  const short = useMemo(() => shortFor(s, { where, minutes: k.minutes, turn: k.turn }), [s, where, k.minutes, k.turn]), [shown, setShown] = useState(0), lead = short?.moves[Math.min(shown, short.moves.length - 1)], hold = s.profile.onHold;
  const room = roomFor(s).slice(0, 3).map((p) => partName(p.id)), last = shortOnes(s)[0], choose = (patch: Partial<typeof k>) => { setShown(0); keep(patch); };
  return <Page testID="snacks" title="Short sessions">
    <View style={styles.pick}>
      <Chips label="Where you are">{here.map((w: Where) => <Chip key={w} role="radio" testID={`where-${w}`} label={places[w].label} on={w === where} onPress={() => choose({ where: w, turn: 0 })} />)}</Chips>
      <View style={styles.card}>
        {hold ? <View style={styles.inside}><Note kind="care" icon="shield-check" title="Check with a doctor first">One of your health answers means it is safest to ask before you start, even for a few minutes.</Note></View>
          : !short || !lead ? <View style={styles.inside}><Empty title="Nothing here fits today">{whyNone(s)}</Empty></View> : <>
          <View style={styles.hero}>
            {roomy ? null : <Arrive key={lead.id} rise={0} fast style={styles.person}><Person id={lead.id} /></Arrive>}
            <View style={[styles.words, roomy && styles.wide]}>
              <Txt role={narrow && !roomy ? 'button' : 'sectionTitle'} accessibilityRole="header" testID="short-name">{`${NUMBER[k.minutes]} minutes\n${places[where].at}`}</Txt>
              <View accessibilityLabel="Movements. Tap one to see it" style={styles.lines}>{short.moves.map((m, i) => <Tap key={m.key} testID={`line-${m.id}`} role="button" chosen={m === lead} label={`${nameOf(m.id)}, ${sayShort(m)}. Show it`} onPress={() => setShown(i)} style={styles.line}>
                <View style={[styles.mark, m === lead && styles.markOn]} /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{sayShort(m)}</Txt></View></Tap>)}</View>
            </View>
          </View>
          <View style={styles.foot}>
            <Segments label="How long" testID="minutes" options={lengths} value={`${k.minutes}`} onChange={(n) => choose({ minutes: Number(n) as Minutes, turn: 0 })} />
            <View style={styles.begin}><Button testID="short-start" icon="play" label={s.live ? 'Back to your workout' : 'Start'} spoken={s.live ? undefined : `Start ${short.name}`} style={styles.grow} onPress={() => start(short)} />
              {!s.live && choicesFor(s, where) > short.moves.length ? <IconButton icon="repeat" testID="another" label="Show me another one" onPress={() => choose({ turn: k.turn + 1 })} /> : null}</View>
          </View></>}
      </View>
    </View>
    {hold ? null : <Rows><Row icon="person-standing" testID="to-week" title="Your body this week" sub={room.length ? `Room for more: ${room.join(', ').toLowerCase()}` : 'See what each part has had'} onPress={() => go('week-body')} /></Rows>}
    <AddUp />
    {last ? <Section title="Your last short session" action="Open" onAction={() => go('session', { id: last.id })}><Rows><View style={styles.head}><Txt role="bodyStrong">{last.name}</Txt><Txt role="meta" tone="soft">{`${sayDay(last.date)}, ${last.minutes} min`}</Txt></View>{last.moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.log}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines id={m.id} sets={m.sets} done={m.sets.length} /></View>)}</Rows></Section> : null}
    <Rows><Row icon="bell" testID="to-reminders" title="Remind me" sub={k.snack ? 'On' : 'Off'} onPress={() => go('reminders')} /><Row icon="house" title="On your home screen" onPress={() => go('home-screen')} /></Rows>
  </Page>;
}

/** What was really done, then what a pace someone picks would come to. Every square is half an hour. */
export function AddUp() {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), all = shortOnes(s), week = thisWeek(all), sum = ahead(k.pace, k.minutes), full = s.workouts[0]?.minutes ?? 30, same = Math.round(sum.year / full);
  const squares = Math.max(1, Math.round(sum.year / 30)), month = Math.round(sum.month / 30), half = Math.round(sum.half / 30), times = [['A month', sum.month, styles.month], ['Six months', sum.half, styles.half], ['A year', sum.year, styles.year]] as const;
  return <Section title="Small ones add up" testID="add-up">
    {all.length ? <View testID="so-far" style={roomy ? styles.timesTall : styles.real}>{([['This week', week], ['So far', all]] as const).map(([word, list]) => <View key={word} accessible accessibilityLabel={`${word}, ${plural(list.length, 'short session')}, ${minutesOf(list)} minutes`} style={styles.grow}><Txt role="meta" tone="soft">{word}</Txt><Txt role="sectionTitle" digits>{`${minutesOf(list)} min`}</Txt><Txt role="meta" tone="soft">{plural(list.length, 'short session')}</Txt></View>)}</View> : <Txt testID="so-far" tone="soft">Your first one will count here.</Txt>}
    <View style={styles.sum}>
      <View><Txt role="bodyStrong" digits testID="pace-words">{`If you did ${k.pace} a week`}</Txt><Txt role="meta" tone="soft">{`${k.minutes} minutes each. Slide to try another number.`}</Txt></View>
      <Slide testID="pace" label="Short sessions a week" value={k.pace} min={1} max={14} step={1} say={(v) => `${v} a week`} onChange={(pace) => keep({ pace })} />
      <View style={roomy ? styles.timesTall : styles.times}>{times.map(([word, n, swatch]) => <View key={word} accessible accessibilityLabel={`${word}, ${sayTime(n)}`} style={styles.time}><View style={styles.keyed}><View style={[styles.swatch, swatch]} /><Txt role="caption" tone="soft">{word}</Txt></View><Txt role="bodyStrong" digits>{sayTime(n)}</Txt></View>)}</View>
      <View accessible accessibilityLabel={`${plural(squares, 'half hour')} in a year`} style={styles.squares}>{Array.from({ length: squares }, (_, i) => <View key={i} style={[styles.square, i < month ? styles.month : i < half ? styles.half : styles.year]} />)}</View>
      <Txt role="meta" tone="soft">{`Each square is half an hour. A year of this is like ${plural(same, 'full workout')} of ${full} minutes.`}</Txt>
    </View>
  </Section>;
}

const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, pick: { gap: space.s16 }, card: { backgroundColor: c.stage, borderRadius: size.radius, overflow: 'hidden' }, inside: { padding: space.s16 },
  hero: { paddingTop: space.s20, paddingHorizontal: space.s20, minHeight: short ? sizes.heroShort.height : sizes.hero.height }, person: { position: 'absolute', right: -space.s24, top: space.s8, bottom: 0, ...sizes.person }, words: { ...sizes.words, gap: space.s12, flexGrow: 1 }, wide: { width: '100%' },
  lines: { marginLeft: -space.s4 }, line: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s4, ...sizes.line }, mark: { width: space.s4, alignSelf: 'stretch', borderRadius: space.s2, marginVertical: space.s4, backgroundColor: c.action, opacity: 0 }, markOn: { opacity: 1 },
  foot: { padding: space.s16, paddingTop: space.s12, gap: space.s12 }, begin: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  head: { paddingHorizontal: space.s16, paddingVertical: space.s12 }, log: { padding: space.s16, gap: space.s8 },
  real: { flexDirection: 'row', gap: space.s16 }, sum: { gap: space.s16, backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, padding: space.s16 }, times: { flexDirection: 'row', justifyContent: 'space-between' }, timesTall: { gap: space.s12 }, time: { gap: space.s2 }, keyed: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, swatch: { ...sizes.square },
  squares: { flexDirection: 'row', flexWrap: 'wrap', ...sizes.squares }, square: { ...sizes.square }, month: { backgroundColor: c.action }, half: { backgroundColor: c.action, ...sizes.faint }, year: { backgroundColor: c.stageDeep },
}));
