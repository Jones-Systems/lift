/// One unread sample and one wake notification across the bridge. The caller serializes access.
struct PosePreviewMailbox<Sample> {
  static var interval: Double { 0.2 }
  static var freshness: Double { 0.5 }

  private var latest: (sample: Sample, capturedAt: Double)?
  private var wakePending = false
  private var nextWakeAt = -Double.infinity

  mutating func offer(_ sample: Sample, capturedAt: Double, now: Double) {
    let age = now - capturedAt
    guard age >= 0, age < Self.freshness else { return }
    latest = (sample, capturedAt)
  }

  /// Returns true only when the receiver needs a new wake notification.
  mutating func wake(now: Double) -> Bool {
    if let latest, now - latest.capturedAt >= Self.freshness { self.latest = nil }
    guard latest != nil, !wakePending, now >= nextWakeAt else { return false }
    wakePending = true
    nextWakeAt = now + Self.interval
    return true
  }

  mutating func take(now: Double) -> (sample: Sample, ageSec: Double)? {
    guard wakePending else { return nil }
    wakePending = false
    nextWakeAt = now + Self.interval
    defer { latest = nil }
    guard let latest else { return nil }
    let age = now - latest.capturedAt
    guard age >= 0, age < Self.freshness else { return nil }
    return (latest.sample, age)
  }

  var nextActionAt: Double? {
    guard let latest else { return nil }
    let expiresAt = latest.capturedAt + Self.freshness
    return wakePending ? expiresAt : min(nextWakeAt, expiresAt)
  }
}
