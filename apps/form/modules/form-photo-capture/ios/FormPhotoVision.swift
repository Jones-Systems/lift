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

  func detect(_ frame: PhotoLeasedFrame) throws -> PhotoDetection {
    try read(frame.image, crop: .whole(CVPixelBufferGetWidth(frame.image), CVPixelBufferGetHeight(frame.image)), view: frame.view)
  }
  func detect(_ image: CVPixelBuffer, crop _: PhotoCrop, view: String) throws -> PhotoDetection {
    let handler = VNImageRequestHandler(cvPixelBuffer: image, orientation: .up, options: [:])
    return try autoreleasepool {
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
    draw(width: width, height: height) {
      let upright = CIImage(cvPixelBuffer: input.pixels).oriented(input.orientation)
      let bottom = upright.extent.height - Double(crop.y + crop.height)
      let area = upright.cropped(to: CGRect(x: Double(crop.x), y: bottom, width: Double(crop.width), height: Double(crop.height)))
        .transformed(by: CGAffineTransform(translationX: -Double(crop.x), y: -bottom))
      let scale = Double(height) / Double(crop.height)
      return scale == 1 ? area : area.applyingFilter("CILanczosScaleTransform",
        parameters: [kCIInputScaleKey: scale, kCIInputAspectRatioKey: Double(width) / Double(crop.width) / scale])
    }
  }

  func lifted(_ image: CVPixelBuffer) -> CVPixelBuffer? {
    draw(width: CVPixelBufferGetWidth(image), height: CVPixelBufferGetHeight(image)) {
      CIImage(cvPixelBuffer: image).applyingFilter("CIHighlightShadowAdjust",
        parameters: ["inputShadowAmount": PhotoShadows.amount, "inputRadius": PhotoShadows.radius])
    }
  }

  private func draw(width: Int, height: Int, _ picture: () -> CIImage) -> CVPixelBuffer? {
    let attributes = [kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()] as CFDictionary
    var made: CVPixelBuffer?
    // Half-size colour, as the camera delivers it, takes 1.5 bytes a pixel.
    guard CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange,
      attributes, &made) == kCVReturnSuccess, let output = made else { return nil }
    return autoreleasepool {
      context.render(picture(), to: output, bounds: CGRect(x: 0, y: 0, width: width, height: height), colorSpace: CGColorSpace(name: CGColorSpace.sRGB))
      return output
    }
  }

  func picture(_ image: CVPixelBuffer) -> CGImage? {
    let source = CIImage(cvPixelBuffer: image)
    return context.createCGImage(source, from: source.extent, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB), deferred: false)
  }
}
