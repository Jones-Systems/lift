@preconcurrency import AVFoundation
import ExpoModulesCore
import QuartzCore
import UIKit

/// Maps normalized upright-frame coordinates to the view and back for an aspect-fill preview.
struct MovementAspectFill {
  let frame: CGSize
  let bounds: CGSize

  private var scale: CGFloat {
    guard frame.width > 0, frame.height > 0 else { return 1 }
    return max(bounds.width / frame.width, bounds.height / frame.height)
  }
  private var offset: CGPoint {
    CGPoint(x: (bounds.width - frame.width * scale) / 2, y: (bounds.height - frame.height * scale) / 2)
  }

  func viewPoint(_ normalized: CGPoint) -> CGPoint {
    CGPoint(x: normalized.x * frame.width * scale + offset.x, y: normalized.y * frame.height * scale + offset.y)
  }

  func normalized(_ point: CGPoint) -> CGPoint? {
    guard frame.width > 0, frame.height > 0 else { return nil }
    let x = (point.x - offset.x) / (frame.width * scale)
    let y = (point.y - offset.y) / (frame.height * scale)
    guard (0...1).contains(x), (0...1).contains(y) else { return nil }
    return CGPoint(x: x, y: y)
  }
}

/// Native heads-up display drawn with CAShapeLayers on a 60 fps display link. Analysis arrives at the governed
/// rate (12–30 fps); the display link interpolates the skeleton between analyzed frames so motion stays smooth.
final class MovementHUDView: UIView {
  static let emerald = UIColor(red: 16 / 255, green: 185 / 255, blue: 129 / 255, alpha: 1)
  static let neutral = UIColor(white: 1, alpha: 0.9)
  static let eccentricColor = UIColor(red: 56 / 255, green: 189 / 255, blue: 248 / 255, alpha: 0.95)
  static let concentricColor = UIColor(red: 251 / 255, green: 191 / 255, blue: 36 / 255, alpha: 0.95)
  static let ribbonSeconds = 3.0

  var showSkeleton = false { didSet { if oldValue != showSkeleton { reset() } } }
  var showGuides = false { didSet { if oldValue != showGuides { reset() } } }
  var showBarPath = false { didSet { if oldValue != showBarPath { reset() } } }
  var showTargetZone = false { didSet { if oldValue != showTargetZone { reset() } } }

  private let skeleton = CAShapeLayer()
  private let joints = CAShapeLayer()
  private let targetLine = CAShapeLayer()
  private let plumbLine = CAShapeLayer()
  private let eccentricRibbon = CAShapeLayer()
  private let concentricRibbon = CAShapeLayer()
  private let barDot = CAShapeLayer()

  private var previous: MovementOverlay?
  private var current: MovementOverlay?
  private var receivedAt = CACurrentMediaTime()
  private var interval = 1.0 / 30
  private var frameSize = CGSize.zero
  private var ribbon: [(point: CGPoint, phase: MovementPhase, time: Double)] = []
  private var displayLink: CADisplayLink?

