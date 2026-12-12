// Regenerate the checked-in PNGs on macOS with: swift apps/form/scripts/generate-app-icons.swift
import AppKit
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let pixels = 1024
let canvas = CGRect(x: 0, y: 0, width: pixels, height: pixels)
let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!

struct RGB: Decodable {
    let red: CGFloat
    let green: CGFloat
    let blue: CGFloat

    init(_ hex: String) {
        let digits = hex.dropFirst()
        guard hex.hasPrefix("#"), digits.count == 6, let value = UInt32(digits, radix: 16) else {
            fatalError("Expected a six-digit theme color")
        }
        red = CGFloat(value >> 16) / 255
        green = CGFloat((value >> 8) & 255) / 255
        blue = CGFloat(value & 255) / 255
    }

    init(from decoder: Decoder) throws {
        self.init(try decoder.singleValueContainer().decode(String.self))
    }

    func cgColor(opacity: CGFloat = 1) -> CGColor {
        CGColor(colorSpace: sRGB, components: [red, green, blue, opacity])!
    }
}

struct Display: Decodable {
    let fontFamily: String
    let fontSize: CGFloat
    let fontWeight: Int
    let letterSpacing: CGFloat

    func font() -> CTFont {
        let name: String
        switch (fontFamily, fontWeight) {
        case ("System", 300): return NSFont.systemFont(ofSize: fontSize, weight: .light) as CTFont
        case ("System", 600): return NSFont.systemFont(ofSize: fontSize, weight: .semibold) as CTFont
        case ("System", 800): return NSFont.systemFont(ofSize: fontSize, weight: .heavy) as CTFont
        case ("Georgia", 400): name = "Georgia"
        case ("Helvetica Neue", 700): name = "HelveticaNeue-Bold"
        case ("Helvetica Neue", 800): name = "HelveticaNeue-CondensedBlack"
        case ("Avenir Next", 700): name = "AvenirNext-Bold"
        default: fatalError("Unsupported variant display face: \(fontFamily) \(fontWeight)")
        }
        let font = CTFontCreateWithName(name as CFString, fontSize, nil)
        precondition(CTFontCopyPostScriptName(font) as String == name, "Missing display face: \(name)")
        return font
    }
}

struct Theme: Decodable {
    struct Typography: Decodable { let display: Display }
    struct Colors: Decodable {
        let action: RGB
        let actionPressed: RGB
        let canvas: RGB
        let changeAccent: RGB?
        let chart: RGB
        let chartSelected: RGB
        let hairline: RGB
        let ink: RGB
        let line: RGB
        let onAction: RGB
        let paper: RGB
        let paperDeep: RGB
        let selection: RGB
        let surface: RGB
        let surfaceRaised: RGB
        let surfaceTint: RGB
    }
    let color: Colors
    let type: Typography
}

func fill(_ ctx: CGContext, _ color: RGB, _ rect: CGRect = canvas) {
    ctx.setFillColor(color.cgColor())
    ctx.fill(rect)
}

func gradient(_ ctx: CGContext, _ colors: [RGB], _ locations: [CGFloat]? = nil) {
    let ramp = CGGradient(colorsSpace: sRGB, colors: colors.map { $0.cgColor() } as CFArray, locations: locations)!
    ctx.drawLinearGradient(ramp, start: CGPoint(x: 512, y: 1024), end: CGPoint(x: 512, y: 0), options: [])
}

func glow(_ ctx: CGContext, _ color: RGB, center: CGPoint, radius: CGFloat, opacity: CGFloat) {
    let stops = [color.cgColor(opacity: opacity), color.cgColor(opacity: 0)] as CFArray
    let ramp = CGGradient(colorsSpace: sRGB, colors: stops, locations: nil)!
    ctx.drawRadialGradient(ramp, startCenter: center, startRadius: 0, endCenter: center, endRadius: radius, options: [])
}

func polygon(_ ctx: CGContext, _ color: RGB, _ points: [CGPoint]) {
    ctx.setFillColor(color.cgColor())
    ctx.beginPath()
    ctx.addLines(between: points)
    ctx.closePath()
    ctx.fillPath()
}

