// The week. The crew's seven days across the top, the chosen day below in the order it happens, and your own place held at
// the foot of the screen, with the exact words the others see.
import { useState, type Dispatch } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  audience, aWalk, cheerLine, CHEER_WORDS, dayEntries, DAYS, fact, KINDS, lowerFirst, names, NUDGE_WORDS, PARTS, PEOPLE, QUIET_BACK, seen, seenWords, TODAY, yourEntries,
  type Action, type Entry, type Member, type PartId, type State,
} from './model';
import { Act, Appear, Button, Chip, Head, Link, Mark, Said, T, useLook, Write } from './ui';
import { c } from './tokens';

type Props = { state: State; send: Dispatch<Action> };
const ONLY_YOU = 'Only you see this';

export function Week({ state, send }: Props) {
  const { s, big, quiet } = useLook();
  const day = DAYS[state.day], entries = dayEntries(state, state.day), today = state.day === TODAY;
  const waiting = state.members.length > 0 && state.members.every((m) => m.status === 'asked');
  const rest = entries.length ? `That’s all for ${day.name}.`
    : waiting ? 'Your crew’s days show here once they join.'
      : state.day > TODAY ? `Nobody else has planned ${day.name}.` : `Nobody else shared ${day.name}.`;
  const dock = <Yours state={state} send={send} />;
  return (
    <View style={s.fill}>
      <Head title={state.crewName}>
        <Act testID="cm1-crew" label="Crew" hint="Crew: who is in it, asking someone to join, leaving" onTint={quiet} onPress={() => send({ type: 'go', route: 'crew' })} />
      </Head>
      <Days state={state} send={send} />
      <ScrollView style={s.scroll} contentContainerStyle={s.scrollIn} keyboardShouldPersistTaps="handled">
        <View style={s.dayHead}>
          <T accessibilityRole="header" style={s.lead}>{today ? `Today, ${day.name}` : `${day.name}, Jan ${day.date}`}</T>
          <View style={s.key}>
            <View style={s.keyMark} /><T style={s.small}>moved</T><View style={s.keyGap} /><View style={[s.keyMark, s.keyPlan]} /><T style={s.small}>planned</T>
          </View>
        </View>
        <Appear key={state.day}>
          {today ? <RuthAsks state={state} send={send} /> : null}
          {entries.map((entry) => <Row key={entry.id} entry={entry} state={state} send={send} />)}
          {today
            ? state.members.filter((m) => !entries.some((x) => x.who === m.id)).map((m) => <NoPlan key={m.id} member={m} state={state} send={send} />)
            : <T style={[s.small, s.person]}>{rest}</T>}
        </Appear>
        {big ? <><View style={s.grow} /><View style={s.dockLoose}>{dock}</View></> : null}
      </ScrollView>
      {big ? null : dock}
    </View>
  );
}

