// The words, app screens, examples and order for each answer. Shared by the build and the browser.
// Every session, number and exchange is an example. None of it is personal advice.

export const SECTIONS = ['day', 'app', 'coach', 'week', 'record', 'care', 'end'];
/** The parts of each page, in the usual order. One page asks right after its opening, and one already opens with a talk. */
export const PAGES = {
  takeover: SECTIONS,
  section: ['app', 'day', 'week', 'record', 'care', 'end'],
  coach: ['app', 'coach', 'week', 'record', 'care', 'end']
};

export const ANSWERS = [
  {id: 'move', label: 'Move more easily', short: 'Move more easily', about: 'moving more easily', pill: 'moving easily', hint: 'Stairs, reaching, getting up from the floor'},
  {id: 'strong', label: 'Get stronger', short: 'Get stronger', about: 'getting stronger', pill: 'getting stronger', hint: 'Heavier lifts, at your own pace'},
  {id: 'back', label: 'Get back to it after a long break', short: 'Back after a break', about: 'getting back to it after a long break', pill: 'starting again', hint: 'A first few weeks that go gently'},
  {id: 'joint', label: 'Look after a knee, hip or back', short: 'A knee, hip or back', about: 'looking after a knee, hip or back', pill: 'a knee, hip or back', hint: 'Training that leaves room for a sore spot'},
  {id: 'years', label: 'Stay strong for the years ahead', short: 'The years ahead', about: 'staying strong for the years ahead', pill: 'the years ahead', hint: 'Balance, carrying, living as you like'},
  {id: 'looking', label: 'Just looking around', short: 'Just looking', about: '', pill: '', hint: 'The usual page, as it is'}
];
export const answerIds = ANSWERS.map(answer => answer.id);
export const answerOf = id => ANSWERS.find(answer => answer.id === id) ?? null;

// The last section always stays last. "Just looking" is the usual page in the usual order.
const usual = ['day', 'app', 'coach', 'week', 'record', 'care', 'end'];
export const ORDERS = {
  normal: usual,
  looking: usual,
  move: ['app', 'day', 'week', 'coach', 'record', 'care', 'end'],
  strong: ['app', 'record', 'week', 'day', 'coach', 'care', 'end'],
  back: ['week', 'app', 'day', 'coach', 'care', 'record', 'end'],
  joint: ['coach', 'care', 'app', 'day', 'week', 'record', 'end'],
  years: ['app', 'week', 'record', 'coach', 'day', 'care', 'end']
};

/** What the visitor is told to expect, in the order it now comes. */
export const PROMISE = {
  move: 'Next come slower movements through your hips, back and shoulders, and a week that spreads them out.',
  strong: 'Next come heavier lifts, a record of what you lifted, and a week that leaves days to recover.',
  back: 'Next comes a smaller first month, then a first session that stops while you still feel fresh.',
  joint: 'Next comes how the coach asks about a sore spot, what it will and will not do, and a session with room for it.',
  years: 'Next come step-ups, carrying and standing up from a chair, and a week you can keep for a long time.',
  looking: 'This is the whole page as it was written, in its usual order.'
};

/** On the app screen, after the coach stopped the session in the conversation. */
export const STOPPED = 'After what you told the coach, the session stops here. form cannot assess what you notice. A clinician can.';

/** What each part is called when it is named from somewhere else. */
export const PARTS = {day: 'Your day', app: 'The app', coach: 'The coach', week: 'Your week', record: 'Your record', care: 'Questions', end: 'The end'};

/** One quiet line from the coach beside each part, on the page where the coach keeps you company. */
export const NOTES = {
  top: 'I am the coach in form. If you want something, ask me here.',
  day: 'Try 20 minutes. I keep the parts that matter most, and I tell you why.',
  app: 'If you tapped too soon, undo it. I only keep what you confirm.',
  coach: 'This is how I answer. I show you the change first, and you decide.',
  week: 'Move a day if you like. I leave the others where they are.',
  record: 'I read this before I suggest a next step.',
  care: 'If something hurts, I ask before I change anything. I cannot assess it, and I say so.',
  end: 'If you want to try something, the app screen is a good place to begin.'
};

