// The questions. Each one keeps its own shape: silks to choose from, a week to pull up, hills to climb, round things
// to pick up. They only read and change the answers; the week above redraws itself from those.
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { KitArt, PlaceArt } from './art/KitArt';
import {
  AGES, AREAS, areasPhrase, CHECKS, DAY3, DAYS, gentleChanges, GOALS, KIT, list, MINUTES, planFor, moveDay, daysPhrase, nextMinutes, PLACES, placeKit, setDay, STARTS, SUGGESTED, takenOut,
  toggle, toggleGoal, toggleKit, trainingDays, WARM_UP_RANGE, warmUpFor, weeklyMinutes, weekWord, type Answers, type Minutes,
} from './model';
import type { NoteId } from './copy';
import { NOTES } from './copy';
import { MarkKey } from './WeekStage';
import { Chip, Heading, iconBy, Land, QuietButton, RoundButton, T, useBounce, useLook } from './parts';
import { clear, clearScale, S, silks, space, standard, type, type Palette } from './weektokens';

export type StepProps = {
  answers: Answers; update: (patch: Partial<Answers>) => void; onNote: (note: NoteId) => void; touched: number | null; onTouch: (day: number | null) => void;
  onUrgent: () => void; held: { day: number; minutes: number | null } | null; usual: Minutes; onUsual: (minutes: Minutes) => void; kick: (day: number) => void;
};

const APath = Reanimated.createAnimatedComponent(Path);

/* ---------------- what you want ---------------- */

/** Five silks across the whole width. The ones you pick rise a little and colour the week. */
export function GoalSilks({ answers, update, height }: StepProps & { height: number }) {
  const { large } = useLook();
  const row = large ? 0 : Math.max(62, height / GOALS.length);
  return (
    <View accessibilityLabel="What matters most?">
      {GOALS.map((goal, i) => (
        <GoalSilk key={goal.id} goal={goal} at={i} height={row} place={answers.goals.indexOf(goal.id)} full={answers.goals.length >= 3} last={i === GOALS.length - 1}
          onPress={() => update({ goals: toggleGoal(answers.goals, goal.id) })} />
      ))}
    </View>
  );
}

