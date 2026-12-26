import { z } from 'zod';
import { DomainError } from './errors.js';

// Match the exact lowercase UUIDs issued by Domain.account.
const accountId = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
export const plusPreviewAccounts = z.array(accountId).max(5).refine(ids => new Set(ids).size === ids.length).default([]);
export const plusPreviewSkip = z.object({ accountId }).strict();
export const plusPreviewOperation = 'plus-preview.skip';
export const plusPreviewKind = 'plus-preview';

const record = z.object({ id: z.uuid(), grantedAt: z.iso.datetime() }).strict();
const receipt = z.object({ accountId, eligible: z.literal(true), skipped: z.literal(true) }).strict();

export function previewRecord(value: unknown) {
  const parsed = record.safeParse(value);
  if (!parsed.success) throw new DomainError(503, 'invalid_plus_preview_record');
  return parsed.data;
}

export function previewReceipt(value: unknown, owner: string) {
  const parsed = receipt.safeParse(value);
  if (!parsed.success || parsed.data.accountId !== owner) throw new DomainError(503, 'invalid_plus_preview_receipt');
  return parsed.data;
}
