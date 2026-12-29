// The words, app screens, examples and order for each answer. Shared by the build and the browser.
// Every session, number and exchange is an example. None of it is personal advice.

export const SECTIONS = ['day', 'app', 'coach', 'week', 'record', 'care', 'end'];

export const ANSWERS = [
  {id: 'move', label: 'Move more easily', short: 'Move more easily', hint: 'Stairs, reaching, getting up from the floor'},
  {id: 'strong', label: 'Get stronger', short: 'Get stronger', hint: 'Lift more, and see it build'},
  {id: 'back', label: 'Get back to it after a long break', short: 'Back after a break', hint: 'A first few weeks that go gently'},
  {id: 'joint', label: 'Look after a knee, hip or back', short: 'A knee, hip or back', hint: 'Training that leaves room for a sore spot'},
  {id: 'years', label: 'Stay strong for the years ahead', short: 'The years ahead', hint: 'Balance, carrying, living as you like'},
  {id: 'looking', label: 'Just looking around', short: 'Just looking', hint: 'The usual page, as it is'}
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
  joint: 'Next comes how the coach asks about a sore spot, what it will not guess at, and a session with room for it.',
  years: 'Next come step-ups, carrying and standing up from a chair, and a week you can keep for a long time.',
  looking: 'This is the whole page as it was written, in its usual order.'
};

