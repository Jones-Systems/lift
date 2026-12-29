// 5. Form writes letters: one a month for everyone, one a week for members. The week page carries a single quiet line. Every
// change to the membership is agreed by letter, and the terms are plain sentences with the changeable words underlined.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, DayEnd, Go, k, Page, Placeholder, Say, T, Tap, useKept, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { date, fullDate, hasMembership, longDate, money, monthOf, plus, plusMonths, price, reminderDay, SEE_SOMEONE, soundsHurt, TRIAL_DAYS, weekday, type Life } from './model';
import { serif, u } from './tokens';

type Reply = { say: string; go: string };
type Letter = { id: string; day: string; from?: string; title: string; text: string[]; replies: Reply[] };
type Question = { day: string; text: string };

/** The last Sunday of the month: the day the free letter comes. */
const freeLetterDay = (day: string): string => { let d = plus(`${plusMonths(`${day.slice(0, 7)}-01`, 1)}`, -1); while (weekday(d) !== 'Sunday') d = plus(d, -1); return d <= day ? freeLetterDay(plusMonths(`${day.slice(0, 7)}-01`, 1)) : d; };
const nextSunday = (day: string) => { let d = plus(day, 1); while (weekday(d) !== 'Sunday') d = plus(d, 1); return d; };

const DECEMBER: Letter = { id: 'december', day: '2026-12-27', title: 'December, looked back on', text: ['You trained eleven times this month. Your squat went from 85 to 95 pounds, and the last sets looked as steady as the first.', 'Your calves had the least attention. Two sets after each leg day would be enough.', 'The next letter comes on the last Sunday of January.'], replies: [{ say: 'Add the calf sets', go: 'calves' }, { say: 'Ask a question', go: 'write' }] };

/** The letter that belongs to where someone is now. */
function current(l: Life): Letter {
  const stays = 'Your plan, your whole history, every movement and all safety guidance stay as they are, and a letter still comes on the last Sunday of each month.';
  switch (l.stage) {
    case 'trial': return l.day < reminderDay(l)! ? { id: 'trial', day: l.day, title: 'A letter every Sunday, for two weeks', text: [`The first comes this ${longDate(nextSunday(l.day))}. If you write to Coach, the answer comes the next morning.`, `This is free until ${longDate(l.firstCharge!)}. I will write on ${date(reminderDay(l)!)} before anything is charged.`], replies: [{ say: 'Write to Coach', go: 'write' }, { say: 'See the arrangement', go: 'terms' }] }
      : { id: 'remind', day: l.day, title: `Before ${weekday(l.firstCharge!)}`, text: [`Your two weeks end on ${longDate(l.firstCharge!)}. From that day the weekly letter costs ${price(l)}, taken by Apple.`, 'If you would like it to go on, there is nothing to do. If not, say so below and nothing will be charged.'], replies: [{ say: 'Let it go on', go: 'fine' }, { say: 'Please stop before then', go: 'leave' }] };
    case 'member': return { id: `week-${l.day}`, day: l.day, title: 'Your week', text: ['Three sessions, all finished. The squat held at 95 pounds for every set, so add five on Thursday if the first set feels easy.', 'You asked about tight hips. I have put a slower warm-up before each leg day; it takes four minutes.', `This letter is part of your membership. The next payment is on ${longDate(l.next!)}.`], replies: [{ say: 'Thursday, 100 pounds', go: 'fine' }, { say: 'Write to Coach', go: 'write' }] };
    case 'gift': return { id: 'gift-on', day: l.day, title: 'Your gift has begun', text: [`A letter will come every Sunday until ${longDate(l.until!)}. Then it ends by itself. There is nothing to pay and nothing to cancel.`, 'The person who gave it is not told when you train or what you write.'], replies: [{ say: 'Write to Coach', go: 'write' }, { say: 'See the arrangement', go: 'terms' }] };
    case 'problem': return { id: 'problem', day: l.day, title: 'A payment that didn’t go through', text: [`Apple could not take ${money(l.cents[l.every])} today. This is often a card that has expired.`, `Your letters keep coming until ${longDate(l.until!)}. If it isn’t settled by then, you go back to one letter a month and lose nothing you have written or logged.`], replies: [{ say: 'Put the card right', go: 'card' }, { say: 'Let it end', go: 'leave' }] };
    case 'ending': return { id: 'ending', day: l.day, title: 'As you asked', text: [`The weekly letters end on ${longDate(l.until!)}. There are no more payments.`, stays], replies: [{ say: 'I’ve changed my mind', go: 'keep' }, { say: 'Thank you', go: 'fine' }] };
    case 'left': return l.notice === 'back' ? { id: 'back', day: l.day, title: 'It is good to hear from you', text: ['Everything is where you left it: your plan, your history and our letters.', `If you would like the weekly letter again, it is ${price(l)}, the same as before. If not, the next monthly letter comes on ${longDate(freeLetterDay(l.day))}.`], replies: [{ say: 'The weekly letter, please', go: 'join' }, { say: 'Monthly is fine', go: 'fine' }] }
      : { id: 'left', day: l.day, title: 'The last weekly letter', text: ['Thank you for writing back as often as you did.', stays, 'One thing to carry on with: add five pounds to the squat when every set of eight feels steady two weeks running.'], replies: [{ say: 'Thank you', go: 'fine' }, { say: 'Ask a question', go: 'write' }] };
    default: return DECEMBER;
  }
}
const GIFT: Letter = { id: 'gift', day: '2026-12-29', from: 'your sister', title: 'Something for the new year', text: ['“You said you wanted to feel strong on the stairs again. Here is someone to write to about it. No need to report back to me.”', 'With this come three months of weekly letters from Form, already paid.'], replies: [{ say: 'Accept, with thanks', go: 'accept' }, { say: 'No, thank you', go: 'decline' }] };
const DAY_WORD: Record<string, string> = { fine: 'Sent. Nothing else to do.', calves: 'Done. Two sets of calf raises after each leg day.', decline: 'Declined. They’ll be told it wasn’t used, and nothing more.' };

