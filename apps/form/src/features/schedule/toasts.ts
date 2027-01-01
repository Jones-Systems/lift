// Result toasts for schedule writes (D2 §2.6). One logical toast, `key: 'schedule'`, so a newer change replaces the
// older one and only the latest change ever carries Undo. Uses the ToastApi only; the controller does the writing.
import type { ServerError } from '../training/model';
import { semanticIcon } from '../shared/icons';
import type { ToastApi } from '../shared/toast';
import type { AcknowledgedChange, ScheduleController, ScheduleResult } from './controller';
import { FAILURE_COPY, SC } from './copy';

const KEY = 'schedule';
type ErrorCopy = (error: ServerError) => string;
const defaultCopy: ErrorCopy = () => SC.genericFailure;
const failureBody = (error: ServerError, errorCopy: ErrorCopy) => FAILURE_COPY[error.code] ?? errorCopy(error);

/**
 * The success toast with Undo. Pressing Undo replaces it with `Undoing…`, then with the outcome, all under the same
 * key. The toast dismisses itself when an action is pressed, so the follow-up is shown one tick later and lands as the
 * new toast rather than being swept away with the old one.
 */
export function showScheduleReceipt(toast: ToastApi, controller: ScheduleController, receipt: AcknowledgedChange,
  openWeek: () => void, errorCopy: ErrorCopy = defaultCopy): void {
  toast.show({ key: KEY, tone: 'success', title: receipt.summary.title, body: receipt.summary.body, haptic: 'success',
    testID: 'schedule-receipt', action: { label: SC.undo, icon: semanticIcon.undo, onPress: () => {
      void Promise.resolve().then(() => runUndo(toast, controller, receipt, openWeek, errorCopy));
    } } });
}

function runUndo(toast: ToastApi, controller: ScheduleController, receipt: AcknowledgedChange, openWeek: () => void,
  errorCopy: ErrorCopy, retry = false): void {
  toast.show({ key: KEY, tone: 'info', title: SC.undoing, persistent: true, testID: 'schedule-undo' });
  void (retry ? controller.retry() : controller.undo(receipt)).then(result => showUndoOutcome(toast, controller, receipt, result, openWeek, errorCopy));
}

function showUndoOutcome(toast: ToastApi, controller: ScheduleController, receipt: AcknowledgedChange, result: ScheduleResult,
  openWeek: () => void, errorCopy: ErrorCopy): void {
  if (result.status === 'undone') {
    toast.show({ key: KEY, tone: 'success', title: receipt.summary.undone, haptic: 'light', testID: 'schedule-undone' });
  } else if (result.status === 'unknown') {
    toast.show({ key: KEY, tone: 'warning', title: SC.undoNotConfirmed, body: SC.undoNotConfirmedBody, persistent: true,
      testID: 'schedule-undo-unknown', onDismiss: (_id, reason) => { if (reason === 'swipe' || reason === 'close') controller.discard(); },
      action: { label: SC.retry, icon: semanticIcon.retry, onPress: () => {
        void Promise.resolve().then(() => runUndo(toast, controller, receipt, openWeek, errorCopy, true));
      } } });
  } else if (result.status === 'failed' && result.error.code === 'schedule_date_in_past') {
    toast.show({ key: KEY, tone: 'info', title: SC.undoPast, testID: 'schedule-undo-past' });
  } else if (result.status === 'failed' && result.error.code === 'undo_unavailable') {
    toast.show({ key: KEY, tone: 'info', title: SC.undoStale, testID: 'schedule-undo-stale',
      action: { label: SC.openWeek, onPress: openWeek } });
  } else if (result.status === 'failed') {
    toast.show({ key: KEY, tone: 'error', title: SC.couldNot, body: failureBody(result.error, errorCopy), testID: 'schedule-error' });
  } else {
    // saved / occupied / stale cannot come from an undo; the week is simply shown as it is.
    toast.show({ key: KEY, tone: 'info', title: SC.undoStale, testID: 'schedule-undo-stale',
      action: { label: SC.openWeek, onPress: openWeek } });
  }
}

/**
 * The persistent `Change not confirmed` toast. Retry resends the held command (same revision, payload and key); on
 * success `onSaved` receives the receipt. Dismissing it by swipe or ✕ abandons the held command so writes unblock.
 */
export function showScheduleUnknown(toast: ToastApi, controller: ScheduleController,
  onSaved: (receipt: AcknowledgedChange) => void, errorCopy: ErrorCopy = defaultCopy): void {
  toast.show({ key: KEY, tone: 'warning', title: SC.notConfirmed, body: SC.notConfirmedBody, persistent: true,
    testID: 'schedule-unknown', haptic: 'warning',
    onDismiss: (_id, reason) => { if (reason === 'swipe' || reason === 'close') controller.discard(); },
    action: { label: SC.retry, icon: semanticIcon.retry, onPress: () => {
      void Promise.resolve().then(() => {
        toast.show({ key: KEY, tone: 'info', title: SC.retrying, persistent: true, testID: 'schedule-retrying' });
        void controller.retry().then(result => showScheduleOutcome(toast, controller, result, () => undefined, onSaved, errorCopy));
      });
    } } });
}

/**
 * Shows the outcome of a write that has no sheet to explain it (Do it today, Restore): the receipt with Undo, the
 * unconfirmed toast, or an error in the §2.5 copy.
 */
export function showScheduleOutcome(toast: ToastApi, controller: ScheduleController, result: ScheduleResult, openWeek: () => void,
  onSaved: (receipt: AcknowledgedChange) => void = receipt => showScheduleReceipt(toast, controller, receipt, openWeek),
  errorCopy: ErrorCopy = defaultCopy): void {
  switch (result.status) {
    case 'saved': onSaved(result.receipt); return;
    case 'undone': toast.show({ key: KEY, tone: 'success', title: result.receipt.summary.undone, haptic: 'light', testID: 'schedule-undone' }); return;
    case 'unknown': showScheduleUnknown(toast, controller, onSaved, errorCopy); return;
    case 'occupied':
      toast.show({ key: KEY, tone: 'info', title: SC.couldNot, body: SC.todayTaken, testID: 'schedule-error',
        action: { label: SC.openWeek, onPress: openWeek } });
      return;
    case 'stale':
      toast.show({ key: KEY, tone: 'info', title: SC.couldNot, body: result.sourceGone ? SC.sourceGone : SC.stale, testID: 'schedule-error' });
      return;
    case 'failed':
      toast.show({ key: KEY, tone: 'error', title: SC.couldNot, body: failureBody(result.error, errorCopy), testID: 'schedule-error' });
      return;
  }
}
