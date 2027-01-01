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

  private let request = VNDetectHumanBodyPoseRequest()

  var revision: Int { request.revision }

  /// The most prominent person (largest skeleton extent weighted by confidence) for one upright frame.
  func detect(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double) -> MovementPoseFrame {
    observe(pixelBuffer, orientation: orientation, timestampSec: timestampSec).pose
  }

  /// Report ambiguity without passing landmarks from a different person into the preview window.
  func detectForPreview(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double)
    -> (pose: MovementPoseFrame, singleSubject: Bool?) {
    let observation = observe(pixelBuffer, orientation: orientation, timestampSec: timestampSec)
    if observation.count > 1 { return (.empty(timestampSec), false) }
    return (observation.pose, observation.pose.joints.isEmpty ? nil : true)
  }

  private func observe(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double)
    -> (pose: MovementPoseFrame, count: Int) {
    let handler = VNImageRequestHandler(cvPixelBuffer: pixelBuffer, orientation: orientation, options: [:])
    do {
      try handler.perform([request])
    } catch {
      return (.empty(timestampSec), 0)
    }
    var best = MovementPoseFrame.empty(timestampSec)
    var bestScore = 0.0
    let observations = request.results ?? []
    for observation in observations {
      guard let points = try? observation.recognizedPoints(.all) else { continue }
      var joints: [String: MovementJoint] = [:]
      var minX = 1.0, minY = 1.0, maxX = 0.0, maxY = 0.0, total = 0.0
      for (name, key) in Self.joints {
        guard let point = points[key], point.confidence >= Self.reportedConfidence else { continue }
        // Vision uses a lower-left origin in the oriented image; the bridge schema is top-left.
        let joint = MovementJoint(x: Double(point.location.x), y: 1 - Double(point.location.y),
          confidence: Double(point.confidence))
        joints[name] = joint
        minX = min(minX, joint.x); maxX = max(maxX, joint.x)
        minY = min(minY, joint.y); maxY = max(maxY, joint.y)
        total += joint.confidence
      }
      guard joints.count >= 4 else { continue }
      let meanConfidence = total / Double(joints.count)
      let score = (maxX - minX + 0.05) * (maxY - minY + 0.05) * meanConfidence
      if score > bestScore {
        bestScore = score
        best = MovementPoseFrame(timestampSec: timestampSec, joints: joints, confidence: meanConfidence)
      }
    }
    return (best, observations.count)
  }
}