function Days({ state, send }: Props) {
  const { s, quiet } = useLook();
  // Two rows of marks hold four people; the third row appears only in a week that needs it.
  const full = DAYS.some((_, i) => new Set([...dayEntries(state, i), ...yourEntries(state, i)].map((x) => x.who)).size > 4);
  return (
    <View style={s.week} accessibilityRole="tablist">
      {DAYS.map((day, i) => {
        const on = state.day === i, all = [...dayEntries(state, i), ...yourEntries(state, i)].sort((a, b) => a.at - b.at);
        // One mark per person, however much they did.
        const people = [...new Set(all.map((x) => x.who))].map((who) => ({ who, done: all.some((x) => x.who === who && x.kind === 'done') }));
        const moved = people.filter((p) => p.done).map((p) => p.who), planned = people.filter((p) => !p.done).map((p) => p.who);
        const said = [moved.length ? `${names(moved)} moved` : '', planned.length ? `${names(planned)} planned` : ''].filter(Boolean).join('. ') || 'Nothing yet';
        return (
          <Pressable key={day.short} testID={`cm1-day-${i}`} accessibilityRole="tab" accessibilityState={{ selected: on }}
            accessibilityLabel={`${day.name}${i === TODAY ? ', today' : ''}. ${said}`} onPress={() => send({ type: 'day', day: i })}
            style={({ pressed }) => [s.day, on && (quiet ? s.dayOnQuiet : s.dayOn), pressed && s.pressed]}>
            <T style={[s.dayText, on && s.dayTextOn, i === TODAY && s.dayToday]}>{day.short}</T>
            <View style={[s.seats, full && s.seatsFull]}>
              {people.map(({ who, done }) => (
                <View key={who} style={[s.seat, !done && s.seatPlan, who === 'you' && (done ? s.seatYou : s.seatYouPlan)]}>
                  <T style={[s.seatText, who === 'you' && (done ? s.seatTextYou : s.seatTextYouPlan)]}>{PEOPLE[who][0]}</T>
                </View>
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Says that a line opens in place. */
function More({ open }: { open: boolean }) {
  const { s } = useLook();
  return <View style={s.moreMark}><Mark name={open ? 'chevron-up' : 'chevron-down'} color={c.soft} /></View>;
}

/** Someone who has moved, or has something planned. */
function Row({ entry, state, send }: Props & { entry: Entry }) {
  const { s, quiet } = useLook();
  const key = `e:${entry.id}`, open = state.open === key, mine = state.mine[entry.id], who = PEOPLE[entry.who], line = cheerLine(state, entry.id);
  return (
    <View style={s.person} testID={`cm1-row-${entry.id}`}>
      <View style={s.personTop}>
        <Pressable testID={`cm1-open-${entry.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }}
          accessibilityLabel={`${who}. ${fact(entry)}, ${entry.time}. ${open ? 'Close' : 'More, and other words to send'}`}
          onPress={() => send({ type: 'open', key: open ? null : key })} style={({ pressed }) => [s.personWords, pressed && s.pressed]}>
          <View style={s.nameLine}><T style={s.name}>{who}</T><T style={s.small}>{entry.time}</T><More open={open} /></View>
          <T style={s.body}>{fact(entry)}</T>
          {mine !== undefined ? <Said>{mine ? `${line}: “${mine}”` : line}</Said> : <T style={s.small}>{line ?? 'No cheers yet'}</T>}
        </Pressable>
        {mine === undefined
          ? <Act testID={`cm1-cheer-${entry.id}`} label="Cheer" onTint={quiet} hint={`Cheer ${who}`} onPress={() => send({ type: 'cheer', id: entry.id })} />
          : <Act testID={`cm1-uncheer-${entry.id}`} label="Undo" undo hint={`Take back your cheer for ${who}`} onPress={() => send({ type: 'uncheer', id: entry.id })} />}
      </View>
      {open ? (
        <Appear style={s.more}>
          {entry.moves?.length ? <View style={s.tight}>{entry.moves.map((move) => <T key={move} style={s.body}>{move}</T>)}</View> : null}
          <Words label={mine === undefined ? `Cheer ${who} with` : 'Say it another way'} words={CHEER_WORDS[entry.kind]} testID={`cm1-words-${entry.id}`}
            onSend={(words) => send({ type: 'cheer', id: entry.id, words })} />
        </Appear>
      ) : null}
    </View>
  );
}

/** Someone with nothing shown today. No days counted, nothing missed: just a way to say hello. */
function NoPlan({ member, state, send }: Props & { member: Member }) {
  const { s, quiet } = useLook();
  const who = PEOPLE[member.id], key = `n:${member.id}`, open = state.open === key, sent = state.nudged[member.id];
  if (member.status !== 'in') {
    return (
      <View style={[s.person, s.personTop]} testID={`cm1-row-${member.id}`}>
        <View style={s.personWords}>
          <T style={s.name}>{who}</T>
          <T style={s.body}>{member.status === 'quiet' ? 'Quiet this week, back Monday' : 'Asked to join, not answered yet'}</T>
        </View>
        {member.status === 'asked' ? <Act testID={`cm1-unask-${member.id}`} label="Undo" undo hint={`Take back the invitation to ${who}`} onPress={() => send({ type: 'unask', who: member.id })} /> : null}
      </View>
    );
  }
  return (
    <View style={s.person} testID={`cm1-row-${member.id}`}>
      <View style={s.personTop}>
        <Pressable testID={`cm1-open-${member.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }}
          accessibilityLabel={`${who}. Nothing shared for today. ${open ? 'Close' : 'Other words to send'}`}
          onPress={() => send({ type: 'open', key: open ? null : key })} style={({ pressed }) => [s.personWords, pressed && s.pressed]}>
          <View style={s.nameLine}><T style={s.name}>{who}</T><More open={open} /></View>
          <T style={s.body}>Nothing shared for today</T>
          {sent !== undefined ? <Said>{`Sent “${sent}”`}</Said> : <T style={s.small}>{`Sends “${NUDGE_WORDS[0]}”`}</T>}
        </Pressable>
        {sent === undefined
          ? <Act testID={`cm1-nudge-${member.id}`} label="Nudge" onTint={quiet} hint={`Nudge ${who}: ${NUDGE_WORDS[0]}`} onPress={() => send({ type: 'nudge', who: member.id })} />
          : <Act testID={`cm1-unnudge-${member.id}`} label="Undo" undo hint={`Take back your nudge to ${who}`} onPress={() => send({ type: 'unnudge', who: member.id })} />}
      </View>
      {open ? (
        <Appear style={s.more}>
          <Words label={sent === undefined ? `Nudge ${who} with` : 'Say it another way'} words={NUDGE_WORDS} testID={`cm1-words-${member.id}`}
            onSend={(words) => send({ type: 'nudge', who: member.id, words })} />
          <T style={s.small}>{`One nudge a week each. ${who} doesn’t have to answer.`}</T>
        </Appear>
      ) : null}
    </View>
  );
}

function Words({ label, words, onSend, testID }: { label: string; words: readonly string[]; onSend: (words: string) => void; testID: string }) {
  const { s } = useLook();
  return (
    <>
      <T style={s.small}>{label}</T>
      <View style={s.chips}>{words.map((w, i) => <Chip key={w} testID={`${testID}-${i}`} label={w} onPress={() => onSend(w)} />)}</View>
      <Write testID={`${testID}-own`} label="Your own words" action="Send" onSend={onSend} />
    </>
  );
}

/** A nudge that came to you. It waits, and any answer can be changed. */
function RuthAsks({ state, send }: Props) {
  const { s, quiet } = useLook();
  if (state.ask === 'none' || state.quiet) return null;
  const open = state.open === 'ask', answered = state.ask !== 'waiting';
  const said = state.ask === 'yes' ? 'Planned for 9 AM' : state.ask === 'no' ? 'You said “Not this week”' : `You wrote: “${state.askReply}”`;
  return (
    <View style={[s.ask, quiet && s.askOnQuiet]} testID="cm1-ask">
      <View style={s.askTop}>
        <View style={s.askWords}>
          <T style={answered ? s.small : s.accent}>Ruth nudged you</T>
          <T style={s.body}>“Walk with me Saturday?”</T>
          {answered ? <Said>{said}</Said> : null}
        </View>
        <Act testID="cm1-ask-open" label={open ? 'Close' : answered ? 'Change' : 'Answer'} undo={answered && !open} onTint
          hint={open ? 'Close the answers' : answered ? 'Change your answer to Ruth' : 'Answer Ruth'} onPress={() => send({ type: 'open', key: open ? null : 'ask' })} />
      </View>
      {open ? (
        <Appear style={s.groupWide}>
          <View style={s.chips}>
            <Chip testID="cm1-ask-yes" label="Yes, plan it" onPress={() => send({ type: 'answer', answer: 'yes' })} />
            <Chip testID="cm1-ask-no" label="Not this week" onPress={() => send({ type: 'answer', answer: 'no' })} />
          </View>
          <Write testID="cm1-ask-own" label="Write to Ruth" action="Send" onSend={(words) => send({ type: 'answer', answer: 'wrote', words })} />
        </Appear>
      ) : null}
    </View>
  );
}

/** Your own place in the day, always at the foot of the screen, with the words the crew reads. */
function Yours({ state, send }: Props) {
  const { s, quiet } = useLook();
  const list = yourEntries(state, state.day), adding = state.open === 'add', past = state.day < TODAY;
  const undo = state.undo && state.undo.day === state.day ? state.undo : null;
  return (
    <View style={[s.dock, quiet && s.dockQuiet]} testID="cm1-yours">
      <ScrollView style={s.dockScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {state.quiet ? (
          <View style={s.personTop}>
            <View style={s.personWords}><T style={s.name}>You’re quiet</T><T style={s.body}>Nobody sees your week</T></View>
            <Act testID="cm1-come-back" label="Come back" hint="Come back to the crew now" onPress={() => send({ type: 'come-back' })} />
          </View>
        ) : null}
        {state.quiet ? (
          <T style={s.small}>{`They see “Quiet, back ${QUIET_BACK[state.quiet]}”`}</T>
        ) : null}
        {list.map((entry, i) => <YourRow key={entry.id} entry={entry} first={i === 0 && !state.quiet} state={state} send={send} />)}
        {list.length === 0 ? (
          <View style={s.dockEntry}>
            <View style={s.personTop}>
              <View style={s.personWords}>
                {state.quiet ? null : <T style={s.name}>You</T>}
                <T style={s.body}>{past ? 'Nothing added' : 'Nothing planned'}</T>
              </View>
              <Act testID="cm1-add" label={adding ? 'Close' : 'Add'} onTint={!quiet} hint={adding ? 'Close' : past ? 'Add something you did' : 'Plan something'} onPress={() => send({ type: 'open', key: adding ? null : 'add' })} />
            </View>
            {adding ? <Add state={state} send={send} /> : null}
          </View>
        ) : null}
        {undo ? (
          <Appear key={undo.text} style={s.undoLine}>
            <Said>{undo.text}</Said>
            <Link testID="cm1-undo" label="Undo" hint={`Undo: ${undo.text}`} style={s.actUndoText} onPress={() => send({ type: 'undo' })} />
          </Appear>
        ) : state.justJoined ? <Said>{state.members.every((m) => m.status === 'asked') ? 'Invitations sent' : 'You’re in. This is your place.'}</Said> : null}
      </ScrollView>
      <View style={s.dockLinks}>
        <Link testID="cm1-see" label="What they see" onPress={() => send({ type: 'go', route: 'see' })} />
        {state.quiet ? null : <Link testID="cm1-go-quiet" label="Go quiet" hint="Go quiet for a while" onPress={() => send({ type: 'go', route: 'quiet' })} />}
      </View>
    </View>
  );
}

function YourRow({ entry, first, state, send }: Props & { entry: Entry; first: boolean }) {
  const { s, quiet } = useLook();
  const key = `y:${entry.id}`, open = state.open === key, view = seen(entry, state.share);
  const cheers = state.quiet ? null : cheerLine(state, entry.id);
  const shown = state.quiet ? null : view && audience(state).length ? `They see “${seenWords(view)}”` : ONLY_YOU;
  return (
    <View style={s.dockEntry} testID={`cm1-your-${entry.id}`}>
      <View style={s.personTop}>
        <View style={s.personWords}>
          {first ? <View style={s.nameLine}><T style={s.name}>You</T><T style={s.small}>{entry.time}</T></View> : null}
          <T style={s.body}>{`${entry.kind === 'plan' ? `${entry.what} planned` : fact(entry)}${first ? '' : `, ${lowerFirst(entry.time)}`}`}</T>
        </View>
        <Act testID={`cm1-your-open-${entry.id}`} label={open ? 'Close' : 'Open'} onTint={!quiet} hint={open ? 'Close' : `Open your ${lowerFirst(entry.what)}`} onPress={() => send({ type: 'open', key: open ? null : key })} />
      </View>
      {shown ? <View style={s.said}>{shown === ONLY_YOU ? <Mark name="lock" color={c.soft} /> : null}<T style={[s.small, s.saidText]}>{shown}</T></View> : null}
      {cheers ? <T style={s.smallSemi}>{cheers}</T> : null}
      {open ? (
        <Appear style={s.more}>
          {entry.moves?.length ? <View style={s.tight}>{entry.moves.map((move) => <T key={move} style={s.body}>{move}</T>)}</View> : null}
          <View style={s.chips}>
            {entry.kind === 'plan' && entry.day === TODAY ? <Chip testID="cm1-your-done" label="I’ve done it" on onPress={() => send({ type: 'done', id: entry.id })} /> : null}
            {entry.kind === 'plan' && entry.day < 6 ? <Chip testID="cm1-your-move" label={`Move to ${DAYS[entry.day + 1].name}`} onPress={() => send({ type: 'move', id: entry.id })} /> : null}
            {state.quiet ? null : <Chip testID="cm1-your-only-me" label={entry.onlyMe ? 'Show it to the crew' : 'Keep it to myself'} onPress={() => send({ type: 'only-me', id: entry.id })} />}
            {entry.kind === 'plan' ? <Chip testID="cm1-your-drop" label="Take it off" onPress={() => send({ type: 'drop', id: entry.id })} /> : null}
          </View>
          {entry.kind === 'plan' ? <T style={s.small}>If you don’t get to it, it just goes. Nobody is told.</T> : null}
        </Appear>
      ) : null}
    </View>
  );
}

function Add({ state, send }: Props) {
  const { s } = useLook();
  const [part, setPart] = useState<PartId>('morning');
  const [what, setWhat] = useState<string>(KINDS[0]);
  return (
    <Appear style={s.more}>
      <View style={s.chips} accessibilityRole="radiogroup">
        {KINDS.map((kind) => <Chip key={kind} role="radio" testID={`cm1-add-${lowerFirst(kind).replace(' ', '-')}`} label={kind} on={what === kind} onPress={() => setWhat(kind)} />)}
      </View>
      <View style={s.chips} accessibilityRole="radiogroup">
        {PARTS.map((p) => <Chip key={p.id} role="radio" testID={`cm1-add-${p.id}`} label={p.label} on={part === p.id} onPress={() => setPart(p.id)} />)}
      </View>
      <Button testID="cm1-add-save" label={state.day < TODAY ? `Add ${aWalk(what)}` : `Plan ${aWalk(what)}`} onPress={() => send({ type: 'add', what, part })} />
    </Appear>
  );
}
