import CoreGraphics
import CoreImage
import CoreVideo
import ImageIO
import Vision

/// Constant-velocity Kalman filter for one image axis: position (pixels) and velocity (pixels per second)
/// with white-noise acceleration. Two independent axes equal one 2D filter with diagonal noise.
struct KalmanAxis {
  private(set) var position: Double
  private(set) var velocity: Double = 0
  private var p00: Double
  private var p01: Double = 0
  private var p11: Double

  init(position: Double, positionVariance: Double, velocityVariance: Double) {
    self.position = position
    p00 = positionVariance
    p11 = velocityVariance
  }

  mutating func predict(dt: Double, accelerationVariance q: Double) {
    position += velocity * dt
    let dt2 = dt * dt
    // P = F P Fᵀ + Q with F = [[1, dt], [0, 1]] and Q = q [[dt⁴/4, dt³/2], [dt³/2, dt²]].
    let n00 = p00 + 2 * dt * p01 + dt2 * p11 + q * dt2 * dt2 / 4
    let n01 = p01 + dt * p11 + q * dt2 * dt / 2
    let n11 = p11 + q * dt2
    p00 = n00; p01 = n01; p11 = n11
  }

  /// Squared innovation normalized by its variance for a position measurement.
  func normalizedInnovation(_ z: Double, measurementVariance r: Double) -> Double {
    let residual = z - position
    return residual * residual / (p00 + r)
  }

  mutating func update(_ z: Double, measurementVariance r: Double) {
    let s = p00 + r
    let k0 = p00 / s, k1 = p01 / s
    let residual = z - position
    position += k0 * residual
    velocity += k1 * residual
    // P = (I − K H) P with H = [1, 0].
    let n00 = (1 - k0) * p00
    let n01 = (1 - k0) * p01
    let n11 = p11 - k1 * p01
    p00 = n00; p01 = n01; p11 = n11
  }

  /// Bleeds velocity while the plate is unseen so a prediction cannot run away.
  mutating func damp(_ factor: Double) { velocity *= factor }

  mutating func clamp(to range: ClosedRange<Double>) { position = min(max(position, range.lowerBound), range.upperBound) }
}

/// 2D plate centre filter in upright pixel coordinates with chi-square gating of each measurement.
struct BarKalmanFilter {
  private var x: KalmanAxis
  private var y: KalmanAxis
  /// Acceleration variance (px²/s⁴) sized to frame scale: a loaded barbell rarely exceeds ~2 frame heights/s².
  let accelerationVariance: Double

  init(center: CGPoint, scale: Double) {
    let positionVariance = pow(scale * 0.01, 2)
    let velocityVariance = pow(scale * 0.5, 2)
    x = KalmanAxis(position: Double(center.x), positionVariance: positionVariance, velocityVariance: velocityVariance)
    y = KalmanAxis(position: Double(center.y), positionVariance: positionVariance, velocityVariance: velocityVariance)
    accelerationVariance = pow(scale * 2.0, 2)
  }

  var position: CGPoint { CGPoint(x: x.position, y: y.position) }

  mutating func predict(dt: Double) {
    x.predict(dt: dt, accelerationVariance: accelerationVariance)
    y.predict(dt: dt, accelerationVariance: accelerationVariance)
  }

  func mahalanobis(_ point: CGPoint, measurementVariance r: Double) -> Double {
    x.normalizedInnovation(Double(point.x), measurementVariance: r)
      + y.normalizedInnovation(Double(point.y), measurementVariance: r)
  }

  mutating func update(_ point: CGPoint, measurementVariance r: Double) {
    x.update(Double(point.x), measurementVariance: r)
    y.update(Double(point.y), measurementVariance: r)
  }

  mutating func coast(within size: CGSize) {
    x.damp(0.85); y.damp(0.85)
    x.clamp(to: 0...Double(size.width)); y.clamp(to: 0...Double(size.height))
  }
}

