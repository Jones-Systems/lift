// Renders each job as a phone photo (or opens an image file) and reads it with the app's own Vision requests.
// usage: vision <jobs.jsonl> <seen.jsonl> [--save folder]
//
// Four readings per photo, each in fractions of the image Vision was given:
//   whole   the whole photo at 1024 px, which is what the app analyzed before this work
//   crop    a square on the person, nose to ankle filling 0.58 of it, as in FormPhotoFrames.swift
//   mirror  the same square flipped left to right, with the side names swapped back
//   lift    the square with its shadows lifted; if the whole photo gave no square, it is read again with its shadows lifted first
import AppKit
import CoreImage
import Metal
import SceneKit
import Vision

let bodyShare = 0.58, shortEdge = 720.0, longEdge = 1024.0
let args = CommandLine.arguments
let saveFolder = args.firstIndex(of: "--save").map { args[$0 + 1] }
let gpu = MTLCreateSystemDefaultDevice()!
let imaging = CIContext(mtlDevice: gpu, options: [.cacheIntermediates: false])
let renderer = SCNRenderer(device: gpu, options: nil)
let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!
typealias Fields = [String: Any]
func number(_ value: Any?) -> Double { (value as? NSNumber)?.doubleValue ?? 0 }
func numbers(_ value: Any?) -> [Double] { (value as? [NSNumber])?.map(\.doubleValue) ?? [] }
func color(_ value: Any?) -> NSColor { let c = numbers(value); return NSColor(srgbRed: c[0], green: c[1], blue: c[2], alpha: 1) }

func canvas(_ width: Int, _ height: Int, alpha: CGImageAlphaInfo = .noneSkipLast) -> CGContext {
  CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: sRGB, bitmapInfo: alpha.rawValue)!
}

// MARK: The room and the person

struct Random {
  var state: UInt64
  mutating func next() -> Double { state = state &* 6364136223846793005 &+ 1442695040888963407; return Double(state >> 33) / Double(1 << 31) }
}

func texture(_ kind: String, _ base: [Double], _ seed: Int) -> CGImage {
  let size = 512, side = CGFloat(size), context = canvas(size, size, alpha: .premultipliedLast)
  var random = Random(state: UInt64(seed) &* 7919 &+ 13)
  func shade(_ k: Double, _ alpha: Double = 1) {
    context.setFillColor(CGColor(srgbRed: min(1, base[0] * k), green: min(1, base[1] * k), blue: min(1, base[2] * k), alpha: alpha))
  }
  shade(1); context.fill(CGRect(x: 0, y: 0, width: size, height: size))
  if kind == "wood" {
    for i in 0..<8 { shade(0.75 + 0.4 * random.next()); context.fill(CGRect(x: CGFloat(i) * side / 8, y: 0, width: side / 8 - 1.5, height: side)) }
  }
  if kind == "tile" {
    for i in 0..<4 { for j in 0..<4 {
      shade(0.92 + 0.12 * random.next())
      context.fill(CGRect(x: CGFloat(i) * side / 4 + 1, y: CGFloat(j) * side / 4 + 1, width: side / 4 - 3, height: side / 4 - 3))
    } }
  }
  for _ in 0..<(kind == "carpet" ? 26000 : 5000) {
    shade(0.7 + 0.6 * random.next(), 0.25)
    context.fill(CGRect(x: random.next() * Double(size), y: random.next() * Double(size), width: 1 + 2 * random.next(), height: 1 + 3 * random.next()))
  }
  return context.makeImage()!
}

func plain(_ level: Double) -> CGImage {
  let context = canvas(16, 16, alpha: .premultipliedLast)
  context.setFillColor(CGColor(srgbRed: level, green: level, blue: level, alpha: 1)); context.fill(CGRect(x: 0, y: 0, width: 16, height: 16))
  return context.makeImage()!
}

