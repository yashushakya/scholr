// server/controllers/certificate.js
const { PDFDocument, StandardFonts, rgb, LineCapStyle } = require("pdf-lib")
const Certificate = require("../models/Certificate")
const User = require("../models/User")
const Course = require("../models/Course")

// ---------------------------------------------------------------------------
// PDF generation (pdf-lib, no browser needed — works on Vercel out of the box)
// Layout is designed in a 1056 x 816 "px" space (same as the old HTML design)
// and scaled by 0.75 to PDF points (792 x 612, US Letter landscape).
// ---------------------------------------------------------------------------
const PX = 0.75
const W = 1056
const H = 816

const hex = (h) => {
  const n = parseInt(h.slice(1), 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

const C = {
  navy: hex("#0c1a2e"),
  cyan: hex("#06b6d4"),
  cyanLight: hex("#67e8f9"),
  teal: hex("#0891b2"),
  bg: hex("#fdfaf3"),
  gray: hex("#94a3b8"),
  slate: hex("#64748b"),
  body: hex("#475569"),
}

async function generateCertificatePDF({
  studentName,
  courseName,
  issuedDate,
  certificateId,
}) {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([W * PX, H * PX])

  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold)
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanBoldItalic)
  const sans = await pdf.embedFont(StandardFonts.Helvetica)
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const mono = await pdf.embedFont(StandardFonts.CourierBold)

  const X = (x) => x * PX
  const Y = (y) => (H - y) * PX // top-based px -> PDF bottom-based pt
  const CX = W / 2

  // Standard PDF fonts only cover Latin characters; drop anything unsupported
  // instead of crashing.
  const clean = (font, text) => {
    const set = font.getCharacterSet()
    return Array.from(String(text))
      .filter((ch) => set.includes(ch.codePointAt(0)))
      .join("")
  }

  // Width in px, with optional letter spacing
  const textW = (font, size, t, sp = 0) =>
    font.widthOfTextAtSize(t, size) + sp * Math.max(t.length - 1, 0)

  const drawT = (t, { font, size, color, x, y, sp = 0, colorAt }) => {
    if (!sp && !colorAt) {
      page.drawText(t, { x: X(x), y: Y(y), size: size * PX, font, color })
      return
    }
    let cursor = x
    Array.from(t).forEach((ch, i) => {
      page.drawText(ch, {
        x: X(cursor),
        y: Y(y),
        size: size * PX,
        font,
        color: colorAt ? colorAt(i) : color,
      })
      cursor += font.widthOfTextAtSize(ch, size) + sp
    })
  }

  const drawCentered = (t, cx, opts) => {
    const w = textW(opts.font, opts.size, t, opts.sp || 0)
    drawT(t, { ...opts, x: cx - w / 2 })
  }

  // Shrink font size until the text fits
  const fit = (font, t, size, maxW, minSize = 14) => {
    let s = size
    while (s > minSize && textW(font, s, t) > maxW) s -= 1
    return s
  }

  const line = (x1, y1, x2, y2, thickness, color, extra = {}) =>
    page.drawLine({
      start: { x: X(x1), y: Y(y1) },
      end: { x: X(x2), y: Y(y2) },
      thickness: thickness * PX,
      color,
      ...extra,
    })

  // ---- Background ----
  page.drawRectangle({
    x: 0,
    y: 0,
    width: W * PX,
    height: H * PX,
    color: C.bg,
  })

  // ---- Faint logo watermark ----
  page.drawRectangle({
    x: X(360),
    y: Y(288 + 216),
    width: 336 * PX,
    height: 216 * PX,
    borderColor: C.navy,
    borderWidth: 9.6 * PX,
    borderOpacity: 0.035,
  })
  line(312, 540, 744, 540, 9.6, C.navy, {
    opacity: 0.035,
    lineCap: LineCapStyle.Round,
  })

  // ---- Borders ----
  page.drawRectangle({
    x: X(24),
    y: Y(792),
    width: 1008 * PX,
    height: 768 * PX,
    borderColor: C.cyan,
    borderWidth: 3 * PX,
  })
  page.drawRectangle({
    x: X(40),
    y: Y(776),
    width: 976 * PX,
    height: 736 * PX,
    borderColor: C.navy,
    borderWidth: 1 * PX,
  })

  // ---- Corner brackets ----
  const corner = (px, py, sx, sy) => {
    line(px, py, px + sx * 36, py, 2, C.navy)
    line(px, py, px, py + sy * 36, 2, C.navy)
  }
  corner(52, 52, 1, 1)
  corner(W - 52, 52, -1, 1)
  corner(52, H - 52, 1, -1)
  corner(W - 52, H - 52, -1, -1)

  // ---- Logo row ----
  const logoSp = 2
  const logoW = textW(sansBold, 24, "SCHOLR", logoSp)
  const rowW = 30 + 10 + logoW
  const startX = CX - rowW / 2
  const k = 0.625 // logo icon viewBox (48 units) -> 30px
  const oy = 95 + 2.5
  page.drawRectangle({
    x: X(startX + 4 * k),
    y: Y(oy + 30 * k),
    width: 40 * k * PX,
    height: 26 * k * PX,
    borderColor: C.cyan,
    borderWidth: 3 * k * PX,
  })
  drawT("</>", {
    font: mono,
    size: 13 * k,
    color: C.cyan,
    x: startX + 10 * k,
    y: oy + 23 * k,
  })
  line(startX, oy + 35 * k, startX + 48 * k, oy + 35 * k, 3 * k, C.cyan, {
    lineCap: LineCapStyle.Round,
  })
  drawT("SCHOLR", {
    font: sansBold,
    size: 24,
    x: startX + 40,
    y: 118,
    sp: logoSp,
    colorAt: (i) => (i === 3 ? C.cyan : C.navy),
  })

  // ---- Titles ----
  drawCentered("CERTIFICATE OF COMPLETION", CX, {
    font: sans,
    size: 11,
    color: C.gray,
    y: 152,
    sp: 4,
  })
  drawCentered("Certificate of Achievement", CX, {
    font: serifBold,
    size: 36,
    color: C.navy,
    y: 215,
  })
  drawCentered("This certificate is proudly presented to", CX, {
    font: sans,
    size: 13,
    color: C.slate,
    y: 250,
  })

  // ---- Student name ----
  const name = clean(serifBold, studentName) || "Student"
  const nameSize = fit(serifBold, name, 42, 800, 20)
  const nameW = textW(serifBold, nameSize, name)
  drawCentered(name, CX, {
    font: serifBold,
    size: nameSize,
    color: C.cyan,
    y: 315,
  })
  const ulW = Math.max(nameW, 480)
  line(CX - ulW / 2, 328, CX + ulW / 2, 328, 2, C.cyan)

  // ---- Completion text ----
  drawCentered(
    "for successfully completing all course requirements and demonstrating",
    CX,
    { font: sans, size: 14, color: C.body, y: 373 }
  )
  drawCentered("proficiency in", CX, {
    font: sans,
    size: 14,
    color: C.body,
    y: 395,
  })

  // ---- Course name with side bars ----
  const course = clean(serifBold, courseName) || "Course"
  const courseSize = fit(serifBold, course, 22, 700, 12)
  const courseW = textW(serifBold, courseSize, course)
  drawCentered(course, CX, {
    font: serifBold,
    size: courseSize,
    color: C.navy,
    y: 452,
  })
  line(CX - courseW / 2 - 28, 424, CX - courseW / 2 - 28, 468, 3, C.cyan)
  line(CX + courseW / 2 + 28, 424, CX + courseW / 2 + 28, 468, 3, C.cyan)

  // ---- Footer: date | seal | signature ----
  const leftX = 258
  const rightX = 798

  drawCentered(clean(sansBold, issuedDate), leftX, {
    font: sansBold,
    size: 13,
    color: C.navy,
    y: 566,
  })
  line(leftX - 80, 578, leftX + 80, 578, 1, C.gray)
  drawCentered("DATE ISSUED", leftX, {
    font: sans,
    size: 10,
    color: C.gray,
    y: 596,
    sp: 1,
  })

  drawCentered("Schlor Team", rightX, {
    font: serifItalic,
    size: 13,
    color: C.navy,
    y: 566,
  })
  line(rightX - 80, 578, rightX + 80, 578, 1, C.gray)
  drawCentered("AUTHORIZED SIGNATURE", rightX, {
    font: sans,
    size: 10,
    color: C.gray,
    y: 596,
    sp: 1,
  })

  // Seal
  const sealY = 575
  page.drawCircle({
    x: X(CX),
    y: Y(sealY),
    size: 43 * PX,
    borderColor: C.cyan,
    borderWidth: 1 * PX,
    borderOpacity: 0.3,
  })
  page.drawCircle({
    x: X(CX),
    y: Y(sealY),
    size: 38 * PX,
    color: C.navy,
    borderColor: C.cyan,
    borderWidth: 3 * PX,
  })
  const checkScale = (32 / 24) * PX
  page.drawSvgPath("M5 13l4 4L19 7", {
    x: X(CX - 16),
    y: Y(sealY - 16),
    scale: checkScale,
    borderColor: C.cyanLight,
    borderWidth: 2.5 * checkScale,
    borderLineCap: LineCapStyle.Round,
  })

  // ---- Certificate ID line ----
  const id = clean(sansBold, certificateId)
  const segs = [
    { t: "Certificate ID: ", font: sans, color: C.gray },
    { t: id, font: sansBold, color: C.teal },
    {
      t: `  ·  Verify at schlor.vercel.app/verify-certificate/${id}`,
      font: sans,
      color: C.gray,
    },
  ].map((s) => ({ ...s, t: clean(s.font, s.t) }))
  const sp = 1
  const widths = segs.map((s) => textW(s.font, 10, s.t, sp) + sp)
  let cursor = CX - widths.reduce((a, b) => a + b, 0) / 2
  segs.forEach((s, i) => {
    drawT(s.t, { font: s.font, size: 10, color: s.color, x: cursor, y: 752, sp })
    cursor += widths[i]
  })

  return Buffer.from(await pdf.save())
}

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

