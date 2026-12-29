// What Coach takes a sentence to mean. Plain word matching: when two things fit, it asks, and when nothing fits, it says so.
import { OPTIONS, type GroupKey, type SettingKey, type Settings } from './data';
export type Meaning = { kind: 'set'; key: SettingKey; to: Settings[SettingKey] } | { kind: 'ask'; key: SettingKey } | { kind: 'groups' } | { kind: 'group'; group: GroupKey } | { kind: 'remove'; group: GroupKey } | { kind: 'copy' } | { kind: 'leave' } | { kind: 'out' } | { kind: 'unsure' } | { kind: 'unknown' };
const GROUP: readonly [RegExp, GroupKey][] = [[/photo|picture/, 'photos'], [/conversation|chat|talked|messages/, 'coach'], [/sleep|heart|steps|health/, 'health'], [/measure|waist|my weight|body/, 'body'], [/workout|training|history/, 'workouts']];
export function understand(said: string, now: Settings): Meaning {
  const t = said.toLowerCase().replace(/[’']/g, ''), has = (r: RegExp) => r.test(t), set = (key: SettingKey, to: Settings[SettingKey]): Meaning => ({ kind: 'set', key, to });
  const group = GROUP.find(([r]) => r.test(t))?.[1], away = has(/delete|remove|erase|forget|get rid/);
  if (has(/account/) && away) return { kind: 'leave' };
  if (has(/sign (me )?out|log (me )?out/)) return { kind: 'out' };
  if (group && away) return { kind: 'remove', group };
  if (has(/quit|leave|done with (this|form)|stop using|cancel/)) return { kind: 'unsure' };
  if (has(/copy|export|download/)) return { kind: 'copy' };
  if (has(/kilo|\bkgs?\b/)) return set('unit', 'kg');
  if (has(/pound|\blbs?\b/)) return set('unit', 'lb');
  if (has(/(text|letters|words|font|print|read)/) && has(/large|big|small|hard|tiny|usual/)) return set('text', has(/smaller|usual|too (big|large)/) ? (Math.max(0, now.text - 1) as 0) : (Math.min(2, now.text + 1) as 2));
  if (has(/remind/)) {
    if (has(/stop|no |dont|off/)) return set('reminders', false);
    const time = OPTIONS.remindAt.find((o) => t.includes(String(o.value).toLowerCase().replace(/ (am|pm)/, '')));
    return time ? set('remindAt', time.value) : has(/noon|midday/) ? set('remindAt', '12:00 PM') : has(/evening|afternoon|after work/) ? set('remindAt', '5:30 PM') : { kind: 'ask', key: 'remindAt' };
  }
  if (has(/talk less|short|brief|too much|fewer words/)) return set('voice', 'direct');
  if (has(/explain|\bwhy\b/)) return set('voice', 'why');
  if (has(/warm|kind|gentl|friendl/)) return set('voice', 'warm');
  if (has(/how you talk|your tone/)) return { kind: 'ask', key: 'voice' };
  if (has(/quiet|silent|buzz|sound|beep/)) return has(/buzz/) ? set('rest', 'buzz') : has(/quiet|silent|no sound/) ? set('rest', 'silent') : { kind: 'ask', key: 'rest' };
  if (group && has(/what|show|see|keep|have|know/)) return { kind: 'group', group };
  if (has(/keep|know|data|privacy|stored?|about me/)) return { kind: 'groups' };
  return group ? { kind: 'group', group } : { kind: 'unknown' };
}