var faces: [String: Data] = [:]
func body(_ job: Fields) -> SCNNode {
  let mesh = try! Data(contentsOf: URL(fileURLWithPath: job["mesh"] as! String)), count = mesh.count / 36, path = job["faces"] as! String
  let triangles = faces[path] ?? (try! Data(contentsOf: URL(fileURLWithPath: path))); faces[path] = triangles
  func source(_ semantic: SCNGeometrySource.Semantic, _ block: Int) -> SCNGeometrySource {
    SCNGeometrySource(data: mesh, semantic: semantic, vectorCount: count, usesFloatComponents: true, componentsPerVector: 3,
                      bytesPerComponent: 4, dataOffset: block * count * 12, dataStride: 12)
  }
  let element = SCNGeometryElement(data: triangles, primitiveType: .triangles, primitiveCount: triangles.count / 12, bytesPerIndex: 4)
  let geometry = SCNGeometry(sources: [source(.vertex, 0), source(.normal, 1), source(.color, 2)], elements: [element]), skin = SCNMaterial()
  skin.lightingModel = .physicallyBased; skin.diffuse.contents = NSColor.white; skin.roughness.contents = 0.5; skin.metalness.contents = 0.0
  skin.isDoubleSided = true; geometry.materials = [skin]
  let node = SCNNode(geometry: geometry); node.castsShadow = true
  return node
}

func box(_ root: SCNNode, _ size: [Double], _ at: [Double], _ contents: Any, tiles: [Double]? = nil) {
  let geometry = SCNBox(width: size[0], height: size[1], length: size[2], chamferRadius: 0), material = SCNMaterial()
  material.lightingModel = .physicallyBased; material.roughness.contents = 0.8; material.diffuse.contents = contents
  if let tiles {
    material.diffuse.wrapS = .repeat; material.diffuse.wrapT = .repeat
    material.diffuse.contentsTransform = SCNMatrix4MakeScale(tiles[0], tiles[1], 1)
  }
  geometry.materials = [material]
  let node = SCNNode(geometry: geometry); node.position = SCNVector3(at[0], at[1], at[2]); root.addChildNode(node)
}

/// In metres. The person stands at the origin facing +z, and the camera looks along its own -z, as a phone does.
func render(_ job: Fields) -> CGImage {
  let scene = SCNScene(), root = scene.rootNode
  let room = job["room"] as! Fields, camera = job["camera"] as! Fields, light = job["light"] as! Fields
  root.addChildNode(body(job))
  let wall = number(room["wall"]), seed = Int(number(room["seed"])), paint = numbers(room["wallColor"])
  box(root, [9, 0.02, 9], [0, -0.01, 1], texture(room["floor"] as! String, numbers(room["floorColor"]), seed), tiles: [6, 6])
  box(root, [9, 3.4, 0.05], [0, 1.7, -wall - 0.025], texture("plain", paint, seed + 1), tiles: [3, 1])
  for x in [-4.5, 4.5] { box(root, [0.05, 3, 9], [x, 1.5, 1], texture("plain", paint, seed + 2), tiles: [3, 1]) }
  box(root, [9, 0.02, 9], [0, number(room["ceiling"]), 1], NSColor(white: 0.93, alpha: 1))
  box(root, [9, 0.1, 0.02], [0, 0.05, -wall + 0.01], NSColor(white: 0.9, alpha: 1))
  for thing in room["things"] as? [Fields] ?? [] { box(root, numbers(thing["size"]), numbers(thing["at"]), color(thing["color"])) }
  scene.background.contents = color(room["wallColor"])
  scene.lightingEnvironment.contents = [0.75, 0.75, 1, 0.45, 0.7, 0.7].map(plain)  // a bright ceiling and a darker floor
  scene.lightingEnvironment.intensity = number(light["ambient"])
  let ambient = SCNLight(); ambient.type = .ambient; ambient.intensity = 420 * number(light["ambient"]); ambient.temperature = number(light["kelvin"])
  let ambientNode = SCNNode(); ambientNode.light = ambient; root.addChildNode(ambientNode)
  let key = SCNLight(); key.type = .directional; key.intensity = number(light["key"]); key.temperature = number(light["kelvin"])
  key.castsShadow = true; key.shadowSampleCount = 16; key.shadowRadius = 6; key.shadowMapSize = CGSize(width: 2048, height: 2048)
  key.shadowMode = .forward; key.orthographicScale = 3; key.shadowColor = NSColor(white: 0, alpha: 0.55)
  let from = numbers(light["from"]), keyNode = SCNNode(); keyNode.light = key
  keyNode.position = SCNVector3(from[0], from[1], from[2]); keyNode.look(at: SCNVector3(0, 1, 0)); root.addChildNode(keyNode)
  let lens = SCNCamera(), width = number(camera["w"]), height = number(camera["h"]), m = numbers(camera["pose"])
  lens.zNear = 0.1; lens.zFar = 30; lens.projectionDirection = .vertical; lens.fieldOfView = 2 * atan(height / 2 / number(camera["f"])) * 180 / .pi
  let eye = SCNNode(); eye.camera = lens
  eye.transform = SCNMatrix4(m11: m[0], m12: m[1], m13: m[2], m14: 0, m21: m[4], m22: m[5], m23: m[6], m24: 0,
                             m31: m[8], m32: m[9], m33: m[10], m34: 0, m41: m[12], m42: m[13], m43: m[14], m44: 1)
  root.addChildNode(eye); renderer.scene = scene; renderer.pointOfView = eye
  let picture = renderer.snapshot(atTime: 0, with: CGSize(width: width, height: height), antialiasingMode: .multisampling4X)
  var frame = CGRect(x: 0, y: 0, width: width, height: height)
  return picture.cgImage(forProposedRect: &frame, context: nil, hints: nil)!
}