/// Initial plate estimate around the user's tap: the most circular closed contour that contains the tap,
/// else a fixed box. Only a contour measurement can calibrate scale.
enum PlateLocator {
  struct Estimate {
    let center: CGPoint
    let radius: CGFloat
    let method: PlateDetectionMethod
  }

  static func locate(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, imageSize: CGSize,
    tap: CGPoint) -> Estimate {
    let minDimension = min(imageSize.width, imageSize.height)
    let fallback = Estimate(center: tap, radius: minDimension * 0.09, method: .roiFallback)
    guard minDimension >= 32 else { return fallback }
    // A square search window keeps contour normalization isotropic. Shift rather than clip it at the edges.
    let side = (minDimension * 0.6).rounded()
    let originX = min(max(tap.x - side / 2, 0), imageSize.width - side)
    let originY = min(max(tap.y - side / 2, 0), imageSize.height - side)
    let window = CGRect(x: originX, y: originY, width: side, height: side)

    let oriented = CIImage(cvPixelBuffer: pixelBuffer).oriented(orientation)
    let upright = oriented.transformed(by: CGAffineTransform(translationX: -oriented.extent.minX, y: -oriented.extent.minY))
    // Core Image uses a lower-left origin.
    let ciWindow = CGRect(x: window.minX, y: imageSize.height - window.maxY, width: side, height: side)
    let crop = upright.cropped(to: ciWindow)
      .transformed(by: CGAffineTransform(translationX: -ciWindow.minX, y: -ciWindow.minY))
    let localTap = CGPoint(x: (tap.x - window.minX) / side, y: 1 - (tap.y - window.minY) / side)
    let minRadius = Double(minDimension * 0.03 / side)
    for darkOnLight in [true, false] {
      guard let circle = bestCircle(in: crop, containing: localTap, darkOnLight: darkOnLight,
        radius: minRadius...0.5) else { continue }
      let center = CGPoint(x: window.minX + circle.center.x * side, y: window.minY + (1 - circle.center.y) * side)
      return Estimate(center: center, radius: circle.radius * side, method: .contour)
    }
    return fallback
  }

  private static func bestCircle(in image: CIImage, containing tap: CGPoint, darkOnLight: Bool,
    radius allowed: ClosedRange<Double>) -> (center: CGPoint, radius: CGFloat)? {
    let request = VNDetectContoursRequest()
    request.contrastAdjustment = 1.6
    request.detectsDarkOnLight = darkOnLight
    request.maximumImageDimension = 512
    let handler = VNImageRequestHandler(ciImage: image, options: [:])
    guard (try? handler.perform([request])) != nil, let observation = request.results?.first else { return nil }
    var best: (center: CGPoint, radius: CGFloat, score: Double)?
    for index in 0..<observation.contourCount {
      guard let contour = try? observation.contour(at: index), contour.pointCount >= 16,
        let circle = try? VNGeometryUtils.boundingCircle(for: contour) else { continue }
      let radius = circle.radius
      guard allowed.contains(radius) else { continue }
      let center = CGPoint(x: circle.center.x, y: circle.center.y)
      guard hypot(Double(tap.x - center.x), Double(tap.y - center.y)) <= radius * 1.05 else { continue }
      var area = 0.0
      guard (try? VNGeometryUtils.calculateArea(&area, for: contour, orientedArea: false)) != nil else { continue }
      let circularity = area / (Double.pi * radius * radius)
      guard circularity >= 0.55 else { continue }
      // Prefer the outer rim: among round contours around the tap, the larger one is the plate edge.
      let score = circularity * radius
      if score > (best?.score ?? 0) { best = (center, CGFloat(radius), score) }
    }
    return best.map { ($0.center, $0.radius) }
  }
}

/// Tracks the tapped plate frame to frame with VNTrackObjectRequest, smooths it with a constant-velocity
/// Kalman filter, rejects implausible jumps and marks unseen frames occluded. Use from one serial queue.
final class PlateTracker {
  static let minimumConfidence: Float = 0.3
  static let maximumGapSec = 0.5

