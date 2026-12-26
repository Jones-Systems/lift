// Compile with PosePreviewMailbox.swift to exercise the production mailbox without a camera.
@main
enum PosePreviewMailboxTests {
  static func main() {
    coalescesWhileTheReceiverIsBusy()
    limitsWakesAndReads()
    expiresUnreadSamples()
    print("Pose preview mailbox: 3/3 cases passed")
  }

  private static func coalescesWhileTheReceiverIsBusy() {
    var mailbox = PosePreviewMailbox<Int>()
    mailbox.offer(1, capturedAt: 0, now: 0)
    precondition(mailbox.wake(now: 0))
    for index in 2...100 {
      let now = Double(index) / 4
      mailbox.offer(index, capturedAt: now, now: now)
      precondition(!mailbox.wake(now: now))
    }
    precondition(mailbox.take(now: 25.125)?.sample == 100)
    precondition(mailbox.take(now: 25.125) == nil)
  }

  private static func limitsWakesAndReads() {
    var mailbox = PosePreviewMailbox<Int>()
    mailbox.offer(1, capturedAt: 0, now: 0)
    precondition(mailbox.wake(now: 0))
    precondition(mailbox.take(now: 0.125)?.ageSec == 0.125)
    mailbox.offer(2, capturedAt: 0.25, now: 0.25)
    precondition(!mailbox.wake(now: 0.25))
    precondition(mailbox.take(now: 0.25) == nil)
    precondition(mailbox.nextActionAt == 0.325)
    precondition(mailbox.wake(now: 0.325))
    precondition(mailbox.take(now: 0.325)?.sample == 2)
  }

  private static func expiresUnreadSamples() {
    var mailbox = PosePreviewMailbox<Int>()
    mailbox.offer(1, capturedAt: -1, now: 0)
    precondition(!mailbox.wake(now: 0))
    mailbox.offer(2, capturedAt: 0, now: 0)
    precondition(mailbox.wake(now: 0))
    precondition(mailbox.nextActionAt == 0.5)
    precondition(!mailbox.wake(now: 0.5))
    precondition(mailbox.nextActionAt == nil)
    precondition(mailbox.take(now: 0.5) == nil)
    mailbox.offer(3, capturedAt: 0.75, now: 0.75)
    precondition(mailbox.wake(now: 0.75))
    precondition(mailbox.take(now: 1.25) == nil)
  }
}
