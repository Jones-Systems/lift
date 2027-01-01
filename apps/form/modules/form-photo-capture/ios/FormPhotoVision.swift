import Foundation
import Vision

// Consent covers only this operation and this pair, independently of camera permission.
struct PhotoAnalysisPair {
  let lease: PhotoLease
  let scope: PhotoScope
  let front: String
  let side: String

  init?(_ value: [String: Any], consent: [String: Any], scope scopeValue: [String: Any]) {
    guard let lease = try? PhotoLease(value), let operation = lease.operationID,
      let scope = try? PhotoScope(scopeValue), scope.matches(lease),
      scope.photos == .sessionOnly, scope.derived == .sessionOnly,
      Set(consent.keys) == Set(["purpose", "decision", "leaseId", "operationId", "frontFrameId", "sideFrameId"]),
      consent["decision"] as? String == "allow",
      consent["purpose"] as? String == "on_device_ratios_v1",
      consent["leaseId"] as? String == lease.id, consent["operationId"] as? String == operation,
      let front = consent["frontFrameId"] as? String, let side = consent["sideFrameId"] as? String,
      front != side, UUID(uuidString: front) != nil, UUID(uuidString: side) != nil else { return nil }
    self.lease = lease
    self.scope = scope
    self.front = front
    self.side = side
  }
}

enum FormPhotoVision {
  private typealias Joint = (String, VNHumanBodyPoseObservation.JointName)
  private static let standing: [Joint] = [
    ("nose", .nose), ("leftShoulder", .leftShoulder), ("rightShoulder", .rightShoulder),
    ("leftHip", .leftHip), ("rightHip", .rightHip), ("leftKnee", .leftKnee), ("rightKnee", .rightKnee),
    ("leftAnkle", .leftAnkle), ("rightAnkle", .rightAnkle)
  ]
  private static let arms: [Joint] = [
    ("leftElbow", .leftElbow), ("rightElbow", .rightElbow), ("leftWrist", .leftWrist), ("rightWrist", .rightWrist)
  ]

  static func observe(_ frame: PhotoLeasedFrame, id: String) throws -> [String: Any] {
    try autoreleasepool {
      let pose = VNDetectHumanBodyPoseRequest()
      let people = VNDetectHumanRectanglesRequest()
      // A partially visible bystander can lack a full skeleton.
      people.upperBodyOnly = true
      let handler = VNImageRequestHandler(cgImage: frame.image, orientation: .up, options: [:])
      try handler.perform([pose, people])
      let poses = pose.results ?? []
      let boxes = people.results ?? []
      var capture = frame.capture
      capture["visionRevision"] = pose.revision
      var result: [String: Any] = ["frameId": id, "view": frame.view,
        "poseCount": poses.count, "personCount": boxes.count, "capture": capture]
      guard poses.count == 1, boxes.count == 1 else { return result }

      let points = try poses[0].recognizedPoints(.all)
      var joints: [String: [String: Double]] = [:]
      let requested = frame.view == "front" ? standing + arms : standing
      for (name, key) in requested {
        guard let point = points[key], point.confidence > 0 else { continue }
        // Normalized, top-left origin. No source image, metadata, face embeddings or preview tokens.
        joints[name] = ["x": Double(point.location.x), "y": 1 - Double(point.location.y),
          "confidence": Double(point.confidence)]
      }
      // One detection from each request is insufficient when they describe different regions.
      if let left = points[.leftShoulder], let right = points[.rightShoulder] {
        let center = CGPoint(x: (left.location.x + right.location.x) / 2, y: (left.location.y + right.location.y) / 2)
        result["personAligned"] = boxes[0].boundingBox.contains(center)
      } else {
        result["personAligned"] = false
      }
      result["aspectRatio"] = Double(frame.image.width) / Double(frame.image.height)
      result["confidence"] = Double(min(poses[0].confidence, boxes[0].confidence))
      result["joints"] = joints
      return result
    }
  }
}
