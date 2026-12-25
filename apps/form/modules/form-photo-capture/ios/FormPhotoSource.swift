import AVFoundation
import CoreMedia
import UIKit

/// Where camera frames come from. The engine owns the lease; a source owns only the camera for as long as it runs.
/// Every call arrives on the engine's serial queue except `attach`, which is for the main thread.
protocol PhotoSource: AnyObject {
  var reader: PhotoFrameReader { get }
  var isRunning: Bool { get }
  /// Frames arrive one at a time on a private queue. `lost` means the camera ended by itself.
  func start(_ deliver: @escaping (PhotoInput) -> Void, lost: @escaping () -> Void) throws
  /// Returns once no frame is in flight. False means the camera still reports itself running.
  func stop() -> Bool
  func attach(to view: FormPhotoLiveView)
  func signal(_ kind: PhotoSignal)
}

enum PhotoSignal: String { case count, taken, done }
struct PhotoSourceFailure: Error {}

/// The rear wide camera at 1×, as a video stream. A stream is what lets the phone check a pose, take a burst from the
/// same frames and report the lens geometry of each one. Phones with LiDAR add depth from the same camera.
final class PhotoCameraSource: NSObject, PhotoSource {
  let reader: PhotoFrameReader = FormPhotoVision()
  private let motion = FormPhotoMotion()
  private let frames = DispatchQueue(label: "form.photo.frames", qos: .userInitiated)
  private var session: AVCaptureSession?
  private var camera: AVCaptureDevice?
  private var observers: [NSObjectProtocol] = []
  private var deliver: ((PhotoInput) -> Void)?
  // The latest depth, used only on `frames`.
  private var depth: (map: CVPixelBuffer, time: Double)?

  static var isAvailable: Bool { AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) != nil }
  var isRunning: Bool { session?.isRunning == true }

  func start(_ deliver: @escaping (PhotoInput) -> Void, lost: @escaping () -> Void) throws {
    // Depth is an extra. Any problem setting it up falls back to the plain camera.
    let lidar = AVCaptureDevice.default(.builtInLiDARDepthCamera, for: .video, position: .back)
    let wide = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
    guard let ready = lidar.flatMap({ try? configure($0, wantsDepth: true) }) ?? wide.flatMap({ try? configure($0, wantsDepth: false) }) else {
      throw PhotoSourceFailure()
    }
    self.deliver = deliver
    session = ready.session; camera = ready.camera
    for name in [Notification.Name.AVCaptureSessionWasInterrupted, .AVCaptureSessionRuntimeError] {
      observers.append(NotificationCenter.default.addObserver(forName: name, object: ready.session, queue: nil) { _ in lost() })
    }
    motion.start()
    // Apple's start and stop calls block, so both stay off the main thread.
    ready.session.startRunning()
    guard ready.session.isRunning else { throw PhotoSourceFailure() }
  }

  private func configure(_ camera: AVCaptureDevice, wantsDepth: Bool) throws -> (session: AVCaptureSession, camera: AVCaptureDevice) {
    let session = AVCaptureSession()
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    let input = try AVCaptureDeviceInput(device: camera)
    let video = AVCaptureVideoDataOutput()
    video.alwaysDiscardsLateVideoFrames = true
    video.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
    guard session.canAddInput(input), session.canAddOutput(video), let format = Self.format(of: camera, wantsDepth: wantsDepth) else {
      throw PhotoSourceFailure()
    }
    session.sessionPreset = .inputPriority
    session.addInput(input); session.addOutput(video)
    try camera.lockForConfiguration()
    camera.activeFormat = format
    if wantsDepth { camera.activeDepthDataFormat = Self.depthFormat(of: format) }
    camera.videoZoomFactor = 1
    camera.unlockForConfiguration()
    guard let connection = video.connection(with: .video) else { throw PhotoSourceFailure() }
    // Stabilization warps the picture, which would change proportions and rules out lens data.
    if connection.isVideoStabilizationSupported { connection.preferredVideoStabilizationMode = .off }
    if connection.isCameraIntrinsicMatrixDeliverySupported { connection.isCameraIntrinsicMatrixDeliveryEnabled = true }
    else if wantsDepth { throw PhotoSourceFailure() }
    if wantsDepth {
      let depthOutput = AVCaptureDepthDataOutput()
      guard session.canAddOutput(depthOutput) else { throw PhotoSourceFailure() }
      session.addOutput(depthOutput)
      depthOutput.alwaysDiscardsLateDepthData = true
      // Smoothing would fill gaps with guesses.
      depthOutput.isFilteringEnabled = false
      depthOutput.setDelegate(self, callbackQueue: frames)
    }
    video.setSampleBufferDelegate(self, queue: frames)
    return (session, camera)
  }

  /// The full 4:3 sensor view, at the smallest size of at least 1920 × 1440. The analyzed crop is never larger than that.
  private static func format(of camera: AVCaptureDevice, wantsDepth: Bool) -> AVCaptureDevice.Format? {
    func width(_ format: AVCaptureDevice.Format) -> Int32 { CMVideoFormatDescriptionGetDimensions(format.formatDescription).width }
    let usable = camera.formats.filter { format in
      let size = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
      let pixels = CMFormatDescriptionGetMediaSubType(format.formatDescription)
      return size.width * 3 == size.height * 4 && pixels == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
        && format.videoSupportedFrameRateRanges.contains { $0.maxFrameRate >= 24 }
        && (!wantsDepth || depthFormat(of: format) != nil)
    }
    return usable.filter { width($0) >= 1920 }.min { width($0) < width($1) } ?? usable.max { width($0) < width($1) }
  }
  private static func depthFormat(of format: AVCaptureDevice.Format) -> AVCaptureDevice.Format? {
    format.supportedDepthDataFormats.filter {
      [kCVPixelFormatType_DepthFloat32, kCVPixelFormatType_DepthFloat16].contains(CMFormatDescriptionGetMediaSubType($0.formatDescription))
    }.max {
      CMVideoFormatDescriptionGetDimensions($0.formatDescription).width < CMVideoFormatDescriptionGetDimensions($1.formatDescription).width
    }
  }

  func stop() -> Bool {
    motion.stop()
    for observer in observers { NotificationCenter.default.removeObserver(observer) }
    observers = []
    guard let session else { return true }
    for output in session.outputs {
      (output as? AVCaptureVideoDataOutput)?.setSampleBufferDelegate(nil, queue: nil)
      (output as? AVCaptureDepthDataOutput)?.setDelegate(nil, callbackQueue: nil)
    }
    light(false)
    session.stopRunning()
    // Waits for the frame being read, if any, then forgets the last depth map.
    frames.sync { deliver = nil; depth = nil }
    guard !session.isRunning else { return false }
    session.beginConfiguration()
    for input in session.inputs { session.removeInput(input) }
    for output in session.outputs { session.removeOutput(output) }
    session.commitConfiguration()
    self.session = nil; camera = nil
    return true
  }

  func attach(to view: FormPhotoLiveView) {
    guard let session else { return }
    let layer = AVCaptureVideoPreviewLayer(session: session)
    layer.videoGravity = .resizeAspectFill
    view.install(layer) { layer.session = nil }
  }

  /// Blinks the light beside the camera, for someone who can neither hear the phone nor see its screen.
  func signal(_ kind: PhotoSignal) {
    let blinks = [PhotoSignal.count: 1, .taken: 2, .done: 3][kind] ?? 1
    for blink in 0..<blinks {
      let start = DispatchTime.now() + Double(blink) * 0.3
      frames.asyncAfter(deadline: start) { [weak self] in self?.light(true) }
      frames.asyncAfter(deadline: start + 0.12) { [weak self] in self?.light(false) }
    }
  }
  private func light(_ on: Bool) {
    guard let camera, camera.hasTorch, camera.isTorchAvailable || !on, (try? camera.lockForConfiguration()) != nil else { return }
    if on, deliver != nil { try? camera.setTorchModeOn(level: 0.3) } else { camera.torchMode = .off }
    camera.unlockForConfiguration()
  }
}

