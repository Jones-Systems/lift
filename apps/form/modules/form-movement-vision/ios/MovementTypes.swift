import CoreGraphics
import CoreFoundation
import Foundation
import ImageIO

// Shared on-device movement schema. Every coordinate that crosses the bridge is normalized to the upright
// (orientation-corrected) frame with a top-left origin. No pixels, image data or file contents leave native code.

enum MovementExerciseKind: String, CaseIterable {
  case squat
  case hackSquat = "hack_squat"
  case rdl
  case deadlift
  case benchPress = "bench_press"
  case overheadPress = "overhead_press"

  /// Deadlift and overhead press begin at the bottom (floor or rack) and lift first; the others lower first.
  var startsWithEccentric: Bool { self != .deadlift && self != .overheadPress }
}

/// A rejected argument or an unavailable capability. The module maps it to a coded JavaScript error.
struct MovementVisionFailure: Error {
  let code: String
  let message: String

  init(_ code: String, _ message: String) {
    self.code = code
    self.message = message
  }
}

enum MovementArguments {
  /// A finite JavaScript number. Booleans bridge as NSNumber too and are refused.
  static func number(_ value: Any?) -> Double? {
    guard let number = value as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID() else { return nil }
    let double = number.doubleValue
    return double.isFinite ? double : nil
  }

  static func bool(_ value: Any?) -> Bool? {
    guard let number = value as? NSNumber, CFGetTypeID(number) == CFBooleanGetTypeID() else { return nil }
    return number.boolValue
  }

  static func string(_ value: Any?, maxLength: Int = 128) -> String? {
    guard let text = value as? String, !text.isEmpty, text.utf16.count <= maxLength else { return nil }
    return text
  }

  /// Present-or-absent optional number that must fall inside `range` when present.
  static func optionalNumber(_ dictionary: [String: Any], _ key: String, in range: ClosedRange<Double>) throws -> Double? {
    guard let raw = dictionary[key], !(raw is NSNull) else { return nil }
    guard let value = number(raw), range.contains(value) else {
      throw MovementVisionFailure("invalid_argument", "\(key) must be a number in \(range.lowerBound)...\(range.upperBound).")
    }
    return value
  }

  static func optionalBool(_ dictionary: [String: Any], _ key: String) throws -> Bool? {
    guard let raw = dictionary[key], !(raw is NSNull) else { return nil }
    guard let value = bool(raw) else { throw MovementVisionFailure("invalid_argument", "\(key) must be a boolean.") }
    return value
  }

  static func exercise(_ dictionary: [String: Any]) throws -> MovementExerciseKind {
    guard let raw = dictionary["exerciseKind"] as? String, let kind = MovementExerciseKind(rawValue: raw) else {
      throw MovementVisionFailure("invalid_argument", "exerciseKind is not a supported exercise.")
    }
    return kind
  }
}

/// JSON null for an absent optional value.
func movementNullable(_ value: Double?) -> Any { value.map { $0 as Any } ?? NSNull() }
func movementRound(_ value: Double, _ places: Double = 3) -> Double {
  let scale = pow(10, places)
  return (value * scale).rounded() / scale
}
func movementRounded(_ value: Double?, _ places: Double = 3) -> Any { movementNullable(value.map { movementRound($0, places) }) }

/// One body joint from VNDetectHumanBodyPoseRequest, normalized to the upright frame (top-left origin).
struct MovementJoint {
  let x: Double
  let y: Double
  let confidence: Double

  var dictionary: [String: Any] {
    ["x": movementRound(x, 4), "y": movementRound(y, 4), "confidence": movementRound(confidence, 3)]
  }
}

/// The primary person's 2D pose for one analyzed frame. An empty joint map means no person was found.
struct MovementPoseFrame {
  let timestampSec: Double
  let joints: [String: MovementJoint]
  let confidence: Double

  static func empty(_ timestampSec: Double) -> MovementPoseFrame {
    MovementPoseFrame(timestampSec: timestampSec, joints: [:], confidence: 0)
  }

  var dictionary: [String: Any] {
    ["timestampSec": movementRound(timestampSec, 4), "confidence": movementRound(confidence, 3),
     "joints": joints.mapValues { $0.dictionary }]
  }
}

enum BarTrackSource: String {
  case tracked
  case interpolated
  case occluded
}

/// The tracked plate centre for one frame. Occluded points carry no position rather than a fabricated one.
struct BarTrackPoint {
  let timestampSec: Double
  let x: Double?
  let y: Double?
  let confidence: Double
  let source: BarTrackSource

  static func occluded(_ timestampSec: Double) -> BarTrackPoint {
    BarTrackPoint(timestampSec: timestampSec, x: nil, y: nil, confidence: 0, source: .occluded)
  }

  var location: CGPoint? {
    guard let x, let y else { return nil }
    return CGPoint(x: x, y: y)
  }

  var dictionary: [String: Any] {
    ["timestampSec": movementRound(timestampSec, 4), "x": movementRounded(x, 4), "y": movementRounded(y, 4),
     "confidence": movementRound(confidence, 3), "source": source.rawValue]
  }
}

enum PlateDetectionMethod: String {
  case contour
  case roiFallback = "roi_fallback"
  case none
}

