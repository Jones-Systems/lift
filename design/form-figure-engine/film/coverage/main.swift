// Feed projected samples directly to the unchanged streaming engine, one set per line.
import Foundation

struct Point: Decodable {
  let x, y, confidence: Double
  var joint: MovementJoint { MovementJoint(x: x, y: y, confidence: confidence) }
}

struct Frame: Decodable {
  let t, aspectRatio: Double
  let joints: [String: Point]
}

struct SetInput: Decodable {
  let exercise: String
  let frames: [Frame]
  let bar: [Point]?
}

while let line = readLine() {
  let input = try JSONDecoder().decode(SetInput.self, from: Data(line.utf8))
  let engine = LiveKinematicsEngine(kind: MovementExerciseKind(rawValue: input.exercise)!, proportions: nil)
  for (index, frame) in input.frames.enumerated() {
    let joints = frame.joints.mapValues(\.joint)
    let mean = joints.values.reduce(0) { $0 + $1.confidence } / Double(max(1, joints.count))
    let pose = MovementPoseFrame(timestampSec: frame.t, joints: joints, confidence: mean)
    let bar = input.bar.map { points in
      let p = points[index]
      return p.confidence == 0 ? BarTrackPoint.occluded(frame.t)
        : BarTrackPoint(timestampSec: frame.t, x: p.x, y: p.y, confidence: p.confidence, source: .tracked)
    }
    engine.evaluate(pose, bar: bar, uprightSize: CGSize(width: frame.aspectRatio, height: 1))
  }
  print(engine.reps.count)
}