extension PhotoCameraSource: AVCaptureVideoDataOutputSampleBufferDelegate, AVCaptureDepthDataOutputDelegate {
  func depthDataOutput(_ output: AVCaptureDepthDataOutput, didOutput data: AVDepthData, timestamp: CMTime, connection: AVCaptureConnection) {
    // Relative depth has no real scale, so only absolute measurements count.
    guard data.depthDataAccuracy == .absolute else { return }
    depth = (data.converting(toDepthDataType: kCVPixelFormatType_DepthFloat32).depthDataMap, timestamp.seconds)
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput buffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    guard let deliver, let camera, let pixels = CMSampleBufferGetImageBuffer(buffer) else { return }
    let time = CMSampleBufferGetPresentationTimeStamp(buffer).seconds
    var capture = motion.captureFields()
    capture["zoomFactor"] = Double(camera.videoZoomFactor)
    // The LiDAR camera's picture comes from the same rear wide lens.
    capture["lensType"] = [.builtInWideAngleCamera, .builtInLiDARDepthCamera].contains(camera.deviceType) && camera.position == .back ? "rear_wide" : "other"
    capture["deviceModel"] = FormPhotoDevice.model
    var input = PhotoInput(pixels: pixels, orientation: .right, intrinsics: Self.intrinsics(buffer)?
      .turnedUpright(bufferHeight: Double(CVPixelBufferGetHeight(pixels))), capture: capture, time: time)
    if let depth, abs(depth.time - time) < 0.05 { input.depth = depth.map }
    autoreleasepool { deliver(input) }
  }

  private static func intrinsics(_ buffer: CMSampleBuffer) -> PhotoIntrinsics? {
    guard let data = CMGetAttachment(buffer, key: kCMSampleBufferAttachmentKey_CameraIntrinsicMatrix, attachmentModeOut: nil) as? Data,
      data.count == MemoryLayout<matrix_float3x3>.size else { return nil }
    let matrix = data.withUnsafeBytes { $0.loadUnaligned(as: matrix_float3x3.self) }
    let value = PhotoIntrinsics(fx: Double(matrix.columns.0.x), fy: Double(matrix.columns.1.y),
      cx: Double(matrix.columns.2.x), cy: Double(matrix.columns.2.y))
    return value.fx > 0 && value.fy > 0 ? value : nil
  }
}
