// 9. Clinical. For someone who wants it done in one go: put everyone in one box, Form sorts the lines into ready, needs a fix
// and next in line, and one button sends them all. Afterwards four counts filter one list. (Pattern: adding people to a
// team in work software.) Form never says whether an address already has an account: that is the other person's business.
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AppleBuy, Btn, Changed, css, Enter, Field, Fold, Line, Link, markOf, OtherPhone, Page, Points, Private, Sample, SampleLink, T, useGuest, useRoomy, useScreens, useSkin, type VersionProps } from './kit';
import { closes, counts, CREDIT, day, EACH_GETS, idOf, money, PLACES, PRICE, PRIVATE_BUYER, RENEWS, shortDay, SINGLE_ENDS, standing, THEIR_OWN_ENDS, useFamily, WHO_FOR, YOU, YOU_KEEP, type Person } from './model';
import { Bubble, Ending, EndPlace, GetForm, GiveBack, OnYourOwn, StopPlan, WhenToStart } from './parts';
import { size, tallyType, u } from './tokens';

const SAMPLE = 'Ruth, ruth@example.com\nSam, sam@example.com\nTheo, theo@example\nNina, 555 0142\nIvo, ivo@example.com';
type Entry = { key: string; name: string; to: string; problem: string | null };
/** One person a line: a name, then an email address or a phone number, in either order. */
export function readList(text: string, already: readonly string[]): Entry[] {
  const seen = new Set(already);
  return text.split(/[\n;]+/).map((x) => x.trim()).filter(Boolean).map((line, i) => {
    const parts = line.split(/[,\t]+/).map((x) => x.trim()).filter(Boolean), to = parts.find((x) => /@|\d{3}/.test(x)) ?? '', guess = to.includes('@') ? to.split('@')[0].replace(/[._-].*$/, '') : '';
    const raw = parts.find((x) => x !== to) ?? guess, name = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '', id = idOf(name);
    const mail = to.includes('@'), good = mail ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to) : to.replace(/\D/g, '').length >= 7;
    const problem = !name ? 'Add a name' : seen.has(id) ? 'Already on your plan or in this list' : !to ? 'Add an email address or phone number' : !good ? (mail ? 'This address looks cut off' : 'This number looks too short') : null;
    if (name && !problem) seen.add(id);
    return { key: `${i}`, name, to, problem };
  });
}

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (!count) return null;
  return <View style={css.close}><View style={[css.row, { alignItems: 'baseline' }]}><T role="head">{String(count)}</T><T role="smallStrong" tone="soft">{title}</T></View>{children}</View>;
}
function Add({ onSent, onBack, first }: { onSent: (waiting: readonly string[]) => void; onBack: () => void; first: string }) {
  const { s, act } = useFamily(), k = useSkin(), single = s.plan === 'single', free = counts(s).free, [text, setText] = useState(first), [checked, setChecked] = useState(!!first), [apple, setApple] = useState(false), [no, setNo] = useState(false);
  const entries = useMemo(() => readList(text, [idOf(YOU), ...s.people.filter((p) => markOf(p) !== 'closed').map((p) => p.id)]), [text, s.people]), good = entries.filter((e) => !e.problem), ready = good.slice(0, free), later = good.slice(free), broken = entries.filter((e) => e.problem);
  const fix = (e: Entry, to: string) => setText(text.split(/[\n;]+/).map((x) => x.trim()).filter(Boolean).map((line, i) => (String(i) === e.key ? `${e.name}, ${to}` : line)).join('\n'));
  const send = () => { ready.forEach((e) => act({ type: 'invite', name: e.name, how: e.to.includes('@') ? 'email' : 'text', silent: true })); onSent(later.map((e) => e.name)); };
  const row = (e: Entry, note?: string) => <View key={e.key} style={[css.between, { minHeight: u(9) }]}><T role="strong">{e.name || '?'}</T><T role="small" tone="soft" style={css.shrink}>{note ?? e.to}</T></View>;
  return (
    <>
      <Page id={`v9-add-${checked}`} back={single ? 'Membership' : 'Places'} onBack={checked ? () => setChecked(false) : onBack} foot={checked
        ? <><Btn testID="v9-send" label={ready.length ? `${single ? 'Change plan and send' : 'Send'} ${ready.length} ${ready.length === 1 ? 'invitation' : 'invitations'}` : 'Nothing to send yet'} disabled={!ready.length} onPress={() => (single ? setApple(true) : send())} />{no ? <T role="small" tone="soft" center>Nothing was paid or sent. Your list is kept.</T> : null}</>
        : <Btn testID="v9-check" label="Check the list" disabled={!text.trim()} onPress={() => setChecked(true)} />}>
        {checked ? (
          <View style={css.stack}>
            <T role="title">{`${entries.length} ${entries.length === 1 ? 'person' : 'people'}, checked`}</T>
            <Group title={ready.length === 1 ? 'ready to send' : 'ready to send'} count={ready.length}>{ready.map((e) => row(e))}</Group>
            <Group title={broken.length === 1 ? 'needs a fix' : 'need a fix'} count={broken.length}>{broken.map((e) => <Enter key={e.key}><View style={[css.tight, { backgroundColor: k.tint, borderRadius: k.radius, padding: u(4) }]}><View style={css.row}><Icon name="circle-alert" size={size.iconSmall} color={k.accent} /><T role="strong" style={css.fill}>{e.name || 'No name'}</T><Link testID={`v9-skip-${e.key}`} label="Leave out" onPress={() => setText(text.split(/[\n;]+/).map((x) => x.trim()).filter(Boolean).filter((_, i) => String(i) !== e.key).join('\n'))} /></View><Fixer e={e} onFix={(to) => fix(e, to)} /></View></Enter>)}</Group>
            <Group title="next in line" count={later.length}>{later.map((e) => row(e))}<T role="small" tone="soft">{`There ${free === 1 ? 'is one free place' : `are ${free} free places`}. If one opens, Form asks you before it asks them.`}</T></Group>
            {single ? <T role="small">{`Family plan: ${money(PRICE.family)} a year, example price. Apple refunds about ${money(CREDIT)} of your single membership.`}</T> : null}
            <Fold label="What they’ll read"><T>{`${YOU} has a place for you on Form, a strength and movement app for adults. It costs you nothing. Open it by ${day(new Date(s.now.getFullYear(), s.now.getMonth(), s.now.getDate() + 14))}, or let it go.`}</T></Fold>
            <Private text={`Form doesn’t tell you whether someone already has an account. ${PRIVATE_BUYER}`} />
          </View>
        ) : (
          <View style={css.stack}>
            <View style={css.close}><T role="title">Add everyone at once</T><T tone="soft">{`${single ? `The family plan has ${PLACES} places, one is yours. ` : `${free} free. `}${WHO_FOR}`}</T></View>
            <Field label="One person per line: name, email or phone" placeholder={'Ruth, ruth@example.com\nNina, 555 0142'} value={text} onChange={setText} lines={6} testID="v9-list" />
            <Sample><SampleLink testID="v9-paste" label="Paste a sample list of five" onPress={() => setText(SAMPLE)} /></Sample>
            {single ? <><View style={css.between}><T role="head">{`${money(PRICE.family)} a year`}</T><T role="small" tone="soft">Example, for all five</T></View><T role="small" tone="soft">{`You’re on single, renewing ${day(SINGLE_ENDS)}. Nothing changes until you send.`}</T></> : null}
            <Fold label="What each person gets"><Points items={EACH_GETS} /></Fold>
            <Private text={PRIVATE_BUYER} />
          </View>
        )}
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={() => { act({ type: 'family' }); setApple(false); send(); }} /> : null}
    </>
  );
}
function Fixer({ e, onFix }: { e: Entry; onFix: (to: string) => void }) {
  const [to, setTo] = useState(e.to);
  return <View style={[css.row, { alignItems: 'flex-end' }]}><Field label={e.problem ?? ''} value={to} onChange={setTo} onSubmit={() => onFix(to)} testID={`v9-fix-${e.key}`} style={css.fill} /><Btn testID={`v9-fix-${e.key}-ok`} kind="quiet" label="Fix" onPress={() => onFix(to)} /></View>;
}

