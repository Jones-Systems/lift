import { useState } from 'react';
import { MotionProvider } from '../../features/shared/motionProvider';
import type { GroupsProps } from '../contract';
import { Plain } from '../plain';
import { Directory } from './Directory';
import { GroupRoom } from './Room';
import { Share } from './Share';
import { discover, join, summary, type Post, type Room } from './model';

// Recap keys stay in the local preview, separate from rooms and their posts.
type Receipt = { recap: string; groupId: string; postId: number };

export function Groups(props: GroupsProps) {
  return (
    <MotionProvider reduceMotion={props.reduced || undefined}>
      <Plain.Provider value={props.design.plain ? props.design : undefined}>
        <LocalGroups key={props.fresh ? 'guest' : 'sample'} {...props} />
      </Plain.Provider>
    </MotionProvider>
  );
}

function LocalGroups({ design, reduced, fresh, shareId, back, onSummary }: GroupsProps) {
  const [{ rooms, receipts }, setGroups] = useState<{ rooms: Room[]; receipts: Receipt[] }>(() => ({
    rooms: fresh ? [] : [join(discover[0], 'Bluebird', false)], receipts: [],
  }));
  const [openId, setOpenId] = useState<string>();
  const current = rooms.find(room => room.group.id === openId);

  function save(next: Room[], added?: Receipt) {
    const featured = next.find(room => !room.muted);
    // Undo and leave must forget the link before a group or post ID can be reused.
    const kept = receipts.filter(({ groupId, postId }) => next.some(room =>
      room.group.id === groupId && room.posts.some(post => post.id === postId)));
    if (added) kept.push(added);
    setGroups({ rooms: featured ? [featured, ...next.filter(room => room !== featured)] : next, receipts: kept });
    if (!featured) {
      onSummary('Groups', next.length ? 'Group updates muted' : 'Find a group or start your own');
      return;
    }
    onSummary(featured.group.title, summary(featured));
  }

  function change(updated: Room, winId?: number) {
    const groupId = updated.group.id;
    const added = shareId !== undefined && winId !== undefined ? { recap: shareId, groupId, postId: winId } : undefined;
    save([updated, ...rooms.filter(room => room.group.id !== groupId)], added);
  }

  function leave(room: Room) {
    setOpenId(undefined);
    save(rooms.filter(item => item.group.id !== room.group.id));
  }

  // Only the share composer resets on a new recap. Its data is limited to local groups.
  if (shareId !== undefined) {
    const shared = new Map<string, Post>();
    for (const room of rooms) {
      const receipt = receipts.find(item => item.recap === shareId && item.groupId === room.group.id);
      const post = receipt && room.posts.find(item => item.id === receipt.postId);
      if (post?.author === 'me' && post.kind === 'win') shared.set(room.group.id, post);
    }
    return <Share key={shareId} design={design} reduced={reduced} rooms={rooms} shared={shared}
      change={change} leave={leave} back={back} />;
  }
  if (current) {
    return (
      <GroupRoom design={design} reduced={reduced} room={current} change={change}
        back={() => setOpenId(undefined)} leave={() => leave(current)} />
    );
  }
  return (
    <Directory design={design} reduced={reduced} rooms={rooms} back={back}
      open={room => setOpenId(room.group.id)}
      admit={room => {
        change(room);
        setOpenId(room.group.id);
      }} />
  );
}
