import AppKit
import CoreImage

// Screen points use a lower-left origin. Saved clicks are upright image pixels
// measured from the top left. A second click on a magnified crop sets the point.
private final class Canvas: NSView {
  var image: NSImage?
  var crop = NSRect.zero
  var prompt = ""
  var target: NSRect {
    let scale = min(bounds.width / crop.width, (bounds.height - 66) / crop.height)
    let w = crop.width * scale, h = crop.height * scale
    return NSRect(x: (bounds.width-w)/2, y: (bounds.height-66-h)/2, width: w, height: h)
  }

  override func draw(_ dirtyRect: NSRect) {
    NSColor.black.setFill()
    bounds.fill()
    guard let image else { return }
    image.draw(in: target, from: crop, operation: .copy, fraction: 1)
    let font = NSFont.monospacedSystemFont(ofSize: 14, weight: .medium)
    (prompt as NSString).draw(at: NSPoint(x: 12, y: bounds.height-55),
      withAttributes: [.font: font, .foregroundColor: NSColor.white])
  }

  func point(_ event: NSEvent) -> NSPoint? {
    let p = convert(event.locationInWindow, from: nil)
    guard target.contains(p) else { return nil }
    return NSPoint(x: crop.minX + (p.x-target.minX)*crop.width/target.width,
                   y: crop.minY + (p.y-target.minY)*crop.height/target.height)
  }
}

private final class Marker {
  let movie: Movie
  let canvas = Canvas()
  let window: NSWindow
  let context = CIContext()

  init(_ movie: Movie) {
    self.movie = movie
    let app = NSApplication.shared
    app.setActivationPolicy(.regular)
    app.finishLaunching()
    let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1100, height: 800)
    window = NSWindow(contentRect: screen.insetBy(dx: 25, dy: 45),
      styleMask: [.titled, .closable], backing: .buffered, defer: false)
    window.isReleasedWhenClosed = false
    window.title = "Sticker centres • Local pilot"
    window.contentView = canvas
    window.makeKeyAndOrderFront(nil)
    app.activate(ignoringOtherApps: true)
  }

  func show(_ index: Int) throws -> Frame {
    let frame = try movie.frame(index)
    let ci = CIImage(cvPixelBuffer: frame.pixels).oriented(frame.orientation)
    guard let cg = context.createCGImage(ci, from: ci.extent) else { throw Failure.decode }
    let size = NSSize(width: cg.width, height: cg.height)
    canvas.image = NSImage(cgImage: cg, size: size)
    canvas.crop = NSRect(origin: .zero, size: size)
    return frame
  }

  func event(_ prompt: String) throws -> NSEvent {
    canvas.prompt = prompt
    canvas.needsDisplay = true
    canvas.displayIfNeeded()
    NSApp.updateWindows()
    while window.isVisible {
      guard let e = NSApp.nextEvent(matching: .any, until: .distantFuture, inMode: .default,
                                    dequeue: true) else { continue }
      if e.type == .keyDown && e.keyCode == 53 { throw Failure.cancelled }
      if e.window == window && (e.type == .keyDown ||
         (e.type == .leftMouseDown && canvas.point(e) != nil)) { return e }
      NSApp.sendEvent(e)
      NSApp.updateWindows()
    }
    throw Failure.cancelled
  }

  func choose(_ start: Int, _ title: String) throws -> Int {
    var index = start
    var limit = ""
    while true {
      let frame = try show(index)
      let label = String(format: "Frame %d   %.3f s", index, frame.time.seconds)
      let e = try event("\(title)   \(label) \(limit)\nLeft/right step   Shift steps 10   Return selects   Esc cancels")
      guard e.type == .keyDown else { continue }
      if e.keyCode == 36 { return index }
      guard [123,124].contains(e.keyCode) else { continue }
      let step = e.modifierFlags.contains(.shift) ? 10 : 1
      let next = max(start, index + (e.keyCode == 124 ? step : -step))
      do { _ = try movie.frame(next); index = next; limit = "" }
      catch { limit = "Frame unavailable" }
    }
  }

  func points(_ index: Int, _ title: String, _ ruler: Bool) throws -> [String: Any] {
    let frame = try show(index)
    let full = canvas.crop
    let near = ["Hip", "Knee", "Ankle", "Shoulder"]
    let keys = (ruler ? ["rulerA", "rulerB", "checkA", "checkB"] : [])
      + near + near.map { "far" + $0 }
    var clicks = [String: Any]()
    var i = 0
    while true {
      let zoom = canvas.crop != full
      let task = i == keys.count ? "Return accepts frame" :
        "\(keys[i])   " + (zoom ? "Click centre" : "Click to magnify")
      let e = try event("\(title)   #\(index)    \(task)\nSpace hidden   Delete undo / unzoom   Esc cancels")
      if e.type == .keyDown {
        if e.keyCode == 51 {
          if !zoom { i = max(0, i-1) }
          canvas.crop = full
          continue
        }
        if i == keys.count && e.keyCode == 36 { break }
        guard i < keys.count && e.keyCode == 49 else { continue }
        clicks[keys[i]] = NSNull()
      } else {
        guard i < keys.count, let p = canvas.point(e) else { continue }
        if !zoom {
          let w = full.width/8, h = full.height/8
          canvas.crop = NSRect(x: min(full.width-w, max(0,p.x-w/2)),
                               y: min(full.height-h, max(0,p.y-h/2)), width: w, height: h)
          continue
        }
        clicks[keys[i]] = [p.x, full.height-p.y]
      }
      canvas.crop = full
      i += 1
    }
    var row = frame.identity
    row["marks"] = clicks
    return row
  }
}

func mark(_ movie: Movie) throws -> [String: Any] {
  let ui = Marker(movie)
  var frames = [[String: Any]]()
  var again = [(Int, Bool)]()
  var next = 0
  for rep in 1...6 {
    for phase in ["standing", "down", "bottom", "up"] {
      let hold = phase == "standing" || phase == "bottom"
      let title = "Rep \(rep)/6   \(phase)"
      let start = try ui.choose(next, title)
      let ruler = (rep == 1 || rep == 4) && phase == "standing"
      if (rep == 1 || rep == 4) && hold { again.append((start, ruler)) }
      next = start + (hold ? 3 : 1)
      for i in start..<next {
        frames.append(try autoreleasepool { try ui.points(i, title, ruler && i == start) })
      }
    }
  }
  var repeats = [[String: Any]]()
  for (index, ruler) in again.shuffled() {
    repeats.append(try autoreleasepool { try ui.points(index, "Blind repeat", ruler) })
  }
  return ["frames": frames, "repeats": repeats]
}