type Filter = 'in' | 'asked' | 'free' | 'line';
function Home({ go, line, setLine, state }: { go: (to: string) => void; line: readonly string[]; setLine: (l: readonly string[]) => void; state: VersionProps['state'] }) {
  const { s, act } = useFamily(), k = useSkin(), roomy = useRoomy(), c = counts(s), [filter, setFilter] = useState<Filter>(state === 'expired' ? 'free' : c.waiting && state !== 'remove' ? 'asked' : 'in'), [open, setOpen] = useState<string | null>(state === 'remove' ? 'sam' : null);
  const inside = s.people.filter((p) => p.status === 'joined' || p.status === 'held' || p.status === 'ending'), asked = s.people.filter((p) => p.status === 'waiting'), closed = s.people.filter((p) => markOf(p) === 'closed');
  const tiles: readonly (readonly [Filter, number, string])[] = [['in', c.taken, 'in'], ['asked', c.waiting, 'asked'], ['free', c.free, 'free'], ['line', line.length, 'in line']];
  const row = (p: Person, right: string) => (
    <View key={p.id}>
      <Pressable testID={`v9-row-${p.id}`} accessibilityRole="button" accessibilityState={{ expanded: open === p.id }} accessibilityLabel={`${p.name}. ${standing(p)}`} onPress={() => setOpen(open === p.id ? null : p.id)} style={({ pressed }) => [css.between, { minHeight: u(13) }, pressed && css.pressed]}><T role="strong" style={css.fill}>{p.name}</T><T role="small" tone="soft">{right}</T><Icon name={open === p.id ? 'chevron-up' : 'chevron-down'} size={size.iconSmall} color={k.soft} /></Pressable>
      <Changed at={p.id} />
      {open === p.id ? <Enter style={{ paddingBottom: u(3) }}>
        {p.status === 'waiting' ? <><T role="small">{standing(p)} No reminders are sent.</T><Link testID="v9-withdraw" label="Take the invitation back" onPress={() => act({ type: 'withdraw', id: p.id })} style={css.start} /></> : p.status === 'joined' ? <EndPlace p={p} open={state === 'remove'} /> : p.status === 'ending' ? <Btn kind="quiet" label={`Keep ${p.name}’s place`} onPress={() => act({ type: 'restore', id: p.id })} /> : <T role="small">{standing(p)}</T>}
        {p.status === 'waiting' || p.status === 'joined' ? <Sample><SampleLink testID="v9-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} />{p.status === 'waiting' ? <SampleLink testID="v9-skip" label="Two weeks, no answer" onPress={() => { act({ type: 'weeks' }); setFilter('free'); }} /> : null}</Sample> : null}
      </Enter> : null}
      <Line />
    </View>
  );
  return (
    <Page id="v9-home" back="Settings" foot={<Btn testID="v9-add" label={c.free ? 'Add people' : 'All places are taken'} disabled={!c.free} onPress={() => go('add')} />}>
      <View style={css.stack}>
        <View style={css.close}><T role="title">Places</T><T tone="soft">{`${money(PRICE.family)} a year, example price. ${s.plan === 'stopping' ? 'Ends' : 'Renews'} ${day(RENEWS)}.`}</T></View>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', gap: u(1), backgroundColor: k.wash, borderRadius: k.radius, padding: u(1) }}>
          {tiles.map(([id, n, label]) => <Pressable key={id} testID={`v9-tile-${id}`} accessibilityRole="tab" accessibilityState={{ selected: filter === id }} accessibilityLabel={`${n} ${label}`} onPress={() => setFilter(id)} style={({ pressed }) => [css.fill, { minWidth: roomy ? '45%' : 0, paddingVertical: u(2.5), paddingHorizontal: u(3), borderRadius: u(4), backgroundColor: filter === id ? k.raised : 'transparent', borderWidth: size.hair, borderColor: filter === id ? k.line : 'transparent' }, pressed && css.pressed]}><T role="number" tone={filter === id ? 'accent' : 'ink'} style={tallyType}>{String(n)}</T><T role="small" tone="soft">{label}</T></Pressable>)}
        </View>
        {s.undo && s.undo.at !== 'plan' && !s.people.some((p) => p.id === s.undo?.at) ? <Changed at={s.undo.at} /> : null}
        <Enter key={filter}>
          {filter === 'in' ? <><View style={[css.between, { minHeight: u(13) }]}><T role="strong" style={css.fill}>You</T><T role="small" tone="soft">Pay for the plan</T></View><Line />{inside.map((p) => row(p, p.status === 'ending' ? `Until ${shortDay(p.until ?? s.now)}` : p.status === 'held' ? `From ${shortDay(p.from ?? s.now)}` : `Since ${shortDay(p.from ?? p.sent)}`))}</>
            : filter === 'asked' ? asked.length ? asked.map((p) => row(p, `Open to ${shortDay(closes(p))}`)) : <T tone="soft">Nobody is waiting for an answer.</T>
              : filter === 'free' ? <View style={css.tight}>{closed.map((p) => <View key={p.id} style={css.row}><T style={css.fill}>{`${p.name}. ${standing(p)}`}</T><Link testID={`v9-clear-${p.id}`} label={p.status === 'expired' ? 'Ask again' : 'OK'} onPress={() => act({ type: p.status === 'expired' ? 'again' : 'clear', id: p.id })} /></View>)}<T tone="soft">{c.free ? `${c.free} ${c.free === 1 ? 'place' : 'places'} you can give now. You pay the same either way.` : 'No free places. One opens when an invitation closes, someone leaves, or you end a place.'}</T></View>
                : line.length ? line.map((name) => <View key={name} style={css.row}><T role="strong" style={css.fill}>{name}</T>{c.free ? <Link testID={`v9-next-${idOf(name)}`} label="Ask now" onPress={() => { act({ type: 'invite', name, how: 'email' }); setLine(line.filter((x) => x !== name)); setFilter('asked'); }} /> : <T role="small" tone="soft">When a place opens</T>}<Link label="Remove" tone="soft" onPress={() => setLine(line.filter((x) => x !== name))} /></View>) : <T tone="soft">Nobody in line. If you add more people than there are places, they wait here and hear nothing yet.</T>}
        </Enter>
        {line.length && c.free && filter !== 'line' ? <Enter><View style={[css.row, { backgroundColor: k.tint, borderRadius: k.radius, paddingLeft: u(4), paddingRight: u(3) }]}><T role="small" style={css.fill}>{`A place is free. ${line[0]} is next in line.`}</T><Link testID="v9-see-line" label="Look" onPress={() => setFilter('line')} /></View></Enter> : null}
        <StopPlan open={state === 'stop'} />
        <Private text={PRIVATE_BUYER} />
      </View>
    </Page>
  );
}

/** The facts as a short table, for people who want the terms before the words. */
function Guest({ id, go }: { id: string; go: (to: string) => void }) {
  const { act, s } = useFamily(), k = useSkin(), roomy = useRoomy(), p = useGuest(id), [step, setStep] = useState<'message' | 'facts' | 'get'>(p?.before === 'new' ? 'message' : 'facts'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const asked = p.status === 'waiting' && step === 'facts', later = p.before === 'pays' && when === 'later', inside = p.status === 'joined' || p.status === 'held' || p.status === 'ending';
  const facts: readonly (readonly [string, string])[] = [['Paid by', YOU], ['Cost to you', '$0, no card'], [asked ? 'Open until' : p.status === 'held' ? 'Starts' : p.status === 'ending' ? 'Ends' : 'Since', day(asked ? closes(p) : p.status === 'ending' ? p.until ?? s.now : p.from ?? s.now)], [`${YOU} sees`, 'Your name, and that you have a place'], [`${YOU} never sees`, 'Training, body, pain or food notes, or whether you use Form'], ['If it ends', '30 days’ notice. Your account and history stay yours']];
  return (
    <Page id={`v9-guest-${p.status}-${step}`} top={<OtherPhone name={p.name} onBack={() => go('home')} />}
      foot={asked ? <><Btn testID="v9-accept" label={later ? `Accept from ${day(THEIR_OWN_ENDS)}` : 'Accept'} onPress={() => (p.before === 'new' ? setStep('get') : act({ type: 'join', id, later }))} /><Link testID="v9-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} /></> : undefined}>
      {p.status === 'waiting' && step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={`${YOU} has a place for you on Form, a strength and movement app for adults. It costs you nothing. Open it by ${day(closes(p))}, or let it go.`} onOpen={() => setStep('facts')} /></View>
        : p.status === 'waiting' && step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} />
          : asked || inside ? (
            <View style={css.stack}>
              <View style={css.close}><T role="title">{asked ? `A Form place from ${YOU}` : p.status === 'held' ? 'Your place is kept' : 'Your place'}</T><T tone="soft">{asked ? 'Strength and movement training for adults.' : 'Your account is your own.'}</T></View>
              {s.plan === 'stopping' ? <Ending /> : null}
              {asked && p.before === 'pays' ? <WhenToStart value={when} onChange={setWhen} /> : null}
              {p.status === 'held' ? <T>Turn off your own renewal with Apple before then, so you don’t pay twice.</T> : null}
              <View style={{ backgroundColor: k.raised, borderRadius: k.radius, paddingHorizontal: u(4), paddingVertical: u(2) }}>{facts.map(([a, b], i) => <View key={a}>{i ? <Line /> : null}<View style={[roomy ? css.close : css.row, { alignItems: 'flex-start', paddingVertical: u(2.5) }]}><T role="small" tone="soft" style={roomy ? null : { width: u(30) }}>{a}</T><T role="smallStrong" style={roomy ? null : css.fill}>{b}</T></View></View>)}</View>
              {asked ? <Fold label="What you get"><Points items={EACH_GETS} /></Fold> : <GiveBack p={p} />}
            </View>
          ) : <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This invitation has closed' : 'That’s fine'} text={p.status === 'declined' ? `${YOU} sees “No, thank you” and nothing more.` : YOU_KEEP} />}
    </Page>
  );
}

export default function V9({ state }: VersionProps) {
  const { s } = useFamily(), [line, setLine] = useState<readonly string[]>(state === 'full' || state === 'expired' ? ['Ivo'] : []);
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : s.plan === 'single' || state === 'invite' ? 'add' : 'home');
  if (at.startsWith('guest/')) return <Guest key={at} id={at.slice(6)} go={go} />;
  if (at === 'add') return <Add first={state === 'move' || state === 'invite' ? SAMPLE : ''} onBack={() => go(s.plan === 'single' ? 'add' : 'home')} onSent={(waiting) => { setLine([...line, ...waiting]); go('home'); }} />;
  return <Home go={go} line={line} setLine={setLine} state={state} />;
}