type Where = { at: 'week' } | { at: 'letter'; letter: Letter } | { at: 'all' } | { at: 'write' } | { at: 'terms' };

function Screen({ life, send, opens }: VersionProps) {
  const [where, go] = useState<Where>(opens === 'limit' ? { at: 'write' } : opens === 'gift' ? { at: 'letter', letter: GIFT } : opens === 'membership' || opens === 'leaving' ? { at: 'terms' } : opens === 'home' ? { at: 'week' } : { at: 'letter', letter: current(life) });
  const [asked, setAsked] = useKept<Question[]>('letters-asked', opens === 'limit' ? [{ day: life.day, text: 'My rows feel stuck at 55 pounds. What would you change?' }] : []);
  const [past, setPast] = useKept<Letter[]>('letters-past', [DECEMBER]), now = opens === 'gift' && life.stage === 'free' ? GIFT : current(life);
  const letters = [now, ...past.filter((l) => l.id !== now.id)].sort((a, b) => (a.day < b.day ? 1 : -1));
  const open = (letter: Letter) => { setPast((all) => (all.some((l) => l.id === letter.id) ? all : [letter, ...all])); go({ at: 'letter', letter }); };
  const act = (what: string) => {
    if (what === 'write') go({ at: 'write' }); else if (what === 'terms') go({ at: 'terms' });
    else if (what === 'card') send({ do: 'ask', ask: 'card' }); else if (what === 'leave') send({ do: 'ask', ask: 'stop' }); else if (what === 'keep') send({ do: 'ask', ask: 'keep' }); else if (what === 'join') send({ do: 'ask', ask: life.since ? 'buy' : 'start' });
    else if (what === 'accept') { send({ do: 'gift', from: 'your sister', months: 3 }); go({ at: 'week' }); }
  };
  // Apple's page came back: the next letter is the answer.
  if (where.at === 'letter') return <LetterPage key={`${where.letter.id}${life.stage}`} letter={life.said ? current(life) : where.letter} said={life.said} act={act} onBack={() => { send({ do: 'heard' }); go({ at: 'week' }); }} onWrite={(text) => { setAsked((q) => [...q, { day: life.day, text }]); }} life={life} />;
  if (where.at === 'write') return <Write life={life} send={send} asked={asked} add={(text) => setAsked((q) => [...q, { day: life.day, text }])} drop={() => setAsked((q) => q.slice(0, -1))} onBack={() => go({ at: 'week' })} already={opens === 'limit'} />;
  if (where.at === 'terms') return <Terms life={life} send={send} onBack={() => go({ at: 'week' })} />;
  if (where.at === 'all') return <All letters={letters} asked={asked} life={life} open={open} onBack={() => go({ at: 'week' })} onTerms={() => go({ at: 'terms' })} />;
  return <Week life={life} send={send} letter={now} open={() => open(now)} onAll={() => go({ at: 'all' })} />;
}

