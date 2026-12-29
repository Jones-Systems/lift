// 2. Standard. It starts in your profile with a question, not an offer: who would you pay for? Form adds it up as you type
// and says plainly when single memberships are cheaper. (Pattern: working out a shared bill before anyone pays.)
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Fold, Line, Link, markOf, OtherPhone, Page, Pills, Points, Private, RoundBtn, Sample, SampleLink, T, useGuest, useRoomy, useScreens, useSkin, type VersionProps } from './kit';
import { closes, compare, counts, day, EACH_GETS, freeLine, HOW, idOf, money, PLACES, placesLine, PRICE, PRIVATE_BUYER, RENEWS, SINGLE_ENDS, standing, THEIR_OWN_ENDS, useFamily, WHO_FOR, word, YOU, YOU_KEEP, type Before, type How, type Person } from './model';
import { Bubble, Ending, EndPlace, GetForm, GiveBack, OnYourOwn, StopPlan, ToApple, WhenToStart } from './parts';
import { size, u } from './tokens';

type Draft = { name: string; before: Before | 'unsure' };
const HAS = [{ value: 'new', label: 'Not yet' }, { value: 'free', label: 'Uses it free' }, { value: 'pays', label: 'Pays already' }] as const;

/** Two bars on one scale: the same people paying separately, and together. */
function Bars({ people }: { people: number }) {
  const k = useSkin(), c = compare(people), most = PRICE.single * PLACES, roomy = useRoomy();
  const bar = (label: string, amount: number, on: boolean) => (
    <View key={label} accessible accessibilityLabel={`${label}: ${money(amount)} a year`} style={css.close}>
      <View style={css.between}><T role="small">{label}</T><T role="smallStrong">{money(amount)}</T></View>
      <View style={{ height: size.bar / 1.5, borderRadius: size.bar, backgroundColor: k.wash }}><View style={{ height: '100%', width: `${Math.min(100, amount / most * 100)}%`, borderRadius: size.bar, backgroundColor: on ? k.accent : k.tintLip }} /></View>
    </View>
  );
  return <View style={roomy ? css.stack : css.tight}>{bar(people === 1 ? 'Your single membership' : `${word(people)} single memberships`, c.apart, false)}{bar('One family plan', c.together, true)}</View>;
}
function verdict(people: number) {
  const { less } = compare(people);
  return people < 2 ? 'For you alone, single is the better choice. Add someone to compare.' : less > 0 ? `Together costs ${money(less)} less a year.` : `Separately costs ${money(-less)} less a year. Stay as you are.`;
}

