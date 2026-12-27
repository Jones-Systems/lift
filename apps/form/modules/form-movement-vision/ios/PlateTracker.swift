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

/// Prefer a closed contour containing the tap. A partial rim may guide the
/// fallback box, but only a contour measurement can calibrate scale.
enum PlateLocator {
  struct Estimate {
    let center: CGPoint
    let radius: CGFloat
    let method: PlateDetectionMethod
    let patchLimit: CGFloat?
  }

  static func locate(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, imageSize: CGSize,
    tap: CGPoint) -> Estimate {
    let minDimension = min(imageSize.width, imageSize.height)
    let fallback = Estimate(center: tap, radius: minDimension * 0.09, method: .roiFallback, patchLimit: nil)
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
      return Estimate(center: center, radius: circle.radius * side, method: .contour,
        patchLimit: circle.radius * side)
    }
    if let rim = PlateLuma.read(pixelBuffer, orientation, { nearbyRim($0, near: tap) }),
      hypot(rim.center.x - tap.x, rim.center.y - tap.y) > fallback.radius / 2 {
      // On a small target the usual patch may follow more rack than sleeve.
      // Keep the box uncalibrated even if the tap was corrected.
      return Estimate(center: rim.center, radius: fallback.radius, method: .roiFallback,
        patchLimit: rim.radius < fallback.radius ? fallback.radius : nil)
    }
    return fallback
  }

  // A rim may be interrupted or cropped. Look for an intensity step of the same
  // polarity around a circle, capping each ray so one hard edge can't dominate.
  private static func nearbyRim(_ image: PlateLuma, near tap: CGPoint) -> (center: CGPoint, radius: CGFloat)? {
    let scale = Double(min(image.width, image.height))
    let contrastCap = 36
    let rayCount = 32
    let directions = (0..<rayCount).map { i in
      let angle = Double(i) * .pi / Double(rayCount / 2)
      return (cos(angle), sin(angle))
    }
    var best = 0.0
    var rim: (center: CGPoint, radius: CGFloat)?
    var radius = scale * 0.05
    while radius <= scale * 0.31 {
      let rays = directions.map { u, v in
        (Int((u * radius * 0.88).rounded()), Int((v * radius * 0.88).rounded()),
          Int((u * radius * 1.12).rounded()), Int((v * radius * 1.12).rounded()))
      }
      // A sixth of a radius per step, out to 1 2/3 radii from the tap.
      for j in -10...10 {
        let y = Int((tap.y + Double(j) * radius / 6).rounded())
        guard (0..<image.height).contains(y) else { continue }
        for i in -10...10 where i * i + j * j <= 100 {
          let x = Int((tap.x + Double(i) * radius / 6).rounded())
          guard (0..<image.width).contains(x) else { continue }
          var sum = 0
          for (a, b, c, d) in rays {
            guard (0..<image.width).contains(x + c), (0..<image.height).contains(y + d) else { continue }
            // Both inner coordinates lie between the checked centre and outer sample.
            let inner = image.pixels[(x + a) * image.dx + (y + b) * image.dy]
            let outer = image.pixels[(x + c) * image.dx + (y + d) * image.dy]
            sum += min(contrastCap, max(-contrastCap, Int(outer) - Int(inner)))
          }
          // Prefer closer rings by up to a tenth of the normalized contrast.
          let strength = Double(abs(sum)) / Double(contrastCap * rays.count)
          let score = strength - 0.001 * Double(i * i + j * j)
          if score > best {
            best = score
            rim = (CGPoint(x: x, y: y), radius)
          }
        }
      }
      radius *= 1.12
    }
    return best >= 0.46 ? rim : nil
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

/// The two camera paths supply 420f. Address the luma plane in display coordinates without
/// rotating a frame or retaining the camera buffer beyond the read lock.
private struct PlateLuma {
  let pixels: UnsafePointer<UInt8>
  let width: Int, height: Int
  let dx: Int, dy: Int

  static func read<T>(_ buffer: CVPixelBuffer, _ orientation: CGImagePropertyOrientation,
    _ body: (PlateLuma) -> T?) -> T? {
    guard CVPixelBufferGetPixelFormatType(buffer) == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange,
      CVPixelBufferLockBaseAddress(buffer, .readOnly) == kCVReturnSuccess else { return nil }
    defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
    guard let base = CVPixelBufferGetBaseAddressOfPlane(buffer, 0) else { return nil }
    let w = CVPixelBufferGetWidthOfPlane(buffer, 0), h = CVPixelBufferGetHeightOfPlane(buffer, 0)
    let stride = CVPixelBufferGetBytesPerRowOfPlane(buffer, 0)
    guard w > 0, h > 0, stride >= w else { return nil }
    let last = (h - 1) * stride, right = w - 1
    let origin: Int, dx: Int, dy: Int
    switch orientation {
    case .up: (origin, dx, dy) = (0, 1, stride)
    case .upMirrored: (origin, dx, dy) = (right, -1, stride)
    case .down: (origin, dx, dy) = (last + right, -1, -stride)
    case .downMirrored: (origin, dx, dy) = (last, 1, -stride)
    case .right: (origin, dx, dy) = (last, -stride, 1)
    case .left: (origin, dx, dy) = (right, stride, -1)
    case .leftMirrored: (origin, dx, dy) = (0, stride, 1)
    case .rightMirrored: (origin, dx, dy) = (last + right, -stride, -1)
    @unknown default: return nil
    }
    let size = MovementOrientation.uprightSize(width: w, height: h, orientation: orientation)
    return body(PlateLuma(pixels: UnsafePointer(base.assumingMemoryBound(to: UInt8.self) + origin),
      width: Int(size.width), height: Int(size.height), dx: dx, dy: dy))
  }
}

/// Match the sleeve inside the rim. A larger box can contain stationary rack or floor edges.
/// Keep the tap unchanged for recovery, even when the plate turns during a continuous track.
private struct PlatePatch {
  private static let minimumVariance = 36.0
  let step: Int
  let origin: CGPoint
  private let samples: [(x: Int, y: Int)]
  private let allowedX: Range<Int>, allowedY: Range<Int>
  private let seed: [Double]
  private var recent: [Double]

  init?(_ image: PlateLuma, center: CGPoint, rim: CGFloat?) {
    let x = min(Int(center.x.rounded()), image.width - 1)
    let y = min(Int(center.y.rounded()), image.height - 1)
    let edge = min(x, y, image.width - 1 - x, image.height - 1 - y)
    // Leave room for movement near a border. A cropped sleeve still has useful texture
    // on its visible side. Never use this approximate patch size for calibration.
    let limit = Double(min(image.width, image.height)) / 6
    let radius = min(rim ?? limit, limit)
    let step = max(1, Int(min(radius, max(radius / 2, Double(edge) * 0.65)) / 10))
    var samples = [(x: Int, y: Int)]()
    for j in -10...10 {
      for i in -10...10 where i * i + j * j <= 100 {
        let u = i * step, v = j * step
        if (0..<image.width).contains(x + u), (0..<image.height).contains(y + v) {
          samples.append((u, v))
        }
      }
    }
    guard samples.count >= 120,
      let left = samples.map(\.x).min(), let right = samples.map(\.x).max(),
      let top = samples.map(\.y).min(), let bottom = samples.map(\.y).max() else { return nil }
    // Check the entire footprint once per candidate, before any pointer access.
    allowedX = -left..<(image.width - right)
    allowedY = -top..<(image.height - bottom)
    self.step = step
    origin = center
    self.samples = samples
    let values = samples.map { Double(image.pixels[(x + $0.x) * image.dx + (y + $0.y) * image.dy]) }
    guard let patch = Self.normalized(values) else { return nil }
    seed = patch
    recent = patch
  }

  // Zero mean, unit length for normalized cross-correlation. Reject flat regions
  // (less than six luma levels of standard deviation) before dividing.
  private static func normalized(_ values: [Double]) -> [Double]? {
    let n = Double(values.count)
    let mean = values.reduce(0, +) / n
    let centered = values.map { $0 - mean }
    let energy = centered.reduce(0) { $0 + $1 * $1 }
    guard energy > Self.minimumVariance * n else { return nil }
    return centered.map { $0 / sqrt(energy) }
  }

  mutating func match(_ image: PlateLuma, near prediction: CGPoint, recovering: Bool, fast: Bool, atOrigin: Bool = false)
    -> (point: CGPoint, confidence: Double)? {
    let offsets = samples.map { $0.x * image.dx + $0.y * image.dy }
    let template = recovering ? seed : recent
    let n = Double(template.count)
    let minimum = recovering ? 0.8 : 0.65
    let margin = recovering ? 0.05 : 0.02
    var peaks = [(x: Int, y: Int, score: Double)]()
    var best = 0.0
    var bx = Int(prediction.x.rounded()), by = Int(prediction.y.rounded())
    func search(_ radius: Int, _ spacing: Int) {
      let cx = bx, cy = by
      for j in -radius...radius {
        let y = cy + j * spacing
        guard allowedY.contains(y) else { continue }
        for i in -radius...radius {
          let x = cx + i * spacing
          guard allowedX.contains(x) else { continue }
          let p = image.pixels + x * image.dx + y * image.dy
          var sum = 0.0, squares = 0.0, dot = 0.0
          for k in offsets.indices {
            let value = Double(p[offsets[k]])
            sum += value
            squares += value * value
            dot += template[k] * value
          }
          let energy = squares - sum * sum / n
          guard energy > Self.minimumVariance * n else { continue }
          let score = dot / sqrt(energy)
          if score >= minimum - margin { peaks.append((x, y, score)) }
          if score > best { best = score; bx = x; by = y }
        }
      }
    }
    // The coarse search stays bounded at camera resolutions. Refine down to one pixel.
    // Look beyond the allowed return area as well, to detect competing sleeves.
    search(atOrigin ? 24 : (fast ? 8 : 12), step)
    var spacing = step
    while spacing > 1 {
      spacing = (spacing + 1) / 2
      search(2, spacing)
    }
    // A second, similarly strong match away from this peak makes identity ambiguous.
    guard best >= minimum, !peaks.contains(where: {
      $0.score >= best - margin && max(abs($0.x - bx), abs($0.y - by)) > 4 * step
    }) else { return nil }
    // Refresh only a well-matched changing view. Never learn a marginal match or overwrite the seed.
    if recovering || (0.75..<0.9).contains(best) {
      let p = image.pixels + bx * image.dx + by * image.dy
      if let patch = Self.normalized(offsets.map({ Double(p[$0]) })) {
        // Keep a small contribution from the original view. A chain of individually
        // plausible updates can otherwise walk away from the sleeve.
        let blend = patch.indices.map { 0.8 * patch[$0] + 0.2 * seed[$0] }
        let norm = sqrt(blend.reduce(0) { $0 + $1 * $1 })
        recent = blend.map { $0 / norm }
      }
    }
    return (CGPoint(x: bx, y: by), min(1, best))
  }
}

/// Optional check for lifts that begin with the hands on the bar. Follow the
/// same wrist across a short run of reliable observations. No clock alone can
/// distinguish a stationary rack from a pause on the floor.
private struct WristRise {
  private var baseline: MovementJoint?
  private var resting = 0
  private var raised = 0

  mutating func observe(_ joint: MovementJoint?) -> Bool {
    guard let joint, joint.confidence >= 0.6,
      (0...1).contains(joint.x), (0...1).contains(joint.y) else {
      self = WristRise()
      return false
    }
    guard let baseline, abs(joint.x - baseline.x) <= 0.1 else {
      self = WristRise(baseline: joint, resting: 1)
      return false
    }
    let rise = baseline.y - joint.y
    if resting < 3 {
      if abs(rise) <= 0.02 {
        resting += 1
      } else {
        self = WristRise(baseline: joint, resting: 1)
      }
    } else {
      raised = rise >= 0.05 ? raised + 1 : 0
    }
    return raised >= 3
  }
}

/// Track the tapped plate in upright pixels on one serial queue. Bound the search with
/// the motion model: a prediction is never evidence that the sleeve is visible.
final class PlateTracker {
  static let maximumGapSec = 0.5
  private let anchor: PlateAnchor
  private(set) var calibration = PlateCalibration.none
  private(set) var started = false
  var trackingLevel: VNRequestTrackingLevel
  private var patch: PlatePatch?
  private var leftWrist = WristRise()
  private var rightWrist = WristRise()
  private var hasMovedFromStart = false
  /// A contradictory wrist rise invalidates this lock until a new start.
  private(set) var rejectedByWrist = false
  private var filter: BarKalmanFilter?
  private var imageSize = CGSize.zero
  private var lastTimestamp = 0.0
  private var lastAcceptedTimestamp = 0.0
  private var recovering = false
  private var pendingReturn: (point: CGPoint, frames: Int)?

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
    patch = PlateLuma.read(pixelBuffer, orientation) {
      PlatePatch($0, center: estimate.center, rim: estimate.patchLimit)
    }
    recovering = false
    pendingReturn = nil
    leftWrist = WristRise()
    rightWrist = WristRise()
    hasMovedFromStart = false
    rejectedByWrist = false
    filter = BarKalmanFilter(center: estimate.center, scale: Double(max(imageSize.width, imageSize.height)))
    let measured = estimate.method == .contour
    let pixelsPerMeter = anchor.diameterMm.flatMap { measured ? Double(side) / ($0 / 1000) : nil }
    calibration = PlateCalibration(calibrated: pixelsPerMeter != nil, confirmedDiameterMm: anchor.diameterMm,
      pixelsPerMeter: pixelsPerMeter, detection: estimate.method, initialBox: normalizedBox, referenceSize: imageSize)
    started = true
    lastTimestamp = timestampSec
    lastAcceptedTimestamp = timestampSec
    guard patch != nil else { return .occluded(timestampSec) }
    return BarTrackPoint(timestampSec: timestampSec, x: Double(estimate.center.x / imageSize.width),
      y: Double(estimate.center.y / imageSize.height), confidence: measured ? 1 : 0.5, source: .tracked)
  }

  /// Supply a synchronized pose only for lifts that start with a grip on the bar.
  func track(_ pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, timestampSec: Double,
    pose: MovementPoseFrame? = nil) -> BarTrackPoint {
    guard started, var filter, timestampSec.isFinite, timestampSec > lastTimestamp else {
      recovering = true
      pendingReturn = nil
      return .occluded(timestampSec)
    }
    let dt = min(max(timestampSec - lastTimestamp, 1.0 / 240), Self.maximumGapSec)
    lastTimestamp = timestampSec
    filter.predict(dt: dt)
    defer { self.filter = filter }

    let elapsed = timestampSec - lastAcceptedTimestamp
    let scale = Double(max(imageSize.width, imageSize.height))
    let variance = pow(scale * 0.001, 2)
    // After a long gap the prediction is stale. Only look for the original view at
    // the original tap, where the plate can settle between reps. Never search the frame.
    let longLoss = elapsed > Self.maximumGapSec
    if dt > 0.1 { pendingReturn = nil }
    recovering = recovering || dt > 0.1 || longLoss
    guard var candidate = patch,
      let match = PlateLuma.read(pixelBuffer, orientation, { image -> (point: CGPoint, confidence: Double)? in
        guard CGSize(width: image.width, height: image.height) == imageSize else { return nil }
        return candidate.match(image, near: longLoss ? candidate.origin : filter.position, recovering: recovering,
          fast: trackingLevel == .fast, atOrigin: longLoss)
      }) else {
      pendingReturn = nil
      recovering = true
      filter.coast(within: imageSize)
      return .occluded(timestampSec)
    }

    if longLoss {
      guard confirmReturn(match.point, confidence: match.confidence, patch: candidate) else {
        filter.coast(within: imageSize)
        return .occluded(timestampSec)
      }
      filter = BarKalmanFilter(center: match.point, scale: scale)
    } else {
      guard (!recovering || filter.mahalanobis(match.point, measurementVariance: variance) <= 16),
        hypot(match.point.x - filter.position.x, match.point.y - filter.position.y) <= scale * (2 * dt + 0.02)
      else {
        recovering = true
        filter.coast(within: imageSize)
        return .occluded(timestampSec)
      }
      filter.update(match.point, measurementVariance: variance)
    }
    // Compare each wrist only during the initial stationary lock. Once
    // the plate moves, later pauses and returns cannot disqualify it.
    if !hasMovedFromStart {
      hasMovedFromStart = hypot(match.point.x - candidate.origin.x, match.point.y - candidate.origin.y)
        > min(imageSize.width, imageSize.height) * 0.025
      if recovering {
        leftWrist = WristRise()
        rightWrist = WristRise()
      }
      if !hasMovedFromStart, let pose, abs(pose.timestampSec - timestampSec) < 0.001 {
        let left = leftWrist.observe(pose.joints["leftWrist"])
        let right = rightWrist.observe(pose.joints["rightWrist"])
        if left || right {
          rejectedByWrist = true
          patch = nil
          return .occluded(timestampSec)
        }
      } else {
        leftWrist = WristRise()
        rightWrist = WristRise()
      }
    }
    patch = candidate
    recovering = false
    lastAcceptedTimestamp = timestampSec
    return point(filter.position, timestampSec, match.confidence)
  }

  /// Require four consecutive, distinct matches near the tap. Compare with the first
  /// position, not the last, so a passing object cannot walk the acceptance window.
  private func confirmReturn(_ point: CGPoint, confidence: Double, patch: PlatePatch) -> Bool {
    let step = CGFloat(patch.step)
    guard confidence >= 0.85, hypot(point.x - patch.origin.x, point.y - patch.origin.y) <= 8 * step else {
      pendingReturn = nil
      return false
    }
    guard let pending = pendingReturn, hypot(point.x - pending.point.x, point.y - pending.point.y) <= 2 * step else {
      pendingReturn = (point, 1)
      return false
    }
    if pending.frames < 3 {
      pendingReturn = (pending.point, pending.frames + 1)
      return false
    }
    pendingReturn = nil
    return true
  }

  func finish() {
    patch = nil
    filter = nil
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