/** The app's first page: this week in sentences, and one line about the letter at its foot. */
function Week({ life, send, letter, open, onAll }: { life: Life; send: VersionProps['send']; letter: Letter; open: () => void; onAll: () => void }) {
  const skin = useSkin();
  useScreen('This week');
  return (
    <Page id="v5-week" gap={u[28]} foot={<DayEnd send={send} />}>
      <View style={k.tight}><T tone="soft">{longDate(life.day)}</T><T k="title" header>Today is legs and back, about forty minutes.</T></View>
      <View style={s.para}>
        <T k="lead">Back squat, 95 pounds, three sets of eight. Then Romanian deadlift, bent-over row and calf raise.</T>
        <T k="lead" tone="soft">After this, Thursday is upper body and Saturday is short.</T>
      </View>
      <Tap id="v5-letter" label={`Letter from ${letter.from ?? 'Form'}: ${letter.title}`} onPress={open} style={[s.line, { borderColor: skin.line }]}>
        <View style={k.fill}><T k="note" tone="soft">{`${letter.from ? `A letter from ${letter.from}` : 'Your latest letter'}, ${date(letter.day)}`}</T><T k="lead" style={{ fontFamily: serif }}>{letter.title}</T></View><Go />
      </Tap>
      <Btn id="v5-all" kind="bare" label="All letters" onPress={onAll} />
    </Page>
  );
}

function LetterPage({ letter, act, onBack, onWrite, said, life }: { letter: Letter; act: (go: string) => void; onBack: () => void; onWrite: (text: string) => void; said: string | null; life: Life }) {
  const skin = useSkin(), [answer, setAnswer] = useState<{ go: string; say: string } | null>(null), [hurt, setHurt] = useState(false), done = answer ? DAY_WORD[answer.go] : null;
  useScreen(letter.title);
  const when = hasMembership(life) ? 'tomorrow morning' : `in the letter of ${longDate(freeLetterDay(life.day))}`;
  return (
    <Page id="v5-letter-page" gap={u[22]} top={<Back label="This week" onPress={onBack} id="v5-back" />} foot={hurt ? null : done ? <Changed text={done} id="v5-undo" onUndo={() => setAnswer(null)} /> : (
      <View style={s.replies}>
        {letter.replies.map((r) => <Tap key={r.say} id={`v5-reply-${r.go}`} onPress={() => { if (DAY_WORD[r.go]) setAnswer(r); else act(r.go); }} style={[s.reply, { backgroundColor: skin.tint, borderRadius: skin.button }]}><T k="strong" tone="action">{r.say}</T></Tap>)}
        <Say id="v5-say" hint="Or write back" onSend={(text) => { if (soundsHurt(text)) { setHurt(true); return; } if (/stop|cancel/i.test(text) && hasMembership(life) && life.stage !== 'ending') { act('leave'); return; } onWrite(text); DAY_WORD.sent = `Sent. Coach answers ${when}.`; setAnswer({ go: 'sent', say: text }); }} />
      </View>
    )}>
      <T tone="soft">{letter.from ? `From ${letter.from}, ${date(letter.day)}` : fullDate(letter.day)}</T>
      <T k="title" header>{letter.title}</T>
      {said ? <Changed text={said} /> : null}
      <Arrive style={s.para} from="none">{letter.text.map((p) => <T key={p} k="lead" style={{ fontFamily: serif }}>{p}</T>)}<T k="lead" tone="soft" style={{ fontFamily: serif }}>{letter.from ? '' : 'Form'}</T></Arrive>
      {letter.id === 'december' ? <T k="note" tone="soft">Sample counts from an invented month.</T> : null}
      {hurt ? <Arrive style={[s.hurt, { backgroundColor: skin.careTint, borderRadius: skin.radius }]}><T k="head">This can’t wait for a letter</T><T>{SEE_SOMEONE}</T><Btn id="v5-hurt-ok" kind="bare" label="I’ve read this" onPress={() => setHurt(false)} /></Arrive> : null}
    </Page>
  );
}