function Who({ drafts, setDrafts, onBuy, onStay }: { drafts: readonly Draft[]; setDrafts: (d: readonly Draft[]) => void; onBuy: () => void; onStay: () => void }) {
  const [name, setName] = useState(''), [apple, setApple] = useState(false), [no, setNo] = useState(false), people = drafts.length + 1, full = people >= PLACES, k = useSkin();
  const add = () => { const clean = name.trim(); if (!clean || full || idOf(clean) === idOf(YOU) || drafts.some((d) => idOf(d.name) === idOf(clean))) return; setDrafts([...drafts, { name: clean, before: 'new' }]); setName(''); };
  return (
    <>
      <Page id="v2-who" back="You" onBack={onStay} foot={
        <View style={css.tight}>
          <Bars people={people} />
          <T role="strong" accessibilityLiveRegion="polite" testID="v2-verdict">{verdict(people)}</T>
          {people > 1 ? <Btn testID="v2-change" label="Change to the family plan" onPress={() => setApple(true)} /> : <Btn testID="v2-stay" kind="quiet" label="Stay on single" onPress={onStay} />}
          {no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}
        </View>}>
        <View style={css.stack}>
          <View style={css.close}><T role="title">Who would you pay for?</T><T tone="soft">{WHO_FOR}</T></View>
          {drafts.map((d, i) => (
            <Enter key={d.name}><View style={[css.tight, { backgroundColor: k.wash, borderRadius: k.radius, padding: u(4) }]}>
              <View style={css.row}><Avatar name={d.name} mark="in" d={u(9)} /><T role="strong" style={css.fill}>{d.name}</T><RoundBtn testID={`v2-drop-${idOf(d.name)}`} icon="x" label={`Take ${d.name} off`} onPress={() => setDrafts(drafts.filter((_, x) => x !== i))} /></View>
              <T role="small" tone="soft">Has Form?</T>
              <Pills testID={`v2-has-${idOf(d.name)}`} label={`Does ${d.name} have Form?`} value={d.before === 'unsure' ? null : d.before} options={HAS} onChange={(before) => setDrafts(drafts.map((x, n) => (n === i ? { ...x, before } : x)))} />
              {d.before === 'pays' ? <T role="small">{`Then the place can wait until ${d.name}’s own membership runs out. Nobody pays twice.`}</T> : null}
            </View></Enter>
          ))}
          {full ? <T tone="soft">That’s all five places, you included.</T> : (
            <View style={[css.row, { alignItems: 'flex-end' }]}><Field label={drafts.length ? 'Someone else' : 'First person'} placeholder="First name" value={name} onChange={setName} onSubmit={add} testID="v2-name" style={css.fill} /><Btn testID="v2-add" kind="quiet" label="Add" disabled={!name.trim()} onPress={add} /></View>
          )}
          <T role="small" tone="soft">Nobody hears about this yet. Example prices, for a year.</T>
          <Fold label="What each person gets"><Points items={EACH_GETS} /></Fold>
          <Private text={PRIVATE_BUYER} />
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={onBuy} /> : null}
    </>
  );
}
/** One person at a time, each asked in their own way. */
function Ask({ drafts, onDone }: { drafts: readonly Draft[]; onDone: () => void }) {
  const { act } = useFamily(), [i, setI] = useState(0), d = drafts[i], [how, setHow] = useState<How>('text'), first = (name: string) => `Hi ${name}, I pay for a Form plan with a place for you. It costs you nothing, and your account is your own. ${YOU}`, [words, setWords] = useState(d ? first(d.name) : '');
  const next = () => { const n = drafts[i + 1]; if (!n) { onDone(); return; } setI(i + 1); setHow('text'); setWords(first(n.name)); };
  if (!d) return null;
  return (
    <Page id={`v2-ask-${i}`} back="You" onBack={onDone} foot={<><Btn testID="v2-send" label={`Ask ${d.name}`} onPress={() => { act({ type: 'invite', name: d.name, how, note: how === 'code' ? undefined : words, silent: true }); next(); }} /><Link testID="v2-later" label={`Ask ${d.name} another day`} onPress={next} style={css.self} /></>}>
      <View style={css.stack}>
        {drafts.length > 1 ? <T role="small" tone="soft">{`${i + 1} of ${drafts.length}`}</T> : null}
        <T role="title">{`How would ${d.name} like to be asked?`}</T>
        <Pills testID="v2-how" label="How" value={how} onChange={setHow} options={(['text', 'email', 'code'] as const).map((value) => ({ value, label: HOW[value] }))} />
        {how === 'code' ? <View style={css.close}><T role="number">412 907</T><T tone="soft">{`${d.name} types this in Form, under “I have a code”.`}</T></View> : <Field label="Your words" value={words} onChange={setWords} lines={5} testID="v2-words" />}
      </View>
    </Page>
  );
}