export const CONTENT = {
  day: {
    normal: {
      title: 'Short on time? Keep the part that matters.',
      text: 'Tell form how long you have. It keeps the parts that matter most, shows you what it left out, and says why.',
      name: 'Full-body strength', with: 'Dumbbells',
      moves: [['Warm-up', 'Easy walk, then practice the hinge', [3, 5, 6]], ['Romanian deadlift', 'Three sets of 8', [5, 8, 8]], ['One-arm row', 'Three sets of 10', [5, 7, 7]], ['Floor press', 'Three sets of 8', [4, 6, 6]], ['Suitcase carry', 'Three lengths of the room', [0, 5, 6]], ['Split squat', 'Two sets of 8 on each side', [0, 0, 7]], ['Cool-down', 'Slow breathing, light stretch', [3, 4, 5]]],
      later: {'Legs and carry': 'plus today’s carry'},
      why: {20: 'The deadlift, row and press stay, with one set fewer of each. The carry moves to a later session, because it is the easiest part to move.', 45: 'The extra time goes to one more leg exercise and a longer finish, not to more of the same lifts.'}
    },
    move: {
      title: 'Twenty minutes, without rushing.',
      text: 'When time is short, form keeps the hips, back and shoulders, and drops the extras. Nothing gets rushed to fit.',
      name: 'Hips, back and shoulders', with: 'A chair and a band',
      moves: [['Slow warm-up', 'Walking, then easy arm circles', [3, 5, 6]], ['Squat to a chair', 'Two sets of 8, three counts down', [4, 7, 8]], ['Hip hinge with a band', 'Two sets of 10', [4, 6, 7]], ['Wall reach', 'Two sets of 8, as high as is comfortable', [4, 6, 7]], ['Step-up', 'Two sets of 6 on each side', [0, 6, 7]], ['Gentle floor turn', 'Five slow turns on each side', [0, 0, 4]], ['Quiet finish', 'Long breaths, light stretch', [5, 5, 6]]],
      later: {Shoulders: 'plus the step-up'},
      why: {20: 'The squat, hinge and reach cover your hips, back and shoulders, so they stay. The step-up moves to your next session.', 45: 'The extra time goes to a slow turn on the floor and a little longer on each movement.'}
    },
    strong: {
      title: 'A short session can keep the heaviest lift.',
      text: 'With twenty minutes, form keeps the squat at the same weight, cuts one set, and gives the other heavy lift a day with more time.',
      name: 'Lower body, heavier', with: 'Barbell and dumbbells',
      moves: [['Warm-up sets', 'Three lighter sets, building up', [4, 7, 8]], ['Back squat', 'Four sets of 5', [8, 11, 12]], ['Romanian deadlift', 'Three sets of 8', [0, 8, 9]], ['Reverse lunge', 'Two sets of 8 on each side', [5, 5, 8]], ['Calf raise', 'Two sets of 12', [0, 0, 4]], ['Cool-down', 'Easy walk, light stretch', [3, 4, 4]]],
      later: {'Full body': 'plus the deadlift'},
      why: {20: 'The squat stays at the same weight, with one set fewer, and the lunge stays as it is. The deadlift moves to a later session.', 45: 'The extra time goes to calf raises and longer rests between the heavy sets.'}
    },
    back: {
      title: 'The first session back should feel almost too easy.',
      text: 'After a long break, form starts below what you remember. You can shorten it further on any day.',
      name: 'First session back', with: 'Light dumbbells',
      moves: [['Easy walk', 'Until you feel warm', [4, 6, 7]], ['Squat to a chair', 'Two sets of 6', [5, 7, 8]], ['Bent-over row, light', 'Two sets of 8', [4, 7, 8]], ['Counter push-up', 'Two sets of 6, hands on a counter', [4, 6, 7]], ['Light carry', 'Two lengths of the room', [0, 5, 7]], ['Calf raise', 'One set of 10, holding on', [0, 0, 3]], ['Slow finish', 'Sit, breathe, notice how you feel', [3, 4, 5]]],
      why: {20: 'You still practice sitting down, pulling and pushing. The carry can wait until next week.', 45: 'The extra time goes to a longer warm-up and rest. The weights stay light.'}
    },
    joint: {
      title: 'A shorter day keeps the long warm-up.',
      text: 'When something is sore, the warm-up is the last thing to cut. form shortens the rest and leaves out what you asked it to avoid.',
      name: 'Strength, with room for a sore spot', with: 'A chair, a band, one dumbbell',
      moves: [['Long warm-up', 'Walk, then small, slow bends', [5, 8, 9]], ['Squat to a high chair', 'Two sets of 6, only as low as is comfortable', [5, 7, 8]], ['Supported row', 'Two sets of 8, one hand on a bench', [5, 7, 8]], ['Hip bridge', 'Two sets of 8', [0, 7, 8]], ['Calf raise, holding on', 'Two sets of 10', [0, 0, 5]], ['Slow finish', 'Easy walk, then sit and breathe', [5, 6, 7]]],
      later: {'Upper body': 'plus the hip bridge'},
      why: {20: 'The warm-up keeps most of its time. The hip bridge moves to your next session, and nothing on your leave-out list comes in.', 45: 'The extra time goes to calf raises with a hand on something steady, and more rest.'}
    },
    years: {
      title: 'Keep the part that gets you up the stairs.',
      text: 'When the day is short, form keeps the movements your days lean on: stepping up, standing up, and carrying.',
      name: 'Stairs, chairs and carrying', with: 'A step and two dumbbells',
      moves: [['Warm-up', 'Easy walk, ankles and hips', [3, 5, 6]], ['Step-up', 'Three sets of 6 on each side', [5, 8, 9]], ['Stand up from a chair', 'Three sets of 8, without using your hands', [5, 7, 8]], ['Suitcase carry', 'Three lengths, one side at a time', [4, 6, 7]], ['One-arm row', 'Two sets of 10', [0, 5, 6]], ['One-leg stand', 'Near a wall, twice on each side', [0, 0, 4]], ['Cool-down', 'Slow breathing, light stretch', [3, 4, 5]]],
      later: {'Carry and row': 'plus today’s row'},
      why: {20: 'Stepping, standing and carrying stay. The row moves to your next session.', 45: 'The extra time goes to standing on one leg near a wall, and a little more of each movement.'}
    }
  },

  app: {
    normal: {
      title: 'One clear thing at a time.',
      text: 'In a session you see the movement, the weight and one thing to pay attention to. When a set is done, record it. If you tapped too soon, undo it.',
      session: 'Full-body strength', step: '2 of 6', move: 'Romanian deadlift', figure: 'hinge', load: 25, unit: 'lb', inc: 5, reps: 8, sets: 3,
      cue: 'Push your hips back and keep the weights close to your legs.',
      why: 'This trains your hips and the back of your legs, which you use to lift, climb and stand tall. It is first because it takes the most effort.'
    },
    move: {
      title: 'Go slowly, and stop where it is comfortable.',
      text: 'form tells you how slowly to go and how far is far enough. A smaller movement that feels steady counts just the same.',
      session: 'Hips, back and shoulders', step: '2 of 6', move: 'Squat to a chair', figure: 'chair', load: 0, unit: 'lb', inc: 5, reps: 8, sets: 2,
      cue: 'Take three counts down. Touch the chair lightly, then stand.',
      why: 'Going slowly lets you find the range you can control today. The chair gives you a place to stop.'
    },
    strong: {
      title: 'The weight, the set, and nothing in the way.',
      text: 'Your last weight is already filled in. Change it with one tap, record the set, and rest until you are ready for the next.',
      session: 'Lower body, heavier', step: '4 of 5', move: 'Reverse lunge', figure: 'lunge', load: 35, unit: 'lb', inc: 5, reps: 8, sets: 2,
      cue: 'Step back softly, lower until you feel steady, then push the floor away.',
      why: 'The lunge trains one leg at a time. It comes after the heavy lifts, so you do those while you are fresh.'
    },
    back: {
      title: 'Start lighter than you remember.',
      text: 'form suggests a first weight that leaves plenty in hand. Record what you really did, even if it was one set.',
      session: 'First session back', step: '3 of 6', move: 'Bent-over row, light', figure: 'row', load: 10, unit: 'lb', inc: 5, reps: 8, sets: 2,
      cue: 'Lean forward from your hips with a long back. Pull your elbows toward your hips.',
      why: 'Rows use your upper back, which does a lot when you lift and carry. Starting light gives your body time to get used to training again.'
    },
    joint: {
      title: 'You decide how far to go.',
      text: 'Each movement has a smaller version. If something does not feel right, say so on this screen. form asks one question before it goes on.',
      session: 'Room for a sore spot', step: '2 of 5', move: 'Squat to a high chair', figure: 'chair', load: 0, unit: 'lb', inc: 5, reps: 6, sets: 2,
      cue: 'Go only as low as is comfortable. A higher seat makes it easier.',
      check: {ask: 'What do you notice?', known: 'Use a higher seat, or stop after this set.', fresh: 'form cannot assess what you notice. Please speak to a clinician before your next session.'},
      why: 'A higher seat means less bend, so you can train your legs in a range that suits you today.'
    },
    years: {
      title: 'Practice for ordinary days.',
      text: 'form names what a movement is for, in words from daily life. You always know why it is in your plan.',
      session: 'Stairs, chairs and carrying', step: '3 of 6', move: 'Stand up from a chair', figure: 'rise', load: 0, unit: 'lb', inc: 5, reps: 8, sets: 3,
      cue: 'Lean forward a little, then stand tall. Lower slowly until you touch the seat.',
      why: 'You stand up from chairs, cars and sofas every day. Without using your hands, it asks more of your legs.'
    }
  },

  coach: {
    normal: {
      title: 'Say what changed. See what it would do.',
      text: 'You can speak or type to the coach. It shows you a change before it makes one, and nothing in your plan moves until you say yes.',
      talk: [
        {say: 'I have no weights with me', reply: 'Then we can train the same muscles with your body weight today.', change: ['Romanian deadlift, one-arm row, floor press', 'Squat to a chair, towel row, counter push-up'], also: 'app', effect: {
          swap: {'Romanian deadlift': ['Squat to a chair', 'Three sets of 8'], 'One-arm row': ['Towel row', 'Three sets of 10'], 'Floor press': ['Counter push-up', 'Three sets of 8, hands on a counter'], 'Suitcase carry': ['Shopping bag carry', 'Three lengths of the room']},
          day: {with: 'No weights', why: {20: 'The squat, row and push-up stay, with one set fewer of each. The carry moves to a later session, because it is the easiest part to move.', 45: 'The extra time goes to one more leg exercise and a longer finish, not to more of the same movements.'}},
          app: {move: 'Squat to a chair', figure: 'chair', load: 0, inc: 0, cue: 'Take three counts down. Touch the chair lightly, then stand.', why: 'It trains your hips and legs without any weights. It is first because it takes the most effort.'}
        }},
        {say: 'I am away on Friday', away: 4, reply: 'Then I would move that session to the next free day. The other days stay.', clear: 'Nothing is planned for Friday, so nothing has to move.', also: 'week'},
        {say: 'Why am I doing rows?', reply: 'They train your upper back, which you use whenever you lift, pull or carry something. They also balance the pressing in your plan.'}
      ]
    },
    move: {
      title: 'Tell it where you feel stiff.',
      text: 'Say it the way you would say it to a person. The coach answers with a small change and lets you look before you agree.',
      talk: [
        {say: 'My hips feel stiff this morning', reply: 'Is this a stiffness you know, or something new?', ask: [{say: 'The usual morning stiffness', reply: 'Then I would add a few slow minutes for your hips before the squat.', change: ['Warm-up as planned', 'Warm-up: 3 minutes longer, with hip circles. The finish is shorter.'], also: 'app', effect: {shift: {'Slow warm-up': 3, 'Quiet finish': -3}, note: {'Slow warm-up': 'with hip circles'}}}, {say: 'This is new', stops: true, reply: 'Then let us leave training for today. I cannot tell what is causing it. If it stays or gets worse, please talk to a clinician.'}]},
        {say: 'Getting down to the floor is hard', reply: 'Then I would keep you standing or on a chair for now. We can come back to the floor when you want to.', change: ['Gentle floor turn', 'Standing turn, one hand on a wall'], effect: {swap: {'Gentle floor turn': ['Standing turn', 'Five on each side, one hand on a wall']}}},
        {say: 'How slow is slow?', reply: 'About three counts down and two counts up. If you can talk while you do it, the pace is about right.'}
      ]
    },
    strong: {
      title: 'Ask about the next weight.',
      text: 'The coach reads what you recorded, suggests a step, and tells you what it based that on. You can take it, change it or leave it.',
      talk: [
        {say: 'Can I add weight to my squat?', reply: 'You finished all four sets of 5 last time and called it manageable. A small step looks reasonable.', change: ['Back squat: 95 lb', 'Back squat: 100 lb'], also: 'day', effect: {note: {'Back squat': 'at 100 lb'}}},
        {say: 'I slept badly', reply: 'Then I would take one set off the squat today.', change: ['Back squat: four sets of 5', 'Back squat: three sets of 5'], also: 'day', effect: {fewer: ['Back squat']}},
        {say: 'How long should I rest?', reply: 'For the heavy lifts, two to three minutes is usual. Start the next set when your breathing has settled.'}
      ]
    },
    back: {
      title: 'Tell it about the break.',
      text: 'It does not matter how long it has been. The coach asks what you did before and what feels right now, then starts small.',
      talk: [
        {say: 'It has been a few years', reply: 'Then I would do one set of each movement for the first two weeks, with longer rests, and look at it together after that.', change: ['Two sets of each movement', 'One set of each movement'], also: 'app', effect: {fewer: 'all'}},
        {say: 'I missed last week', reply: 'That is fine. There is nothing to make up. I would repeat the last session and go on from there.', change: ['Next: second session', 'Next: first session again, at the same weights'], also: 'week', effect: {week: {names: {'Second session': 'First session again'}}}},
        {say: 'I am sore from yesterday', reply: 'Is it a general soreness from training, or a pain in one place that is new or getting worse?', ask: [{say: 'General soreness', reply: 'That often follows new exercise. I would keep the next session, and make it a little lighter.', change: ['Bent-over row: 10 lb', 'Bent-over row: 5 lb'], also: 'app', effect: {lighter: true}}, {say: 'A new pain in one place', stops: true, reply: 'Then please stop training for now. I cannot assess pain. A clinician can.'}]}
      ]
    },
    joint: {
      title: 'It asks first, and never names a condition.',
      text: 'When you mention pain, the coach asks one plain question before it changes anything. If your answer is something to have looked at, it stops and says so.',
      talk: [
        {say: 'My knee is sore today', reply: 'Is it a soreness you know that has not changed, or is it new or getting worse?', ask: [{say: 'The soreness I know', reply: 'Then I would do one set of squats today instead of two, with more rest.', change: ['Squat to a high chair: two sets', 'Squat to a high chair: one set'], also: 'app', effect: {fewer: ['Squat to a high chair']}}, {say: 'New or getting worse', stops: true, reply: 'Then we stop here for today. I cannot assess it. Please speak to a clinician before your next session.'}]},
        {say: 'Leave out lunges from now on', reply: 'Then I would keep lunges and split squats off your plan until you tell me otherwise.', change: ['Leave-out list: empty', 'Leave-out list: lunges, split squats']},
        {say: 'My physical therapist gave me limits', reply: 'Their advice comes first. Add the limits to your profile, and I will plan inside them. Every plan shows them at the top.'}
      ]
    },
    years: {
      title: 'Talk about what you want to keep doing.',
      text: 'Tell the coach what matters in your days. It uses that to choose movements and to explain them.',
      talk: [
        {say: 'I want to keep taking the stairs', reply: 'Then step-ups should have a steady place in your week.', change: ['Step-ups once a week', 'Step-ups twice a week, with a rail or wall nearby'], also: 'week', effect: {week: {notes: {'Balance and legs': 'plus step-ups'}}}},
        {say: 'I am away for two weeks', reply: 'Then I would leave you two short sessions that need no equipment. Your plan will wait for you.', change: ['While you are away: three sessions a week', 'While you are away: two short sessions a week, body weight only']},
        {say: 'Can we do more for balance?', reply: 'Yes. I would add a one-leg stand near a wall at the end of two sessions.', change: ['Cool-down', 'One-leg stand near a wall, then cool-down'], also: 'app', effect: {swap: {'Cool-down': ['Balance and cool-down', 'One-leg stand near a wall, then slow breathing']}}}
      ]
    }
  },

  week: {
    normal: {
      title: 'A week with room in it.',
      text: 'Choose two, three or four days. If one of them falls through, move it. The rest of the week stays as it was.',
      count: 3, sessions: ['Full body', 'Upper body', 'Legs and carry', 'Easy movement']
    },
    move: {
      title: 'Four short days, or fewer.',
      text: 'Shorter days spread the movement through your week. Two or three work as well, if that suits you better.',
      count: 4, sessions: ['Hips and back', 'Shoulders', 'Hips and legs', 'Slow, whole body']
    },
    strong: {
      title: 'Leave a day between heavy sessions.',
      text: 'form spaces out heavy work for the same muscles. Move a session, and you can see the room around it.',
      count: 3, sessions: ['Lower body, heavier', 'Upper body, heavier', 'Full body'], four: ['Lower body, heavier', 'Technique, light', 'Upper body, heavier', 'Full body']
    },
    back: {
      title: 'Two days a week is a real start.',
      text: 'For the first month, form plans less than you could do. Add a day when two of them feel like a habit, not before.',
      count: 2, sessions: ['First session', 'Second session', 'Extra, if you want it', 'Easy walk']
    },
    joint: {
      title: 'A free day after each session.',
      text: 'It gives you time to notice how the sore spot feels. Move a session whenever you want longer.',
      count: 2, sessions: ['Legs, small range', 'Upper body', 'Hips and back', 'Easy movement']
    },
    years: {
      title: 'A week you could keep for years.',
      text: 'Three steady days, with some strength and some balance in each. When life gets in the way, move a day and carry on.',
      count: 3, sessions: ['Stairs and chairs', 'Carry and row', 'Balance and legs', 'Easy walk']
    }
  },

  record: {
    normal: {
      title: 'Your record holds the sets you confirm.',
      text: 'You can look back at the weights you used, or at how often you trained. Nothing is filled in for you.',
      views: [
        {tab: 'Deadlift', move: 'Romanian deadlift', unit: 'lb', points: [15, 20, 20, 25, 25], note: 'Romanian deadlift, the top weight in each of the last five sessions.'},
        {tab: 'Sessions', unit: 'a week', points: [2, 3, 2, 3, 3], note: 'Sessions you finished in each of the last five weeks. Missed days are not marked.'}
      ]
    },
    move: {
      title: 'See how it feels over time.',
      text: 'After a session, form asks how it felt. Over a few weeks you can see whether the same movements feel different.',
      views: [
        {tab: 'How it felt', words: ['Hard', 'Hard', 'Manageable', 'Manageable', 'Easy'], points: [3, 3, 2, 2, 1], note: 'Squat to a chair, over five sessions. The same movement, in your own words.'},
        {tab: 'Minutes', unit: 'min', points: [40, 60, 60, 80, 80], note: 'Minutes of training you recorded in each of the last five weeks.'}
      ]
    },
    strong: {
      title: 'Every set you confirmed, good days and flat ones.',
      text: 'Your record holds what you lifted, set by set. The coach reads it before it suggests the next step.',
      views: [
        {tab: 'Back squat', unit: 'lb', points: [75, 80, 85, 85, 95], note: 'The top weight you recorded in each of the last five sessions.'},
        {tab: 'Deadlift', unit: 'lb', points: [75, 80, 80, 90, 95], note: 'Romanian deadlift, the top weight in each of the last five sessions.'}
      ]
    },
    back: {
      title: 'Count what you did, not what you missed.',
      text: 'form shows the sessions you finished. It does not mark the empty days, and it never asks you to catch up.',
      views: [
        {tab: 'Sessions', unit: 'a week', points: [1, 2, 1, 2, 2], note: 'Sessions you finished in each of your first five weeks back.'},
        {tab: 'Bent-over row', move: 'Bent-over row, light', unit: 'lb', points: [5, 5, 10, 10, 10], note: 'The top weight you recorded in each of the last five sessions.'}
      ]
    },
    joint: {
      title: 'A record you can take with you.',
      text: 'What you trained and how it felt sit side by side. If you see a clinician, you can show them what you have been doing.',
      views: [
        {tab: 'How it felt', words: ['Hard', 'Manageable', 'Hard', 'Manageable', 'Manageable'], points: [3, 2, 3, 2, 2], note: 'Squat to a high chair, over five sessions, in your own words.'},
        {tab: 'Sessions', unit: 'a week', points: [2, 2, 1, 2, 2], note: 'Sessions you finished in each of the last five weeks.'}
      ]
    },
    years: {
      title: 'Small steps, seen over months.',
      text: 'One week tells you little. form keeps the months, so you can see what has stayed steady and what has grown.',
      views: [
        {tab: 'Suitcase carry', unit: 'lb', points: [15, 15, 20, 20, 25], note: 'The top weight you carried in each of the last five months.'},
        {tab: 'Sessions', unit: 'a month', points: [9, 11, 8, 12, 12], note: 'Sessions you finished in each of the last five months.'}
      ]
    }
  },

  care: {
    normal: {
      title: 'Straight answers.',
      asks: [
        ['Do I need equipment?', 'No. You tell form what you have: a barbell, machines, dumbbells, bands or only your body weight. You can change that for a single day.'],
        ['What if something hurts?', 'form asks about it before it changes anything. It cannot assess symptoms. If your answer is something to have looked at, it stops and tells you so.'],
        ['Can I change the plan myself?', 'Yes, down to the sets, the reps and the weight. The coach can suggest a change, and you can undo it.'],
        ['Can I get it today?', 'Not yet. form is still being made. This page shows how it is meant to work, with example numbers.']
      ]
    },
    move: {
      title: 'If you mostly want to move more easily.',
      asks: [
        ['Is this stretching or strength?', 'Both, in the same session. You move slowly through a comfortable range and add a little weight only when that range feels steady.'],
        ['I cannot get down on the floor. Does that matter?', 'No. Tell form which movements to leave out, and it plans with a chair, a wall or standing up.'],
        ['How will I know it is working?', 'form asks how each session felt and keeps your answers. It does not promise a result by a certain date.'],
        ['Can I get it today?', 'Not yet. form is still being made. This page shows how it is meant to work, with example numbers.']
      ]
    },
    strong: {
      title: 'If strength is the point.',
      asks: [
        ['Can I train with a barbell?', 'Yes. Choose a barbell, machines, dumbbells or a mix, and form plans with what you have.'],
        ['Who decides when the weight goes up?', 'You do. The coach suggests a step from the sets you recorded and how they felt. It shows you the reason, and it waits for your yes.'],
        ['What about a bad day?', 'Say so. form offers a lighter version, a steady one, or another day. Your record shows what you did, without a mark against you.'],
        ['Can I get it today?', 'Not yet. form is still being made. This page shows how it is meant to work, with example numbers.']
      ]
    },
    back: {
      title: 'If it has been a while.',
      asks: [
        ['Will it expect me to know the words?', 'No. Each movement comes with one plain instruction, and you can ask the coach what anything means.'],
        ['What if I miss a week?', 'You go on from where you were. There is no streak to lose and nothing to make up.'],
        ['I stopped because of an illness or an injury.', 'Then ask your clinician first, and follow what they tell you. form can keep their limits in view. It does not replace their advice.'],
        ['Can I get it today?', 'Not yet. form is still being made. This page shows how it is meant to work, with example numbers.']
      ]
    },
    joint: {
      title: 'What it will do, and what it will not.',
      asks: [
        ['Will form tell me what is wrong?', 'No. It is not a clinician and it does not name conditions. It asks what you notice and plans around what you tell it.'],
        ['When does it stop?', 'When you report something new, something getting worse, or a warning sign. It stops the session and tells you what kind of help to look for.'],
        ['Can I rule movements out?', 'Yes. Put them on your leave-out list, for today or for good. They stay out until you change it.'],
        ['Can I use it alongside physical therapy?', 'Your therapist’s advice comes first. You can add their limits, and form shows them with every plan.'],
        ['Can I get it today?', 'Not yet. form is still being made. This page shows how it is meant to work, with example numbers.']
      ]
    },
    years: {
      title: 'For the long run.',
      asks: [
        ['Is it too late to start?', 'form starts from what you can do now, whatever that is. If you have a health condition or have not been active, ask your clinician before you begin.'],
        ['Does it include balance?', 'Yes. Step-ups, carrying on one side and standing on one leg can all be part of a week, with something steady close by.'],
        ['What if my needs change?', 'You can change your goals, days and equipment at any time. Your record stays.'],
        ['Can I get it today?', 'Not yet. form is still being made. This page shows how it is meant to work, with example numbers.']
      ]
    }
  },

  end: {
    normal: {title: 'Start from where you are.', text: 'form is still being made. You can try the app screen on this page now, with example data and no account.'},
    move: {title: 'Start with one slow movement.', text: 'Stand up, sit down slowly, stand up again. That is the kind of thing form begins with. form is still being made, and you can try the app screen on this page now.'},
    strong: {title: 'Start with a weight you can manage.', text: 'form builds from the first set you record. form is still being made, and you can try the app screen on this page now.'},
    back: {title: 'Begin with two short sessions.', text: 'Add a third when you want one. form is still being made, and you can try the app screen on this page now.'},
    joint: {title: 'Start inside your own limits.', text: 'You set them, form keeps them in view, and your clinician’s advice comes first. form is still being made, and you can try the app screen on this page now.'},
    years: {title: 'Start with what you can keep doing.', text: 'Begin with two or three days, and change them when life does. form is still being made, and you can try the app screen on this page now.'}
  }
};
for (const topic of Object.values(CONTENT)) topic.looking = topic.normal;