  override init(frame: CGRect) {
    super.init(frame: frame)
    isUserInteractionEnabled = false
    backgroundColor = .clear
    for layer in [targetLine, plumbLine, eccentricRibbon, concentricRibbon, skeleton, joints, barDot] {
      layer.fillColor = UIColor.clear.cgColor
      layer.lineCap = .round
      layer.lineJoin = .round
      self.layer.addSublayer(layer)
    }
    skeleton.lineWidth = 4
    joints.fillColor = Self.neutral.cgColor
    targetLine.strokeColor = Self.emerald.withAlphaComponent(0.85).cgColor
    targetLine.lineWidth = 2
    targetLine.lineDashPattern = [10, 8]
    plumbLine.strokeColor = UIColor(white: 1, alpha: 0.6).cgColor
    plumbLine.lineWidth = 1.5
    plumbLine.lineDashPattern = [6, 6]
    eccentricRibbon.strokeColor = Self.eccentricColor.cgColor
    eccentricRibbon.lineWidth = 5
    concentricRibbon.strokeColor = Self.concentricColor.cgColor
    concentricRibbon.lineWidth = 5
    barDot.fillColor = UIColor.white.cgColor
    barDot.strokeColor = UIColor.black.withAlphaComponent(0.4).cgColor
    barDot.lineWidth = 1
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window == nil {
      displayLink?.invalidate()
      displayLink = nil
    } else if displayLink == nil {
      let link = CADisplayLink(target: self, selector: #selector(tick))
      link.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
      link.add(to: .main, forMode: .common)
      displayLink = link
    }
  }

  func update(_ observed: MovementOverlay, frameSize: CGSize, interval: Double) {
    // Only commands allowed by the app's capture-mode claim policy enter the HUD.
    guard showSkeleton || showGuides || showBarPath else { return }
    var overlay = observed
    if !showSkeleton { overlay.bones = []; overlay.joints = [] }
    if !showTargetZone { overlay.inTargetZone = false }
    if !showGuides { overlay.targetLineY = nil; overlay.plumbX = nil }
    if !showBarPath { overlay.bar = nil }
    previous = current
    current = overlay
    receivedAt = CACurrentMediaTime()
    self.interval = max(interval, 1.0 / 60)
    self.frameSize = frameSize
    if let bar = overlay.bar {
      ribbon.append((bar, overlay.phase, overlay.timestampSec))
    }
    ribbon.removeAll { overlay.timestampSec - $0.time > Self.ribbonSeconds }
  }

  func reset() {
    previous = nil
    current = nil
    ribbon.removeAll()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    [skeleton, joints, targetLine, plumbLine, eccentricRibbon, concentricRibbon, barDot].forEach { $0.path = nil }
    CATransaction.commit()
  }

  @objc private func tick() {
    guard let current else { return }
    let mapping = MovementAspectFill(frame: frameSize, bounds: bounds.size)
    // Interpolate only matching bone lists; a changed skeleton snaps to the latest frame.
    let fraction = min(max((CACurrentMediaTime() - receivedAt) / interval, 0), 1)
    let bones: [(CGPoint, CGPoint)]
    if let previous, previous.bones.count == current.bones.count {
      bones = zip(previous.bones, current.bones).map { old, new in
        (Self.lerp(old.0, new.0, fraction), Self.lerp(old.1, new.1, fraction))
      }
    } else {
      bones = current.bones
    }

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    let skeletonPath = UIBezierPath()
    let jointPath = UIBezierPath()
    for (a, b) in bones {
      let start = mapping.viewPoint(a), end = mapping.viewPoint(b)
      skeletonPath.move(to: start)
      skeletonPath.addLine(to: end)
      for point in [start, end] {
        jointPath.append(UIBezierPath(arcCenter: point, radius: 3.5, startAngle: 0, endAngle: .pi * 2, clockwise: true))
      }
    }
    skeleton.path = skeletonPath.cgPath
    joints.path = jointPath.cgPath
    // The skeleton turns emerald while the lifter is in the target depth or lockout zone.
    skeleton.strokeColor = (current.inTargetZone ? Self.emerald : Self.neutral).cgColor

    if let y = current.targetLineY {
      let path = UIBezierPath()
      let point = mapping.viewPoint(CGPoint(x: 0, y: y))
      path.move(to: CGPoint(x: 0, y: point.y))
      path.addLine(to: CGPoint(x: bounds.width, y: point.y))
      targetLine.path = path.cgPath
    } else {
      targetLine.path = nil
    }
    if let x = current.plumbX {
      let path = UIBezierPath()
      let point = mapping.viewPoint(CGPoint(x: x, y: 0))
      path.move(to: CGPoint(x: point.x, y: 0))
      path.addLine(to: CGPoint(x: point.x, y: bounds.height))
      plumbLine.path = path.cgPath
    } else {
      plumbLine.path = nil
    }

    let eccentric = UIBezierPath(), concentric = UIBezierPath()
    for (first, second) in zip(ribbon, ribbon.dropFirst()) {
      let path = second.phase == .eccentric ? eccentric : second.phase == .concentric ? concentric : nil
      guard let path else { continue }
      path.move(to: mapping.viewPoint(first.point))
      path.addLine(to: mapping.viewPoint(second.point))
    }
    eccentricRibbon.path = eccentric.cgPath
    concentricRibbon.path = concentric.cgPath
    if let bar = current.bar {
      barDot.path = UIBezierPath(arcCenter: mapping.viewPoint(bar), radius: 7, startAngle: 0, endAngle: .pi * 2,
        clockwise: true).cgPath
    } else {
      barDot.path = nil
    }
    CATransaction.commit()
  }

  static func lerp(_ a: CGPoint, _ b: CGPoint, _ t: Double) -> CGPoint {
    CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t)
  }
}

/// The live camera preview with its native HUD. Tapping the plate anchors bar tracking for the running session.
/// No frame or image leaves this view; JavaScript receives only the normalized tap and telemetry events.
public final class LiveMovementCameraView: ExpoView, LiveMovementSurface {
  let onPlateAnchored = EventDispatcher()

  var anchorOnTap = true
  var plateDiameterMm: Double?
  var plateDiameterConfirmed = false

  let hud = MovementHUDView(frame: .zero)
  private let previewLayer = AVCaptureVideoPreviewLayer()
  private var frameSize = CGSize.zero
  private let placeholder = UILabel()

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black
    previewLayer.videoGravity = .resizeAspectFill
    layer.addSublayer(previewLayer)
    addSubview(hud)
    placeholder.text = "Live camera tracking needs a device camera."
    placeholder.textColor = .white
    placeholder.textAlignment = .center
    placeholder.numberOfLines = 0
    placeholder.isHidden = !LiveMovementEngine.isSimulator
    addSubview(placeholder)
    addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tapped(_:))))
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer.frame = bounds
    hud.frame = bounds
    placeholder.frame = bounds.insetBy(dx: 16, dy: 16)
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    let engine = LiveMovementEngine.shared
    if window != nil {
      engine.surface = self
    } else if engine.surface === self {
      engine.surface = nil
      previewLayer.session = nil
    }
  }

  // MARK: LiveMovementSurface

  func attach(_ session: AVCaptureSession) {
    guard !LiveMovementEngine.isSimulator else { return }
    previewLayer.session = session
  }

  func render(_ overlay: MovementOverlay, uprightSize: CGSize, interval: Double) {
    frameSize = uprightSize
    hud.update(overlay, frameSize: uprightSize, interval: interval)
  }

  func resetHUD() { hud.reset() }

  // MARK: Tap to anchor

  @objc private func tapped(_ recognizer: UITapGestureRecognizer) {
    guard anchorOnTap, LiveMovementEngine.shared.activeSessionId != nil else { return }
    guard let point = MovementAspectFill(frame: frameSize, bounds: bounds.size).normalized(recognizer.location(in: self))
    else { return }
    let diameter = plateDiameterConfirmed ? (plateDiameterMm ?? PlateAnchor.defaultDiameterMm) : nil
    let anchor = PlateAnchor(x: Double(point.x), y: Double(point.y), diameterMm: diameter)
    // A session that ended between the check and the tap is ignored.
    guard (try? LiveMovementEngine.shared.setPlateAnchor(sessionId: nil, anchor)) != nil else { return }
    onPlateAnchored(["x": movementRound(anchor.x, 4), "y": movementRound(anchor.y, 4),
                     "diameterConfirmed": diameter != nil])
  }
}
