// After the questions: the finished week with its reasons, one small taste of movement, a reminder, keeping the
// week, and a calm goodbye. The first workout is only ever opened by the person, after it has said what is in it.
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { MoveFigure } from './art/MoveFigure';
import type { Note } from './copy';
import { RED_FLAGS } from './copy';
import {
  areasPhrase, DAYS, daysWith, list, minuteWords, NUDGES, reasonsFor, repsWord, restFor, tasteFor, warmUpFor, type Answers, type Move, type PlannedMove, type PlannedSession, type StepId,
} from './model';
import { Button, Land, QuietButton, SilkSheet, T, useBounce, useLook } from './parts';
import { S, silks, space } from './weektokens';

/** Two people share the week: one shows the first kind of session, one the second. */
const personFor = (slot: string) => (slot.startsWith('B-') ? 'a' as const : 'b' as const);
export const tintFor = (answers: Answers) => silks[answers.goals[0] ?? 'comeback'].main;

/* ---------------- the week you built ---------------- */

export function PlanStep({ answers, session, keys, onMove, onReason }: { answers: Answers; session: PlannedSession; keys: ReactNode; onMove: (day: number, slot: string) => void; onReason: (step: StepId) => void }) {
  const { large } = useLook();
  const [adjusting, setAdjusting] = useState(false);
  return (
    <>
      <View style={S.bleedHead} accessibilityLiveRegion="polite">
        <T role="head">{`${DAYS[session.day]}: ${session.name.toLowerCase()}`}</T>
        <View style={[S.row, large && S.tunerWrap]}>
          <T role="note" tone="soft" style={large ? undefined : S.fill}>{`${session.minutes} minutes, with ${minuteWords(warmUpFor(answers))} warm-up. Tap any movement.`}</T>
          <QuietButton filled label={adjusting ? 'Done' : 'Move'} hint={`Another day, or more or less time for ${DAYS[session.day]}`} icon={adjusting ? 'check' : 'calendar'} testID="week-adjust" onPress={() => setAdjusting(!adjusting)} />
        </View>
        {adjusting ? <Land>{keys}</Land> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={S.strip} style={S.stripBleed} testID="week-strip" key={session.day}>
        {session.moves.map((planned, i) => (
          <Land key={planned.slot} at={i} style={S.stripItem}>
            <MoveMark planned={planned} outside={answers.place === 'outside'} tint={tintFor(answers)} onPress={() => onMove(session.day, planned.slot)} />
            {i < session.moves.length - 1 && !large ? <SetSteps count={planned.sets.length} /> : null}
          </Land>
        ))}
      </ScrollView>
      <Reasons answers={answers} onReason={onReason} />
    </>
  );
}

/** Every movement would load an area that is waiting to be checked, so the days are kept and nothing is suggested. */
export function RestingPlan({ answers, onReason }: { answers: Answers; onReason: (step: StepId) => void }) {
  return (
    <>
      <T role="body">{`We’ve kept ${list(DAYS.filter((_, day) => answers.sessions[day]))} for you. There’s nothing in them yet, because the movements we have would load your ${areasPhrase(answers.areas)}.`}</T>
      <T role="body">Once you’ve been seen, change that answer below and your week fills in.</T>
      <Reasons answers={answers} onReason={onReason} />
    </>
  );
}

function Reasons({ answers, onReason }: { answers: Answers; onReason: (step: StepId) => void }) {
  const { p } = useLook();
  return (
      <View style={S.tight}>
        <T role="head">Why it looks like this</T>
        {reasonsFor(answers).map((reason, i) => (
          <Land key={reason.step} at={i + 2}>
            <Pressable testID={`week-reason-${reason.step}`} accessibilityRole="button" accessibilityLabel={`${reason.said}. ${reason.so}`} accessibilityHint="Opens this question so you can change it"
              onPress={() => onReason(reason.step)} style={({ pressed }) => [S.reason, S.hairline, { borderColor: p.quietPressed }, pressed && { backgroundColor: p.quiet }]}>
              <View style={S.fill}><T role="noteStrong">{reason.said}</T><T role="note" tone="soft">{reason.so}</T></View>
              <T role="noteStrong" tone="action">Change</T>
            </Pressable>
          </Land>
        ))}
      </View>
  );
}

function MoveMark({ planned, tint, outside, onPress }: { planned: PlannedMove; tint: string; outside: boolean; onPress: () => void }) {
  const { p, easier, scale } = useLook();
  return (
    <Pressable testID={`week-move-${planned.slot}`} accessibilityRole="button" accessibilityLabel={`${planned.move.name}, ${planned.sets.length} sets`} accessibilityHint="Shows how it goes" onPress={onPress}
      style={[S.moveMark, { width: 100 * Math.min(1.6, scale) }]}>
      {({ pressed }) => (
        <>
          <View style={[S.moveRound, { backgroundColor: pressed ? p.quietPressed : p.quiet, borderColor: easier ? p.ink : 'transparent' }]}>
            <MoveFigure move={planned.move.figure} tool={planned.move.tool} person={personFor(planned.slot)} outside={outside} width={84} height={84} tint={tint} clear={easier} />
          </View>
          <T role="noteStrong" center>{planned.move.name}</T>
        </>
      )}
    </Pressable>
  );
}

/** Sets as small steps on the way to the next movement. */
function SetSteps({ count }: { count: number }) {
  const { p } = useLook();
  return <View style={S.setSteps} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{Array.from({ length: count }, (_, i) => <View key={i} style={[S.setDot, { backgroundColor: p.action }]} />)}</View>;
}

/** The areas someone wants to go easy on that this movement still works. */
const asksOf = (move: Move, answers: Answers) => areasPhrase(answers.areas.filter((area) => move.asks.includes(area) && !move.kind.includes(area)));

export function MoveSheet({ planned, answers, onClose, onSwap, colours }: { planned: PlannedMove; answers: Answers; onClose: () => void; onSwap: (id: string) => void; colours: readonly string[] }) {
  const { p, easier, still, width, large, scale } = useLook();
  const [swapping, setSwapping] = useState(false);
  const { move } = planned;
  const others = planned.options.filter((o) => o.id !== move.id);
  const size = Math.min(210, width * 0.52);
  const setWidth = 78 * Math.min(2, scale);
  const setSize = 76 * Math.min(1.5, Math.max(1, scale));
  const also = daysWith(answers, move.id);
  return (
    <SilkSheet title={move.name} onClose={onClose} colours={colours} testID="week-move-sheet">
      <View style={large ? S.stack : S.row}>
        <MoveFigure key={move.id} move={move.figure} tool={move.tool} person={personFor(planned.slot)} outside={answers.place === 'outside'} width={size} height={size} playing={!still} tint={tintFor(answers)} clear={easier} label={`${move.name}, shown from the side`} />
        <View style={[S.fill, S.tight]}>
          {move.cues.map((cue, i) => <Land key={cue} at={i}><T role="body">{cue}</T></Land>)}
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={S.sheetBleed} contentContainerStyle={S.setsRow} accessibilityLabel={`${planned.sets.length} sets`}>
        {planned.sets.map((set, i) => (
          <Land key={i} at={i} style={[S.setItem, { minWidth: setWidth }]}>
            <View style={[S.setRound, { width: setSize, height: setSize, borderRadius: setSize / 2, backgroundColor: p.quiet }]}>
              <T role="number" center>{String(set.reps)}</T>
              <T role="noteStrong" center>{move.unit === 'steps' ? 'steps' : 'times'}</T>
            </View>
            <T role="note" tone="soft" center>{set.load}</T>
          </Land>
        ))}
      </ScrollView>
      <T role="note" tone="soft">{`${move.gymName ? `Also called a ${move.gymName}. ` : ''}${planned.why} ${move.unit === 'each side' ? 'Do each side. ' : ''}Rest about ${restFor(answers)} seconds between sets.${also.length > 1 ? ` It’s in ${list(also.map((d) => DAYS[d]))}, and a swap changes ${also.length > 2 ? 'them all' : 'both'}.` : ''}`}</T>
      {others.length ? (swapping ? (
        <View style={S.tight}>
          <T role="noteStrong">Swap it for</T>
          {others.map((o) => (
            <Pressable key={o.id} testID={`week-swap-${o.id}`} accessibilityRole="button" accessibilityLabel={`Swap for ${o.name}`} onPress={() => { onSwap(o.id); setSwapping(false); }}
              style={({ pressed }) => [S.swap, { backgroundColor: pressed ? p.quietPressed : p.quiet }]}>
              <MoveFigure move={o.figure} tool={o.tool} person={personFor(planned.slot)} outside={answers.place === 'outside'} width={54} height={54} tint={tintFor(answers)} clear={easier} />
              <View style={S.fill}><T role="strong">{o.name}</T>{asksOf(o, answers) ? <T role="note" tone="soft">{`Asks more of your ${asksOf(o, answers)}`}</T> : null}</View><Icon name="arrow-right" size={20} color={p.action} />
            </Pressable>
          ))}
        </View>
      ) : <View style={S.selfStart}><QuietButton filled label="Swap this movement" icon="repeat" testID="week-swap" onPress={() => setSwapping(true)} /></View>) : null}
    </SilkSheet>
  );
}

/* ---------------- a taste ---------------- */

const APPLAUSE = ['One done.', 'Two done.', 'Three done.'] as const;

export function FirstStep({ answers, day, reps, onRep }: { answers: Answers; day: number; reps: number; onRep: () => void }) {
  const { p, easier, width, still, large, short } = useLook();
  const move = tasteFor(answers);
  const done = reps >= 3;
  const bounce = useBounce(reps);
  if (!move) {
    return <T role="body">{`We’ll leave moving for another day. Your week is ready when you are, and ${DAYS[day]} only starts when you say so.`}</T>;
  }
  const size = large ? Math.min(150, width * 0.36) : short ? 138 : Math.min(176, width * 0.46);
  const where = daysWith(answers, move.id);
  const words = <T role="body" tone="soft">{done ? `${where.length ? `${move.name} is in your ${DAYS[where[0]]}, so you already know how it goes.` : `That’s the pace of it. ${DAYS[day]} is the same, only longer.`}` : `${move.name}, three times, slowly. Stop if anything hurts.`}</T>;
  return (
    <>
      {large ? null : words}
      <View style={S.taste}>
        <MoveFigure move={move.figure} tool="none" person="b" outside={answers.place === 'outside'} width={size} height={size} tint={tintFor(answers)} playing={!still && !done} clear={easier} label={`${move.name}, shown from the side`} />
        <Reanimated.View style={[S.fill, bounce]}>
          <Pressable testID="week-rep" accessibilityRole="button" accessibilityLabel={done ? 'Three done' : `I did number ${reps + 1}`} accessibilityState={{ disabled: done }} disabled={done} onPress={onRep}
            style={({ pressed }) => [S.repButton, { backgroundColor: pressed ? p.quietPressed : p.quiet, borderColor: easier ? p.ink : 'transparent' }]}>
            <T role="hero" center>{done ? '3' : String(reps + 1)}</T>
            <T role="noteStrong" center>{done ? 'All done' : large ? 'Tap after each' : 'Tap after each one'}</T>
          </Pressable>
        </Reanimated.View>
      </View>
      <View accessibilityLiveRegion="polite"><T role={reps ? 'head' : 'body'}>{reps ? APPLAUSE[Math.min(2, reps - 1)] : move.cues.join(' ')}</T></View>
      {large ? words : null}
      <T role="note" tone="soft">This is only a try-out. Your workout waits until you start it.</T>
    </>
  );
}

/* ---------------- reminders ---------------- */

export function NudgeStep({ answers, onPick }: { answers: Answers; onPick: (id: NonNullable<Answers['nudge']>) => void }) {
  const { large } = useLook();
  return (
    <>
      <View style={S.trio} accessibilityRole="radiogroup">
        {NUDGES.map((n, i) => (
          <Land key={n.id} at={i} style={large ? S.trioRow : S.trioItem}><NudgeDrop label={n.title} detail={n.detail} mark={n.id} on={answers.nudge === n.id} tint={[silks.everyday.pale, silks.muscle.pale, null][i]} onPress={() => onPick(n.id)} testID={`week-nudge-${n.id}`} /></Land>
        ))}
      </View>
      <T role="note" tone="soft" center>One quiet reminder on session days. Your phone will ask before we send any.</T>
    </>
  );
}

function NudgeDrop({ label, detail, mark, on, tint, onPress, testID }: { label: string; detail: string; mark: 'morning' | 'evening' | 'none'; on: boolean; tint: string | null; onPress: () => void; testID: string }) {
  const { p, large, width } = useLook();
  const bounce = useBounce(on);
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${label}, ${detail}`} onPress={onPress} style={large ? S.pickRow : S.pick}>
      <Reanimated.View style={[S.nudge, { width: Math.min(100, (width - space.xxxl) / 3 - space.s), backgroundColor: on ? p.action : tint ?? p.quiet }, bounce]}>
        <NudgeMark mark={mark} color={on ? p.onAction : p.ink} />
        {large ? null : <T role="noteStrong" tone={on ? 'onAction' : 'ink'}>{detail}</T>}
      </Reanimated.View>
      <T role="strong" center>{label}</T>
    </Pressable>
  );
}

/** Sun coming up, moon coming up, and a flat calm. */
function NudgeMark({ mark, color }: { mark: 'morning' | 'evening' | 'none'; color: string }) {
  return (
    <Svg width={44} height={34} viewBox="0 0 44 34">
      {mark === 'morning' ? <Path d="M12 26a10 10 0 0 1 20 0M22 6v5M7.500 12l3.500 3.500M36.500 12 33 15.500" stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" />
        : mark === 'evening' ? <Path d="M29.500 19.500A10 10 0 0 1 17 7a10.500 10.500 0 1 0 12.500 12.500Z" fill={color} /> : null}
      <Path d={mark === 'none' ? 'M6 22c5-5 10-5 16 0s11 5 16 0' : 'M4 29.500c6-2.500 12-2.500 18 0s12 2.500 18 0'} stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/* ---------------- keeping it, and goodbye ---------------- */

function Preview({ children }: { children: string }) {
  const { p } = useLook();
  return <View style={[S.care, { backgroundColor: p.care }]} accessibilityLiveRegion="polite"><T role="note" tone="careInk">{children}</T></View>;
}

function Accounts({ onChoose }: { onChoose: (what: string) => void }) {
  return (
    <View style={S.stack}>
      <View style={S.row}><Button label="Continue with Apple" testID="week-apple" onPress={() => onChoose('Sign in with Apple would open here.')} /></View>
      <View style={S.stack}><QuietButton filled label="Use my email" icon="mail" testID="week-email" onPress={() => onChoose('Email would open here.')} /></View>
    </View>
  );
}

export function SaveStep({ choice, onChoose }: { choice: string | null; onChoose: (what: string) => void }) {
  return (
    <>
      <T role="body" tone="soft">An account keeps your week and your history if you change phones. Until you make one, your answers stay on this phone.</T>
      <Accounts onChoose={onChoose} />
      {choice ? <Preview>{`${choice} This is a preview, so nothing is created or sent.`}</Preview> : null}
    </>
  );
}

export function DoneStep({ answers, day, when, left, resting, onOpen, onRestart }: { answers: Answers; day: number; when: string; left: boolean; resting: boolean; onOpen: () => void; onRestart: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <>
      <T role="body" tone="soft">{resting ? 'Your days are saved. When you’ve been seen, come back and change your answer, and we’ll fill them in with you.'
        : `Your first session is ${when}. ${answers.nudge === 'morning' ? 'Reminders come at 7:30 am on session days.' : answers.nudge === 'evening' ? 'Reminders come at 5:30 pm on session days.' : 'It’ll be waiting on Today.'} Nothing starts until you press start.`}</T>
      <View style={S.wrap}>
        {resting ? null : <QuietButton filled label={`What’s in ${DAYS[day]}?`} icon="list" testID="week-open-first" onPress={onOpen} />}
        {sure ? null : <QuietButton label="Start over" icon="rotate-ccw" testID="week-restart" onPress={() => setSure(true)} />}
      </View>
      {sure ? (
        <Land style={S.tight}>
          <T role="strong">Start over and clear every answer?</T>
          <View style={S.wrap}><QuietButton filled label="Keep my week" testID="week-restart-no" onPress={() => setSure(false)} /><QuietButton label="Clear and start over" testID="week-restart-yes" onPress={onRestart} /></View>
        </Land>
      ) : null}
      {left ? <Preview>Today would open here, with your week at the top. This is a preview, so nothing has been saved or sent.</Preview> : null}
    </>
  );
}

export function SignInSheet({ onClose, colours }: { onClose: () => void; colours: readonly string[] }) {
  const [choice, setChoice] = useState<string | null>(null);
  return (
    <SilkSheet title="Welcome back" onClose={onClose} colours={colours} testID="week-sign-in-sheet">
      <T role="body" tone="soft">Sign in and your week comes with you.</T>
      <Accounts onChoose={setChoice} />
      {choice ? <Preview>{`${choice} This is a preview, so nothing is sent.`}</Preview> : null}
    </SilkSheet>
  );
}

/** Names the workout and lists what is in it before anything can start. */
export function FirstWorkoutSheet({ session, answers, onClose, colours, when }: { session: PlannedSession; answers: Answers; onClose: () => void; colours: readonly string[]; when: string }) {
  const { easier, large } = useLook();
  const [said, setSaid] = useState(false);
  return (
    <SilkSheet title={`${DAYS[session.day]}: ${session.name.toLowerCase()}`} onClose={onClose} colours={colours} testID="week-first-sheet"
      footer={<View style={S.sheetStack}>{said ? <Preview>Your workout would open here, on its first page. This is a preview, so nothing has started.</Preview> : null}<View style={[S.row, large && S.footerStack]}><QuietButton label="Not now" testID="week-not-now" onPress={onClose} /><Button label="Start workout" testID="week-start-workout" onPress={() => setSaid(true)} /></View></View>}>
      <T role="body" tone="soft">{`${session.minutes} minutes, ${when}. ${session.moves.length} movements after ${minuteWords(warmUpFor(answers))} warm-up.`}</T>
      <View>
        {session.moves.map((planned) => (
          <View key={planned.slot} style={S.listRow}>
            <MoveFigure move={planned.move.figure} tool={planned.move.tool} person={personFor(planned.slot)} outside={answers.place === 'outside'} width={52} height={52} tint={tintFor(answers)} clear={easier} />
            <View style={S.fill}><T role="strong">{planned.move.name}</T><T role="note" tone="soft">{`${planned.sets.length} sets of ${repsWord(planned.move, planned.sets[0].reps)}, ${planned.sets[0].load.toLowerCase()}`}</T></View>
          </View>
        ))}
      </View>
    </SilkSheet>
  );
}

/* ---------------- explanations ---------------- */

export function NoteSheet({ note, onClose, colours, children }: { note: Note; children?: ReactNode; onClose: () => void; colours: readonly string[] }) {
  return (
    <SilkSheet title={note.title} onClose={onClose} colours={colours} testID="week-note">
      {note.body.map((text) => <T key={text} role="body">{text}</T>)}
      {children}
      {note.sources ? (
        <View style={S.tight}>
          <T role="noteStrong">Where this comes from</T>
          {note.sources.map((source) => (
            <Pressable key={source.url} accessibilityRole="link" accessibilityLabel={`Open source: ${source.text}`} onPress={() => void Linking.openURL(source.url)} style={S.source}>
              <T role="note" tone="action" style={S.link}>{source.text}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      {note.qualifier ? <T role="note" tone="soft">{note.qualifier}</T> : null}
    </SilkSheet>
  );
}

export function UrgentSheet({ onClose, colours }: { onClose: () => void; colours: readonly string[] }) {
  return (
    <SilkSheet title="Get help now" onClose={onClose} colours={colours} testID="week-urgent-sheet">
      <T role="body">Stop exercising and call 911 or go to an emergency department if you have any one of these:</T>
      {RED_FLAGS.map((flag) => <View key={flag} style={S.rowTop}><T role="body" accessibilityElementsHidden importantForAccessibility="no">•</T><T role="body" style={S.fill}>{flag}</T></View>)}
      <T role="note" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</T>
    </SilkSheet>
  );
}