  private let anchor: PlateAnchor
  private(set) var calibration = PlateCalibration.none
  private(set) var started = false
  var trackingLevel: VNRequestTrackingLevel {
    didSet { request?.trackingLevel = trackingLevel }
  }

  private var sequence = VNSequenceRequestHandler()
  private var request: VNTrackObjectRequest?
  private var seedSize = CGSize.zero
  private var filter: BarKalmanFilter?
  private var imageSize = CGSize.zero
  private var lastTimestamp = 0.0
  private var lastAcceptedTimestamp = 0.0
  private var lastRejected: CGPoint?
  private var rejectedStreak = 0

  init(anchor: PlateAnchor, trackingLevel: VNRequestTrackingLevel) {
    self.anchor = anchor
    self.trackingLevel = trackingLevel
  }

  /// Seeds the tracker on the tapped frame and returns its first point.
  func start(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double) -> BarTrackPoint {
    imageSize = MovementOrientation.uprightSize(width: CVPixelBufferGetWidth(pixelBuffer),
      height: CVPixelBufferGetHeight(pixelBuffer), orientation: orientation)
    let tap = CGPoint(x: anchor.x * Double(imageSize.width), y: anchor.y * Double(imageSize.height))
    let estimate = PlateLocator.locate(pixelBuffer, orientation: orientation, imageSize: imageSize, tap: tap)
    let side = estimate.radius * 2
    let box = CGRect(x: estimate.center.x - side / 2, y: estimate.center.y - side / 2, width: side, height: side)
      .intersection(CGRect(origin: .zero, size: imageSize))
    let normalizedBox = CGRect(x: box.minX / imageSize.width, y: box.minY / imageSize.height,
      width: box.width / imageSize.width, height: box.height / imageSize.height)
    seedSize = normalizedBox.size
    seed(at: estimate.center)
    filter = BarKalmanFilter(center: estimate.center, scale: Double(max(imageSize.width, imageSize.height)))
    let measured = estimate.method == .contour
    let pixelsPerMeter = anchor.diameterMm.flatMap { measured ? Double(side) / ($0 / 1000) : nil }
    calibration = PlateCalibration(calibrated: pixelsPerMeter != nil, confirmedDiameterMm: anchor.diameterMm,
      pixelsPerMeter: pixelsPerMeter, detection: estimate.method, initialBox: normalizedBox, referenceSize: imageSize)
    started = true
    lastTimestamp = timestampSec
    lastAcceptedTimestamp = timestampSec
    return BarTrackPoint(timestampSec: timestampSec, x: Double(estimate.center.x / imageSize.width),
      y: Double(estimate.center.y / imageSize.height), confidence: measured ? 1 : 0.5, source: .tracked)
  }

