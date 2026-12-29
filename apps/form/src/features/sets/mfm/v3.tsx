// 3. Standard. It lives beside the people you already train with. You ask first and pay only once someone says yes, so
// nobody buys five places on a guess. The crew never learns who was asked or who pays.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Fold, Line, Link, markOf, OtherPhone, Page, Points, Private, Sample, SampleLink, Sheet, T, Tinted, useGuest, useRoomy, useScreens, useSkin, type VersionProps } from './kit';
import { closes, counts, day, EACH_GETS, freeLine, idOf, money, PRICE, PRIVATE_BUYER, PRIVATE_GUEST, PLACES, standing, useFamily, WHO_FOR, YOU, type Person, YOU_GET } from './model';
import { Bubble, Ending, EndPlace, GetForm, GiveBack, KeepPlace, OnYourOwn, PriceLine, StopPlan, WhenToStart } from './parts';
import { size, u } from './tokens';

const CREW = 'Morning Crew', MATES = ['Sam', 'Theo', 'Nina', 'Ivo'] as const;

/** Someone in the crew, or someone you added yourself. Only the right-hand word is about the plan, and only you see it. */
function Mate({ name, p, wants, full, onPress }: { name: string; p?: Person; wants: boolean; full: boolean; onPress: () => void }) {
  const k = useSkin(), closed = !!p && markOf(p) === 'closed', word = wants ? 'Said yes' : !p || closed ? 'Offer a place' : p.status === 'waiting' ? 'Asked' : p.status === 'ending' ? `Until ${day(p.until ?? p.sent)}` : p.status === 'held' ? `From ${day(p.from ?? p.sent)}` : 'On your plan';
  const offer = !wants && (!p || closed);
  if (offer && full) return <View style={[css.row, { minHeight: u(16) }]}><Avatar name={name} mark="in" /><T role="strong" style={css.fill}>{name}</T><T role="small" tone="soft">No free place</T></View>;
  return (
    <Pressable testID={`v3-mate-${idOf(name)}`} accessibilityRole="button" accessibilityLabel={`${name}. ${word}`} onPress={onPress} style={({ pressed }) => [css.row, { minHeight: u(16) }, pressed && css.pressed]}>
      <Avatar name={name} mark="in" /><T role="strong" style={css.fill}>{name}</T>
      <T role={offer ? 'strong' : 'small'} tone={offer ? 'accent' : 'soft'}>{word}</T>
      {offer ? null : <Icon name={wants || p?.status === 'joined' ? 'check' : 'chevron-right'} size={size.iconSmall} color={k.accent} />}
    </Pressable>
  );
}
function Offer({ name, onClose, onAsk }: { name: string | null; onClose: () => void; onAsk: (name: string, words: string) => void }) {
  const { s } = useFamily(), single = s.plan === 'single', [who, setWho] = useState(name ?? ''), [words, setWords] = useState('I’m thinking of the Form family plan. Would you like one of the places? It costs you nothing, and it’s fine to say no.');
  return (
    <Sheet title={name ? `Offer ${name} a place` : 'Someone outside the crew'} onClose={onClose} testID="v3-offer">
      <View style={css.stack}>
        {name ? null : <Field label="First name" value={who} onChange={setWho} testID="v3-name" />}
        <Field label={name ? `Only ${name} reads this` : 'Sent as a text message'} value={words} onChange={setWords} lines={4} testID="v3-words" />
        <T role="small" tone="soft">{single ? 'You pay nothing now. If they say yes, you decide then.' : `${freeLine(s)}. They have two weeks to answer.`}</T>
        <Btn testID="v3-ask" label={name ? `Ask ${name}` : 'Ask them'} disabled={!who.trim()} onPress={() => onAsk(who.trim(), words)} />
      </View>
    </Sheet>
  );
}
function Detail({ p, onClose, go, endOpen }: { p: Person; onClose: () => void; go: (to: string) => void; endOpen: boolean }) {
  const { act } = useFamily(), crew = (MATES as readonly string[]).includes(p.name);
  return (
    <Sheet title={p.name} onClose={onClose} testID="v3-detail">
      <View style={css.tight}>
        <T>{standing(p)}</T><Changed at={p.id} />
        {p.status === 'joined' ? <><EndPlace p={p} open={endOpen} />{crew ? <T role="small" tone="soft">{`${p.name} stays in ${CREW} either way.`}</T> : null}</> : null}
        {p.status === 'ending' ? <KeepPlace p={p} /> : null}
        {p.status === 'waiting' ? <Link testID="v3-withdraw" label="Take the offer back" onPress={() => { act({ type: 'withdraw', id: p.id }); onClose(); }} style={css.start} /> : null}
        {p.status === 'waiting' || p.status === 'joined' ? <Sample><SampleLink testID="v3-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} />{p.status === 'waiting' ? <SampleLink testID="v3-skip" label="Two weeks, no answer" onPress={() => { act({ type: 'weeks' }); onClose(); }} /> : null}</Sample> : null}
      </View>
    </Sheet>
  );
}

function CrewPage({ wants, setWants, go, state }: { wants: readonly string[]; setWants: (w: readonly string[]) => void; go: (to: string) => void; state: VersionProps['state'] }) {
  const { s, act } = useFamily(), k = useSkin(), c = counts(s), single = s.plan === 'single';
  const [sheet, setSheet] = useState<string | null>(state === 'remove' ? 'sam' : state === 'invite' ? '+Theo' : null), [apple, setApple] = useState(false), [about, setAbout] = useState(state === 'move');
  const outside = s.people.filter((p) => !(MATES as readonly string[]).includes(p.name)), yes = s.people.filter((p) => wants.includes(p.id)), quiet = s.people.filter((p) => p.status === 'expired' || p.status === 'declined' || p.status === 'gone');
  const open = (name: string) => { const p = s.people.find((x) => x.id === idOf(name)); setSheet(p && markOf(p) !== 'closed' ? p.id : `+${name}`); }, detail = sheet && !sheet.startsWith('+') ? s.people.find((p) => p.id === sheet) : undefined;
  return (
    <>
      <Page id="v3-crew" back="Today" onBack={() => go('today')} tab="today">
        <View style={css.stack}>
          <View style={css.close}><T role="title">{CREW}</T><T tone="soft">4 of 5 moved this week</T></View>
          {single && yes.length ? (
            <Enter><View testID="v3-yes" style={[css.stack, { backgroundColor: k.tint, borderRadius: k.radius, padding: u(5) }]}>
              <View style={css.close}><T role="head">{`${yes.map((p) => p.name).join(' and ')} would like a place`}</T><T>{`The family plan is ${money(PRICE.family)} a year, example price, for up to ${PLACES} adults. Apple refunds the rest of your single membership.`}</T></View>
              <Btn testID="v3-change" label="Change to the family plan" onPress={() => setApple(true)} />
              <Link testID="v3-notnow" label={`Not now, and let ${yes.length > 1 ? 'them' : yes[0].name} know`} onPress={() => { yes.forEach((p) => act({ type: 'clear', id: p.id })); setWants([]); }} style={css.self} />
            </View></Enter>
          ) : null}
          {quiet.map((p) => <View key={p.id} style={[css.row, { backgroundColor: k.wash, borderRadius: k.radius, paddingLeft: u(4), paddingRight: u(2) }]}><T role="small" style={css.fill}>{`${p.name}: ${standing(p).charAt(0).toLowerCase()}${standing(p).slice(1)}`}</T><Link label="OK" onPress={() => act({ type: 'clear', id: p.id })} testID={`v3-ok-${p.id}`} /></View>)}
          <View>
            {s.undo && s.undo.at !== 'plan' && !detail && !s.people.some((p) => p.id === s.undo?.at) && !(MATES as readonly string[]).some((m) => idOf(m) === s.undo?.at) ? <Changed at={s.undo.at} /> : null}
            {MATES.map((name) => <View key={name}><Mate name={name} p={s.people.find((p) => p.name === name)} full={!single && c.free === 0} wants={single && wants.includes(idOf(name))} onPress={() => open(name)} />{detail ? null : <Changed at={idOf(name)} />}</View>)}
            {outside.length ? <><T role="smallStrong" tone="soft" style={{ marginTop: u(4) }}>Not in the crew</T>{outside.map((p) => <View key={p.id}><Mate name={p.name} p={p} full={!single && c.free === 0} wants={single && wants.includes(p.id)} onPress={() => open(p.name)} />{detail ? null : <Changed at={p.id} />}</View>)}</> : null}
            {!single && c.free === 0 ? null : <Link testID="v3-outside" icon="plus" label="Someone outside the crew" onPress={() => setSheet('+')} style={css.start} />}
          </View>
          <View style={css.row}><Icon name="eye-off" size={size.iconSmall} color={k.soft} /><T role="small" tone="soft" style={css.fill}>Only you see the words on the right. The crew never sees who you asked or who pays.</T></View>
          <Line />
          {single ? (
            <View style={css.close}>
              <Link testID="v3-about" label="About the family plan" expanded={about} onPress={() => setAbout(!about)} style={css.start} />
              {about ? <Enter style={css.stack}><T>{`${money(PRICE.family)} a year, example price, for you and up to four others. ${WHO_FOR}`}</T><T>Ask first. You pay nothing until someone says yes, and then you decide. Apple refunds the unused part of your single membership.</T><Points items={EACH_GETS} /></Enter> : null}
            </View>
          ) : <View style={css.close}><T role="head">Your family plan</T><T>{`${c.taken} of ${PLACES} places taken${c.waiting ? `, ${c.waiting} asked` : ''}. ${freeLine(s)}.`}</T><PriceLine /><StopPlan open={state === 'stop'} /></View>}
          <Private text={PRIVATE_BUYER} />
        </View>
      </Page>
      {sheet?.startsWith('+') ? <Offer name={sheet.slice(1) || null} onClose={() => setSheet(null)} onAsk={(name, note) => { act({ type: 'invite', name, note, how: (MATES as readonly string[]).includes(name) ? 'app' : 'text' }); setSheet(null); }} /> : null}
      {detail ? <Detail p={detail} onClose={() => setSheet(null)} go={go} endOpen={state === 'remove'} /> : null}
      {apple ? <AppleBuy onCancel={() => setApple(false)} onDone={() => { setApple(false); act({ type: 'family' }); yes.forEach((p) => act({ type: 'join', id: p.id, later: p.before === 'pays' })); setWants([]); }} /> : null}
    </>
  );
}

/** In the crew it arrives as a private note inside Form. Someone outside gets a text message. */
function Guest({ id, go, onYes }: { id: string; go: (to: string) => void; onYes: (id: string) => void }) {
  const { act, s } = useFamily(), k = useSkin(), p = useGuest(id), [step, setStep] = useState<'message' | 'offer' | 'get' | 'thanks'>(p?.before === 'new' ? 'message' : 'offer'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const single = s.plan === 'single', crew = (MATES as readonly string[]).includes(p.name), offer = p.status === 'waiting' && step === 'offer', later = p.before === 'pays' && when === 'later';
  const accept = () => { if (single) { onYes(id); setStep('thanks'); } else if (p.before === 'new') setStep('get'); else act({ type: 'join', id, later }); };
  return (
    <Page id={`v3-guest-${p.status}-${step}`} top={<OtherPhone name={p.name} onBack={() => go('crew')} />} tab={crew ? 'today' : undefined}>
      {p.status === 'joined' || p.status === 'ending' || p.status === 'held' ? (
        <View style={css.stack}>
          <View style={css.close}><T role="title">{crew ? CREW : 'Your membership'}</T>{crew ? <T tone="soft">4 of 5 moved this week</T> : null}</View>
          {s.plan === 'stopping' ? <View style={{ backgroundColor: k.tint, borderRadius: k.radius, padding: u(5) }}><Ending /></View> : null}
          <View style={css.row}><Avatar name={YOU} mark="you" /><View style={css.fill}><T role="strong">{`${YOU} pays for your place`}</T><T role="small" tone="soft">{p.status === 'held' ? `From ${day(p.from ?? s.now)}, when your own ends. Turn off your own renewal with Apple.` : p.status === 'ending' ? `Until ${day(p.until ?? s.now)}. Then you can use Form free, or your own membership.` : crew ? 'Nobody else in the crew sees this.' : 'Nobody else sees this.'}</T></View></View>
          <Private text={PRIVATE_GUEST} />
          {crew ? <T role="small" tone="soft">Giving the place back doesn’t take you out of the crew.</T> : null}
          <GiveBack p={p} />
        </View>
      ) : p.status !== 'waiting' ? <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This offer has closed' : 'That’s fine'} text={p.status === 'declined' ? `${YOU} sees “No, thank you” and nothing more.${crew ? ' Nothing changes in the crew.' : ''}` : undefined} />
        : step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={p.note ? `Hi ${p.name}, ${p.note} ${YOU}` : `Hi ${p.name}, would you like a place on my Form plan? It costs you nothing, and it’s fine to say no. ${YOU}`} onOpen={() => setStep('offer')} /></View>
          : step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} />
            : step === 'thanks' ? <View style={css.stack}><T role="title">{`${YOU} knows you’d like it`}</T><T>{`Nothing has started yet. ${YOU} decides next, and you’ll hear either way.`}</T><Sample><SampleLink testID="v3-to-alex" label={`Go to ${YOU}’s phone`} onPress={() => go('crew')} /></Sample></View> : (
              <View style={css.stack}>
                {crew ? <View style={css.close}><T role="title">{CREW}</T><T tone="soft">4 of 5 moved this week</T></View> : null}
                <Tinted><View style={[css.stack, { backgroundColor: k.tint, borderRadius: k.radius, padding: u(5) }]}>
                  <View style={css.row}><Avatar name={YOU} mark="you" d={u(10)} /><View style={css.fill}><T role="strong">{`From ${YOU}, to you alone`}</T><T role="small" tone="soft">{crew ? 'The crew can’t see this' : 'This doesn’t put you in any group'}</T></View></View>
                  <T role="lead">{p.note ?? 'Would you like a place on my Form plan? It costs you nothing, and it’s fine to say no.'}</T>
                  {p.before === 'pays' ? <WhenToStart value={when} onChange={setWhen} /> : null}
                  <Btn testID="v3-accept" label={later && !single ? 'Yes, keep it for me' : 'Yes, please'} onPress={accept} />
                  <Link testID="v3-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} />
                </View></Tinted>
                <Private text={PRIVATE_GUEST} />
                <Fold label="What a place includes"><Points items={YOU_GET} /></Fold>
                <T role="small" tone="soft">{`Open until ${day(closes(p))}. If you do nothing, it closes by itself.`}</T>
              </View>
            )}
    </Page>
  );
}

/** Today, only as far as it leads here. */
function Today({ onCrew }: { onCrew: () => void }) {
  const k = useSkin(), roomy = useRoomy();
  return (
    <Page id="v3-today" tab="today">
      <View style={css.loose}>
        <T role="title">{`Good morning, ${YOU}`}</T>
        <View style={[css.close, { backgroundColor: k.tint, borderRadius: k.radius, padding: u(5) }]}><T role="smallStrong" tone="soft">Today</T><T role="head">Full-body strength</T><T tone="soft">35 min, 11 sets, five movements</T></View>
        <Pressable testID="v3-crew-row" accessibilityRole="button" onPress={onCrew} style={({ pressed }) => [roomy ? css.tight : css.row, { minHeight: u(16) }, pressed && css.pressed]}>
          <View style={{ flexDirection: 'row' }}>{[YOU, ...MATES].map((n, i) => <View key={n} style={{ marginLeft: i ? -u(2) : 0, borderRadius: u(10), borderWidth: size.bold, borderColor: k.paper }}><Avatar name={n} mark={i ? 'in' : 'you'} d={u(8.5)} /></View>)}</View>
          <View style={roomy ? undefined : css.fill}><T role="strong">{CREW}</T><T role="small" tone="soft">4 of 5 moved this week</T></View>{roomy ? null : <Icon name="chevron-right" size={size.iconSmall} color={k.soft} />}
        </Pressable>
        <View><Line /><Link testID="v3-share" label="Train with someone on one plan" onPress={onCrew} style={css.start} icon="users-round" /></View>
      </View>
    </Page>
  );
}

export default function V3({ state }: VersionProps) {
  const { s } = useFamily(), [wants, setWants] = useState<readonly string[]>([]);
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : state === null || (state === 'start' && s.plan === 'single') ? 'today' : 'crew');
  if (at.startsWith('guest/')) return <Guest key={at} id={at.slice(6)} go={go} onYes={(id) => setWants([...wants, id])} />;
  return at === 'today' ? <Today onCrew={() => go('crew')} /> : <CrewPage wants={wants} setWants={setWants} go={go} state={state} />;
}
