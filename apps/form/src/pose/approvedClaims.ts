// Generated from the API claim policy. Edit the source and run the sync script.
// The approved movement claims. Sync the app copy with scripts/sync-movement-claims.py.
// Approval also requires the claim's own evidence and provenance at the output boundary.
const approved = new Set<string>([
  'visibilityLimits', 'editableRepCount', 'heelUnavailable', 'timingUnavailable', 'unscoredSave',
]);

export function movementClaimApproved(claim: string): boolean {
  return approved.has(claim);
}