  func track(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double) -> BarTrackPoint {
    guard started, var filter else { return .occluded(timestampSec) }
    let dt = min(max(timestampSec - lastTimestamp, 1.0 / 240), 0.5)
    lastTimestamp = timestampSec
    filter.predict(dt: dt)
    defer { self.filter = filter }

    var measurement: (point: CGPoint, confidence: Double)?
    if let request {
      do {
        try sequence.perform([request], on: pixelBuffer, orientation: orientation)
        if let observation = request.results?.first as? VNDetectedObjectObservation {
          request.inputObservation = observation
          if observation.confidence >= Self.minimumConfidence {
            // Vision boxes use a lower-left origin.
            let box = observation.boundingBox
            measurement = (CGPoint(x: box.midX * imageSize.width, y: (1 - box.midY) * imageSize.height),
              Double(observation.confidence))
          }
        }
      } catch {
        self.request = nil
      }
    }

    let scale = Double(max(imageSize.width, imageSize.height))
    if let measurement {
      let sigma = scale * 0.004 * (1 + 2 * (1 - measurement.confidence))
      let variance = sigma * sigma
      let predicted = filter.position
      let jump = hypot(Double(measurement.point.x - predicted.x), Double(measurement.point.y - predicted.y))
      // A barbell moves under ~2 frame heights per second; Vision trackers jump to look-alike plates faster.
      let maxStep = scale * (2.0 * dt + 0.02)
      if filter.mahalanobis(measurement.point, measurementVariance: variance) <= 16, jump <= maxStep {
        filter.update(measurement.point, measurementVariance: variance)
        rejectedStreak = 0
        lastRejected = nil
        lastAcceptedTimestamp = timestampSec
        return point(filter.position, timestampSec, measurement.confidence)
      }
      // Re-lock only on a consistent run of rejected measurements, never on one spike.
      if let previous = lastRejected,
        hypot(Double(measurement.point.x - previous.x), Double(measurement.point.y - previous.y)) <= maxStep {
        rejectedStreak += 1
      } else {
        rejectedStreak = 1
      }
      lastRejected = measurement.point
      if rejectedStreak >= 4 {
        filter = BarKalmanFilter(center: measurement.point, scale: scale)
        rejectedStreak = 0
        lastRejected = nil
        lastAcceptedTimestamp = timestampSec
        return point(measurement.point, timestampSec, measurement.confidence * 0.5)
      }
    }

    filter.coast(within: imageSize)
    // After a sustained loss, re-seed Vision at the last filtered position with the original box size.
    if timestampSec - lastAcceptedTimestamp >= 0.6 || request == nil {
      seed(at: filter.position)
      lastAcceptedTimestamp = timestampSec
    }
    return .occluded(timestampSec)
  }

  /// Releases Vision tracker state.
  func finish() {
    request = nil
    sequence = VNSequenceRequestHandler()
  }

  private func seed(at center: CGPoint) {
    let width = seedSize.width, height = seedSize.height
    let x = min(max(center.x / imageSize.width - width / 2, 0), max(1 - width, 0))
    let yTop = min(max(center.y / imageSize.height - height / 2, 0), max(1 - height, 0))
    let box = CGRect(x: x, y: 1 - yTop - height, width: width, height: height)
    let next = VNTrackObjectRequest(detectedObjectObservation: VNDetectedObjectObservation(boundingBox: box))
    next.trackingLevel = trackingLevel
    // A fresh handler drops any previous tracker so Vision's tracker limit is never reached.
    sequence = VNSequenceRequestHandler()
    request = next
  }

  private func point(_ position: CGPoint, _ timestampSec: Double, _ confidence: Double) -> BarTrackPoint {
    BarTrackPoint(timestampSec: timestampSec, x: Double(min(max(position.x / imageSize.width, 0), 1)),
      y: Double(min(max(position.y / imageSize.height, 0), 1)), confidence: confidence, source: .tracked)
  }

  /// Linearly fills occluded runs no longer than `maxGapSec` between two positioned points. Longer gaps stay
  /// occluded so a lost plate is never drawn as a confident path.
  static func fillingShortGaps(_ points: [BarTrackPoint], maxGapSec: Double = maximumGapSec) -> [BarTrackPoint] {
    var result = points
    var index = 0
    while index < result.count {
      guard result[index].source == .occluded else { index += 1; continue }
      let gapStart = index
      while index < result.count, result[index].source == .occluded { index += 1 }
      guard gapStart > 0, index < result.count,
        let before = result[gapStart - 1].location, let after = result[index].location else { continue }
      let start = result[gapStart - 1], end = result[index]
      let span = end.timestampSec - start.timestampSec
      guard span > 0, span <= maxGapSec + 1e-6 else { continue }
      let confidence = 0.5 * min(start.confidence, end.confidence)
      for fill in gapStart..<index {
        let fraction = (result[fill].timestampSec - start.timestampSec) / span
        result[fill] = BarTrackPoint(timestampSec: result[fill].timestampSec,
          x: Double(before.x + (after.x - before.x) * fraction), y: Double(before.y + (after.y - before.y) * fraction),
          confidence: confidence, source: .interpolated)
      }
    }
    return result
  }
}
