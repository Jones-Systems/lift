import React, { useId, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { commandKey } from '../../api/client';
import type { CitedStatement, GroundedAnswer } from '../../api/groundedAnswer';
import type { HomeSlotContext } from '../../features/contract';
import { createGroundedCoach, type GroundedCoachEntry } from '../../integration/groundedCoach';
import type { Direction } from '../port';
import { s } from '../shared/tokens';
import { Copy, Link, useColors } from '../shared/ui';
import { coach, type Styles } from './tokens';

function useResearch(ctx: HomeSlotContext) {
  const latest = useRef(ctx);
  latest.current = ctx;
  const { resources, sessionGeneration, account: { accountId } } = ctx;
  const [entry, setEntry] = useState<GroundedCoachEntry>();
  const [, refresh] = useReducer((value: number) => value + 1, 0);
  useLayoutEffect(() => {
    const original = latest.current.isCurrentSession;
    const owner = createGroundedCoach({
      resources, accountId, sessionGeneration, newRevision: commandKey,
      isCurrentSession: (account, generation) => latest.current.resources === resources &&
        latest.current.account.accountId === account && latest.current.sessionGeneration === generation &&
        original() && (original === latest.current.isCurrentSession || latest.current.isCurrentSession()),
      captureDocuments() {
        const { profile, preferences } = latest.current.account;
        const profileRevision = profile.revision, preferencesRevision = preferences.revision;
        return {
          profileRevision, preferencesRevision,
          isCurrent: () => latest.current.account.profile.revision === profileRevision &&
            latest.current.account.preferences.revision === preferencesRevision,
        };
      },
    });
    const subscription = resources.api?.subscribeAuthChanges?.(refresh);
    setEntry(owner);
    return () => { subscription?.remove(); owner.dispose(); };
  }, [accountId, resources, sessionGeneration]);
  return { entry, refresh };
}

function Field({ label, value, change, large, t }: {
  label: string; value: string; change(value: string): void; large: boolean; t: Styles;
}) {
  const [focused, focus] = useState(false);
  return <View style={s.close}>
    <Copy variant="label">{label}</Copy>
    <TextInput accessibilityLabel={label} multiline scrollEnabled={false} autoComplete="off" autoCorrect={false}
      spellCheck={false} value={value} onChangeText={change} onFocus={() => focus(true)} onBlur={() => focus(false)}
      style={[s.textInput, t.input, large && t.largeInput, focused && t.focus]} />
  </View>;
}

function RequestButton({ label, reason, onPress, t, busy }: {
  label: string; reason?: string; onPress(): void; t: Styles; busy?: boolean;
}) {
  const description = useId();
  const p = useColors();
  return <View style={s.close}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason}
      accessibilityState={{ disabled: !!reason, busy }} onPress={() => { if (!reason) onPress(); }}
      {...(reason && Platform.OS === 'web' ? { 'aria-describedby': description } : {})}
      style={({ pressed }) => [s.action, reason ? t.blocked :
        { borderRadius: p.buttonRadius, backgroundColor: pressed ? p.down : p.action }]}>
      <Copy variant="action" center color={reason ? p.muted : p.white}>{label}</Copy>
    </Pressable>
    {reason && <View nativeID={description}><Copy live muted variant="note">{reason}</Copy></View>}
  </View>;
}

function Source({ statement }: { statement: CitedStatement }) {
  const r = statement.citation.record;
  return <View style={s.close}>
    <Copy variant="label" live>{r.title}</Copy>
    <Copy>{`${r.published} · ${new URL(r.url).hostname} · ${r.access_level} access`}</Copy>
    {r.doi && <Copy>{`DOI ${r.doi}`}</Copy>}
    {r.pmid && <Copy>{`PMID ${r.pmid}`}</Copy>}
    <Copy>{r.locator}</Copy>
    <Copy muted>{`Checked ${r.accessed} · ${r.freshness_status}`}</Copy>
    <Copy muted>The original passage has not been verified.</Copy>
  </View>;
}

type ResultView = Pick<GroundedAnswer, 'status' | 'introduction' | 'statements' | 'conflicts' | 'choice'> & {
  evidence: Pick<GroundedAnswer['evidence'], 'truncated' | 'totalMatches'>;
};