// Check if a certificate exists for this user + course
// Used by the frontend to decide whether to show the Download button
exports.checkCertificateEligibility = async (req, res) => {
  try {
    const { courseId } = req.params
    const userId = req.user.id

    const certificate = await Certificate.findOne({
      userId,
      courseID: courseId,
    })

    return res.status(200).json({
      success: true,
      eligible: !!certificate,
      certificateId: certificate?.certificateId || null,
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({ success: false, message: error.message })
  }
}

// Generate and stream the certificate PDF on-demand
exports.downloadCertificate = async (req, res) => {
  try {
    const { courseId } = req.params
    const userId = req.user.id

    const certificate = await Certificate.findOne({
      userId,
      courseID: courseId,
    })

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Certificate not found. Complete the course first.",
      })
    }

    const user = await User.findById(userId)
    const course = await Course.findById(courseId)

    if (!user || !course) {
      return res.status(404).json({
        success: false,
        message: "User or course not found",
      })
    }

    const issuedDate = new Date(certificate.issuedDate).toLocaleDateString(
      "en-IN",
      { day: "numeric", month: "long", year: "numeric" }
    )

    const pdfBuffer = await generateCertificatePDF({
      studentName: `${user.firstName} ${user.lastName}`,
      courseName: course.courseName,
      issuedDate,
      certificateId: certificate.certificateId,
    })

    const safeName = course.courseName.replace(/[^\w]+/g, "_")
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename=Schlor_Certificate_${safeName}.pdf`,
      "Content-Length": pdfBuffer.length,
    })
    return res.send(pdfBuffer)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ success: false, message: error.message })
  }
}

// Public endpoint — no auth — for verifying a certificate by its ID
exports.verifyCertificate = async (req, res) => {
  try {
    const { certificateId } = req.params

    const certificate = await Certificate.findOne({ certificateId })
      .populate("userId", "firstName lastName")
      .populate("courseID", "courseName")

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Certificate not found. Please check the ID and try again.",
      })
    }

    return res.status(200).json({
      success: true,
      data: {
        certificateId: certificate.certificateId,
        studentName: `${certificate.userId.firstName} ${certificate.userId.lastName}`,
        courseName: certificate.courseID.courseName,
        issuedDate: new Date(certificate.issuedDate).toLocaleDateString(
          "en-IN",
          { day: "numeric", month: "long", year: "numeric" }
        ),
      },
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({ success: false, message: error.message })
  }
}