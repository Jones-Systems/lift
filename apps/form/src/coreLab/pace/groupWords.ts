/** Group wording for Pace: the same meaning, said plainly. */
const names: [string, string][] = [
  ['Night Owls', 'Evening Crew'], ['Red Kite', 'Lee'], ['Bumblebee', 'Chris'], ['Sunbeam', 'Dana'], ['Acorn', 'Robin'], ['Otter', 'Sam'],
  ['Bluebird', 'Jordan'], ['Firefly', 'Casey'], ['Pebble', 'Morgan'],
];
const lines: [string, string][] = [
  ['Local demo for adults only (18+)', 'A preview with sample people. For adults.'],
  ['Preview · Open · Adults only (18+)', 'Open to anyone · For adults'],
  ['Preview · Invite only · Adults only (18+)', 'By invitation · For adults'],
  ['Adults only (18+)', 'For adults only'],
  ['Trade hellos, cheer someone on or start your own group. It’s fine to just read along.', 'See who has checked in, say hello, or start a group of your own. It’s fine to just read.'],
  ['For starting small, starting over and cheering every return.', 'For starting small, or starting again after time away.'],
  ['An evening hello for people who find a moment after dark.', 'For people who train once the day is done.'],
  ['A place to cheer each other on, wherever the path goes.', 'Company for walks, and support on the days between.'],
  ['A weekend catch-up with room for the little wins.', 'A weekend catch-up, and a place to say what went well.'],
  ['Hello, night crew!', 'Hello, everyone.'],
  ['Saving a cheer for whoever needs one today.', 'If today is hard going, you’re in good company.'],
  ['Saving a spot for anyone starting a little late today.', 'Starting a little late today, if anyone else is.'],
  ['Just popping in to cheer you on!', 'Stopping by to say well done.'],
  ['Cheering you on!', 'Well done.'],
  ['We did it together!', 'Everyone has checked in'],
  ['Five hellos together', 'Checked in together'],
  ['Your hello helped the group reach five!', 'Your check-in brought the group to five.'],
  ['Your hello counts. Thanks for checking in!', 'Your check-in counts. Thank you.'],
  ['Your hello made five! The group reached its goal.', 'That makes five. The group reached its goal.'],
  ['Five hellos and counting. There’s always room for another.', 'The group reached five. There’s always room for another.'],
  ['Pick a win', 'What would you like to say?'],
  ['List my alias in Members', 'Show this name in Members'],
  ['Your posts and replies always show your alias, even to members who join later.', 'Your posts and replies always show it.'],
  ['You can join just to read along. Joining never shares a workout or posts a message.', 'It’s fine to just read. Joining never posts or shares anything.'],
  ['You’ll preview a short note before you share. Your workout stays private.', 'You’ll see the note before you share it. Your workout and your own name stay private.'],
  ['Local demo only.', 'Your own name stays private. This is a preview.'],
  ['Local demo for adults. You', 'A preview for adults. You'],
  ['· Local demo', '· Preview'],
  ['in this local demo', 'in this preview'],
  ['Your alias is', 'Your group name is'],
  ['Changing your alias', 'Changing this name'],
  ['Members who opted in', 'Members'],
  ['an alias', 'a name'],
  ['alias', 'name'],
];
const changes = [...lines, ...names];

export const groupWords = (text: string) => changes.reduce((said, [from, to]) => said.split(from).join(to), text).replace(/!/g, '.');
