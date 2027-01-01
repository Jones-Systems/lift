import CoreMotion
import Foundation

// Device attitude for leveling provenance. Samples live only in memory while a capture lease is active,
// and nothing is persisted. Device motion needs no permission prompt. The simulator reports unavailable.
final class FormPhotoMotion {
  private let manager = CMMotionManager()
  private let updates: OperationQueue = {
    let queue = OperationQueue()
    queue.name = "form.photo.motion"
    queue.maxConcurrentOperationCount = 1
    return queue
  }()
  private let lock = NSLock()
  private var gravity: CMAcceleration?
  private var sampledAt: TimeInterval = 0

  var isAvailable: Bool {
    #if targetEnvironment(simulator)
    return false
    #else
    return manager.isDeviceMotionAvailable
    #endif
  }

  func start() {
    guard isAvailable, !manager.isDeviceMotionActive else { return }
    manager.deviceMotionUpdateInterval = 1.0 / 30.0
    manager.startDeviceMotionUpdates(to: updates) { [weak self] motion, _ in
      guard let self, let motion else { return }
      self.lock.lock(); self.gravity = motion.gravity; self.sampledAt = motion.timestamp; self.lock.unlock()
    }
  }

  func stop() {
    if manager.isDeviceMotionActive { manager.stopDeviceMotionUpdates() }
    lock.lock(); gravity = nil; sampledAt = 0; lock.unlock()
  }

  /// Portrait pitch (screen tipped toward or away from the subject) and roll (rotation within the screen plane)
  /// in degrees, from a sample under half a second old. Nil means the leveling check cannot run.
  func attitude() -> (pitch: Double, roll: Double)? {
    lock.lock(); let sample = gravity; let time = sampledAt; lock.unlock()
    guard let g = sample, ProcessInfo.processInfo.systemUptime - time < 0.5 else { return nil }
    guard (g.x * g.x + g.y * g.y + g.z * g.z).squareRoot() > 0.5 else { return nil }
    // An upright portrait phone has gravity along -y.
    let pitch = atan2(g.z, -g.y) * 180 / .pi
    let roll = atan2(g.x, -g.y) * 180 / .pi
    guard pitch.isFinite, roll.isFinite else { return nil }
    return (pitch, roll)
  }

  /// Bridge-ready leveling fields. Unavailable telemetry is explicit, never a fabricated zero.
  func captureFields() -> [String: Any] {
    guard isAvailable, let attitude = attitude() else {
      return ["motion": "unavailable", "pitchDeg": NSNull(), "rollDeg": NSNull()]
    }
    return ["motion": "measured", "pitchDeg": attitude.pitch, "rollDeg": attitude.roll]
  }
}

enum FormPhotoDevice {
  /// Hardware model identifier such as "iPhone16,1". Not a per-device identifier.
  static let model: String = {
    var info = utsname()
    uname(&info)
    let value = withUnsafeBytes(of: &info.machine) { raw in
      String(decoding: raw.prefix(while: { $0 != 0 }), as: UTF8.self)
    }
    let safe = value.filter { $0.isASCII && ($0.isLetter || $0.isNumber || ",._-".contains($0)) }
    return safe.isEmpty ? "unknown" : String(safe.prefix(64))
  }()
}
