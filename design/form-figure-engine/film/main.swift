// Compile with the app's MovementPose.swift and MovementTypes.swift. Read only decoded BGRA pixels.
// A new clip gets a new detector. No media files or audio streams are opened here.
import CoreVideo
import Foundation

let input = FileHandle.standardInput
func readBytes(_ size: Int) throws -> Data {
  var result = Data()
  while result.count < size {
    guard let part = try input.read(upToCount: size - result.count), !part.isEmpty else { break }
    result.append(part)
  }
  return result
}
var detector = MovementPoseDetector()
while true {
  let header = try readBytes(12)
  if header.isEmpty { break }
  precondition(header.count == 12)
  let words = header.withUnsafeBytes { ptr in (0..<3).map { Int(ptr.loadUnaligned(fromByteOffset: $0 * 4, as: UInt32.self).littleEndian) } }
  let w = words[0], h = words[1]
  precondition((1...4096).contains(w) && (1...4096).contains(h))
  if words[2] == 0 { detector = MovementPoseDetector() }
  try autoreleasepool {
    let pixels = try readBytes(w * h * 4)
    precondition(pixels.count == w * h * 4)
    var image: CVPixelBuffer?
    let rc = CVPixelBufferCreate(nil, w, h, kCVPixelFormatType_32BGRA, nil, &image)
    guard rc == kCVReturnSuccess, let buffer = image else { fatalError("Cannot allocate video buffer") }
    precondition(CVPixelBufferLockBaseAddress(buffer, []) == kCVReturnSuccess)
    pixels.withUnsafeBytes { src in
      let out = CVPixelBufferGetBaseAddress(buffer)!, stride = CVPixelBufferGetBytesPerRow(buffer)
      for y in 0..<h { memcpy(out + y * stride, src.baseAddress! + y * w * 4, w * 4) }
    }
    CVPixelBufferUnlockBaseAddress(buffer, [])
    let frame = detector.detect(buffer, orientation: .up, timestampSec: 0)
    let row: [String: Any] = ["revision": detector.revision, "joints": frame.joints.mapValues { $0.dictionary }]
    var data = try JSONSerialization.data(withJSONObject: row)
    data.append(10)
    try FileHandle.standardOutput.write(contentsOf: data)
  }
}
