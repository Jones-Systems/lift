import { z } from 'zod';
import { hash } from './canonical.js';
import { DomainError } from './errors.js';
import { assertActive } from './lifecycle/guards.js';
import type { AccountContext } from './lifecycle/types.js';
import type { Sqlite } from './storage.js';

const feature = z.enum(['transcription', 'standard', 'live']);
type Feature = z.infer<typeof feature>;
const company = z.string().trim().min(1).max(100);
const notice = z.strictObject({
  feature, company, title: z.string(), data: z.string(), purpose: z.string(), version: z.string(),
});
type Notice = z.infer<typeof notice>;
const record = notice.extend({ allowed: z.boolean() });
export const permissionChange = z.strictObject({
  accountId: z.string(), feature, version: z.string(), revision: z.int().nonnegative(), allowed: z.boolean(),
});
const kind = (id: Feature) => 'ai-permission:' + id;
export const isPermissionDocument = (name: unknown) => feature.options.some(id => kind(id) === name);
export const exportPermission = (value: unknown) => record.parse(value);

function disclosure(feature: Feature, recipient: string, title: string, data: string, purpose: string): Notice {
  const terms = { feature, company: company.parse(recipient), title, data, purpose };
  // Changing any part of what was shown invalidates prior approvals and outstanding prompts.
  return { ...terms, version: 'v1-' + hash(JSON.stringify(terms)) };
}

export function aiPermissions(db: Sqlite, config: { grok?: unknown; sourceStandardCoaching?: { company?: string }; liveCoaching?: { mode: string } }) {
  const current = new Map<Feature, Notice>();
  if (config.grok) current.set('transcription', disclosure('transcription', 'xAI', 'Voice transcription',
    'your voice recording, including anything you say about your health', 'turn it into text'));
  if (config.sourceStandardCoaching) {
    if (!config.sourceStandardCoaching.company) throw new Error('standard_coaching_company_required');
    current.set('standard', disclosure('standard', config.sourceStandardCoaching.company, 'Spoken coaching',
      'your recording, transcript, relevant workout and health details, and the coach’s reply', 'answer your question aloud'));
  }
  if (config.liveCoaching?.mode === 'accept') current.set('live', disclosure('live', 'OpenAI', 'Live coaching',
    'live microphone audio, connection details, a safety ID, and relevant workout and health details', 'have a live coaching conversation'));

  function read(accountId: string, id: Feature) {
    const row = db.prepare('SELECT revision,data FROM documents WHERE account_id=? AND kind=?').get(accountId, kind(id)) as
      { revision: number; data: string } | undefined;
    const saved = row && record.safeParse(JSON.parse(row.data));
    const prior = saved?.success && saved.data.feature === id ? saved.data : undefined;
    const active = current.get(id);
    const { allowed, ...retained } = prior ?? { allowed: null };
    const displayed = active ?? (prior && notice.parse(retained));
    if (!displayed) return undefined;
    const matches = prior && prior.version === displayed.version && prior.company === displayed.company &&
      prior.data === displayed.data && prior.purpose === displayed.purpose && prior.title === displayed.title;
    return { ...displayed, available: !!active, decision: matches ? allowed : null, revision: row?.revision ?? 0 };
  }
  function list(actor: AccountContext) {
    assertActive(db, actor);
    return { accountId: actor.accountId, choices: feature.options.flatMap(id => read(actor.accountId, id) ?? []) };
  }
  return {
    list,
    require(accountId: string, id: Feature) {
      const choice = read(accountId, id);
      if (!choice?.available || choice.decision !== true)
        throw new DomainError(403, 'ai_permission_required', 'AI sharing is off. You can change it in Settings under Privacy & data.');
    },
    change(actor: AccountContext, input: z.infer<typeof permissionChange>) {
      return db.transaction(() => {
        assertActive(db, actor);
        if (input.accountId !== actor.accountId) throw new DomainError(403, 'account_changed');
        const choice = read(actor.accountId, input.feature);
        if (!choice || (input.allowed && !choice.available) || choice.version !== input.version || input.revision !== choice.revision)
          throw new DomainError(409, 'ai_permission_changed', 'Check the latest sharing choices and try again.');
        const { decision, available, revision, ...terms } = choice;
        const data = JSON.stringify({ ...terms, allowed: input.allowed });
        const values = [actor.accountId, kind(input.feature), revision + 1, data];
        db.prepare('INSERT INTO documents VALUES (?,?,?,?) ON CONFLICT(account_id,kind) DO UPDATE SET revision=excluded.revision,data=excluded.data').run(...values);
        db.prepare('INSERT INTO document_revisions VALUES (?,?,?,?,?)').run(...values, new Date().toISOString());
        return list(actor);
      }).immediate();
    },
  };
}
