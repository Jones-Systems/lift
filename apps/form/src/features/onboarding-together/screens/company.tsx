// Steps about who is around the plan: company, what sharing would look like, a note to yourself, the invitation
// and keeping the plan. Everything is private until an explicit yes, and no path is treated as the lesser one.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Faces } from '../art/cast';
import { Thing } from '../art/things';
import { useLook, Txt } from '../look';
import {
  buildWorkout, COMPANY, companyNoun, daysShort, GROUPS, NEVER_SHARED, noteText, NOTES, RELATIONS, relationOf, SHARES, planName,
  type Answers, type Company,
} from '../model';
import { companyGeo as G, geo, round, sp, stroke } from '../tokens';
import { Btn, Chip, Choice, Hand, Heading, Knot, Pop, TiedMark } from '../ui';

export type StepProps = { a: Answers; set: (patch: Partial<Answers>) => void };

/* ---------------- who is coming along ---------------- */

export function CompanyStep({ a, set }: StepProps) {
  const { large } = useLook();
  if (large) {
    return (
      <>
        <Heading title="Begin your way" info="company" />
        <View accessibilityRole="radiogroup" style={s.stack}>
          {COMPANY.map((o, i) => (
            <Hand key={o.id} index={i + 1}><Choice title={o.title} detail={o.brief} picked={a.company === o.id} onPress={() => set({ company: o.id })} testID={`together-company-${o.id}`} /></Hand>
          ))}
        </View>
      </>
    );
  }
  return (
    <>
      <Heading title="Begin your way" info="company" />
      <View accessibilityRole="radiogroup" style={s.doors}>
        {COMPANY.map((o, i) => <CompanyDoor key={o.id} index={i + 1} id={o.id} picked={a.company === o.id} onPress={() => set({ company: o.id })} />)}
      </View>
    </>
  );
}

/** The faces lean in from one side, then the other, so three equal choices never read as a ranked list. */
function CompanyDoor({ id, picked, onPress, index }: { id: Company; picked: boolean; onPress: () => void; index: number }) {
  const { c, short, easy, height } = useLook();
  const tiny = height < G.tinyBelow;
  const small = short || easy;
  const o = COMPANY.find((x) => x.id === id)!;
  const flip = index % 2 === 0;
  return (
    <Hand index={index}>
      <Knot on={picked}>
        <Pressable testID={`together-company-${id}`} accessibilityRole="radio" accessibilityState={{ checked: picked }} aria-checked={picked} accessibilityLabel={`${o.title}. ${o.line}`} onPress={onPress}
          style={({ pressed }) => [s.door, flip ? s.doorRight : s.doorLeft, { minHeight: tiny ? G.doorTiny : short ? G.doorShort : G.door, backgroundColor: picked ? c.pick : pressed ? c.sunken : c.raised, borderColor: picked ? c.action : c.line }]}>
          <View style={s.doorFaces}><Faces ids={o.faces} size={tiny ? G.doorFaceTiny : small ? G.doorFaceShort : G.doorFace} /></View>
          <View style={s.doorWords}>
            <Txt t={small ? 'strong' : 'heading'} tone={picked ? 'pickInk' : 'ink'} style={flip ? s.end : undefined}>{o.title}</Txt>
            {tiny ? null : <Txt t="small" tone={picked ? 'pickInk' : 'soft'} style={flip ? s.end : undefined}>{o.brief}</Txt>}
          </View>
        </Pressable>
        {picked ? <Pop style={[s.doorMark, flip && s.doorMarkLeft]}><TiedMark /></Pop> : null}
      </Knot>
    </Hand>
  );
}

/* ---------------- what they would see ---------------- */

