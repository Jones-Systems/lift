import {escapeHtml as e} from '../shell.mjs';
import {buildSession} from '../../public/session-model.mjs';
import {figure} from '../../public/variant-guide-figures.mjs';
import {pen} from '../../public/variant-guide-pen.mjs';

const full = buildSession({minutes: 35}), short = buildSession({minutes: 20});
const part = {warmup: 'mint', cooldown: 'mint', squat: 'amber', pull: 'coral', push: 'sky', carry: 'lilac'};
const lifts = ['squat', 'pull', 'push'];
const ink = (path, box = '0 0 40 30') => `<svg viewBox="${box}" aria-hidden="true" focusable="false"><path pathLength="1" d="${path}"/></svg>`;
const tally = '<span class="g-tally">' + ['M7 4C6 12 8 18 6 27', 'M18 3C19 12 16 19 18 27', 'M30 4C28 13 30 20 29 27'].map(line => ink(line)).join('') + '</span>';

/** The session as a folded column: every row is as tall as its minutes. */
const column = session => `<ol class="g-fold">${session.blocks.map((block, index) => `<li class="g-part-${part[block.id]}${block.change === 'moved' ? ' is-moved' : ''}" style="--m:${block.minutes};--i:${index}"><span>${e(block.minutes ? block.name : block.role)}</span>${block.minutes ? `<b>${block.minutes}</b>` : '<em>Friday</em>'}${lifts.includes(block.id) && session === full ? figure(block.id) : ''}</li>`).join('')}</ol>`;
const screen = (kind, label, head, body) => `<figure class="g-screen g-screen-${kind}" data-arrive data-week-screen><figcaption>${e(label)}</figcaption><div class="g-screen-glass" aria-hidden="true"><div class="g-screen-head">${head}</div>${body}</div></figure>`;

const stops = [
  {day: 'Monday', title: 'Begin with what is true today.', text: 'Your time, your equipment and your goals are all good places to start. A plan that works leaves room for each.', note: 'the whole plan, 35 minutes',
    screen: screen('today', 'Sample screen: Monday, full-body strength, 35 minutes.', `<span>Today</span><p><b>${full.minutes}</b> min</p>`, column(full))},
  {day: 'Wednesday', title: 'Make the choices easy to follow.', text: 'The idea is a session that tells you its reasons, and lets you put it right when it has the wrong picture.', note: 'only 20 today? It folds.',
    screen: screen('plan', 'Sample screen: Wednesday, folded to 20 minutes. The three main lifts stay, with 2 sets each. The suitcase carry moves to Friday.', `<span>Plan</span><p><b>${short.minutes}</b> min</p>`, `${column(short)}<p class="g-screen-ink">2 sets each, not 3</p>`)},
  {day: 'Friday', title: 'Leave a note for next time.', text: 'What you did and how it felt can give your next session a better place to begin.', note: 'the carry from Wednesday is back',
    screen: screen('log', 'Sample screen: Friday, three sets logged for each lift and the carry, with a note that rows felt good.', '<span>Workout</span>', `<ul class="g-log">${full.blocks.filter(block => [...lifts, 'carry'].includes(block.id)).map((block, index) => `<li class="g-part-${part[block.id]}" style="--i:${index}"><span>${e(block.name)}</span>${tally}</li>`).join('')}</ul><p class="g-screen-ink g-screen-slip">Rows felt good!</p>`)},
  {day: 'Weekend', title: 'Look back at what you did.', text: 'Your history, plainly shown. It counts what happened and does not promise results.', note: 'one fold for each session',
    screen: screen('progress', 'Sample screen: sessions per week. Week 1, 2. Week 2, 3. Week 3, 2. This week, 3.', '<span>Progress</span>', `<ol class="g-stacks">${[['Week 1', 2], ['Week 2', 3], ['Week 3', 2], ['This week', 3]].map(([name, count], index) => `<li style="--n:${count};--i:${index}"><b>${count}</b><div>${'<i></i>'.repeat(count)}</div><span>${name}</span></li>`).join('')}</ol><p class="g-screen-ink">Sessions done</p>`)}
];

/** One example week, strung along a single pen line that is drawn as you scroll. */
export const week = () => `<section id="guide-practice" class="g-week" aria-labelledby="guide-practice-title">
  <div class="g-week-intro"><h2 id="guide-practice-title">The plan meets ${pen.underline('the person.')}</h2><p>Some days you have a full hour. Some days, a small window. Here is one made-up week, with sample screens to show how Form is meant to keep up.</p></div>
  <div class="g-week-walk" data-path><svg class="g-week-line" aria-hidden="true" focusable="false"><path/></svg>
    <ol class="g-week-days">${stops.map(stop => `<li><div class="g-week-words"><p class="g-week-day">${stop.day}</p><h3>${stop.title}</h3><p>${stop.text}</p><p class="g-hand">${stop.note}</p></div>${stop.screen}</li>`).join('')}</ol>
  </div>
</section>`;