function GoalSilk({ goal, at, height, place, full, last, onPress }: { goal: (typeof GOALS)[number]; at: number; height: number; place: number; full: boolean; last: boolean; onPress: () => void }) {
  const { p, easier, still, width } = useLook();
  const on = place !== -1;
  const tone = silks[goal.id];
  const up = useSharedValue(on ? 1 : 0);
  useEffect(() => { up.value = still ? (on ? 1 : 0) : withSpring(on ? 1 : 0, { stiffness: 150, damping: 17, mass: 0.7 }); }, [on, still, up]);
  const d = useAnimatedProps(() => {
    const crest = 22 - up.value * 9;
    const sway = 6 + up.value * 5;
    const n = 12;
    let path = `M-2 400L-2 ${crest + Math.sin(at * 1.9) * sway}`;
    let px = -2; let py = crest + Math.sin(at * 1.9) * sway;
    for (let i = 1; i <= n; i += 1) {
      const x = -2 + (i * (width + 4)) / n;
      const y = crest + Math.sin(at * 1.9 + (x / width) * 4.6 + up.value * 0.8) * sway;
      path += `Q${px} ${py} ${(px + x) / 2} ${(py + y) / 2}`;
      px = x; py = y;
    }
    return { d: `${path}L${px} ${py}L${px} 400Z` };
  });
  const bounce = useBounce(on);
  const fill = on ? tone.light : tone.pale;
  return (
    <Pressable testID={`week-goal-${goal.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: full && !on }} accessibilityLabel={`${goal.title}. ${goal.detail}`}
      accessibilityHint={full && !on ? 'You have three already. Tap one of them to swap it out.' : undefined} onPress={onPress} style={[S.silkRow, { minHeight: height }]}>
      <View style={[S.silkCloth, last && S.silkLast]} pointerEvents="none">
        <Svg width={width} height="100%" preserveAspectRatio="none"><APath animatedProps={d} fill={fill} stroke={easier ? p.ink : 'none'} strokeWidth={easier ? 2 : 0} /></Svg>
      </View>
      <View style={S.fill}>
        <T role="head">{goal.title}</T>
        <T role="note">{goal.detail}</T>
      </View>
      <Reanimated.View style={[S.mark, { borderColor: p.ink, backgroundColor: on ? p.ink : 'transparent' }, bounce]}>
        {on ? <T role="day" tone="onAction" allowFontScaling={false}>{String(place + 1)}</T> : null}
      </Reanimated.View>
    </Pressable>
  );
}

/* ---------------- days, minutes, rest ---------------- */

export function WeekStep({ answers, update, touched, onTouch, usual, onUsual, kick, held }: StepProps) {
  const { p, large } = useLook();
  // While a session is held the words already say what letting go would give.
  const now = held && held.minutes !== null ? setDay(answers.sessions, held.day, held.minutes as Minutes | 0) : answers.sessions;
  const days = trainingDays(now);
  const day = days.length || (touched !== null && answers.walks[touched]) ? touched : null;
  const minutes = day === null ? 0 : now[day];
  return (
    <>
      <View accessibilityLiveRegion="polite">
        <T role="head">{days.length ? `${days.length} ${days.length === 1 ? 'session' : 'sessions'}, ${weeklyMinutes(now)} minutes a week` : 'No sessions yet'}</T>
        <T role="note" tone="soft">{weekWord(now)}</T>
      </View>
      {day === null ? (
        <View style={S.tight}>
          <T role="noteStrong">Session length</T>
          <View style={S.thirds} accessibilityRole="radiogroup">
            {MINUTES.map((m) => {
              const on = usual === m;
              return (
                <Pressable key={m} testID={`week-usual-${m}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${m} minutes`}
                  onPress={() => { onUsual(m); update({ sessions: answers.sessions.map((s) => (s ? m : 0)) }); }}
                  style={[S.third, { borderColor: on ? p.action : p.edge, backgroundColor: on ? p.action : p.pick }]}>
                  <T role="strong" center tone={on ? 'onAction' : 'ink'}>{large ? `${m}` : `${m} min`}</T>
                </Pressable>
              );
            })}
          </View>
          {days.length ? null : <View style={S.selfStart}><QuietButton filled icon="calendar" label={`Try ${daysPhrase(SUGGESTED)}`} testID="week-suggest"
            onPress={() => { update({ sessions: DAYS.map((_, i) => (SUGGESTED.includes(i) ? usual : 0)) }); onTouch(null); SUGGESTED.forEach((d, i) => setTimeout(() => kick(d), i * 110)); }} /></View>}
        </View>
      ) : (
        <View style={[S.tuner, { backgroundColor: p.quiet }]} testID="week-tuner">
          <View style={[S.tunerHead, large && S.tunerWrap]}>
            <T role="strong" style={large ? undefined : S.fill}>{minutes ? `${DAYS[day]}, ${minutes} minutes` : `${DAYS[day]}, ${answers.walks[day] ? 'an easy walk' : 'rest'}`}</T>
            {minutes ? <QuietButton label="Rest instead" testID="week-remove" onPress={() => { update({ sessions: setDay(answers.sessions, day, 0) }); kick(day); }} />
              : <QuietButton label="Add a session" testID="week-add" onPress={() => { update({ sessions: setDay(answers.sessions, day, usual) }); kick(day); }} />}
          </View>
          {minutes ? <DayKeys answers={answers} day={day} update={update} kick={kick} onDay={onTouch} /> : (
            <View style={S.wrap} accessibilityRole="radiogroup">
              <Chip role="radio" label="Rest" on={!answers.walks[day]} testID="week-rest" onPress={() => update({ walks: answers.walks.map((w, i) => (i === day ? false : w)) })} />
              <Chip role="radio" label="Easy walk" on={answers.walks[day]} testID="week-walk" onPress={() => update({ walks: answers.walks.map((w, i) => (i === day ? true : w)) })} />
            </View>
          )}
        </View>
      )}
    </>
  );
}

/** The same four moves as dragging, as buttons: another day, or more or less time. */
export function DayKeys({ answers, day, update, kick, onDay }: { answers: Answers; day: number; update: (patch: Partial<Answers>) => void; kick: (day: number) => void; onDay: (day: number) => void }) {
  const { large } = useLook();
  const minutes = answers.sessions[day];
  const move = (by: number) => { update({ sessions: moveDay(answers.sessions, day, day + by) }); onDay(day + by); kick(day + by); };
  const resize = (by: 1 | -1) => { update({ sessions: setDay(answers.sessions, day, nextMinutes(minutes, by)) }); onDay(day); kick(day); };
  return (
    <View style={[S.tunerRow, large && S.tunerWrap]}>
      <TunerKey icon="arrow-left" word="Earlier" label={`Move to ${DAYS[Math.max(0, day - 1)]}`} disabled={day === 0} onPress={() => move(-1)} testID="week-earlier" />
      <TunerKey icon="minus" word="Shorter" label="Shorter" disabled={minutes === 20} onPress={() => resize(-1)} testID="week-shorter" />
      <TunerKey icon="plus" word="Longer" label="Longer" disabled={minutes === 45} onPress={() => resize(1)} testID="week-longer" />
      <TunerKey icon="arrow-right" word="Later" label={`Move to ${DAYS[Math.min(6, day + 1)]}`} disabled={day === 6} onPress={() => move(1)} testID="week-later" />
    </View>
  );
}

function TunerKey({ icon, word, label, onPress, testID, disabled }: { icon: IconName; word: string; label: string; onPress: () => void; testID: string; disabled?: boolean }) {
  const { p, scale, large } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={[S.tunerKey, large && S.tunerHalf, disabled && S.off]}>
      {({ pressed }) => <><View style={[S.tunerDisc, { backgroundColor: pressed ? p.quietPressed : p.pick }]}><Icon name={icon} size={22 * iconBy(scale)} color={p.action} /></View><T role="note" center>{word}</T></>}
    </Pressable>
  );
}

/* ---------------- where you start ---------------- */

const HILL = [0.42, 0.68, 0.96] as const;

export function StartStep({ answers, update }: StepProps) {
  const { p, width, large, easier } = useLook();
  const chosen = STARTS.find((s) => s.id === answers.start);
  const w = Math.min(width, 560) - 40;
  const tones = [silks.joints, silks.everyday, silks.comeback];
  return (
    <>
      <View accessibilityRole="radiogroup" style={large ? S.stack : S.hills}>
        {STARTS.map((start, i) => {
          const on = start.id === answers.start;
          const col = w / 3;
          const h = 116 * HILL[i];
          return (
            <Land key={start.id} at={i} style={large ? undefined : S.fill}>
              <Pressable testID={`week-start-${start.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${start.title}. ${start.detail}`}
                onPress={() => update({ start: start.id })} style={large ? [S.chip, { borderColor: on ? p.action : p.edge, backgroundColor: on ? p.action : p.pick }] : S.hill}>
                {large ? null : (
                  <Hill width={col} height={140} rise={h} on={on} fill={easier ? (on ? tones[i].main : p.page) : on ? tones[i].main : tones[i].pale} sets={i + 2} rows={3} edge={easier ? p.ink : undefined} ink={p.ink} />
                )}
                <T role="strong" center tone={large && on ? 'onAction' : 'ink'}>{start.title}</T>
                {large ? null : <View style={[S.underline, { backgroundColor: on ? p.action : 'transparent' }]} />}
              </Pressable>
            </Land>
          );
        })}
      </View>
      <View accessibilityLiveRegion="polite"><T role="body" tone="soft" center={!large}>{chosen ? chosen.detail : 'Each one starts lighter than you might expect.'}</T></View>
      <View style={large ? undefined : S.centred}><MarkKey answers={answers} plan={planFor(answers)} /></View>
    </>
  );
}

function Hill({ width, height, rise, on, fill, sets, rows, edge, ink }: { width: number; height: number; rise: number; on: boolean; fill: string; sets: number; rows: number; edge?: string; ink: string }) {
  const { still } = useLook();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => { v.value = still ? 1 : withSpring(on ? 1.08 : 1, { stiffness: 140, damping: 17, mass: 0.8 }); }, [on, still, v]);
  const props = useAnimatedProps(() => {
    const n = 20; const h = rise * v.value;
    let d = `M0 ${height}`; let px = 0; let py = height;
    for (let i = 1; i <= n; i += 1) {
      const x = (i / n) * width; const q = Math.abs(x - width / 2) / (width * 0.33);
      const y = height - 3 - h * Math.exp(-q * q * q);
      d += `Q${px} ${py} ${(px + x) / 2} ${(py + y) / 2}`; px = x; py = y;
    }
    return { d: `${d}L${width} ${height}Z` };
  });
  const bars = Array.from({ length: rows }, (_, row) => <Rect key={row} x={width / 2 - sets * 5.5} y={height - 21 - row * 17} width={sets * 11} height={8} rx={4} fill={ink} />);
  return <Svg width={width} height={height}><APath animatedProps={props} fill={fill} stroke={edge ?? 'none'} strokeWidth={edge ? 2 : 0} />{bars}</Svg>;
}

/* ---------------- place and equipment ---------------- */

export function PlaceStep({ answers, update }: StepProps) {
  const { p, easier, large, width, short } = useLook();
  const size = large ? 72 : Math.min(short ? 68 : 92, (Math.min(width, 560) - 40) / 3 - 18);
  const kitSize = Math.min(short ? 54 : 58, size);
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Place" style={S.trio}>
        {PLACES.map((place, i) => {
          const on = answers.place === place.id;
          return (
            <Land key={place.id} at={i} style={large ? S.trioRow : S.trioItem}>
              <Pressable testID={`week-place-${place.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={place.label} style={large ? S.pickRow : S.pick}
                onPress={() => update({ place: place.id, kit: !answers.kit.length || same(answers.kit, answers.place ? placeKit(answers.place) : []) ? placeKit(place.id) : answers.kit })}>
                <Picked on={on} size={size} tint={easier ? p.quiet : [silks.everyday.pale, silks.people.pale, silks.joints.pale][i]}>
                  <PlaceArt place={place.id} size={size * 0.74} tint={[silks.everyday.main, silks.people.main, silks.joints.main][i]} clear={easier} />
                </Picked>
                <T role="strong" center>{place.label}</T>
              </Pressable>
            </Land>
          );
        })}
      </View>
      <T role="noteStrong">What can you use there?</T>
      <View style={S.trio}>
        {KIT.map((kit, i) => {
          const on = answers.kit.includes(kit.id);
          return (
            <Land key={kit.id} at={i + 3} style={large ? S.trioRow : S.trioItem}>
              <Pressable testID={`week-kit-${kit.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={kit.label} style={large ? S.pickRow : S.pick}
                onPress={() => update({ kit: toggleKit(answers.kit, kit.id) })}>
                <Picked on={on} size={kitSize} tint={p.quiet}><KitArt kit={kit.id} size={kitSize * 0.72} tint={silks.comeback.main} clear={easier} /></Picked>
                <T role="noteStrong" center>{kit.label}</T>
              </Pressable>
            </Land>
          );
        })}
      </View>
      {answers.kit.length ? <MarkKey answers={answers} plan={planFor(answers)} /> : null}
    </>
  );
}
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** A round spot that lifts and gains a ring and a tick when picked. */
function Picked({ on, size, tint, children }: { on: boolean; size: number; tint: string; children: React.ReactNode }) {
  const { p } = useLook();
  const bounce = useBounce(on);
  return (
    <Reanimated.View style={[S.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint, borderWidth: space.xxs + 1, borderColor: on ? p.action : 'transparent' }, bounce]}>
      {children}
      {on ? <View style={[S.tick, { backgroundColor: p.action, borderColor: p.page }]}><Icon name="check" size={14} color={p.onAction} /></View> : null}
    </Reanimated.View>
  );
}

/* ---------------- go easy on ---------------- */

export function GentleStep({ answers, update }: StepProps) {
  const { p } = useLook();
  const changes = gentleChanges(answers);
  return (
    <>
      <View style={S.wrap}>
        {AREAS.map((area, i) => (
          <Land key={area.id} at={i}><Chip label={area.label} on={answers.areas.includes(area.id)} testID={`week-area-${area.id}`}
            onPress={() => update({ areas: toggle(answers.areas, area.id), areasNone: false, check: null })} /></Land>
        ))}
        <Land at={6}><Chip label="Nothing right now" on={answers.areasNone} testID="week-area-none" onPress={() => update({ areasNone: !answers.areasNone, areas: [], check: null })} /></Land>
      </View>
      <View accessibilityLiveRegion="polite" style={S.tight} testID="week-changes">
        {changes.length ? (
          <>
            <T role="noteStrong">Already changed in your week</T>
            {changes.slice(0, 4).map((c, i) => (
              <Land key={`${c.from}${c.to}`} at={i} style={S.change}>
                <T role="note" tone="soft" style={S.changeFrom}>{c.from}</T>
                <Icon name="arrow-right" size={16} color={p.action} />
                <T role="noteStrong" style={S.fill}>{c.to}</T>
              </Land>
            ))}
          </>
        ) : <T role="note" tone="soft">{answers.areas.length ? `Your week already goes easy on your ${areasPhrase(answers.areas)}.` : 'Choose any and we’ll use gentler movements. You can skip this.'}</T>}
      </View>
    </>
  );
}

export function CheckStep({ answers, update, onUrgent }: StepProps) {
  const phrase = areasPhrase(answers.areas);
  return (
    <>
      <T role="body" tone="soft">{`About your ${phrase || 'answer'}. If so, we’ll suggest getting it checked first.`}</T>
      <View accessibilityRole="radiogroup" style={S.wrap}>
        {CHECKS.map((c, i) => <Land key={c.id} at={i} style={S.whole}><Chip role="radio" label={c.title} on={answers.check === c.id} testID={`week-check-${c.id}`} onPress={() => update({ check: c.id })} /></Land>)}
      </View>
      <View style={S.selfStart}><QuietButton label="When to get urgent care" testID="week-urgent" onPress={onUrgent} /></View>
    </>
  );
}

export function PauseStep({ answers, onUrgent }: StepProps) {
  const { p } = useLook();
  const phrase = areasPhrase(answers.areas) || 'sore area';
  const left = planFor(answers).some(Boolean);
  const names = takenOut(answers).map((name) => `the ${name.toLowerCase()}`);
  const out = names.length > 3 ? [...names.slice(0, 2), 'a few others'] : names;
  return (
    <>
      <View style={[S.care, { backgroundColor: p.care }]}>
        <T role="body" tone="careInk">{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase}.`}</T>
      </View>
      <T role="body">{left ? `${out.length ? `For now we’ve left out ${list(out)}.` : 'Your week already leaves these alone.'} Everything that’s left leaves your ${phrase} alone.` : 'That leaves nothing we’d want to suggest yet, so your days are saved and stay restful for now.'}</T>
      <T role="body">Once you’ve been seen, change this answer from your week and we’ll build it back up.</T>
      <View style={S.selfStart}><QuietButton label="When to get urgent care" testID="week-urgent" onPress={onUrgent} /></View>
    </>
  );
}

/* ---------------- about you ---------------- */

export function YouStep({ answers, update }: StepProps) {
  const { p } = useLook();
  const warm = warmUpFor(answers);
  return (
    <>
      <View style={S.wrap} accessibilityRole="radiogroup">
        {AGES.map((age, i) => <Land key={age.id} at={i}><Chip role="radio" label={age.label} on={answers.age === age.id} testID={`week-age-${age.id}`} onPress={() => update({ age: answers.age === age.id ? null : age.id, warmUp: null })} /></Land>)}
      </View>
      <View style={[S.tuner, { backgroundColor: p.quiet }]}>
        <View style={S.row}>
          <View style={S.fill} accessibilityLiveRegion="polite">
            <T role="head">{`Warm-up: ${warm} min`}</T>
            <T role="note" tone="soft">The bar at the top of each session</T>
          </View>
          <RoundButton quiet icon="minus" label="Shorter warm-up" disabled={warm <= WARM_UP_RANGE[0]} testID="week-warm-less" onPress={() => update({ warmUp: warm - 1 })} />
          <RoundButton quiet icon="plus" label="Longer warm-up" disabled={warm >= WARM_UP_RANGE[1]} testID="week-warm-more" onPress={() => update({ warmUp: warm + 1 })} />
        </View>
      </View>
      <T role="note" tone="soft">That’s all we ask about your body. No height or weight, because this plan doesn’t use them.</T>
    </>
  );
}

/* ---------------- two ways to see it ---------------- */

export function LookStep({ answers, update }: StepProps) {
  const { large } = useLook();
  return (
    <View style={large ? S.stack : S.looks} accessibilityRole="radiogroup">
      <LookArch id="standard" label="Standard" p={standard} on={answers.look === 'standard'} onPress={() => update({ look: 'standard' })} answers={answers} />
      <LookArch id="clear" label="Easier to see" p={clear} on={answers.look === 'clear'} onPress={() => update({ look: 'clear' })} answers={answers} />
    </View>
  );
}

function LookArch({ id, label, p, on, onPress, answers }: { id: 'standard' | 'clear'; label: string; p: Palette; on: boolean; onPress: () => void; answers: Answers }) {
  const { width, p: now, large } = useLook();
  const w = large ? Math.min(width, 560) - 40 : (Math.min(width, 560) - 40 - space.l) / 2;
  const h = 168;
  const day = Math.max(0, trainingDays(answers.sessions)[0] ?? 0);
  const minutes = answers.sessions[day] || 30;
  const tone = silks[answers.goals[0] ?? 'everyday'];
  const scale = id === 'clear' ? clearScale * 1.25 : 1;
  const bounce = useBounce(on);
  const top = 74;
  const wave = (y: number, a: number) => `M0 ${h}V${y}C${w * 0.24} ${y},${w * 0.26} ${y - a},${w * 0.42} ${y - a}S${w * 0.62} ${y},${w * 0.78} ${y}S${w * 0.95} ${y - a * 0.2},${w} ${y - a * 0.3}V${h}Z`;
  return (
    <Reanimated.View style={bounce}>
      <Pressable testID={`week-look-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} style={S.pick}>
        <View style={[S.arch, { width: w, height: h, backgroundColor: id === 'clear' ? p.page : p.skyMid, borderColor: on ? now.action : now.quietPressed }]}>
          <Svg width={w} height={h} style={S.abs}>
            {id === 'clear' ? <Path d={wave(top + 66, 50)} fill={tone.main} stroke={p.ink} strokeWidth={3} />
              : <><Path d={wave(top + 58, 48)} fill={tone.main} /><Path d={wave(top + 68, 40)} fill={tone.light} /><Path d={wave(top + 80, 14)} fill={p.page} /></>}
          </Svg>
          <T role="noteStrong" allowFontScaling={false} style={[S.archText, { color: p.ink, fontSize: type.noteStrong.fontSize * scale, lineHeight: type.noteStrong.lineHeight * scale }]}>{`${DAY3[day]}\n${minutes} min`}</T>
        </View>
        <View style={S.row}>
          {on ? <Icon name="circle-check" size={20} color={now.action} /> : null}
          <T role="strong" center>{label}</T>
        </View>
      </Pressable>
    </Reanimated.View>
  );
}

export function StepHeading({ id, title, onNote }: { id: NoteId; title: string; onNote: (note: NoteId) => void }) {
  return <Heading title={title} about={NOTES[id].ask} onHelp={() => onNote(id)} />;
}