/// Physical scale from the tapped plate. Metric outputs exist only when `calibrated` is true: the user
/// confirmed the diameter and the rim was measured from an actual contour rather than a fallback box.
struct PlateCalibration {
  let calibrated: Bool
  let confirmedDiameterMm: Double?
  let pixelsPerMeter: Double?
  let detection: PlateDetectionMethod
  /// Initial plate box, normalized with a top-left origin.
  let initialBox: CGRect?
  /// Upright pixel size that `pixelsPerMeter` refers to.
  let referenceSize: CGSize?

  static let none = PlateCalibration(calibrated: false, confirmedDiameterMm: nil, pixelsPerMeter: nil,
    detection: .none, initialBox: nil, referenceSize: nil)

  var dictionary: [String: Any] {
    var box: Any = NSNull()
    if let initialBox {
      box = ["x": movementRound(initialBox.minX, 4), "y": movementRound(initialBox.minY, 4),
             "width": movementRound(initialBox.width, 4), "height": movementRound(initialBox.height, 4)]
    }
    return [
      "calibrated": calibrated,
      "confirmedDiameterMm": movementRounded(confirmedDiameterMm, 1),
      "pixelsPerMeter": movementRounded(pixelsPerMeter, 2),
      "detection": detection.rawValue,
      "initialBox": box,
      "referenceWidth": movementRounded(referenceSize.map { Double($0.width) }, 0),
      "referenceHeight": movementRounded(referenceSize.map { Double($0.height) }, 0),
    ]
  }
}

/// Saved Body Scan ratios that adjust expectations (never diagnoses). Both are optional.
struct BodyProportionsHint {
  let torsoToLeg: Double?
  let femurToTibia: Double?

  init?(_ value: Any?) throws {
    guard let dictionary = value as? [String: Any] else {
      if value == nil || value is NSNull { return nil }
      throw MovementVisionFailure("invalid_argument", "proportions must be an object.")
    }
    torsoToLeg = try MovementArguments.optionalNumber(dictionary, "torsoToLeg", in: 0.3...1.2)
    femurToTibia = try MovementArguments.optionalNumber(dictionary, "femurToTibia", in: 0.6...1.6)
    if torsoToLeg == nil && femurToTibia == nil { return nil }
  }
}

/// A user tap on the near plate or sleeve, normalized to the upright frame (top-left origin).
struct PlateAnchor {
  static let defaultDiameterMm = 450.0
  /// Matches the pose core's PLATE_DIAMETER_MM_RANGE (src/pose/thresholds.ts).
  static let diameterRange: ClosedRange<Double> = 150...500

  let x: Double
  let y: Double
  /// Present only when the user confirmed the plate diameter; otherwise output stays uncalibrated.
  let diameterMm: Double?
  /// Clip time of the frame the user tapped. Live anchors use the next processed frame.
  let frameTimeSec: Double

  init(x: Double, y: Double, diameterMm: Double?, frameTimeSec: Double = 0) {
    self.x = min(max(x, 0), 1)
    self.y = min(max(y, 0), 1)
    self.diameterMm = diameterMm
    self.frameTimeSec = max(frameTimeSec, 0)
  }

  init(_ value: Any?) throws {
    guard let dictionary = value as? [String: Any] else {
      throw MovementVisionFailure("invalid_argument", "A plate anchor object is required.")
    }
    guard let x = MovementArguments.number(dictionary["x"]), (0...1).contains(x),
      let y = MovementArguments.number(dictionary["y"]), (0...1).contains(y) else {
      throw MovementVisionFailure("invalid_argument", "Plate anchor x and y must be normalized 0...1.")
    }
    let confirmed = try MovementArguments.optionalBool(dictionary, "diameterConfirmed") ?? false
    let diameter = try MovementArguments.optionalNumber(dictionary, "diameterMm", in: Self.diameterRange)
    let frameTime = try MovementArguments.optionalNumber(dictionary, "frameTimeSec", in: 0...86_400) ?? 0
    self.init(x: x, y: y, diameterMm: confirmed ? (diameter ?? Self.defaultDiameterMm) : nil, frameTimeSec: frameTime)
  }
}

enum MovementOrientation {
  /// Vision orientation and clockwise display rotation for a track's preferred transform.
  static func from(transform t: CGAffineTransform) -> (orientation: CGImagePropertyOrientation, rotationDeg: Int) {
    let mirrored = t.a * t.d - t.b * t.c < 0
    // EXIF mirrors the sensor's x axis before rotation. Undo that reflection to read the true angle.
    let xAxis = mirrored ? CGVector(dx: -t.a, dy: -t.b) : CGVector(dx: t.a, dy: t.b)
    let degrees = Int((atan2(Double(xAxis.dy), Double(xAxis.dx)) * 180 / .pi).rounded())
    switch (degrees + 360) % 360 {
    case 90: return (mirrored ? .rightMirrored : .right, 90)
    case 180: return (mirrored ? .downMirrored : .down, 180)
    case 270: return (mirrored ? .leftMirrored : .left, 270)
    default: return (mirrored ? .upMirrored : .up, 0)
    }
  }

  static func uprightSize(width: Int, height: Int, orientation: CGImagePropertyOrientation) -> CGSize {
    switch orientation {
    case .left, .leftMirrored, .right, .rightMirrored: return CGSize(width: height, height: width)
    default: return CGSize(width: width, height: height)
    }
  }
}
