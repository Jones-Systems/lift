import { z } from 'zod';

export const performedInstant = z.iso.datetime();

// Use the existing account document store. A schema change would invalidate sealed evidence
// and the previous exporter requires the exact saved set in every set revision.
export const timingPrefix = 'set-timing:';
export const timingKind = (sessionId: string, setId: string) => `${timingPrefix}${sessionId}:${setId}`;

// The immutable initial document is indexed by account, kind and revision. IDs cannot contain ':'.
export const timingJoin = (setId: 's.id' | 's.set_id') => `LEFT JOIN (
  SELECT account_id,kind,json_extract(data,'$.performed_at') AS performed_at
  FROM document_revisions WHERE revision=0
) timing ON timing.account_id=s.account_id AND timing.kind='${timingPrefix}'||s.session_id||':'||${setId}`;
