// Made-up groups. A person's week shows only if they chose to share it with that group.
export type Friend = { id: string; name: string; /** Null when they keep it to themselves. */ week: { done: number; of: number } | null; today?: 'done' | 'doing' | 'resting' };
export type Message = { id: string; from: string; text: string; /** A reply sits under the message it answers. */ to?: string; /** A shared workout, by session id. */ session?: string };
export type Group = { id: string; name: string; friends: Friend[]; messages: Message[] };
export const groups: Group[] = [{
  id: 'movers', name: 'Morning crew',
  friends: [{ id: 'jo', name: 'Jo', week: { done: 3, of: 3 }, today: 'done' }, { id: 'robin', name: 'Robin', week: { done: 1, of: 2 }, today: 'doing' }, { id: 'reed', name: 'Reed', week: { done: 2, of: 3 }, today: 'resting' }, { id: 'sam', name: 'Sam', week: null }],
  messages: [{ id: 'm1', from: 'Jo', text: 'Third one done. Split squats felt steady for once.' }, { id: 'm2', from: 'Robin', text: 'Nice! What did you change?', to: 'm1' }, { id: 'm3', from: 'Jo', text: 'Went 5 lb lighter and slowed down.', to: 'm1' }, { id: 'm4', from: 'Reed', text: 'Rest day here. Back at it Friday.' }],
}];
export type PeopleKept = { cheers: string[]; sent: Message[]; left: string[]; hushed: string[]; trainer: boolean };
export const peopleStart: PeopleKept = { cheers: [], sent: [], left: [], hushed: [], trainer: false };
export const groupName = (id: string) => groups.find((g) => g.id === id)?.name ?? 'Group';