export function SharingStep({ a, set }: StepProps) {
  const { short, large } = useLook();
  const group = a.company === 'group';
  const who = RELATIONS.map((r) => <Chip key={r.id} multi={false} label={r.label} picked={a.relation === r.id} onPress={() => set({ relation: r.id })} testID={`together-relation-${r.id}`} />);
  return (
    <>
      <Heading title="What they’d see" info="sharing" />
      {group ? (
        <Hand index={1} style={s.pair}>
          {GROUPS.map((g) => (
            <View key={g.id} style={s.fill}><Tile title={g.title} detail={g.detail} picked={a.groupKind === g.id} onPress={() => set({ groupKind: g.id })} testID={`together-group-${g.id}`} /></View>
          ))}
        </Hand>
      ) : (
        <Hand index={1}>
          {short || large ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} style={s.railOut} accessibilityRole="radiogroup">{who}</ScrollView>
          ) : <View style={s.wrap} accessibilityRole="radiogroup">{who}</View>}
        </Hand>
      )}
      <Hand index={2}><TheirView a={a} /></Hand>
      <Hand index={3} style={s.tight}>
        <Txt t="label" tone="soft" center>Try things on. Nothing is shared yet.</Txt>
        <View style={s.wrap}>
          {SHARES.map((x) => (
            <Chip key={x.id} label={x.title} picked={a.share[x.id]} onPress={() => set({ share: { ...a.share, [x.id]: !a.share[x.id] } })} testID={`together-share-${x.id}`} />
          ))}
        </View>
      </Hand>
      <Hand index={4}><Never /></Hand>
    </>
  );
}

function Tile({ title, detail, picked, onPress, testID }: { title: string; detail: string; picked: boolean; onPress: () => void; testID: string }) {
  const { c } = useLook();
  return (
    <Knot on={picked}>
      <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: picked }} aria-checked={picked} accessibilityLabel={`${title}. ${detail}`} onPress={onPress}
        style={({ pressed }) => [s.tile, { backgroundColor: picked ? c.pick : pressed ? c.sunken : c.raised, borderColor: picked ? c.action : c.line }]}>
        <Txt t="strong" center tone={picked ? 'pickInk' : 'ink'}>{title}</Txt>
        <Txt t="small" center tone="soft">{detail}</Txt>
      </Pressable>
    </Knot>
  );
}

/** A picture of the other person's view. It starts empty and only gains what is tried on. */
export function TheirView({ a }: { a: Answers }) {
  const { c } = useLook();
  const who = a.company === 'group' ? 'Your group' : relationOf(a).noun.replace(/^y/, 'Y');
  const any = a.share.moved || a.share.days || a.share.cheers;
  const seen: { id: string; text: string }[] = [
    ...(a.share.moved ? [{ id: 'moved', text: 'Moved today' }] : []),
    ...(a.share.days ? [{ id: 'days', text: `Planning ${daysShort(a.days)}` }] : []),
  ];
  return (
    <View testID="together-their-view" accessibilityLiveRegion="polite" style={[s.view, { backgroundColor: c.raised, borderColor: c.line }]}>
      <View style={s.viewFace}><Faces ids={['coral']} size={G.viewFace} /></View>
      <View style={s.fill}>
        <Txt t="strong">{`${who} would see`}</Txt>
        {any ? (
          <View style={s.patches}>
            {seen.map((x) => <Pop key={x.id}><View style={[s.patch, { backgroundColor: c.goodWash }]}><Txt t="label" tone="good">{x.text}</Txt></View></Pop>)}
            {a.share.cheers ? <Pop><View style={[s.patch, s.cheer, { backgroundColor: c.careWash }]}><Icon name="heart" size="inline" color={c.care} /><Txt t="label" tone="care">Cheer</Txt></View></Pop> : null}
          </View>
        ) : <Txt t="small" tone="soft">Only the name you choose. Nothing else.</Txt>}
      </View>
    </View>
  );
}

function Never() {
  const { c } = useLook();
  return (
    <View style={s.never} accessible accessibilityLabel={`Never shown to anyone: ${NEVER_SHARED.join(', ')}`}>
      <Icon name="lock" size="inline" color={c.good} />
      <Txt t="small" tone="soft" style={s.shrink}>{`Never shown: ${NEVER_SHARED.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x.toLowerCase())).join(', ')}.`}</Txt>
    </View>
  );
}

/* ---------------- a note to yourself ---------------- */

