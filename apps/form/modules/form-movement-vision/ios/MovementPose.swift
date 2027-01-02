import CoreGraphics
import CoreVideo
import ImageIO
import Vision

/// 2D body pose for one frame with Apple Vision. One request instance is reused for every frame of a clip or
/// live session, so callers keep a detector per pipeline and use it from one queue.
final class MovementPoseDetector {
  static let joints: [(String, VNHumanBodyPoseObservation.JointName)] = [
    ("nose", .nose), ("leftEye", .leftEye), ("rightEye", .rightEye), ("leftEar", .leftEar), ("rightEar", .rightEar),
    ("neck", .neck), ("leftShoulder", .leftShoulder), ("rightShoulder", .rightShoulder),
    ("leftElbow", .leftElbow), ("rightElbow", .rightElbow), ("leftWrist", .leftWrist), ("rightWrist", .rightWrist),
    ("root", .root), ("leftHip", .leftHip), ("rightHip", .rightHip), ("leftKnee", .leftKnee), ("rightKnee", .rightKnee),
    ("leftAnkle", .leftAnkle), ("rightAnkle", .rightAnkle),
  ]
  /// Joints below this confidence are omitted. The kinematics evaluator applies its own stricter threshold.
  static let reportedConfidence: Float = 0.1

  /// Seconds the person being followed may go unseen before the most prominent person is chosen afresh.
  static let followSec = 1.0
  /// Share of the followed person's height that they can move between two sightings. Anyone further off is someone else.
  static let followReach = 0.35

  private let request = VNDetectHumanBodyPoseRequest()
  private var followed: MovementPoseFrame?

  var revision: Int { request.revision }

  /// One person for one upright frame: the one already being followed, else the most prominent (largest skeleton
  /// extent weighted by confidence). Without this a bystander who is briefly clearer takes over the lifter's points.
  func detect(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double) -> MovementPoseFrame {
    observe(pixelBuffer, orientation: orientation, timestampSec: timestampSec).pose
  }

  /// The person being followed, as `detect` gives them, and everybody else seen in the same frame.
  func detectEveryone(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double)
    -> (followed: MovementPoseFrame, people: [MovementPoseFrame]) {
    let observation = observe(pixelBuffer, orientation: orientation, timestampSec: timestampSec)
    return (observation.pose, observation.people)
  }

  /// Report ambiguity without passing landmarks from a different person into the preview window.
  func detectForPreview(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double)
    -> (pose: MovementPoseFrame, singleSubject: Bool?) {
    let observation = observe(pixelBuffer, orientation: orientation, timestampSec: timestampSec)
    if observation.count > 1 { return (.empty(timestampSec), false) }
    return (observation.pose, observation.pose.joints.isEmpty ? nil : true)
  }

  private func observe(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double)
    -> (pose: MovementPoseFrame, count: Int, people: [MovementPoseFrame]) {
    let handler = VNImageRequestHandler(cvPixelBuffer: pixelBuffer, orientation: orientation, options: [:])
    do {
      try handler.perform([request])
    } catch {
      return (.empty(timestampSec), 0, [])
    }
    if let last = followed, !(0...Self.followSec ~= timestampSec - last.timestampSec) { followed = nil }
    let observations = request.results ?? []
    let people = observations.compactMap { observation -> MovementPoseFrame? in
      guard let points = try? observation.recognizedPoints(.all) else { return nil }
      var joints: [String: MovementJoint] = [:]
      for (name, key) in Self.joints {
        guard let point = points[key], point.confidence >= Self.reportedConfidence else { continue }
        // Vision uses a lower-left origin in the oriented image; the bridge schema is top-left.
        joints[name] = MovementJoint(x: Double(point.location.x), y: 1 - Double(point.location.y), confidence: Double(point.confidence))
      }
      guard joints.count >= 4 else { return nil }
      let total = joints.values.reduce(0) { $0 + $1.confidence }
      return MovementPoseFrame(timestampSec: timestampSec, joints: joints, confidence: total / Double(joints.count))
    }
    guard let chosen = Self.choose(among: people, following: followed) else { return (.empty(timestampSec), observations.count, people) }
    followed = chosen
    return (chosen, observations.count, people)
  }

  /// The person nearest to the one being followed, or nil when nobody is near enough to be them. With nobody to
  /// follow, the most prominent person.
  static func choose(among people: [MovementPoseFrame], following last: MovementPoseFrame?) -> MovementPoseFrame? {
    guard let last else {
      return people.max { prominence($0) < prominence($1) }
    }
    let reach = reach(of: last)
    return people.map { (person: $0, away: distance($0, last)) }.filter { $0.away <= reach }.min { $0.away < $1.away }?.person
  }

  /// How far the followed person can be from one sighting to the next.
  static func reach(of pose: MovementPoseFrame) -> Double {
    followReach * max(extent(pose).height, 0.05)
  }

  private static func extent(_ pose: MovementPoseFrame) -> (width: Double, height: Double) {
    let xs = pose.joints.values.map(\.x), ys = pose.joints.values.map(\.y)
    return ((xs.max() ?? 0) - (xs.min() ?? 0), (ys.max() ?? 0) - (ys.min() ?? 0))
  }

  private static func prominence(_ pose: MovementPoseFrame) -> Double {
    let size = extent(pose)
    return (size.width + 0.05) * (size.height + 0.05) * pose.confidence
  }

  /// Middle distance between the joints two sightings share, so a stray wrist can't decide who is who.
  static func distance(_ a: MovementPoseFrame, _ b: MovementPoseFrame) -> Double {
    let gaps = a.joints.compactMap { name, joint in b.joints[name].map { hypot(joint.x - $0.x, joint.y - $0.y) } }.sorted()
    return gaps.isEmpty ? .infinity : gaps[gaps.count / 2]
  }
}