// MARK: The phone's camera

/// Mean linear colour of the middle of the frame, for automatic exposure and white balance.
func middleColor(_ image: CIImage) -> [Double] {
  let area = image.extent.insetBy(dx: image.extent.width * 0.2, dy: image.extent.height * 0.15)
  let mean = image.applyingFilter("CIAreaAverage", parameters: [kCIInputExtentKey: CIVector(cgRect: area)])
  var pixel = [Float](repeating: 0, count: 4)
  imaging.render(mean, toBitmap: &pixel, rowBytes: 16, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBAf,
                 colorSpace: CGColorSpace(name: CGColorSpace.linearSRGB)!)
  return pixel[0..<3].map { max(0.002, Double($0)) }
}

/// Blur, exposure and white balance of a photo taken indoors, and noise when the job sets `grain`.
func photograph(_ image: CGImage, _ light: Fields) -> CGImage {
  let source = CIImage(cgImage: image)
  var x = source.clampedToExtent().applyingGaussianBlur(sigma: number(light["blur"]))
  let mean = middleColor(source), bright = 0.2126 * mean[0] + 0.7152 * mean[1] + 0.0722 * mean[2]
  let gain = mean.map { CGFloat(pow(bright / $0, number(light["balance"]))) }  // 1 removes a colour cast, 0 keeps it
  x = x.applyingFilter("CIColorMatrix", parameters: ["inputRVector": CIVector(x: gain[0], y: 0, z: 0, w: 0),
    "inputGVector": CIVector(x: 0, y: gain[1], z: 0, w: 0), "inputBVector": CIVector(x: 0, y: 0, z: gain[2], w: 0)])
  x = x.applyingFilter("CIExposureAdjust", parameters: ["inputEV": min(5, max(-3, log2(0.3 / bright))) + number(light["ev"])])
  let grain = number(light["noise"]), seed = number(light["seed"])
  let noise = CIFilter(name: "CIRandomGenerator")!.outputImage!.transformed(by: CGAffineTransform(translationX: -seed * 37, y: -seed * 91))
    .applyingFilter("CIColorMatrix", parameters: ["inputRVector": CIVector(x: grain, y: 0, z: 0, w: 0),
      "inputGVector": CIVector(x: 0, y: grain, z: 0, w: 0), "inputBVector": CIVector(x: 0, y: 0, z: grain, w: 0),
      "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 0), "inputBiasVector": CIVector(x: -grain / 2, y: -grain / 2, z: -grain / 2, w: 0)])
  x = noise.applyingFilter("CIAdditionCompositing", parameters: ["inputBackgroundImage": x])
  let picture = imaging.createCGImage(x, from: source.extent, format: .RGBA8, colorSpace: sRGB)!
  let size = number(light["grain"])
  return size > 0 ? grainy(picture, size, Int(seed)) : picture
}

let linearOf = (0..<256).map { v -> Double in let c = Double(v) / 255; return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
let codeOf = (0...4095).map { v -> UInt8 in
  let c = Double(v) / 4095
  return UInt8((255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055)).rounded())
}

/// Noise that reaches the pixels. The "noise" above never did: its image has no opacity, so Core Image adds nothing.
/// That key stays as it was, because every photo in the earlier reports was drawn with it. `grain` is the full width of
/// an even spread in linear light, separately for each pixel and colour.
func grainy(_ image: CGImage, _ grain: Double, _ seed: Int) -> CGImage {
  let context = canvas(image.width, image.height), rect = CGRect(x: 0, y: 0, width: image.width, height: image.height)
  context.draw(image, in: rect)
  let bytes = context.data!.assumingMemoryBound(to: UInt8.self), row = context.bytesPerRow
  var random = Random(state: UInt64(seed) &* 104729 &+ 7)
  for y in 0..<image.height {
    for x in 0..<image.width {
      for c in 0..<3 {
        let at = y * row + x * 4 + c, value = linearOf[Int(bytes[at])] + grain * (random.next() - 0.5)
        bytes[at] = codeOf[Int(min(1, max(0, value)) * 4095)]
      }
    }
  }
  return context.makeImage()!
}

// MARK: Vision, with the same requests and scaling as the app

func scaled(_ image: CGImage) -> CGImage {
  let scale = min(1, longEdge / Double(max(image.width, image.height)))
  let small = CIImage(cgImage: image).transformed(by: CGAffineTransform(scaleX: scale, y: scale))
  return imaging.createCGImage(small, from: small.extent, format: .RGBA8, colorSpace: nil, deferred: false)!
}

typealias Joint = VNHumanBodyPoseObservation.JointName
let joints: [(String, Joint)] = [("nose", .nose), ("leftShoulder", .leftShoulder), ("rightShoulder", .rightShoulder), ("leftElbow", .leftElbow),
  ("rightElbow", .rightElbow), ("leftWrist", .leftWrist), ("rightWrist", .rightWrist), ("leftHip", .leftHip), ("rightHip", .rightHip),
  ("leftKnee", .leftKnee), ("rightKnee", .rightKnee), ("leftAnkle", .leftAnkle), ("rightAnkle", .rightAnkle)]

func read(_ image: CGImage, box: CGRect) -> Fields {
  let pose = VNDetectHumanBodyPoseRequest(), people = VNDetectHumanRectanglesRequest()
  people.upperBodyOnly = true
  try! VNImageRequestHandler(cgImage: image, orientation: .up, options: [:]).perform([pose, people])
  let poses = pose.results ?? [], boxes = people.results ?? []
  var out: Fields = ["poseCount": poses.count, "personCount": boxes.count, "revision": pose.revision, "size": [image.width, image.height],
                     "box": [box.minX, box.minY, box.width, box.height]]
  guard let best = poses.max(by: { $0.confidence < $1.confidence }), let points = try? best.recognizedPoints(.all) else { return out }
  var found: [String: [Double]] = [:]
  for (name, key) in joints {
    if let p = points[key], p.confidence > 0 { found[name] = [p.location.x, 1 - p.location.y, Double(p.confidence)] }
  }
  out["joints"] = found
  if let left = points[.leftShoulder]?.location, let right = points[.rightShoulder]?.location, let person = boxes.first {
    out["personAligned"] = person.boundingBox.contains(CGPoint(x: (left.x + right.x) / 2, y: (left.y + right.y) / 2))
  }
  return out
}

func mirrored(_ image: CGImage) -> CGImage {
  let context = canvas(image.width, image.height)
  context.translateBy(x: Double(image.width), y: 0); context.scaleBy(x: -1, y: 1)
  context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
  return context.makeImage()!
}

func unmirrored(_ reading: Fields) -> Fields {
  var out = reading
  if let found = reading["joints"] as? [String: [Double]] {
    out["joints"] = Dictionary(uniqueKeysWithValues: found.map { name, p -> (String, [Double]) in
      let side = name.hasPrefix("left") ? "right" + name.dropFirst(4) : name.hasPrefix("right") ? "left" + name.dropFirst(5) : name
      return (side, [1 - p[0], p[1], p[2]])
    })
  }
  return out
}

func lifted(_ image: CGImage) -> CGImage {
  let bright = CIImage(cgImage: image).applyingFilter("CIHighlightShadowAdjust", parameters: ["inputShadowAmount": 1.0, "inputRadius": 20.0])
  return imaging.createCGImage(bright, from: CGRect(x: 0, y: 0, width: image.width, height: image.height), format: .RGBA8, colorSpace: sRGB)!
}

/// The app's framing: a square on nose to ankle that stays inside the photo.
func framing(_ reading: Fields, _ photo: CGImage) -> CGRect? {
  let width = Double(photo.width), height = Double(photo.height)
  guard let found = reading["joints"] as? [String: [Double]], let nose = found["nose"], let left = found["leftAnkle"],
        let right = found["rightAnkle"] else { return nil }
  let ankle = max(left[1], right[1]) * height, across = [nose, left, right].map { $0[0] * width }, span = ankle - nose[1] * height
  guard span > 0 else { return nil }
  let side = max((span / bodyShare).rounded(.up), shortEdge), w = min(side, width), h = min(side, height)
  let x = (across.min()! + across.max()!) / 2 - w / 2, y = (ankle + nose[1] * height) / 2 - h / 2
  return CGRect(x: min(max(x, 0), width - w).rounded(), y: min(max(y, 0), height - h).rounded(), width: w, height: h)
}

func photo(_ job: Fields) -> CGImage {
  guard let file = job["image"] as? String else { return photograph(render(job), job["light"] as! Fields) }
  let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: file) as CFURL, nil)!, image = CGImageSourceCreateImageAtIndex(source, 0, nil)!
  let context = canvas(image.width, image.height)  // decoded once, so that no crop reads the file again
  context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
  return context.makeImage()!
}