/** The pictures of the movements, and what each one shows. */
export const FIGURES = {
  hinge: 'A person with two dumbbells pushes the hips back and leans forward with a long back.',
  chair: 'A person lowers slowly to a bench with the arms reaching forward.',
  rise: 'A person stands up from a bench without using the hands.',
  lunge: 'A person with two dumbbells steps back into a lunge.',
  row: 'A person leans forward and pulls two dumbbells toward the hips.'
};

export const OPENINGS = {
  takeover: {title: 'Strength that fits the life you have.', text: 'form is a strength and movement app, still in development. It plans around your time, your body and the day you are having, and shows you every change before it happens.'},
  section: {title: 'Be strong for the things you do.', text: 'form is a strength and movement app, still in development. It plans with you, explains itself, and changes when your day does.'},
  coach: {title: 'A strength plan you can talk to.', text: 'form is a strength and movement app, still in development. Tell it what changed, in your own words. It shows you what it would do, says why, and waits for your yes.'}
};

/** The exchange the coach's page opens with. It works like the ones further down. */
export const OPENING_TALK = {talk: [{say: 'I am tired today. Can we do less?', reply: 'Yes. I would keep the deadlift and the row, and finish there.', change: ['Today: 35 minutes', 'Today: 24 minutes. The press and the carry move to Friday.'], also: 'app', effect: {out: ['Floor press', 'Suitcase carry'], week: {notes: {'Legs and carry': 'plus press and carry'}}}}]};