/** Writing to Coach. The letter always gets finished and sent; only the day of the answer differs. */
function Write({ life, send, asked, add, drop, onBack, already }: { already: boolean; life: Life; send: VersionProps['send']; asked: readonly Question[]; add: (text: string) => void; drop: () => void; onBack: () => void }) {
  const skin = useSkin(), member = hasMembership(life), [sent, setSent] = useState(already), [hurt, setHurt] = useState(false), last = asked.at(-1);
  const write = (text: string) => { if (soundsHurt(text)) { setHurt(true); return; } add(text); setSent(true); };
  useScreen('Write to Coach');
  return (
    <Page id="v5-write" gap={u[24]} top={<Back label="This week" onPress={onBack} id="v5-back" />}>
      <T k="title" header>{sent ? 'Your letter is on its way' : 'What would you like to ask?'}</T>
      {hurt ? <Arrive style={[s.hurt, { backgroundColor: skin.careTint, borderRadius: skin.radius }]}><T k="head">This can’t wait for a letter</T><T>{SEE_SOMEONE}</T><Btn id="v5-hurt-ok" kind="bare" label="Write about something else" onPress={() => setHurt(false)} /></Arrive>
        : !sent ? (
          <>
            <Say id="v5-question" hint="Dear Coach," tall onSend={write} send="Send this letter" />
            <View style={s.para}><T tone="soft">Or start from one of these:</T>{['I’m away for ten days in January. What should I do without weights?', 'My rows feel stuck at 55 pounds. What would you change?'].map((q, i) => <Tap key={q} id={`v5-ask-${i}`} onPress={() => write(q)} style={[s.ask, { borderColor: skin.line }]}><T k="lead" style={{ fontFamily: serif }}>{q}</T></Tap>)}</View>
          </>
        ) : (
          <>
            <Changed text={`“${last?.text ?? ''}”`} id="v5-unsend" undo="Take back" onUndo={() => { drop(); setSent(false); }} />
            <T k="lead">{member ? `Coach answers tomorrow morning, ${longDate(plus(life.day, 1))}.` : `Coach answers in your free monthly letter, on ${longDate(freeLetterDay(life.day))}. You don’t need to do anything.`}</T>
            {!member ? (
              <View style={s.para}>
                <T>{life.since ? `Members hear back the next morning and get a letter every Sunday. ${price(life)}, from today.` : `Members hear back the next morning and get a letter every Sunday. Two weeks are free, then ${price(life)} from ${date(plus(life.day, TRIAL_DAYS))}.`}</T>
                <View style={s.replies}><Btn id="v5-fine" label={`${monthOf(freeLetterDay(life.day))} is soon enough`} onPress={onBack} /><Btn id="v5-try" kind="soft" label={life.since ? 'Have the weekly letter again' : 'Hear back tomorrow, try it free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} /></View><Placeholder />
              </View>
            ) : <>{life.said ? <T>{life.said}</T> : null}<Btn id="v5-fine" label="Back to this week" onPress={() => { send({ do: 'heard' }); onBack(); }} /></>}
          </>
        )}
    </Page>
  );
}

function All({ letters, asked, life, open, onBack, onTerms }: { letters: readonly Letter[]; asked: readonly Question[]; life: Life; open: (l: Letter) => void; onBack: () => void; onTerms: () => void }) {
  const waiting = asked.filter((q) => q.day === life.day);
  useScreen('All letters');
  return (
    <Page id="v5-letters" gap={u[24]} top={<Back label="This week" onPress={onBack} id="v5-back" />}>
      <T k="title" header>Letters</T>
      {waiting.map((q) => <View key={q.text} style={k.tight}><T k="note" tone="soft">{`You wrote, ${date(q.day)}. ${hasMembership(life) ? 'Answered tomorrow' : `Answered ${date(freeLetterDay(life.day))}`}`}</T><T k="lead" style={{ fontFamily: serif }}>{q.text}</T></View>)}
      {letters.map((l) => <Tap key={l.id} id={`v5-open-${l.id}`} label={`${l.title}, ${date(l.day)}`} onPress={() => open(l)} style={s.entry}><T k="note" tone="soft">{fullDate(l.day)}</T><T k="head">{l.title}</T><T tone="soft" lines={2}>{l.text[0]}</T></Tap>)}
      <Btn id="v5-terms" kind="bare" icon="pencil" label="Our arrangement" onPress={onTerms} />
      <T k="note" tone="soft">Letters are yours. They stay here with or without a membership.</T>
    </Page>
  );
}

/** The membership page: sentences. An underlined word is the thing you can change, and it changes where it stands. */
function Terms({ life, send, onBack }: { life: Life; send: VersionProps['send']; onBack: () => void }) {
  const skin = useSkin(), member = hasMembership(life), ending = life.stage === 'ending', gift = life.stage === 'gift', weekly = member && !ending;
  const Word = ({ id, text, label, onPress }: { id: string; text: string; label: string; onPress: () => void }) => <Tap id={id} label={label} onPress={onPress} style={[s.word, { borderColor: skin.action }]}><T k="lead" tone="action" style={{ fontFamily: serif }}>{text}</T></Tap>;
  const Words = ({ text }: { text: string }) => <>{text.split(' ').map((w, i) => <View key={`${w}${i}`} style={s.plainWord}><T k="lead" style={{ fontFamily: serif }}>{w}</T></View>)}</>;
  useScreen('Our arrangement');
  return (
    <Page id="v5-terms-page" gap={u[22]} top={<Back label="This week" onPress={onBack} id="v5-back" />}>
      <View style={k.tight}><T k="title" header>Our arrangement</T><T tone="soft">Touch an underlined word to change it.</T></View>
      <View style={s.sentence}>
        <Words text="Form writes to you" />
        {gift ? <Words text="every week" /> : <Word id="v5-often" text={weekly ? 'every week' : 'every month'} label={weekly ? 'Every week. Change to every month, free' : 'Every month, free. Change to every week, with membership'} onPress={() => send({ do: 'ask', ask: ending ? 'keep' : member ? 'stop' : life.since ? 'buy' : 'start' })} />}
        <Words text={weekly || gift ? 'and answers the next morning.' : ending ? `from ${date(life.until!)} on, free.` : 'free, on the last Sunday.'} />
      </View>
      {weekly && !gift ? (
        <View style={s.sentence}>
          <Words text={life.stage === 'trial' ? 'You will pay' : 'You pay'} /><Word id="v5-every" text={price(life)} label={`${price(life)}. Change to ${price(life, life.every === 'year' ? 'month' : 'year')}`} onPress={() => send({ do: 'every', every: life.every === 'year' ? 'month' : 'year' })} />
          <Words text={life.stage === 'problem' ? `through Apple. ${monthOf(life.payments.at(-1)!.day)}’s payment didn’t go through, and` : `through Apple, next on ${longDate(life.next!)}.`} />
          {life.stage === 'problem' ? <><Word id="v5-card" text="the card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} /><Words text={`needs a look before ${date(life.until!)}.`} /></> : null}
        </View>
      ) : null}
      {gift ? <View style={s.sentence}><Words text={`It is a gift from ${life.giftFrom} and ends by itself on ${fullDate(life.until!)}. You pay nothing.`} /></View> : null}
      {ending ? <View style={s.sentence}><Words text={`Until then you have the weekly letter. No more payments.`} /></View> : null}
      <View style={s.sentence}><Words text="Your plan, your history, these letters, every movement and all safety guidance are yours either way." /></View>
      {life.said ? <Changed text={life.said} /> : null}
      <View>
        {weekly && !gift ? <Btn id="v5-stop" kind="bare" icon="external-link" label="Stop the weekly letter, with Apple" onPress={() => send({ do: 'ask', ask: 'stop' })} /> : null}
        {ending ? <Btn id="v5-keep" kind="bare" icon="undo-2" label="Keep the weekly letter after all" onPress={() => send({ do: 'ask', ask: 'keep' })} /> : null}
        <Btn id="v5-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} />
      </View>
      <Placeholder />
    </Page>
  );
}

const s = StyleSheet.create({
  para: { gap: u[16] }, line: { flexDirection: 'row', alignItems: 'center', gap: u[12], borderTopWidth: u[1], borderBottomWidth: u[1], paddingVertical: u[16], justifyContent: 'flex-start' }, replies: { gap: u[8] }, reply: { paddingHorizontal: u[18], paddingVertical: u[12], minHeight: u[52] },
  hurt: { padding: u[18], gap: u[8] }, ask: { borderLeftWidth: u[2], paddingLeft: u[16], paddingVertical: u[4] }, entry: { gap: u[2], justifyContent: 'flex-start' },
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: u[6] }, plainWord: { minHeight: u[36], justifyContent: 'center' }, word: { borderBottomWidth: u[2], minHeight: u[44], justifyContent: 'center' },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `A letter: Before ${weekday(l.firstCharge!)}`, body: `Your two weeks end on ${date(l.firstCharge!)}. Then ${price(l)}, unless you say no.` };
    case 'paid': return { title: 'A letter: Your week', body: 'Your first payment went through today.' };
    case 'problem': return { title: 'A letter about a payment', body: `Your letters keep coming until ${date(l.until!)}.` };
    case 'gift-ends': return { title: 'Your gift ends in three days', body: 'It ends by itself. Nothing will be charged.' };
    case 'ended': return { title: 'A letter: the last weekly one', body: 'The monthly letter goes on, free.' };
    case 'back': return { title: `A letter for ${monthOf(l.day)}`, body: 'Everything is where you left it.' };
    default: return null;
  }
};
export const version = { title: '5. Refined: agreed by letter', skin: 'refined' as const, notice, gift: (l: Life) => l, Screen };
