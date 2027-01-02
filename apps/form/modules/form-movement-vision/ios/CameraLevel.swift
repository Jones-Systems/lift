import CoreMotion
import Foundation

/// How far the picture was turned while a set was being filmed, from the phone's own gravity sensor. Samples live in
/// memory for the length of one recording. Device motion needs no permission prompt.
final class CameraLevel {
  /// A phone moved by more than this during the set has no one roll to correct with.
  static let steadyWithinDeg = 3.0
  /// Gravity must lie mostly in the plane of the screen; a phone lying flat has no roll to speak of.
  static let minimumInPlane = 0.7

  // macOS compiles the engine in tests and has no motion manager.
  #if os(iOS)
  private let manager = CMMotionManager()
  #endif
  private let updates: OperationQueue = {
    let queue = OperationQueue()
    queue.name = "form.movement-vision.level"
    queue.maxConcurrentOperationCount = 1
    return queue
  }()
  private let lock = NSLock()
  private var readings: [Double] = []

  func start() {
    #if os(iOS)
    guard manager.isDeviceMotionAvailable, !manager.isDeviceMotionActive else { return }
    manager.deviceMotionUpdateInterval = 0.1
    manager.startDeviceMotionUpdates(to: updates) { [weak self] motion, _ in
      guard let self, let g = motion?.gravity, let roll = Self.pictureRollDeg(x: g.x, y: g.y, z: g.z) else { return }
      self.lock.lock(); self.readings.append(roll); self.lock.unlock()
    }
    #endif
  }

  /// Stops sampling and returns the roll for the whole recording, or nil when it wasn't measured or wasn't steady.
  func finish() -> Double? {
    #if os(iOS)
    if manager.isDeviceMotionActive { manager.stopDeviceMotionUpdates() }
    #endif
    lock.lock(); defer { lock.unlock() }
    let all = readings
    readings = []
    return Self.settled(all)
  }

  /// Degrees the scene looks turned clockwise in the upright portrait picture from the back camera. Gravity runs along
  /// -y in an upright phone. Turning the phone clockwise turns the scene the other way in its picture.
  static func pictureRollDeg(x: Double, y: Double, z: Double) -> Double? {
    let inPlane = (x * x + y * y).squareRoot(), length = (inPlane * inPlane + z * z).squareRoot()
    guard length > 0.5, inPlane >= minimumInPlane * length else { return nil }
    let roll = atan2(-x, -y) * 180 / .pi
    return roll.isFinite ? roll : nil
  }

  /// The middle reading, when four in five readings sit close to it. Setting the phone down at the start is ignored.
  static func settled(_ readings: [Double]) -> Double? {
    guard readings.count >= 10 else { return nil }
    let middle = readings.sorted()[readings.count / 2]
    let steady = readings.filter { abs($0 - middle) <= steadyWithinDeg }.count
    return steady * 5 >= readings.count * 4 ? middle : nil
  }
}