FileManager.default.createFile(atPath: args[2], contents: nil)
let output = FileHandle(forWritingAtPath: args[2])!
for line in try! String(contentsOfFile: args[1], encoding: .utf8).split(separator: "\n") {
  autoreleasepool {
    let job = try! JSONSerialization.jsonObject(with: Data(line.utf8)) as! Fields, full = photo(job), small = scaled(full)
    let everything = CGRect(x: 0, y: 0, width: full.width, height: full.height), whole = read(small, box: everything)
    var seen: Fields = ["id": job["id"]!, "photo": [full.width, full.height], "whole": whole]
    if let box = framing(whole, full), let part = full.cropping(to: box) {
      let crop = scaled(part)
      seen["crop"] = read(crop, box: box)
      if job["skipMirror"] as? Bool != true {
        seen["mirror"] = unmirrored(read(mirrored(crop), box: box))
      }
    }
    if let box = framing(whole, full) ?? framing(read(lifted(small), box: everything), full), let part = full.cropping(to: box) {
      seen["lift"] = read(lifted(scaled(part)), box: box)
    }
    if let saveFolder {
      let jpeg = NSBitmapImageRep(cgImage: small).representation(using: .jpeg, properties: [.compressionFactor: 0.85])!
      try! jpeg.write(to: URL(fileURLWithPath: "\(saveFolder)/\(job["id"]!).jpg"))
    }
    output.write(try! JSONSerialization.data(withJSONObject: seen, options: [.sortedKeys])); output.write(Data("\n".utf8))
  }
}
