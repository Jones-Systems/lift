import { useState } from 'react';
import { View } from 'react-native';
import {
  communityRemovedMembershipMessage, type CommunitySafetyCase, type CommunitySafetyNotice,
  type CommunitySafetyReference, type CommunitySafetyReferenceInput,
} from '../../../api/community';
import { Type } from '../../kit';
import { CancelMatching } from './Admission';
import { useCommunity, type MemberKey } from './session';
import { Confirm, Field, Heading, Note, Panel, PickOne, Read, s, Submit } from './ui';

const destination = { page: 'safety' } as const;
export function ReportButton({ group, target }: { group: MemberKey; target: CommunitySafetyReferenceInput }) {
  const { api, change } = useCommunity();
  return <Confirm label={`Report ${target.kind}`} explain="Create a private reference to this item. You’ll choose what to include before sending the report."
    onConfirm={() => change({ label: 'Prepare report',
      send: key => api.createSafetyReference(group.id, target, key),
      finish: reference => ({ route: { page: 'report', group: { id: group.id, memberId: group.memberId }, reference } }) })} />;
}

export function Report({ reference }: { reference: CommunitySafetyReference }) {
  const { api, change } = useCommunity();
  const [category, select] = useState<'harassment' | 'privacy' | 'danger' | 'other' | null>(null);
  const [text, set] = useState('');
  return <>
    <Heading title="Report a concern" detail="This goes to Form with a reference to the selected item. It won’t appear in the group. A response isn’t guaranteed." />
    <PickOne<NonNullable<typeof category>> title="Reason" value={category} select={select} choices={[[ 'harassment', 'Harassment' ], [ 'privacy', 'Privacy' ],
      [ 'danger', 'Danger' ], [ 'other', 'Other' ]] as const} />
    <Field label="What happened?" value={text} set={set} max={1000} />
    <Submit label="Send report" reason={!category || !text.trim() ? 'Choose a reason and describe what happened.' : undefined}
      onPress={() => category && change({ label: 'Send report',
        send: key => api.report({ category, text: text.trim(), safetyReference: reference.id }, key),
        finish: result => ({ route: destination, notice: `Report recorded · Support ${result.support}.` }) })} />
  </>;
}

function Notice({ notice }: { notice: CommunitySafetyNotice }) {
  const { theme, api, change } = useCommunity();
  const [text, set] = useState('');
  return <Panel>
    <Type theme={theme} role="strong">{notice.rule}</Type>
    <Type theme={theme}>{notice.reason}</Type>
    <Note>Appeal deadline · {new Date(notice.appealUntil).toLocaleString()}</Note>
    {Date.parse(notice.appealUntil) > Date.now() && <>
      <Field label="Appeal reason" value={text} set={set} max={1000} />
      <Submit label="Send appeal to Form" reason={!text.trim() ? 'Enter a reason to appeal.' : undefined}
        onPress={() => change({ label: 'Send appeal',
          send: key => api.appeal(notice.id, { expectedRevision: notice.revision, text: text.trim() }, key),
          finish: result => ({ route: destination, notice: `Appeal recorded · Support ${result.support}.` }) })} />
    </>}
  </Panel>;
}

function Cases({ items }: { items: CommunitySafetyCase[] }) {
  return items.length ? items.map(item => <Note key={item.id}>
    {new Date(item.createdAt).toLocaleString()} · {item.state} · Support {item.support}
  </Note>) : <Note>None to show.</Note>;
}

export function Safety() {
  const { theme, api, change, matching } = useCommunity();
  return <>
    <Heading title="Safety and membership" />
    <Read name="matching" load={async () => {
      await matching.load();
      return matching.getSnapshot().read.data;
    }}>{match => match?.state === 'queued' && <CancelMatching />}</Read>
    <Type theme={theme} role="title">Removed memberships</Type>
    <Read name="removed memberships" load={api.listRemovedMemberships}>{items => items.length ? items.map(item =>
      <Type theme={theme} key={item.groupId}>{communityRemovedMembershipMessage(item)}</Type>) : <Note>No removals to show.</Note>}</Read>
    <Type theme={theme} role="title">Blocked accounts</Type>
    <Read name="blocks" load={async () => (await api.listBlocks()).filter(item => item.active)}>{blocks => blocks.length ?
      blocks.map(block => <View key={block.id} style={s.stack}>
        <Note>Only unblock a reference you recognize. No aliases are available here.</Note>
        <Type theme={theme}>{block.id}</Type>
        <Confirm label="Unblock account" explain="You’ll be able to see each other again. This also clears both people’s activity and profile sharing and hides both people’s posts in all groups you have in common."
          onConfirm={() => change({ label: 'Unblock account', send: key => api.unblock(block.id, block.revision, key),
            finish: result => ({ route: destination, notice: result.active ? 'Block remains active.' : 'Account unblocked.' }) })} />
      </View>) : <Note>No active blocks.</Note>}</Read>
    <Type theme={theme} role="title">Notices</Type>
    <Read name="notices" load={api.listNotices}>{items => items.length ? items.map(item =>
      <Notice key={item.id} notice={item} />) : <Note>No notices.</Note>}</Read>
    <Type theme={theme} role="title">Reports</Type>
    <Read name="reports" load={api.listReports}>{items => <Cases items={items} />}</Read>
    <Type theme={theme} role="title">Appeals</Type>
    <Read name="appeals" load={api.listAppeals}>{items => <Cases items={items} />}</Read>
  </>;
}
