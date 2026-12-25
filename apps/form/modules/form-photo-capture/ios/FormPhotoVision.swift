import CoreImage
import CoreVideo
import Foundation
import ImageIO
import Vision

/// Apple Vision and Core Image on supplied images. Numbers only come out: no source image, metadata, face data or
/// preview tokens.
final class FormPhotoVision: PhotoFrameReader {
  private typealias Joint = (String, VNHumanBodyPoseObservation.JointName)
  private static let standing: [Joint] = [
    ("nose", .nose), ("leftShoulder", .leftShoulder), ("rightShoulder", .rightShoulder),
    ("leftHip", .leftHip), ("rightHip", .rightHip), ("leftKnee", .leftKnee), ("rightKnee", .rightKnee),
    ("leftAnkle", .leftAnkle), ("rightAnkle", .rightAnkle)
  ]
  private static let arms: [Joint] = [
    ("leftElbow", .leftElbow), ("rightElbow", .rightElbow), ("leftWrist", .leftWrist), ("rightWrist", .rightWrist)
  ]
  private let context = CIContext(options: [.cacheIntermediates: false])

  func detect(_ input: PhotoInput, view: String) throws -> PhotoDetection {
    try detect(VNImageRequestHandler(cvPixelBuffer: input.pixels, orientation: input.orientation, options: [:]), view: view)
  }
  func detect(_ image: CVPixelBuffer, crop _: PhotoCrop, view: String) throws -> PhotoDetection {
    try detect(image, view: view)
  }
  func detect(_ image: CVPixelBuffer, view: String) throws -> PhotoDetection {
    try detect(VNImageRequestHandler(cvPixelBuffer: image, orientation: .up, options: [:]), view: view)
  }

  private func detect(_ handler: VNImageRequestHandler, view: String) throws -> PhotoDetection {
    try autoreleasepool {
      let pose = VNDetectHumanBodyPoseRequest()
      let people = VNDetectHumanRectanglesRequest()
      // A partially visible bystander can lack a full skeleton.
      people.upperBodyOnly = true
      try handler.perform([pose, people])
      let poses = pose.results ?? [], boxes = people.results ?? []
      var found = PhotoDetection(people: boxes.count, poses: poses.count, revision: pose.revision)
      guard poses.count == 1 else { return found }
      let points = try poses[0].recognizedPoints(.all)
      for (name, key) in view == "front" ? Self.standing + Self.arms : Self.standing {
        guard let point = points[key], point.confidence > 0 else { continue }
        let x = Double(point.location.x), y = 1 - Double(point.location.y)
        // A landmark outside the image was guessed, not seen.
        guard (0...1).contains(x), (0...1).contains(y) else { continue }
        found.joints[name] = PhotoPoint(x: x, y: y, confidence: min(1, Double(point.confidence)))
      }
      guard boxes.count == 1 else { return found }
      // One detection from each request is insufficient when they describe different regions.
      if let left = points[.leftShoulder], let right = points[.rightShoulder] {
        let center = CGPoint(x: (left.location.x + right.location.x) / 2, y: (left.location.y + right.location.y) / 2)
        found.aligned = boxes[0].boundingBox.contains(center)
      }
      found.confidence = min(1, max(0, Double(min(poses[0].confidence, boxes[0].confidence))))
      return found
    }
  }