export function Results({ answer, selectCitation, refresh, t }: {
  answer: ResultView; selectCitation: GroundedCoachEntry['selectCitation']; refresh(): void; t: Styles;
}) {
  const [selected, setSelected] = useState<CitedStatement | null>(null);
  const p = useColors();
  if (answer.status === 'gap') return <Copy live>No matches in this collection. Try fewer words or a different topic.</Copy>;
  return <View style={s.section}>
    <Copy live>{answer.introduction}</Copy>
    {answer.evidence.truncated && <Copy muted>{`Showing ${answer.statements.length} of ${answer.evidence.totalMatches} matches.`}</Copy>}
    {answer.statements.map((statement, index) => {
      const r = statement.citation.record;
      const open = selected === statement;
      return <View key={statement.id} style={[s.quote, t.quote]}>
        <Copy variant="label">{`${index + 1} · ${r.title}`}</Copy>
        <Copy>{statement.text}</Copy>
        <Copy muted>{`Certainty · ${r.source_native_certainty}`}</Copy>
        <Copy muted>{`Form’s assessment · ${r.form_appraisal}`}</Copy>
        <Copy muted>{`Who it covers · ${r.applicability}`}</Copy>
        {answer.conflicts.filter(c => c.observationId === statement.id).map(conflict => {
          const related = answer.statements.find(other => other.id === conflict.conflictingObservationId);
          return <Copy key={conflict.conflictingObservationId} variant="label">{related
            ? `Unresolved difference with “${related.citation.record.title}”.`
            : 'An unresolved difference involves an observation outside these results.'}</Copy>;
        })}
        <Pressable accessibilityRole="button" accessibilityLabel={`${open ? 'Hide' : 'View'} source ${index + 1}`}
          accessibilityState={{ expanded: open }} style={({ pressed }) => [s.link, t.guide, pressed && s.pressed]}
          onPress={() => { setSelected(open ? null : selectCitation(statement.id)); refresh(); }}>
          <Copy variant="action" color={p.action}>{`${open ? 'Hide' : 'View'} source ${index + 1}`}</Copy>
        </Pressable>
        {open && <Source statement={statement} />}
      </View>;
    })}
    <Copy muted>{answer.choice.text}</Copy>
  </View>;
}

function Search({ entry, refresh, t, large }: {
  entry: GroundedCoachEntry; refresh(): void; t: Styles; large: boolean;
}) {
  const { draft, review, status, code, answer, context } = entry.getSnapshot();
  if (status === 'disposed' || code === 'session_changed' || code === 'grounded_coach_scope_unavailable') {
    return <Copy live>Search is unavailable for this session. Return to Coach after signing in.</Copy>;
  }
  const question = draft?.question ?? '';
  const note = draft?.facts[0]?.text ?? '';
  const pending = answer.status === 'pending';
  function edit(search: string, detail: string) {
    const now = entry.getSnapshot();
    if (now.review !== review || now.answer.status === 'pending') return;
    entry.edit({ question: search, facts: detail.trim() ? [{ id: 'note', text: detail }] : [] });
    refresh();
  }
  const revise = <Link label="Edit search" icon="edit" onPress={() => edit(question, note)} />;
  const clear = <Link label="Clear search" onPress={() => {
    if (entry.getSnapshot().draft === draft) entry.cancel();
    refresh();
  }} />;

  if (status === 'confirmed' && answer.answer) return <>
    <Copy variant="heading">{question}</Copy>
    {revise}
    <Results answer={answer.answer} selectCitation={entry.selectCitation} refresh={refresh} t={t} />
    {clear}
  </>;

  if (review && (status === 'review' || pending)) {
    const send = () => {
      const now = entry.getSnapshot();
      if (now.status === 'review' && now.review === review && review.confirm().status === 'confirmed') {
        void entry.ask().then(() => { if (entry.getSnapshot().status !== 'disposed') refresh(); });
      }
      refresh();
    };
    return <>
      <Copy variant="heading">{pending ? 'Your request' : 'Review your request'}</Copy>
      <View style={[s.quote, t.quote]}>
        <Copy variant="label">Search terms</Copy>
        <Copy>{review.question}</Copy>
        <Copy variant="label">Context</Copy>
        <Copy>{review.facts[0]?.text ?? 'No note added'}</Copy>
      </View>
      <Copy>Form matches all search terms. A note goes with the request but doesn’t affect the matches. No profile or workout details are added automatically.</Copy>
      <RequestButton label="Send request" busy={pending} reason={pending ? 'Searching the collection…' : undefined} t={t} onPress={send} />
      {!pending && revise}
      <Link label={pending ? 'Clear search and ignore results' : 'Cancel'} onPress={() => { review.cancel(); refresh(); }} />
    </>;
  }

  return <>
    {status === 'stale' && <Copy live>Your account details changed. Review your search again before sending.</Copy>}
    {status === 'unavailable' && <Copy live>{code === 'invalid_request'
      ? 'Check your search terms and shorten any long notes.'
      : !context ? 'Form couldn’t prepare this search. Review it again before sending.'
        : 'Form couldn’t verify a result. You can review your search and try again.'}</Copy>}
    <Copy>Use a few keywords, like “strength” or “balance”. Leave out names, health information and other private details.</Copy>
    <Field label="Search terms" value={question} change={text => edit(text, note)} large={large} t={t} />
    <Field label="Context (optional)" value={note} change={text => edit(question, text)} large={large} t={t} />
    <RequestButton label="Review request" t={t} reason={/[\p{L}\p{N}]/u.test(question) ? undefined : 'Enter a search term to continue.'}
      onPress={() => { if (entry.getSnapshot().draft === draft) entry.review(); refresh(); }} />
    {!!draft && clear}
  </>;
}

export function Research({ ctx, variant, large }: { ctx: HomeSlotContext; variant: Direction; large: boolean }) {
  const { entry, refresh } = useResearch(ctx);
  const t = coach[variant];
  return <View style={s.stack}>
    <Copy variant="title" style={t.section}>Search the research</Copy>
    <Copy muted>Partial collection · CL-0. For information only. Form doesn’t assess what applies to you or change your plan.</Copy>
    {entry && <Search entry={entry} refresh={refresh} t={t} large={large} />}
  </View>;
}