function PersonLine({ p, open, onToggle, go, endOpen }: { p: Person; open: boolean; onToggle: () => void; go: (to: string) => void; endOpen: boolean }) {
  const { act } = useFamily(), k = useSkin();
  return (
    <View>
      <Pressable testID={`v2-person-${p.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${p.name}. ${standing(p)}`} onPress={onToggle} style={({ pressed }) => [css.row, { minHeight: u(16), paddingVertical: u(2) }, pressed && css.pressed]}>
        <Avatar name={p.name} mark={markOf(p)} /><View style={css.fill}><T role="strong">{p.name}</T><T role="small" tone="soft">{standing(p)}</T></View><Icon name={open ? 'chevron-up' : 'chevron-down'} size={size.iconSmall} color={k.soft} />
      </Pressable>
      <Changed at={p.id} />
      {open ? (
        <Enter style={{ paddingLeft: u(15) }}>
          {p.status === 'waiting' ? <><Link testID="v2-withdraw" label="Take the invitation back" onPress={() => act({ type: 'withdraw', id: p.id })} style={css.start} /><Sample><SampleLink testID="v2-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} /><SampleLink testID="v2-skip" label="Two weeks, no answer" onPress={() => act({ type: 'weeks' })} /></Sample></>
            : p.status === 'joined' ? <><EndPlace p={p} open={endOpen} /><Sample><SampleLink testID="v2-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} /></Sample></>
              : p.status === 'ending' ? <Link label={`Keep ${p.name}’s place`} onPress={() => act({ type: 'restore', id: p.id })} style={css.start} />
                : p.status === 'held' ? <T role="small">Nothing to do. It starts by itself.</T>
                  : <View style={css.wrap}>{p.status === 'expired' ? <Link testID="v2-again" label="Ask once more" onPress={() => act({ type: 'again', id: p.id })} /> : null}<Link testID="v2-clear" label="Take off the list" onPress={() => act({ type: 'clear', id: p.id })} /></View>}
        </Enter>
      ) : null}
    </View>
  );
}
function Home({ go, first, endOpen, stopOpen, onAdd }: { go: (to: string) => void; first: string | null; endOpen: boolean; stopOpen: boolean; onAdd: (d: Draft) => void }) {
  const { s, act } = useFamily(), [open, setOpen] = useState<string | null>(first), [name, setName] = useState(''), c = counts(s), sums = compare(c.taken), known = s.people.some((p) => p.id === idOf(name)) || idOf(name) === idOf(YOU);
  return (
    <Page id="v2-home" back="You">
      <View style={css.stack}>
        <View style={css.close}><T role="title">People you pay for</T><T tone="soft">{`${placesLine(s)}. ${freeLine(s)}.`}</T></View>
        <Bars people={c.taken} />
        <T role="strong">{c.taken < 2 ? `Nobody has joined yet. If it stays that way, single costs ${money(-sums.less)} less.` : sums.less > 0 ? `${word(c.taken)} of you, ${money(sums.each)} each. ${money(sums.less)} less than separately.` : `Separately would cost ${money(-sums.less)} less.`}</T>
        <View>
          {s.undo && !s.people.some((p) => p.id === s.undo?.at) && s.undo.at !== 'plan' ? <Changed at={s.undo.at} /> : null}
          {s.people.map((p) => <PersonLine key={p.id} p={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} go={go} endOpen={endOpen} />)}
        </View>
        {c.free > 0 ? <View style={css.tight}><View style={[css.row, { alignItems: 'flex-end' }]}><Field label="Add someone" placeholder="First name" value={name} onChange={setName} testID="v2-add-name" style={css.fill} /><Btn testID="v2-add-go" kind="quiet" label="Next" disabled={!name.trim() || known} onPress={() => { act({ type: 'settled' }); onAdd({ name: name.trim(), before: 'new' }); }} /></View>{name && known ? <T role="small">{`${name.trim()} is already here.`}</T> : null}</View> : <T tone="soft">All five places are taken. One has to come free before you add someone.</T>}
        <Private text={PRIVATE_BUYER} />
        <Line />
        <View style={css.close}>{s.plan === 'stopping' ? null : <><T role="head">Is it still worth it?</T><T>{`Form does this sum again a month before ${day(RENEWS)} and tells you if single would cost less.`}</T></>}<StopPlan open={stopOpen} /></View>
      </View>
    </Page>
  );
}