export function NoteStep({ a, set }: StepProps) {
  const { c, short } = useLook();
  return (
    <>
      <Heading title="Leave yourself a note" lead="It’ll say hello on the days it’s hard to begin." />
      <View accessibilityRole="radiogroup" style={s.notes}>
        {NOTES.map((n, i) => {
          const picked = a.note === n.id;
          return (
            <Hand key={n.id} index={i + 1} style={s.noteSlot}>
              <Knot on={picked} style={{ transform: [{ rotate: `${G.noteTurn[i]}deg` }] }}>
                <Pressable testID={`together-note-${n.id}`} accessibilityRole="radio" accessibilityState={{ checked: picked }} aria-checked={picked} accessibilityLabel={n.text} onPress={() => set({ note: n.id })}
                  style={[s.note, { minHeight: short ? G.noteShort : G.note, backgroundColor: G.noteColor[i], borderColor: picked ? c.action : c.clear }]}>
                  <Txt t="heading" center>{n.text}</Txt>
                  {picked ? <Pop style={s.doorMark}><TiedMark /></Pop> : null}
                </Pressable>
              </Knot>
            </Hand>
          );
        })}
      </View>
      <Hand index={5}><Txt t="small" tone="soft" center>Only you will see it. If you’d ever like company, you can invite someone later.</Txt></Hand>
    </>
  );
}

/* ---------------- the invitation ---------------- */

export function InviteStep({ a, set, onNext }: StepProps & { onNext: () => void }) {
  const { c } = useLook();
  const group = a.company === 'group';
  const noun = companyNoun(a) ?? 'them';
  const seen = [a.share.moved ? 'that you moved today' : null, a.share.days ? `your days (${daysShort(a.days)})` : null].filter(Boolean).join(' and ');
  const can = [seen ? `see ${seen}` : null, a.share.cheers ? 'send you a cheer' : null].filter(Boolean).join(', and ');
  // Naming the shared days is its own yes, and never goes to a group of people you haven’t met.
  const days = !group && a.together.length ? daysShort(a.together) : null;
  const sent = a.invite === 'send';
  return (
    <>
      <Heading title={group ? 'Find your group' : a.relation === 'other' ? 'Ask them along' : a.relation === 'child' || a.relation === 'sibling' ? 'Ask your family along' : `Ask ${noun} along`} info="invite" />
      <Hand index={1}>
        <View style={[s.letter, { backgroundColor: c.raised, borderColor: c.line }]}>
          <View style={s.letterArt}><Thing name="letter" size={G.letterArt} /></View>
          <Txt t="label" tone="soft">{group ? 'What the group hears' : 'Your message'}</Txt>
          {group ? <Txt>“Someone new would like to join. Say hello if you’d like.”</Txt> : (
            <Txt accessibilityLiveRegion="polite">“I’m starting something good for me, and I’d love your company. You’d get your own plan.
              {days && a.suggest ? <Txt t="strong" tone="good">{` Shall we do ${days} together?`}</Txt> : null}”</Txt>
          )}
        </View>
      </Hand>
      {days ? <Hand index={2}><Choice multi title={`Suggest ${days} together`} picked={a.suggest} onPress={() => set({ suggest: !a.suggest })} testID="together-suggest" /></Hand> : null}
      <Hand index={2}>
        {can ? (
          <Choice multi title="Yes, share this" detail={`After they join, ${noun} can ${can}.`} picked={a.agreed} onPress={() => set({ agreed: !a.agreed })} testID="together-agree" />
        ) : (
          <View style={s.never}><Icon name="lock" size="inline" color={c.good} /><Txt t="small" tone="soft" style={s.shrink}>{`Private: ${noun} will only see the name you choose.`}</Txt></View>
        )}
      </Hand>
      {can && !a.agreed ? <Txt t="small" tone="soft" center>Leave it empty to show only your name.</Txt> : null}
      <View style={s.push} />
      <Hand index={3} style={s.actions}>
        {sent ? null : <Btn label={group ? 'Find me a group' : 'Write the invitation'} onPress={() => set({ invite: 'send' })} testID="together-invite-send" />}
        {sent ? (
          <View accessibilityLiveRegion="polite" style={[s.told, { backgroundColor: c.goodWash }]}>
            <Txt t="small" tone="good" center>{group ? 'We’ll let you know when there’s a place for you. Nothing has been shared yet.' : 'Your phone’s share sheet opens here. Nothing has been sent yet.'}</Txt>
          </View>
        ) : null}
        <Btn kind={sent ? 'main' : 'soft'} label={sent ? 'Continue' : 'Maybe later'} onPress={() => { if (!sent) set({ invite: 'later' }); onNext(); }} testID="together-invite-later" />
      </Hand>
    </>
  );
}

/* ---------------- keep the plan ---------------- */