export const CONTENT = {
  day: {
    normal: {
      title: 'Less time today is still a good day.',
      text: 'Tell form how long you have. It keeps the parts that matter most, shows you what it left out, and says why.',
      name: 'Full-body strength', with: 'Dumbbells',
      moves: [['Warm-up', 'Easy walk, then practice the hinge', [3, 5, 6]], ['Goblet squat', 'Three sets of 8', [5, 8, 8]], ['One-arm row', 'Three sets of 10', [5, 7, 7]], ['Floor press', 'Three sets of 8', [4, 6, 6]], ['Suitcase carry', 'Three lengths of the room', [0, 5, 6]], ['Split squat', 'Two sets of 8 on each side', [0, 0, 7]], ['Cool-down', 'Slow breathing, light stretch', [3, 4, 5]]],
      why: {20: 'The squat, row and press stay, with one set fewer of each. The carry moves to Friday, because it is the easiest part to move.', 45: 'The extra time goes to one more leg exercise and a longer finish, not to more of the same lifts.'}
    },
    move: {
      title: 'Twenty slow minutes can loosen a stiff day.',
      text: 'When time is short, form keeps the hips, back and shoulders, and drops the extras. Nothing gets rushed to fit.',
      name: 'Hips, back and shoulders', with: 'A chair and a band',
      moves: [['Slow warm-up', 'Walking, then easy arm circles', [3, 5, 6]], ['Squat to a chair', 'Two sets of 8, three counts down', [4, 7, 8]], ['Hip hinge with a band', 'Two sets of 10', [4, 6, 7]], ['Wall reach', 'Two sets of 8, as high as is comfortable', [4, 6, 7]], ['Step-up', 'Two sets of 6 on each side', [0, 6, 7]], ['Gentle floor turn', 'Five slow turns on each side', [0, 0, 4]], ['Quiet finish', 'Long breaths, light stretch', [5, 5, 6]]],
      why: {20: 'The squat, hinge and reach cover your hips, back and shoulders, so they stay. The step-up moves to your next session.', 45: 'The extra time goes to a slow turn on the floor and a little longer on each movement.'}
    },
    strong: {
      title: 'A short session can keep the heavy lifts.',
      text: 'With twenty minutes, form keeps your main lifts at the same weight and cuts the sets around them.',
      name: 'Lower body, heavier', with: 'Barbell',
      moves: [['Warm-up sets', 'Three lighter sets, building up', [4, 7, 8]], ['Back squat', 'Four sets of 5', [7, 11, 12]], ['Romanian deadlift', 'Three sets of 8', [6, 8, 9]], ['Split squat', 'Two sets of 8 on each side', [0, 5, 8]], ['Calf raise', 'Two sets of 12', [0, 0, 4]], ['Cool-down', 'Easy walk, light stretch', [3, 4, 4]]],
      why: {20: 'The squat and deadlift stay at the same weight, with fewer sets. The split squat moves to Thursday.', 45: 'The extra time goes to calf raises and longer rests between the heavy sets.'}
    },
    back: {
      title: 'The first session back should feel almost too easy.',
      text: 'After a long break, form starts below what you remember. You can shorten it further, and that still counts.',
      name: 'First session back', with: 'Light dumbbells',
      moves: [['Easy walk', 'Until you feel warm', [4, 6, 7]], ['Squat to a chair', 'Two sets of 6', [5, 7, 8]], ['One-arm row, light', 'Two sets of 8', [4, 7, 8]], ['Counter push-up', 'Two sets of 6, hands on a counter', [4, 6, 7]], ['Light carry', 'Two lengths of the room', [0, 5, 7]], ['Calf raise', 'One set of 10, holding on', [0, 0, 3]], ['Slow finish', 'Sit, breathe, notice how you feel', [3, 4, 5]]],
      why: {20: 'You still practice sitting down, pulling and pushing. The carry can wait until next week.', 45: 'The extra time goes to a longer warm-up and rest. The weights stay light.'}
    },
    joint: {
      title: 'A shorter day keeps the long warm-up.',
      text: 'When something is sore, the warm-up is the last thing to cut. form shortens the rest and leaves out what you asked it to avoid.',
      name: 'Strength, with room for a sore spot', with: 'A chair, a band, one dumbbell',
      moves: [['Long warm-up', 'Walk, then small, slow bends', [5, 8, 9]], ['Squat to a high chair', 'Two sets of 6, only as low as is comfortable', [5, 7, 8]], ['Supported row', 'Two sets of 8, one hand on a bench', [5, 7, 8]], ['Hip bridge', 'Two sets of 8', [0, 7, 8]], ['Calf raise, holding on', 'Two sets of 10', [0, 0, 5]], ['Slow finish', 'Easy walk, then sit and breathe', [5, 6, 7]]],
      why: {20: 'The warm-up keeps most of its time. The hip bridge moves to your next session, and nothing on your leave-out list comes in.', 45: 'The extra time goes to calf raises with a hand on something steady, and more rest.'}
    },
    years: {
      title: 'Keep the part that gets you up the stairs.',
      text: 'When the day is short, form keeps the movements your days lean on: stepping up, standing up, and carrying.',
      name: 'Stairs, chairs and carrying', with: 'A step and two dumbbells',
      moves: [['Warm-up', 'Easy walk, ankles and hips', [3, 5, 6]], ['Step-up', 'Three sets of 6 on each side', [5, 8, 9]], ['Stand up from a chair', 'Three sets of 8, holding a weight', [5, 7, 8]], ['Suitcase carry', 'Three lengths, one side at a time', [4, 6, 7]], ['One-arm row', 'Two sets of 10', [0, 5, 6]], ['One-leg stand', 'Near a wall, twice on each side', [0, 0, 4]], ['Cool-down', 'Slow breathing, light stretch', [3, 4, 5]]],
      why: {20: 'Stepping, standing and carrying stay. The row moves to Friday.', 45: 'The extra time goes to standing on one leg near a wall, and a little more of each movement.'}
    }
  },

  app: {
    normal: {
      title: 'One clear thing at a time.',
      text: 'In a session you see the movement, the weight and one thing to pay attention to. When a set is done, record it. If you tapped too soon, undo it.',
      session: 'Full-body strength', step: '2 of 6', move: 'Goblet squat', figure: 'squat', load: 25, unit: 'lb', inc: 5, reps: 8, sets: 3,
      cue: 'Hold the weight close to your chest. Sit down between your heels.',
      why: 'Squatting trains the muscles you use to sit, stand and climb. It is first because it takes the most effort.'
    },
    move: {
      title: 'Slow enough to notice.',
      text: 'form tells you how slowly to go and how far is far enough. A smaller movement that feels steady counts just the same.',
      session: 'Hips, back and shoulders', step: '2 of 6', move: 'Squat to a chair', figure: 'squat', load: 0, unit: 'lb', inc: 5, reps: 8, sets: 2,
      cue: 'Take three counts down. Touch the chair lightly, then stand.',
      why: 'Going slowly lets you find the range you can control today. The chair gives you a place to stop.'
    },
    strong: {
      title: 'The weight, the set, and nothing in the way.',
      text: 'Your last weight is already filled in. Change it with one tap, record the set, and rest until you are ready for the next.',
      session: 'Lower body, heavier', step: '3 of 5', move: 'Romanian deadlift', figure: 'hinge', load: 95, unit: 'lb', inc: 5, reps: 8, sets: 3,
      cue: 'Push your hips back and keep the bar close to your legs.',
      why: 'This lift trains the back of your legs and your hips. It follows the squat so you do the heaviest lift while you are fresh.'
    },
    back: {
      title: 'Start lighter than you remember.',
      text: 'form suggests a first weight that leaves plenty in hand. Record what you really did, even if it was one set.',
      session: 'First session back', step: '3 of 6', move: 'One-arm row, light', figure: 'row', load: 10, unit: 'lb', inc: 5, reps: 8, sets: 2,
      cue: 'Rest your free hand on a bench. Pull your elbow toward your hip.',
      why: 'Rows use your upper back, which does a lot when you lift and carry. Starting light gives your body time to get used to training again.'
    },
    joint: {
      title: 'You decide how far to go.',
      text: 'Each movement has a smaller version. If something does not feel right, say so on the same screen, and form stops to ask before it goes on.',
      session: 'Room for a sore spot', step: '2 of 5', move: 'Squat to a high chair', figure: 'squat', load: 0, unit: 'lb', inc: 5, reps: 6, sets: 2,
      cue: 'Go only as low as is comfortable. A higher seat makes it easier.',
      why: 'A higher seat means less bend, so you can train your legs in a range that suits you today.'
    },
    years: {
      title: 'Practice for ordinary days.',
      text: 'form names what a movement is for, in words from daily life. You always know why it is in your plan.',
      session: 'Stairs, chairs and carrying', step: '2 of 6', move: 'Step-up', figure: 'step', load: 10, unit: 'lb', inc: 5, reps: 6, sets: 3,
      cue: 'Put your whole foot on the step. Stand tall before you come down.',
      why: 'Stepping up trains one leg at a time, the way stairs do, and asks for balance as well as strength.'
    }
  },

  coach: {
    normal: {
      title: 'Say what changed. See what it would do.',
      text: 'You can speak or type to the coach. It shows you a change before it makes one, and nothing in your plan moves until you say yes.',
      talk: [
        {say: 'I only have 20 minutes today', reply: 'Then I would keep the squat, the row and the press, with one set fewer of each.', change: ['Today: 35 minutes', 'Today: 20 minutes. The carry moves to Friday.']},
        {say: 'I have no weights with me', reply: 'We can keep the same movements and use your body weight.', change: ['Goblet squat, one-arm row, floor press', 'Squat to a chair, towel row, counter push-up']},
        {say: 'Why am I doing rows?', reply: 'They train your upper back, which you use whenever you lift, pull or carry something. They also balance the pressing in your plan.'}
      ]
    },
    move: {
      title: 'Tell it where you feel stiff.',
      text: 'Say it the way you would say it to a person. The coach answers with a small change and lets you look before you agree.',
      talk: [
        {say: 'My hips feel stiff this morning', reply: 'Is this a stiffness you know, or something new?', ask: [{say: 'The usual morning stiffness', reply: 'Then I would add a few slow minutes for your hips before the squat.', change: ['Warm-up: 5 minutes', 'Warm-up: 8 minutes, with hip circles']}, {say: 'This is new', reply: 'Then let us leave training for today. I cannot tell what is causing it. If it stays or gets worse, please talk to a clinician.'}]},
        {say: 'Getting down to the floor is hard', reply: 'Then I would keep you standing or on a chair for now. We can come back to the floor when you want to.', change: ['Gentle floor turn', 'Standing turn, one hand on a wall']},
        {say: 'How slow is slow?', reply: 'About three counts down and two counts up. If you can talk while you do it, the pace is about right.'}
      ]
    },
    strong: {
      title: 'Ask about the next weight.',
      text: 'The coach reads what you recorded, suggests a step, and tells you what it based that on. You can take it, change it or leave it.',
      talk: [
        {say: 'Can I add weight to my squat?', reply: 'You finished all four sets of 5 last time and called it manageable. A small step looks reasonable.', change: ['Back squat: 95 lb', 'Back squat: 100 lb']},
        {say: 'Last session was too hard', reply: 'Thank you for telling me. I would hold the weight and take off one set this time.', change: ['Four sets of 5 at 95 lb', 'Three sets of 5 at 95 lb']},
        {say: 'How long should I rest?', reply: 'For the heavy lifts, two to three minutes is usual. Start the next set when your breathing has settled.'}
      ]
    },
    back: {
      title: 'Tell it about the break.',
      text: 'It does not matter how long it has been. The coach asks what you did before and what feels right now, then starts small.',
      talk: [
        {say: 'It has been a few years', reply: 'Then I would plan two short sessions a week for the first month, and look at it together after that.', change: ['Three sessions a week', 'Two sessions a week, 20 minutes each']},
        {say: 'I missed last week', reply: 'That is fine. There is nothing to make up. I would repeat the last session and go on from there.', change: ['Session 5', 'Session 4 again, at the same weights']},
        {say: 'I am sore from yesterday', reply: 'Is it a general soreness from training, or a pain in one place that is new or getting worse?', ask: [{say: 'General soreness', reply: 'That often follows new exercise. I would move today to tomorrow.', change: ['Session today', 'Session tomorrow, a little lighter']}, {say: 'A new pain in one place', reply: 'Then please stop training for now. I cannot assess pain. A clinician can.'}]}
      ]
    },
    joint: {
      title: 'It asks before it guesses.',
      text: 'When you mention pain, the coach asks one plain question first. It never names a condition. If your answer is something to have looked at, it stops and says so.',
      talk: [
        {say: 'My knee is sore today', reply: 'Is it a soreness you know that has not changed, or is it new or getting worse?', ask: [{say: 'The soreness I know', reply: 'Then I would use the higher chair and leave out the step-ups today.', change: ['Squat to a chair, step-up', 'Squat to a high chair, hip bridge']}, {say: 'New or getting worse', reply: 'Then we stop here for today. I cannot assess it. Please speak to a clinician before your next session.'}]},
        {say: 'Leave out lunges from now on', reply: 'I will keep them off your plan until you tell me otherwise. A hip bridge can take their place.', change: ['Split squat', 'Hip bridge. Split squats and lunges are on your leave-out list.']},
        {say: 'My physical therapist gave me limits', reply: 'Their advice comes first. Add the limits to your profile, and I will plan inside them. Every plan shows them at the top.'}
      ]
    },
    years: {
      title: 'Talk about what you want to keep doing.',
      text: 'Tell the coach what matters in your days. It uses that to choose movements and to explain them.',
      talk: [
        {say: 'I want to keep taking the stairs', reply: 'Then step-ups should have a steady place in your week.', change: ['Step-ups once a week', 'Step-ups twice a week, with a rail or wall nearby']},
        {say: 'I am away for two weeks', reply: 'Then I would leave you two short sessions that need no equipment. Your plan will wait for you.', change: ['Three sessions a week', 'Two 20-minute sessions, body weight only']},
        {say: 'Can we do more for balance?', reply: 'Yes. I would add a one-leg stand near a wall at the end of two sessions.', change: ['Cool-down', 'One-leg stand near a wall, then cool-down']}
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
      title: 'A little, often.',
      text: 'Four shorter days spread the movement through your week. Two or three work as well, if that suits you better.',
      count: 4, sessions: ['Hips and back', 'Shoulders', 'Hips and legs', 'Slow, whole body']
    },
    strong: {
      title: 'Hard days need quiet ones.',
      text: 'form leaves a day or more between heavy sessions for the same muscles. Move one, and you can see the space around it.',
      count: 3, sessions: ['Lower body, heavier', 'Upper body, heavier', 'Full body', 'Technique, light']
    },
    back: {
      title: 'Two days a week is a real start.',
      text: 'For the first month, form plans less than you could do. Add a day when two of them feel like a habit, not before.',
      count: 2, sessions: ['First session', 'Second session', 'Extra, if you want it', 'Easy walk']
    },
    joint: {
      title: 'A day between, so you can tell.',
      text: 'A free day after each session gives you time to notice how the sore spot feels. Move a session whenever you want longer.',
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
      title: 'Only what you really did.',
      text: 'A set enters your record when you confirm it. You can look back at the weights, or at how the sessions felt.',
      views: [
        {tab: 'Goblet squat', unit: 'lb', points: [15, 20, 20, 25, 25], note: 'The top weight you recorded in each of the last five sessions.'},
        {tab: 'Sessions', unit: 'a week', points: [2, 3, 2, 3, 3], note: 'Sessions you finished in each of the last five weeks. Missed days are not marked.'}
      ]
    },
    move: {
      title: 'Notice when it gets easier.',
      text: 'After a session, form asks how it felt. Over a few weeks you can see the same movements go from hard to manageable to easy.',
      views: [
        {tab: 'How it felt', words: ['Hard', 'Hard', 'Manageable', 'Manageable', 'Easy'], points: [3, 3, 2, 2, 1], note: 'Squat to a chair, over five sessions. The same movement, in your own words.'},
        {tab: 'Minutes', unit: 'min', points: [40, 60, 60, 80, 80], note: 'Minutes of training you recorded in each of the last five weeks.'}
      ]
    },
    strong: {
      title: 'See the weight go up, honestly.',
      text: 'Every confirmed set is there, on the good days and the flat ones. That record is what the coach reads before it suggests the next step.',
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
        {tab: 'One-arm row', unit: 'lb', points: [5, 5, 10, 10, 10], note: 'The top weight you recorded in each of the last five sessions.'}
      ]
    },
    joint: {
      title: 'A record you can take with you.',
      text: 'What you trained and how it felt sit side by side. If you see a clinician, you can show them what you have been doing.',
      views: [
        {tab: 'How it felt', words: ['Hard', 'Manageable', 'Hard', 'Manageable', 'Manageable'], points: [3, 2, 3, 2, 2], note: 'Squat to a high chair, over five sessions, in your own words.'},
        {tab: 'Sessions', unit: 'a week', points: [2, 2, 1, 2, 2], note: 'Sessions you finished in each of the last five weeks. The quiet week was your choice.'}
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
        ['Am I too late to start?', 'form starts from what you can do now, whatever that is. If you have a health condition or have not been active, ask your clinician before you begin.'],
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
    back: {title: 'Start small. It counts.', text: 'Two short sessions a week is enough to begin again. form is still being made, and you can try the app screen on this page now.'},
    joint: {title: 'Start inside your own limits.', text: 'You set them, form keeps them in view, and your clinician’s advice comes first. form is still being made, and you can try the app screen on this page now.'},
    years: {title: 'Start now, and keep it going.', text: 'Three steady days are worth more than one hard month. form is still being made, and you can try the app screen on this page now.'}
  }
};
for (const topic of Object.values(CONTENT)) topic.looking = topic.normal;

export const OPENINGS = {
  takeover: {title: 'Strength that fits the life you have.', text: 'form plans strength and movement around your time, your body and the day you are having. You see every change before it happens, and you can undo it.'},
  section: {title: 'Be strong for the things you do.', text: 'form is a strength and movement app for people who have other things to do as well. It plans with you, explains itself, and changes when your day does.'},
  coach: {title: 'A strength plan you can talk to.', text: 'Tell form what changed, in your own words. It shows you what it would do, says why, and waits for your yes.'}
};
