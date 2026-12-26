import {kit} from '../../variation-kit.mjs';
import {BASE, applyReply, quickReplies, views} from '../../../public/session-model.mjs';
import {THREAD, headline, pearl, pearls, row} from '../../../public/still-session.mjs';

const session = kit.session(BASE), parts = pearls(session), open = headline(session), first = parts.find(part => part.place === open);

/* Four ways to arrive. Each is a whole example of its own, so a choice never vanishes once it is made. */
const written = Object.fromEntries(quickReplies(BASE).map(reply => [reply.id, reply.label]));
const ways = [
  {id: 'whole', say: 'I am ready for all of it', get: '35 min, strength', state: BASE},
  {id: 'short', say: written.short, get: '20 min, strength'},
  {id: 'calm', say: written.calm, get: '20 min, mobility'},
  {id: 'home', say: written.home, get: '35 min, bodyweight'}
].map(way => ({state: way.state ?? applyReply(way.id, BASE).state, ...way}));
const way = ({id, say, get, state}) => `<button type="button" class="st-s-way" data-way="${id}" ${kit.preset(state)} aria-pressed="${state === BASE}"><i aria-hidden="true"></i><strong>${say}</strong> <span>${get}</span></button>`;

const thread = `<svg class="st-s-thread" viewBox="0 0 100 10" aria-hidden="true" focusable="false"><path d="${THREAD}" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg>`;

/* The app itself: today's session fills the screen. Form speaks in one line; earlier lines stay in the log, out of sight. */
const app = `<div class="k-phone"><div class="k-phone-screen">
            <div class="k-phone-top" aria-hidden="true"><span></span></div>
            <div class="st-s-app-head"><p><span data-view="day">${session.day}</span>, today</p><p class="k-total"><strong data-view="total">${session.minutes}</strong> min</p><p class="st-s-app-title" data-view="title">${session.title}</p><div class="k-bar" data-view="bar" aria-hidden="true">${views.bar(session)}</div></div>
            <div class="st-s-note"><ol data-transcript-log role="log" aria-live="polite" aria-label="Notes from Form"><li class="bubble bubble-coach"><span class="bubble-who">Form</span><p>Today is full-body strength, about 35 minutes with dumbbells.</p></li></ol><div data-view="replies" role="group" aria-label="About this change">${views.replies(quickReplies(BASE))}</div></div>
            <ol class="st-s-list" aria-label="Movements and sets">${parts.map((part, index) => row(part, index, open)).join('')}</ol>
          </div><p class="k-phone-note">A written example. No AI, microphone or account is connected, and nothing you tap is saved.</p></div>`;

/** Today's session: pick how you are, and the pearls, the app and the reasons change in place. Renders inside the session scope. */
export const conversation = () => `<section class="st-s" id="today" aria-labelledby="st-s-title">
      <div class="v-container st-s-scene">
        <div class="st-s-ask">
          <h2 id="st-s-title">How are you today? <em>Pick the one that sounds like you.</em></h2>
          <div class="st-s-ways" role="group" aria-labelledby="st-s-title">${ways.map(way).join('')}</div>
        </div>
        <div class="st-s-today">
          <div class="st-s-today-head">
            <p class="st-s-total"><span class="st-sr"><span data-view="total">${session.minutes}</span> minutes</span><span aria-hidden="true"><b data-s-count>${session.minutes}</b> min</span></p>
            <div class="st-s-today-name"><p><span data-view="day">${session.day}</span>, today</p><h3 data-view="title">${session.title}</h3></div>
            ${kit.minutes({legend: 'Or set the minutes'})}
          </div>
          <div class="st-s-stage" data-s-stage>
            ${thread}${thread}
            <ol class="st-s-pearls" aria-label="Today’s session, in order">${parts.map((part, index) => pearl(part, index, open)).join('')}</ol>
          </div>
          <p class="st-s-about" data-s-about data-part="${first.id}"><i aria-hidden="true"></i><strong>${first.name}</strong> <span>${first.about}</span></p>
        </div>
        <aside class="st-s-phone" aria-label="The same session in the app">${app}</aside>
        <div class="st-s-reasons">
          <div class="st-s-reasons-foot">${kit.status('Today’s example is 35 minutes of strength. Tap a pearl to see what is in it.')}${kit.undo({label: 'Undo'})}</div>
          ${kit.ledger({level: 3})}
          <p class="st-fine">A fictional example. Nothing is recorded. Not exercise instruction or a personal plan.</p>
          <a class="st-link" href="#demo">Log a set in the working example</a>
        </div>
      </div>
    </section>`;