export function KeepStep({ a, onNext }: { a: Answers; onNext: () => void }) {
  const { c } = useLook();
  const [told, setTold] = useState<string | null>(null);
  const w = buildWorkout(a);
  const note = noteText(a);
  const say = (text: string): ReactNode => <Txt t="small" tone="good" center>{text}</Txt>;
  return (
    <>
      <Heading title="Keep your plan safe" info="keep" />
      <Hand index={1}>
        <View style={[s.keepCard, { backgroundColor: c.raised, borderColor: c.line }]}>
          <Txt t="title" center>{planName(a)}</Txt>
          <Txt center tone="soft">{`${daysShort(a.days)} · ${a.minutes} minutes`}</Txt>
          {a.company === 'solo' && note ? <Txt t="strong" center tone="pickInk">{`“${note}”`}</Txt> : null}
        </View>
      </Hand>
      <View style={s.push} />
      <Hand index={2} style={s.actions}>
        <Btn kind={told ? 'soft' : 'main'} label="Continue with Apple" onPress={() => setTold('Apple’s sign-in opens here. Nothing has been created yet.')} testID="together-apple" />
        <Btn kind="soft" label="Continue with email" onPress={() => setTold('A short email sign-up opens here. Nothing has been created yet.')} testID="together-email" />
        {told ? <View accessibilityLiveRegion="polite" style={[s.told, { backgroundColor: c.goodWash }]}>{say(told)}</View> : null}
        <Btn kind={told ? 'main' : 'plain'} label={told ? 'Continue' : 'Not now, just carry on'} onPress={onNext} testID="together-keep-later" />
        <Txt t="small" tone="soft" center>By continuing you agree to the Terms and Privacy Policy.</Txt>
      </Hand>
    </>
  );
}


const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  stack: { gap: sp.s10 },
  tight: { gap: sp.s8 },
  doors: { gap: G.doorGap },
  door: { borderRadius: G.doorArch, borderWidth: stroke.pick, alignItems: 'flex-end', overflow: 'hidden', gap: sp.s12 },
  doorLeft: { flexDirection: 'row', borderBottomRightRadius: G.doorBase, paddingLeft: sp.s16, paddingRight: sp.s20 },
  doorRight: { flexDirection: 'row-reverse', borderBottomLeftRadius: G.doorBase, paddingRight: sp.s16, paddingLeft: sp.s20 },
  doorFaces: { alignSelf: 'flex-end' },
  doorWords: { flex: 1, alignSelf: 'center', paddingVertical: sp.s8, gap: sp.s2 },
  end: { textAlign: 'right' },
  doorMark: { position: 'absolute', top: -sp.s6, right: sp.s2 },
  doorMarkLeft: { right: undefined, left: sp.s2 },
  pair: { flexDirection: 'row', gap: sp.s10 },
  tile: { minHeight: G.tile, borderRadius: round.soft, borderWidth: stroke.pick, padding: sp.s12, justifyContent: 'center', gap: sp.s2 },
  rail: { gap: sp.s8, paddingHorizontal: geo.gutter },
  railOut: { marginHorizontal: -geo.gutter },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, justifyContent: 'center' },
  view: { borderRadius: round.card, borderWidth: stroke.line, padding: sp.s14, flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: G.view, transform: [{ rotate: G.viewTurn }] },
  viewFace: { width: G.viewFace, alignItems: 'center' },
  patches: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s6, paddingTop: sp.s4 },
  patch: { borderRadius: round.full, paddingHorizontal: sp.s10, paddingVertical: sp.s6 },
  cheer: { flexDirection: 'row', alignItems: 'center', gap: sp.s6 },
  never: { flexDirection: 'row', gap: sp.s8, justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: sp.s8 },
  notes: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s14, justifyContent: 'center' },
  noteSlot: { width: G.noteWidth },
  note: { borderRadius: round.soft, borderBottomRightRadius: sp.s6, borderWidth: stroke.pick, padding: sp.s14, alignItems: 'center', justifyContent: 'center' },
  letter: { borderRadius: round.card, borderWidth: stroke.line, paddingVertical: sp.s16, paddingLeft: sp.s20, paddingRight: G.letterPad, gap: sp.s4 },
  letterArt: { position: 'absolute', right: sp.s8, top: -sp.s14 },
  push: { flexGrow: 1 },
  actions: { gap: sp.s10 },
  told: { borderRadius: round.soft, padding: sp.s14 },
  keepCard: { borderRadius: round.card, borderWidth: stroke.line, padding: sp.s20, gap: sp.s6 },
});