  func render(_ input: PhotoInput, crop: PhotoCrop, width: Int, height: Int) -> CVPixelBuffer? {
    let attributes = [kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()] as CFDictionary
    var made: CVPixelBuffer?
    // Half-size colour, as the camera delivers it, takes 1.5 bytes a pixel.
    guard CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange,
      attributes, &made) == kCVReturnSuccess, let output = made else { return nil }
    return autoreleasepool {
      let upright = CIImage(cvPixelBuffer: input.pixels).oriented(input.orientation)
      let bottom = upright.extent.height - Double(crop.y + crop.height)
      let area = upright.cropped(to: CGRect(x: Double(crop.x), y: bottom, width: Double(crop.width), height: Double(crop.height)))
        .transformed(by: CGAffineTransform(translationX: -Double(crop.x), y: -bottom))
      let scale = Double(height) / Double(crop.height)
      let sized = scale == 1 ? area : area.applyingFilter("CILanczosScaleTransform",
        parameters: [kCIInputScaleKey: scale, kCIInputAspectRatioKey: Double(width) / Double(crop.width) / scale])
      context.render(sized, to: output, bounds: CGRect(x: 0, y: 0, width: width, height: height), colorSpace: CGColorSpace(name: CGColorSpace.sRGB))
      return output
    }
  }

  func picture(_ image: CVPixelBuffer) -> CGImage? {
    let source = CIImage(cvPixelBuffer: image)
    return context.createCGImage(source, from: source.extent, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB), deferred: false)
  }

  /// Where the person's outline starts and ends, normalized to the image with a top-left origin: crown, floor and, with
  /// arms out, both fingertips. Nil when no clear outline was found.
  func outline(_ image: CVPixelBuffer) -> [String: Double]? {
    autoreleasepool {
      let request = VNGeneratePersonSegmentationRequest()
      request.qualityLevel = .accurate
      request.outputPixelFormat = kCVPixelFormatType_OneComponent8
      guard (try? VNImageRequestHandler(cvPixelBuffer: image, orientation: .up, options: [:]).perform([request])) != nil,
        let mask = request.results?.first?.pixelBuffer else { return nil }
      return PhotoOutline.edges(mask)
    }
  }

  /// Apple's 3D pose, where the system has it. Metres from the hip centre. Without depth its size is a fixed 1.8 m
  /// person, which `heightEstimation` says plainly.
  func pose3D(_ image: CVPixelBuffer) -> [String: Any]? {
    guard #available(iOS 17.0, macOS 14.0, *) else { return nil }
    return autoreleasepool {
      let request = VNDetectHumanBodyPose3DRequest()
      guard (try? VNImageRequestHandler(cvPixelBuffer: image, orientation: .up, options: [:]).perform([request])) != nil,
        let body = request.results?.first, request.results?.count == 1 else { return nil }
      let names: [(String, VNHumanBodyPose3DObservation.JointName)] = [
        ("root", .root), ("spine", .spine), ("centerShoulder", .centerShoulder), ("centerHead", .centerHead), ("topHead", .topHead),
        ("leftShoulder", .leftShoulder), ("rightShoulder", .rightShoulder), ("leftElbow", .leftElbow), ("rightElbow", .rightElbow),
        ("leftWrist", .leftWrist), ("rightWrist", .rightWrist), ("leftHip", .leftHip), ("rightHip", .rightHip),
        ("leftKnee", .leftKnee), ("rightKnee", .rightKnee), ("leftAnkle", .leftAnkle), ("rightAnkle", .rightAnkle)
      ]
      var joints: [String: [String: Double]] = [:]
      for (name, key) in names {
        guard let position = try? body.recognizedPoint(key).position.columns.3 else { continue }
        joints[name] = ["x": Double(position.x), "y": Double(position.y), "z": Double(position.z)]
      }
      let height = Double(body.bodyHeight)
      guard height > 0, height <= 3, joints.values.allSatisfy({ $0.values.allSatisfy { $0.isFinite && abs($0) <= 5 } }) else { return nil }
      return ["joints3d": ["space": "root_relative", "unit": "m", "joints": joints], "bodyHeightM": height,
        "heightEstimation": body.heightEstimation == .measured ? "measured" : "reference"]
    }
  }
}

enum PhotoOutline {
  /// The extent of the largest connected region of an 8-bit person mask, so a stray speck cannot move an edge.
  static func edges(_ mask: CVPixelBuffer) -> [String: Double]? {
    CVPixelBufferLockBaseAddress(mask, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(mask, .readOnly) }
    let width = CVPixelBufferGetWidth(mask), height = CVPixelBufferGetHeight(mask), row = CVPixelBufferGetBytesPerRow(mask)
    guard width > 2, height > 2, let base = CVPixelBufferGetBaseAddress(mask)?.assumingMemoryBound(to: UInt8.self) else { return nil }
    var seen = [Bool](repeating: false, count: width * height), stack: [Int] = []
    var best: (count: Int, left: Int, right: Int, top: Int, bottom: Int)?
    for start in 0..<(width * height) where !seen[start] && base[start / width * row + start % width] >= 128 {
      var region = (count: 0, left: width, right: 0, top: height, bottom: 0)
      seen[start] = true; stack.append(start)
      while let at = stack.popLast() {
        let x = at % width, y = at / width
        region.count += 1
        region.left = min(region.left, x); region.right = max(region.right, x)
        region.top = min(region.top, y); region.bottom = max(region.bottom, y)
        for (nx, ny) in [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)] where nx >= 0 && nx < width && ny >= 0 && ny < height {
          let next = ny * width + nx
          if !seen[next], base[ny * row + nx] >= 128 { seen[next] = true; stack.append(next) }
        }
      }
      if region.count > best?.count ?? 0 { best = region }
    }
    guard let best, best.count >= width * height / 200 else { return nil }
    return ["left": Double(best.left) / Double(width), "right": Double(best.right + 1) / Double(width),
      "top": Double(best.top) / Double(height), "bottom": Double(best.bottom + 1) / Double(height)]
  }
}