func variantArtwork(_ ctx: CGContext, id: String, theme: Theme) -> RGB {
    switch id {
    case "01":
        gradient(ctx, [theme.color.paper, theme.color.paperDeep])
        fill(ctx, theme.color.action, CGRect(x: 424, y: 251, width: 176, height: 9))
        return theme.color.actionPressed
    case "02":
        gradient(ctx, [theme.color.surfaceTint, theme.color.canvas, theme.color.canvas])
        for index in 0..<3 {
            let height = 12 + index * 8
            fill(ctx, theme.color.actionPressed, CGRect(x: 450 + index * 44, y: 236, width: 36, height: height))
        }
        return theme.color.action
    case "03":
        gradient(ctx, [theme.color.paper, theme.color.surfaceRaised])
        ctx.setFillColor(theme.color.action.cgColor())
        ctx.fillEllipse(in: CGRect(x: 595, y: -531, width: 720, height: 720))
        return theme.color.ink
    case "04":
        gradient(ctx, [theme.color.chartSelected, theme.color.onAction])
        polygon(ctx, theme.color.chart, [
            .init(x: 0, y: 0), .init(x: 0, y: 142), .init(x: 250, y: 227), .init(x: 535, y: 115),
            .init(x: 803, y: 195), .init(x: 1024, y: 111), .init(x: 1024, y: 0),
        ])
        fill(ctx, theme.color.action, CGRect(x: 458, y: 245, width: 108, height: 12))
        return theme.color.paper
    case "05":
        fill(ctx, theme.color.actionPressed)
        fill(ctx, theme.color.action, CGRect(x: 0, y: 0, width: 1024, height: 241))
        fill(ctx, theme.color.paper, CGRect(x: 409, y: 235, width: 206, height: 20))
        return theme.color.paper
    case "06":
        fill(ctx, theme.color.paper)
        for x in [160, 864] {
            fill(ctx, theme.color.hairline, CGRect(x: x, y: 160, width: 2, height: 704))
        }
        for y in [220, 804] {
            fill(ctx, theme.color.hairline, CGRect(x: 160, y: y, width: 704, height: 2))
        }
        fill(ctx, theme.color.action, CGRect(x: 160, y: 220, width: 258, height: 21))
        return theme.color.ink
    case "07":
        gradient(ctx, [theme.color.action, theme.color.actionPressed])
        polygon(ctx, theme.color.changeAccent!, [
            .init(x: 0, y: 0), .init(x: 0, y: 102), .init(x: 1024, y: 281),
            .init(x: 1024, y: 191), .init(x: 0, y: 11),
        ])
        return theme.color.paper
    case "08":
        gradient(ctx, [theme.color.paper, theme.color.paperDeep])
        for y in [104, 178, 252, 772, 846, 920] {
            fill(ctx, theme.color.line, CGRect(x: 0, y: y, width: 1024, height: 3))
        }
        fill(ctx, theme.color.chartSelected, CGRect(x: 177, y: 0, width: 8, height: 1024))
        return theme.color.ink
    case "09":
        fill(ctx, theme.color.surface)
        let highlight = CGPath(roundedRect: CGRect(x: 422, y: 204, width: 180, height: 60),
                               cornerWidth: 30, cornerHeight: 30, transform: nil)
        ctx.setFillColor(theme.color.selection.cgColor())
        ctx.addPath(highlight)
        ctx.fillPath()
        fill(ctx, theme.color.action, CGRect(x: 473, y: 227, width: 78, height: 14))
        return theme.color.action
    case "10":
        fill(ctx, theme.color.canvas)
        glow(ctx, theme.color.surfaceRaised, center: CGPoint(x: 512, y: 512), radius: 540, opacity: 1)
        glow(ctx, theme.color.changeAccent!, center: CGPoint(x: 865, y: 140), radius: 410, opacity: 0.12)
        glow(ctx, theme.color.action, center: CGPoint(x: 512, y: 512), radius: 300, opacity: 0.08)
        return theme.color.action
    default:
        fatalError("Unsupported icon variant: \(id)")
    }
}

let linear = (0...255).map { value -> Double in
    let s = Double(value) / 255
    return s <= 0.04045 ? s / 12.92 : pow((s + 0.055) / 1.055, 2.4)
}

func luminance(_ r: UInt8, _ g: UInt8, _ b: UInt8) -> Double {
    0.2126 * linear[Int(r)] + 0.7152 * linear[Int(g)] + 0.0722 * linear[Int(b)]
}

