// The Simulator has no camera. For checking screens there, and only there, this draws a labelled stick figure that
// follows the scan's instructions. This whole file is compiled out of every device build, and even in the Simulator it
// stays off unless the app is launched with FORM_SYNTHETIC_BODY_FEED set. Its frames name a synthetic device, so the app
// labels any result a sample and refuses to save it. It says nothing about how a real camera or Vision behaves.
#if targetEnvironment(simulator)
import CoreText
import UIKit

final class PhotoSyntheticSource: PhotoSource {
  /// `1` follows every instruction, `arms_down` never raises its arms, `tilted` props the phone at an angle.
  private static let scene = ProcessInfo.processInfo.environment["FORM_SYNTHETIC_BODY_FEED"]
  static var isRequested: Bool { scene?.isEmpty == false }

  private static let width = 1440, height = 1920
  private static let lens = PhotoIntrinsics(fx: 1390, fy: 1390, cx: 720, cy: 960)
  private let drawn = Reader()
  private let frames = DispatchQueue(label: "form.photo.synthetic", qos: .userInitiated)
  private var timer: DispatchSourceTimer?
  private var deliver: ((PhotoInput) -> Void)?
  private var view: String?
  private var turns = 0
  private var since = ProcessInfo.processInfo.systemUptime
  private weak var screen: CALayer?

  var reader: PhotoFrameReader { drawn }
  var isRunning: Bool { timer != nil }

  func start(_ deliver: @escaping (PhotoInput) -> Void, lost: @escaping () -> Void) throws {
    self.deliver = deliver
    let timer = DispatchSource.makeTimerSource(queue: frames)
    timer.schedule(deadline: .now(), repeating: 1.0 / 15)
    timer.setEventHandler { [weak self] in self?.tick() }
    self.timer = timer
    timer.resume()
  }
  func stop() -> Bool {
    timer?.cancel(); timer = nil
    frames.sync { deliver = nil }
    return true
  }
  func attach(to view: FormPhotoLiveView) {
    let layer = CALayer()
    layer.contentsGravity = .resizeAspectFill; layer.masksToBounds = true
    view.install(layer) {}
    frames.async { self.screen = layer }
  }
  func signal(_ kind: PhotoSignal) {}
  /// The figure moves when the scan asks for another view.
  func follow(_ next: String) {
    frames.async {
      guard next != self.view else { return }
      if self.view != nil { self.turns += 1 }
      self.view = next; self.since = ProcessInfo.processInfo.systemUptime
    }
  }

  private func tick() {
    let now = ProcessInfo.processInfo.systemUptime
    let figure = Figure.at(now - since, view: view ?? "front", first: turns == 0, raisesArms: Self.scene != "arms_down", clock: now)
    guard let pixels = draw(figure) else { return }
    let tilted = Self.scene == "tilted"
    let capture: [String: Any] = ["motion": "measured", "pitchDeg": tilted ? -8.0 : 0.4, "rollDeg": -0.3, "zoomFactor": 1.0,
      "lensType": "rear_wide", "deviceModel": "synthetic-simulator-feed"]
    drawn.found = figure.detection(lens: Self.lens, width: Self.width, height: Self.height, view: view ?? "front")
    deliver?(PhotoInput(pixels: pixels, orientation: .up, intrinsics: Self.lens, capture: capture, time: now))
    guard let screen, let picture = drawn.picture(pixels) else { return }
    DispatchQueue.main.async { CATransaction.begin(); CATransaction.setDisableActions(true); screen.contents = picture; CATransaction.commit() }
  }

  private func draw(_ figure: Figure) -> CVPixelBuffer? {
    var made: CVPixelBuffer?
    let options = [kCVPixelBufferCGImageCompatibilityKey: true, kCVPixelBufferCGBitmapContextCompatibilityKey: true,
      kCVPixelBufferIOSurfacePropertiesKey: [String: Any]()] as CFDictionary
    CVPixelBufferCreate(nil, Self.width, Self.height, kCVPixelFormatType_32BGRA, options, &made)
    guard let pixels = made else { return nil }
    CVPixelBufferLockBaseAddress(pixels, []); defer { CVPixelBufferUnlockBaseAddress(pixels, []) }
    guard let context = CGContext(data: CVPixelBufferGetBaseAddress(pixels), width: Self.width, height: Self.height, bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(pixels), space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue) else { return nil }
    let size = CGSize(width: Self.width, height: Self.height)
    context.setFillColor(gray: 0.72, alpha: 1); context.fill(CGRect(origin: .zero, size: size))
    context.setFillColor(gray: 0.55, alpha: 1); context.fill(CGRect(x: 0, y: 0, width: size.width, height: size.height * 0.26))
    let label = NSAttributedString(string: "SYNTHETIC FIGURE · NOT A CAMERA", attributes: [
      NSAttributedString.Key(kCTFontAttributeName as String): UIFont.boldSystemFont(ofSize: 60),
      NSAttributedString.Key(kCTForegroundColorAttributeName as String): UIColor.black.cgColor])
    context.textPosition = CGPoint(x: 120, y: 40)
    CTLineDraw(CTLineCreateWithAttributedString(label), context)
    guard figure.present else { return pixels }
    func at(_ name: String) -> CGPoint {
      let p = figure.project(figure.joints[name]!, lens: Self.lens)
      return CGPoint(x: p.x, y: size.height - p.y)
    }
    let scale = Self.lens.fy / figure.distance
    context.setLineCap(.round); context.setLineJoin(.round); context.setStrokeColor(red: 0.2, green: 0.28, blue: 0.42, alpha: 1)
    func line(_ names: [String], _ metres: Double) {
      context.setLineWidth(metres * scale); context.addLines(between: names.map(at)); context.strokePath()
    }
    for side in ["left", "right"] {
      line(["\(side)Hip", "\(side)Knee", "\(side)Ankle"], 0.13)
      line(["\(side)Shoulder", "\(side)Elbow", "\(side)Wrist"], 0.08)
    }
    line(["leftShoulder", "rightShoulder", "rightHip", "leftHip", "leftShoulder"], 0.15)
    context.setFillColor(red: 0.2, green: 0.28, blue: 0.42, alpha: 1)
    let head = at("nose"), radius = 0.11 * scale
    context.fillEllipse(in: CGRect(x: head.x - radius, y: head.y - radius * 0.9, width: radius * 2, height: radius * 2.4))
    return pixels
  }

