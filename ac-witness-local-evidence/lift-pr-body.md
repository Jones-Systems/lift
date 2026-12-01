Adds rendered onboarding witnesses for duplicate Continue taps, stale-revision reload/reapply, and unconfirmed save retry with later edits retained. Product behavior and exposure holds are unchanged.

Validation: fresh API compile, 34 integration tests and 10 renderer tests passed; CI-placement (2) and public-breadth (7) contracts passed. The existing test module remains in native-e2e-app/existing-hosted placement; no E2E changes. Hosted exact-head launch and paired verification remain pending.

Private requirement mapping is retained only in the Form counterpart. Draft and no-merge hold remain.

Form-PR: 321
