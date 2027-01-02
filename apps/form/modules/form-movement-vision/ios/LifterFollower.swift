import Foundation

/// Chooses who to review once a whole clip has been read. A frame can't tell the lifter from a bystander who is
/// clearer or nearer, but over the clip the lifter is the one who travels up and down.
enum LifterFollower {
  /// How much further than the person already followed somebody else must travel to be taken for the lifter.
  static let travelFactor = 2.0
  private static let gapSec = 1.0
  private static let minimumFrames = 10
  private static let jointConfidence = 0.3

  /// The lifter in every frame, empty where they weren't seen, or nil to keep the person already followed.
  /// `followed` and `people` hold one entry per frame, in time order.
  static func lifter(insteadOf followed: [MovementPoseFrame], among people: [[MovementPoseFrame]]) -> [MovementPoseFrame]? {
    let count = followed.count
    guard count > 0, people.count == count else { return nil }
    let score = { (poses: [MovementPoseFrame]) in travel(poses) * (Double(poses.count) / Double(count)).squareRoot() }
    var best: (track: Track, score: Double)?
    for track in tracks(people, times: followed.map(\.timestampSec)) where track.poses.count >= minimumFrames {
      let value = score(track.poses)
      if value > best?.score ?? -1 { best = (track, value) }
    }
    guard let best, best.score >= travelFactor * score(followed.filter { !$0.joints.isEmpty }) else { return nil }

    // Start from the lifter's clearest frame and take the nearest person each way, so a bad link can't swap them.
    var start = 0
    for index in best.track.poses.indices where best.track.poses[index].confidence > best.track.poses[start].confidence { start = index }
    var result = followed.map { MovementPoseFrame.empty($0.timestampSec) }
    result[best.track.frames[start]] = best.track.poses[start]
    for step in [1, -1] {
      var last = best.track.poses[start], index = best.track.frames[start] + step
      while result.indices.contains(index) {
        if let next = MovementPoseDetector.choose(among: people[index], following: last) { result[index] = next; last = next }
        index += step
      }
    }
    return result
  }

  private final class Track {
    var frames: [Int], poses: [MovementPoseFrame], lastSec: Double
    init(frame: Int, pose: MovementPoseFrame, timeSec: Double) { frames = [frame]; poses = [pose]; lastSec = timeSec }
  }

  /// Everybody linked from frame to frame, closest pairs first.
  private static func tracks(_ people: [[MovementPoseFrame]], times: [Double]) -> [Track] {
    var all: [Track] = []
    for (frame, seen) in people.enumerated() {
      let live = all.filter { times[frame] - $0.lastSec <= gapSec }
      var pairs: [(away: Double, track: Int, person: Int)] = []
      for (track, known) in live.enumerated() {
        let last = known.poses[known.poses.count - 1], reach = MovementPoseDetector.reach(of: last)
        for (person, pose) in seen.enumerated() {
          let away = MovementPoseDetector.distance(last, pose)
          if away <= reach { pairs.append((away, track, person)) }
        }
      }
      var usedTracks = Set<Int>(), usedPeople = Set<Int>()
      for pair in pairs.sorted(by: { ($0.away, $0.track, $0.person) < ($1.away, $1.track, $1.person) })
      where !usedTracks.contains(pair.track) && !usedPeople.contains(pair.person) {
        usedTracks.insert(pair.track); usedPeople.insert(pair.person)
        live[pair.track].frames.append(frame)
        live[pair.track].poses.append(seen[pair.person])
        live[pair.track].lastSec = times[frame]
      }
      for (person, pose) in seen.enumerated() where !usedPeople.contains(person) {
        all.append(Track(frame: frame, pose: pose, timeSec: times[frame]))
      }
    }
    return all
  }

  /// How far the shoulders, hips or wrists move up and down, whichever moves most, leaving out the odd stray point.
  private static func travel(_ poses: [MovementPoseFrame]) -> Double {
    ["Shoulder", "Hip", "Wrist"].map { part -> Double in
      let heights = poses.compactMap { pose -> Double? in
        let seen = ["left", "right"].compactMap { pose.joints[$0 + part] }.filter { $0.confidence >= jointConfidence }
        return seen.isEmpty ? nil : seen.reduce(0) { $0 + $1.y } / Double(seen.count)
      }.sorted()
      guard heights.count >= minimumFrames else { return 0 }
      let share = { (p: Double) in heights[min(heights.count - 1, Int(p * Double(heights.count)))] }
      return share(0.95) - share(0.05)
    }.max() ?? 0
  }
}