  /// Knows where the figure is because it drew it. Cropping and scaling still run for real.
  private final class Reader: PhotoFrameReader {
    var found = PhotoDetection()
    private let vision = FormPhotoVision()
    func detect(_ input: PhotoInput, view: String) throws -> PhotoDetection { found }
    func detect(_ image: CVPixelBuffer, crop: PhotoCrop, view: String) throws -> PhotoDetection {
      var result = found
      result.joints = found.joints.compactMapValues { point in
        let x = (point.x * Double(PhotoSyntheticSource.width) - Double(crop.x)) / Double(crop.width)
        let y = (point.y * Double(PhotoSyntheticSource.height) - Double(crop.y)) / Double(crop.height)
        return (0...1).contains(x) && (0...1).contains(y) ? PhotoPoint(x: x, y: y, confidence: point.confidence) : nil
      }
      return result
    }
    func detect(_ frame: PhotoLeasedFrame) throws -> PhotoDetection { frame.known ?? PhotoDetection() }
    func render(_ input: PhotoInput, crop: PhotoCrop, width: Int, height: Int) -> CVPixelBuffer? {
      vision.render(input, crop: crop, width: width, height: height)
    }
    func picture(_ image: CVPixelBuffer) -> CGImage? { vision.picture(image) }
  }

  /// A made-up 1.75 m figure. Metres from the point on the floor below it, seen by a phone at hip height.
  private struct Figure {
    var present = true
    var distance = 3.1
    var joints: [String: CGPoint] = [:]
    private static let phoneHeight = 0.93

    static func at(_ time: Double, view: String, first: Bool, raisesArms: Bool, clock: Double) -> Figure {
      func ramp(_ from: Double, _ to: Double) -> Double { min(1, max(0, (time - from) / (to - from))) }
      var figure = Figure(), aside = 0.0, turn = 0.0, arms = 0.0
      if view == "side" { turn = ramp(1, 2.5); arms = raisesArms ? 1 - ramp(0, 1) : 0 }
      else if first { figure.distance = 1.7 + 1.4 * ramp(1, 4); arms = raisesArms ? ramp(5, 6.5) : 0 }
      else {
        // Out of view, then back to the same spot.
        turn = 1 - ramp(0, 1); aside = 2.2 * (ramp(1, 3) - ramp(4.5, 6.5)); arms = raisesArms ? ramp(7, 8) : 0
      }
      figure.present = aside < 1.9
      let sway = 0.004 * sin(clock * 2.1), facing = cos(turn * .pi / 2)
      func set(_ name: String, _ across: Double, _ up: Double, depth: Double = 0) {
        figure.joints[name] = CGPoint(x: aside + sway + across * facing + depth * (1 - facing), y: up)
      }
      set("nose", 0, 1.62, depth: 0.06)
      let droop = (1 - arms) * 80 * .pi / 180
      for (side, sign) in [("left", 1.0), ("right", -1.0)] {
        let far = side == "left" ? 0.01 : 0
        set("\(side)Shoulder", 0.18 * sign, 1.43, depth: far)
        set("\(side)Elbow", (0.18 + 0.28 * cos(droop)) * sign, 1.43 - 0.28 * sin(droop), depth: far)
        set("\(side)Wrist", (0.18 + 0.53 * cos(droop)) * sign, 1.43 - 0.53 * sin(droop), depth: far)
        set("\(side)Hip", 0.11 * sign, 0.93, depth: far)
        set("\(side)Knee", 0.11 * sign, 0.50, depth: far)
        set("\(side)Ankle", 0.11 * sign, 0.08, depth: far)
      }
      return figure
    }

    func project(_ joint: CGPoint, lens: PhotoIntrinsics) -> CGPoint {
      CGPoint(x: lens.cx + lens.fx * joint.x / distance, y: lens.cy + lens.fy * (Self.phoneHeight - joint.y) / distance)
    }

    func detection(lens: PhotoIntrinsics, width: Int, height: Int, view: String) -> PhotoDetection {
      guard present else { return PhotoDetection() }
      var found = PhotoDetection(people: 1, poses: 1, aligned: true, confidence: 0.93)
      for (name, joint) in joints where view == "front" || !(name.hasSuffix("Elbow") || name.hasSuffix("Wrist")) {
        let point = project(joint, lens: lens), x = point.x / Double(width), y = point.y / Double(height)
        guard (0...1).contains(x), (0...1).contains(y) else { continue }
        found.joints[name] = PhotoPoint(x: x, y: y, confidence: view == "side" && name.hasPrefix("left") ? 0.6 : 0.93)
      }
      return found
    }
  }
}
#endif
