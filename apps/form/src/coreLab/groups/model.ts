// Directory entries contain only information that can be shown before joining.
export type Landscape = 'sunrise' | 'summit' | 'tide' | 'moon' | 'forest';
export type Listing = {
  id: string;
  title: string;
  about: string;
  art: Landscape;
  access: 'Open' | 'Invite only';
};

export const discover: Listing[] = [
  { id: 'early', title: 'Morning Crew', art: 'sunrise', access: 'Open',
    about: 'A good morning and a little company before the day gets busy.' },
  { id: 'steady', title: 'Steady Steps', art: 'summit', access: 'Open',
    about: 'For starting small, starting over and cheering every return.' },
  { id: 'ebb', title: 'Easy Does It', art: 'tide', access: 'Open',
    about: 'Go at your own pace. Rest days are welcome here.' },
];

export const invitation: Listing = {
  id: 'night', title: 'Night Owls', art: 'moon', access: 'Invite only',
  about: 'An evening hello for people who find a moment after dark.',
};

export const templates: Listing[] = [
  { id: 'woods', title: 'Trail Friends', art: 'forest', access: 'Invite only',
    about: 'A place to cheer each other on, wherever the path goes.' },
  { id: 'weekend', title: 'Weekend Club', art: 'tide', access: 'Invite only',
    about: 'A weekend catch-up with room for the little wins.' },
  { id: 'break', title: 'Lunch Break', art: 'sunrise', access: 'Invite only',
    about: 'A midday pause to say hello and make time for each other.' },
];

export const aliases = ['Bluebird', 'Firefly', 'Pebble'] as const;
export type Alias = typeof aliases[number];
export type Identity = Alias | 'Acorn' | 'Sunbeam' | 'Red Kite' | 'Otter' | 'Bumblebee';

export const wins = [
  'I made time for myself today.',
  'I kept a small promise to myself.',
  'I gave something new a try.',
] as const;

export const notes = [
  'I’m here. Who else is checking in?',
  'One small step at a time today.',
  'I could use a little encouragement.',
  'Just popping in to cheer you on!',
] as const;

export const replies = [
  'I’m here with you.',
  'Cheering you on!',
  'I’m glad you stopped by.',
] as const;

export const reasons = ['Unkind or pushy', 'Private information', 'Unsafe advice', 'Something else'] as const;

type SamplePost = { author: Identity; text: string; hearts: number };
type MyPost = { author: 'me' } & (
  | { kind: 'check-in'; text: typeof notes[number] }
  | { kind: 'win'; text: typeof wins[number] }
);
type NoteState = {
  id: number;
  cheered?: boolean;
  reply?: typeof replies[number];
  flagged?: typeof reasons[number];
};
export type PeerPost = SamplePost & NoteState;
export type Post = PeerPost | (MyPost & NoteState);

export type Room = {
  group: Listing;
  alias: Alias;
  listed: boolean;
  muted: boolean;
  roster: Identity[];
  blocked: Identity[];
  posts: Post[];
};

export function availableGroups(rooms: Room[]) {
  const available = (group: Listing) => !rooms.some(room => room.group.id === group.id);
  return { open: discover.filter(available), templates: templates.filter(available), invite: available(invitation) };
}

const conversations: Record<Landscape, SamplePost[]> = {
  sunrise: [
    { author: 'Acorn', text: 'Coffee’s on. Saving a spot for anyone starting a little late today.', hearts: 2 },
    { author: 'Sunbeam', text: 'First morning back in a while. A hello would be lovely.', hearts: 1 },
    { author: 'Red Kite', text: 'I’m here for the quiet starts, too.', hearts: 3 },
    { author: 'Otter', text: 'Setting tomorrow’s alarm a little later. See you when I see you!', hearts: 1 },
  ],
  summit: [
    { author: 'Otter', text: 'I nearly talked myself out of starting again. Glad I came back.', hearts: 2 },
    { author: 'Red Kite', text: 'Saving a cheer for whoever needs one today.', hearts: 1 },
  ],
  tide: [
    { author: 'Sunbeam', text: 'Taking things slowly today. Anyone else?', hearts: 2 },
    { author: 'Red Kite', text: 'A quiet day here. Happy to have company.', hearts: 1 },
    { author: 'Otter', text: 'Leaving a hello here for the next person to drop in.', hearts: 1 },
  ],
  moon: [
    { author: 'Red Kite', text: 'The house is finally quiet. Hello, night crew!', hearts: 1 },
    { author: 'Acorn', text: 'It’s nice to have this little moment at the end of the day.', hearts: 2 },
  ],
  forest: [],
};

export function join(group: Listing, alias: Alias, listed: boolean, create = false): Room {
  const conversation = create ? [] : conversations[group.art];
  const posts = conversation.map((post, index) => ({ ...post, id: conversation.length - index }));
  return {
    group, alias, listed, muted: false, posts, blocked: [],
    roster: posts.map(post => post.author),
  };
}

export const sampleGuest: SamplePost = {
  author: 'Bumblebee', text: 'Thanks for the invite! Happy to be here.', hearts: 0,
};

export function addPost(room: Room, message: MyPost | SamplePost): Room {
  const id = (room.posts[0]?.id ?? 0) + 1;
  return { ...room, posts: [{ ...message, id }, ...room.posts] };
}

export function visiblePosts(room: Room) {
  return room.posts.filter(post => !post.flagged && (post.author === 'me' || !room.blocked.includes(post.author)));
}

export function listedAliases(room: Room) {
  const shown = room.roster.filter(name => !room.blocked.includes(name));
  return room.listed ? [room.alias, ...shown] : shown;
}

export const goal = 5;
export function visibleCheckIns(room: Room) {
  return visiblePosts(room).filter(post => post.author !== 'me' || post.kind === 'check-in');
}

export function checkIns(room: Room) {
  return visibleCheckIns(room).length;
}

export function summary(room: Room) {
  const latest = visiblePosts(room)[0];
  if (latest?.author === 'me' && latest.kind === 'win') return 'Your win is in Activity';
  const count = checkIns(room);
  if (count >= goal) return 'Group check-in goal reached';
  return count ? `${count} of ${goal} group check-ins` : 'Say hello to your group';
}