func minimumContrast(_ ctx: CGContext, _ bounds: CGRect, _ foreground: RGB) -> Double {
    let color = luminance(UInt8((foreground.red * 255).rounded()), UInt8((foreground.green * 255).rounded()),
                          UInt8((foreground.blue * 255).rounded()))
    let data = ctx.data!.assumingMemoryBound(to: UInt8.self)
    var minimum = Double.infinity
    // Check the entire lettering rectangle before compositing the letters, including areas between glyphs.
    for y in Int(bounds.minY)..<Int(bounds.maxY) {
        let row = (pixels - 1 - y) * ctx.bytesPerRow
        for x in Int(bounds.minX)..<Int(bounds.maxX) {
            let offset = row + x * 4
            let background = luminance(data[offset], data[offset + 1], data[offset + 2])
            minimum = min(minimum, (max(color, background) + 0.05) / (min(color, background) + 0.05))
        }
    }
    return minimum
}

func render(_ name: String, label: String, font: CTFont, tracking: CGFloat, wordmark: Bool = false,
            output: URL, artwork: (CGContext) -> RGB) throws {
    // RGBX drawing storage. ImageIO encodes the three color channels and discards the padding.
    let bitmapInfo = CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.noneSkipLast.rawValue
    let ctx = CGContext(data: nil, width: pixels, height: pixels, bitsPerComponent: 8,
                        bytesPerRow: pixels * 4, space: sRGB, bitmapInfo: bitmapInfo)!
    let ink = artwork(ctx)
    let line = CTLineCreateWithAttributedString(NSAttributedString(string: label, attributes: [
        NSAttributedString.Key(kCTFontAttributeName as String): font,
        NSAttributedString.Key(kCTKernAttributeName as String): tracking,
        NSAttributedString.Key(kCTForegroundColorAttributeName as String): ink.cgColor(),
    ]))
    let glyphs = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
    let scale = min((wordmark ? 660 : 620) / glyphs.width, (wordmark ? 235 : 370) / glyphs.height)
    let bounds = CGRect(x: canvas.midX - glyphs.width * scale / 2, y: canvas.midY - glyphs.height * scale / 2,
                        width: glyphs.width * scale, height: glyphs.height * scale).integral
    let contrast = minimumContrast(ctx, bounds, ink)
    precondition(contrast >= 7, "\(name) lettering contrast is \(contrast):1")

    ctx.translateBy(x: canvas.midX, y: canvas.midY)
    ctx.scaleBy(x: scale, y: scale)
    ctx.textPosition = CGPoint(x: -glyphs.midX, y: -glyphs.midY)
    CTLineDraw(line, ctx)

    let data = NSMutableData()
    let encoder = CGImageDestinationCreateWithData(data as CFMutableData, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(encoder, ctx.makeImage()!, nil)
    precondition(CGImageDestinationFinalize(encoder), "Failed to encode \(name)")
    let png = data as Data
    // IHDR stores 8 bits per channel and color type 2 for truecolor PNG without alpha.
    precondition(png.count > 26 && png[24] == 8 && png[25] == 2, "\(name) must encode as 24-bit RGB")
    try png.write(to: output.appendingPathComponent("\(name).png"), options: .atomic)
    print(String(format: "%@ %.2f:1 (%@)", name, contrast, CTFontCopyPostScriptName(font) as String))
}

let app = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let assets = app.appendingPathComponent("assets")
let output = assets.appendingPathComponent("icons")
let variants = try JSONDecoder().decode([String: Theme].self, from: Data(contentsOf:
    app.appendingPathComponent("src/features/shared/variant-themes.json")))
let ids = (1...10).map { String(format: "%02d", $0) }
precondition(variants.keys.sorted() == ids, "Expected the ten numbered variant themes")
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)

let wordmarkFile = assets.appendingPathComponent("fonts/Bricolage700.ttf")
guard let provider = CGDataProvider(url: wordmarkFile as CFURL), let brico = CGFont(provider) else {
    fatalError("Missing bundled Bricolage700.ttf")
}
// Wordmark uses the Open Mat sectionTitle face and tracking from variants/a/tokens.ts.
let wordmarkFont = CTFontCreateWithGraphicsFont(brico, 24, nil, nil)
try render("form-main", label: "form", font: wordmarkFont, tracking: -0.2, wordmark: true, output: output) { ctx in
    gradient(ctx, [RGB("#0B6957"), RGB("#095D4D"), RGB("#08483C")], [0, 0.32, 1])
    glow(ctx, RGB("#FFF4D6"), center: CGPoint(x: 60, y: 1010), radius: 420, opacity: 0.11)
    return RGB("#FCFBF7")
}

for (index, id) in ids.enumerated() {
    let theme = variants[id]!
    let display = theme.type.display
    let label = "F\(index + 1)"
    try render("form-\(label.lowercased())", label: label, font: display.font(), tracking: display.letterSpacing,
               output: output) { variantArtwork($0, id: id, theme: theme) }
}
