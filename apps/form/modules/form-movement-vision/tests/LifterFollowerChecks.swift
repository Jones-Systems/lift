import Foundation

// Compiled with the follower on macOS. Every person here is made up of numbers; no film is involved.

/// Someone standing at `x`, `height` tall, whose body has dropped by `drop`.
private func person(_ t: Double, x: Double, height: Double, drop: Double = 0, confidence: Double) -> MovementPoseFrame {
  let parts: [(String, Double)] = [("Shoulder", 0.8), ("Hip", 0.5), ("Wrist", 0.5), ("Knee", 0.27), ("Ankle", 0)]
  var joints: [String: MovementJoint] = [:]
  for (part, up) in parts {
    let y = 0.95 - height * up + (part == "Knee" || part == "Ankle" ? 0 : drop)
    joints["left" + part] = MovementJoint(x: x - 0.01, y: y, confidence: confidence)
    joints["right" + part] = MovementJoint(x: x + 0.01, y: y, confidence: confidence)
  }
  return MovementPoseFrame(timestampSec: t, joints: joints, confidence: confidence)
}

@main enum LifterFollowerChecks {
  static func main() {
    let times = (0..<150).map { Double($0) / 30 }
    let down = { (t: Double) in 0.1 * (1 - cos(2 * .pi * t / 2.5)) }
    let lifter = times.map { person($0, x: 0.4, height: 0.5, drop: down($0), confidence: 0.6) }
    let bystander = times.map { person($0, x: 0.75, height: 0.8, drop: 0.01 * sin($0), confidence: 0.9) }
    let x = { (pose: MovementPoseFrame) in pose.joints["leftHip"].map { ($0.x + 0.01) } }
    func choose(_ followed: [MovementPoseFrame], _ others: [[MovementPoseFrame]]) -> [MovementPoseFrame]? {
      LifterFollower.lifter(insteadOf: followed, among: times.indices.map { i in others.map { $0[i] } })
    }

    // The clearer, nearer person is the one a single frame picks.
    precondition(x(MovementPoseDetector.choose(among: [lifter[0], bystander[0]], following: nil)!)! > 0.7)
    let found = choose(bystander, [bystander, lifter])!
    precondition(found.count == times.count && found.allSatisfy { abs(x($0)! - 0.4) < 1e-9 })
    precondition(zip(found, times).allSatisfy { $0.timestampSec == $1 })

    // Already on the lifter, alone, or beside someone who moves but not twice as far: nobody is swapped.
    precondition(choose(lifter, [bystander, lifter]) == nil)
    precondition(choose(lifter, [lifter]) == nil)
    let spotter = times.map { person($0, x: 0.55, height: 0.5, drop: 1.6 * down($0), confidence: 0.8) }
    precondition(choose(lifter, [lifter, spotter]) == nil)

    // Someone walks in front: those frames stay empty rather than borrow a point from anybody else.
    let hidden = times.indices.map { i in (60..<75).contains(i) ? [bystander[i]] : [bystander[i], lifter[i]] }
    let gap = LifterFollower.lifter(insteadOf: bystander, among: hidden)!
    precondition(gap.indices.allSatisfy { (60..<75).contains($0) ? gap[$0].joints.isEmpty : abs(x(gap[$0])! - 0.4) < 1e-9 })

    precondition(LifterFollower.lifter(insteadOf: [], among: []) == nil)
    precondition(LifterFollower.lifter(insteadOf: bystander, among: [[lifter[0]]]) == nil)
  }
}