/** The invited person's questions come first, in the order people ask them. */
function Guest({ id, go }: { id: string; go: (to: string) => void }) {
  const { act, s } = useFamily(), p = useGuest(id), [step, setStep] = useState<'message' | 'offer' | 'get'>(p?.before === 'new' ? 'message' : 'offer'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const offer = p.status === 'waiting' && step === 'offer', later = p.before === 'pays' && when === 'later', inside = p.status === 'joined' || p.status === 'ending' || p.status === 'held';
  const qa = (q: string, a: string) => <View key={q} style={css.close}><T role="strong">{q}</T><T tone="soft">{a}</T></View>;
  return (
    <Page id={`v2-guest-${p.status}-${step}`} top={<OtherPhone name={p.name} onBack={() => go('home')} />}
      foot={offer ? <><Btn testID="v2-accept" label={later ? `Yes, from ${day(THEIR_OWN_ENDS)}` : 'Yes, please'} onPress={() => (p.before === 'new' ? setStep('get') : act({ type: 'join', id, later }))} /><Link testID="v2-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} /></> : undefined}>
      {inside ? (
        <View style={css.stack}>
          <T role="title">{p.status === 'held' ? `Your place starts ${day(p.from ?? s.now)}` : `${YOU} pays for your Form`}</T>
          {s.plan === 'stopping' ? <Ending /> : null}
          {p.status === 'ending' ? <T>{`${YOU} is changing who’s on the plan. You have your place until ${day(p.until ?? s.now)}. ${YOU_KEEP}`}</T> : null}
          {p.status === 'held' ? <><T>Until then you use what you paid for. Turn off your own renewal with Apple, so you don’t pay twice.</T><ToApple /></> : null}
          <Line />
          {qa(`What does ${YOU} see?`, 'Your name, and that the place is taken.')}
          {qa(`What does ${YOU} never see?`, 'Your training, body, pain or food notes, or whether you use Form.')}
          <GiveBack p={p} />
        </View>
      ) : p.status !== 'waiting' ? <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This invitation has closed' : 'That’s fine'} text={p.status === 'declined' ? `${YOU} sees “No, thank you” and nothing more.` : undefined} />
        : step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={p.note ?? `Hi ${p.name}, I pay for a Form plan with a place for you. It costs you nothing, and your account is your own. ${YOU}`} onOpen={() => setStep('offer')} /></View>
          : step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} /> : (
            <View style={css.stack}>
              <T role="title">{`${YOU} would like to pay for your Form`}</T>
              {p.before === 'pays' ? <WhenToStart value={when} onChange={setWhen} /> : qa('What is Form?', 'Strength and movement training for adults, at your own pace.')}
              {qa('What does it cost me?', 'Nothing. No card, now or later.')}
              {qa(`What does ${YOU} see?`, 'Your name, and that you have a place. Never your training, body, pain or food notes, or whether you use Form.')}
              {qa('What if it ends?', 'You hear at least 30 days before. Your account and everything in it stay yours.')}
              {qa('Do I have to answer?', `No. It closes by itself on ${day(closes(p))}.`)}
            </View>
          )}
    </Page>
  );
}
function You({ onOpen }: { onOpen: () => void }) {
  const k = useSkin();
  const line = (icon: 'badge-check' | 'users-round', title: string, detail: string, onPress?: () => void, testID?: string) => (
    <Pressable key={title} testID={testID} accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => [css.row, { minHeight: u(18) }, pressed && css.pressed]}><Icon name={icon} size={size.iconLarge} color={k.accent} /><View style={css.fill}><T role="strong">{title}</T><T role="small" tone="soft">{detail}</T></View>{onPress ? <Icon name="chevron-right" size={size.iconSmall} color={k.soft} /> : null}</Pressable>
  );
  return (
    <Page id="v2-you" back="Today">
      <View style={css.loose}>
        <View style={[css.row, { gap: u(4) }]}><Avatar name={YOU} mark="you" d={u(18)} /><View style={css.fill}><T role="title">{YOU}</T><T tone="soft">Your profile</T></View></View>
        <View>{line('badge-check', 'Your membership', `Single, renews ${day(SINGLE_ENDS)}`)}<Line />{line('users-round', 'Pay for someone else too', 'See if the family plan is worth it for you', onOpen, 'v2-open')}</View>
        <View style={{ backgroundColor: k.wash, borderRadius: k.radius, padding: u(5) }}><T role="strong">It isn’t always worth it</T><T tone="soft">Tell Form who you’d pay for. It adds it up, and says so if single memberships would cost less.</T></View>
      </View>
    </Page>
  );
}

export default function V2({ state }: VersionProps) {
  const { s, act } = useFamily(), [drafts, setDrafts] = useState<readonly Draft[]>(state === 'move' ? [{ name: 'Sam', before: 'pays' }, { name: 'Ruth', before: 'new' }] : state === 'invite' ? [{ name: 'Ruth', before: 'new' }] : []);
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : state === 'invite' ? 'ask' : state === 'move' ? 'who' : s.plan === 'single' ? 'you' : 'home');
  if (at.startsWith('guest/')) return <Guest key={at} id={at.slice(6)} go={go} />;
  if (at === 'you') return <You onOpen={() => go('who')} />;
  if (at === 'who') return <Who drafts={drafts} setDrafts={setDrafts} onStay={() => go('you')} onBuy={() => { act({ type: 'family' }); go('ask'); }} />;
  if (at === 'ask') return <Ask key={drafts.map((d) => d.name).join()} drafts={drafts} onDone={() => go('home')} />;
  return <Home go={go} first={state === 'remove' ? 'sam' : state === 'expired' ? 'ruth' : null} endOpen={state === 'remove'} stopOpen={state === 'stop'} onAdd={(d) => { setDrafts([d]); go('ask'); }} />;
}
