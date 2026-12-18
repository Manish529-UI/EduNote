import { createRequire } from "node:module"
import Notes from "../models/notes.model.js"
const require = createRequire(import.meta.url)
const ink = "#172740",
  blue = "#334FCB",
  muted = "#4D607A"
const clean = (value) =>
  String(value ?? "")
    .replace(/\*\*|`|⭐/g, "")
    .replace(/→/g, "->")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
export async function pdfDownload(req, res) {
  const noteId = req.body?.noteId
  if (typeof noteId !== "string" || !/^[a-f0-9]{24}$/i.test(noteId)) return res.sendStatus(400)
  const note = await Notes.findOne({ _id: noteId, user: req.userId }).lean()
  if (!note) return res.sendStatus(404)
  const { default: PDFDocument } = await import("pdfkit")
  const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: note.topic, Author: "EduNote" } })
  doc.registerFont(
    "body",
    require.resolve("@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff"),
  )
  doc.registerFont(
    "bold",
    require.resolve("@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff"),
  )
  doc.registerFont(
    "hindi",
    require.resolve("@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff"),
  )
  const width = doc.page.width - 96
  let page = 0
  function header() {
    doc.font("bold").fillColor(blue).fontSize(9).text("EDUNOTE     /     STUDY GUIDE", 48, 28)
    doc.fillColor(muted).text(String(++page), 520, 28, { width: 26, align: "right" })
    doc.moveTo(48, 48).lineTo(547, 48).strokeColor("#CDD6EA").stroke()
    doc.x = 48
    doc.y = 64
  }
  doc.on("pageAdded", header)
  header()
  res.type("application/pdf").attachment("EduNote.pdf")
  doc.on("error", () => res.destroy())
  doc.pipe(res)
  function room(height) {
    if (doc.y + height > 785) doc.addPage()
  }
  function text(value, size = 10, strong = false, color = ink) {
    room(size >= 13 ? 75 : 30)
    const parts = clean(value)
      .split(/([\u0900-\u097F\u200c\u200d]+)/)
      .filter(Boolean)
    parts.forEach((part, i) =>
      doc
        .font(/[\u0900-\u097F]/.test(part) ? "hindi" : strong ? "bold" : "body")
        .fontSize(size)
        .fillColor(color)
        .text(part, i ? undefined : 48, undefined, {
          width,
          lineGap: 3,
          continued: i < parts.length - 1,
        }),
    )
    doc.y += 6
  }
  const title = (s) => text(s, 14, true, blue)
  text(note.topic, 21, true)
  text([note.classLevel, note.examType].filter(Boolean).join("  /  "), 10, false, muted)
  const c = note.content
  for (const line of String(c.notes ?? (typeof c === "string" ? c : ""))
    .split("\n")
    .filter(Boolean)) {
    if (line.startsWith("#")) title(line.replace(/^#+\s*/, ""))
    else text(line)
  }
  if (c.diagram?.labels?.length) {
    room(c.diagram.labels.length * 45 + 50)
    title("Concept diagram  /  " + c.diagram.type)
    const labels = c.diagram.labels
    const map = c.diagram.type === "mindmap"
    room(labels.length * 45)
    labels.forEach((label, i) => {
      const y = doc.y,
        x = map && i ? 95 : 48
      if (i) {
        const mid = map ? 72 : 290
        doc.moveTo(mid, y - 15).lineTo(mid, map ? y + 14 : y - 3)
        if (map) doc.lineTo(x, y + 14)
        doc.strokeColor(blue).stroke()
        if (!map)
          doc
            .moveTo(mid - 4, y - 6)
            .lineTo(mid, y)
            .lineTo(mid + 4, y - 6)
            .fill(blue)
      }
      doc.roundedRect(x, y, 547 - x, 30, 5).fill("#EAF0FF")
      doc
        .font("bold")
        .fontSize(10)
        .fillColor(ink)
        .text(clean(label), x + 6, y + 7, { width: 535 - x, align: "center" })
      doc.y = y + 45
    })
    if (c.diagram.type === "sequence")
      c.diagram.messages?.forEach((action, i) =>
        text(labels[i] + " -> " + labels[i + 1] + " / " + action),
      )
  } else if (c.diagram?.data) {
    title("Diagram reference")
    text(c.diagram.data)
  }
  for (const chart of c.charts || []) {
    if (!Array.isArray(chart.data)) continue
    title(chart.title)
    const max = Math.max(1, ...chart.data.map((p) => Number(p.value) || 0))
    for (const point of chart.data) {
      room(45)
      text(point.name + "   /   " + point.value)
      doc.rect(48, doc.y, width, 5).fill("#EAF0FF")
      doc.rect(48, doc.y, (width * Math.max(0, Number(point.value) || 0)) / max, 5).fill(blue)
      doc.y += 16
    }
  }
  title("Exam practice")
  for (const q of [
    ...(c.questions?.short || []),
    ...(c.questions?.long || []),
    c.questions?.diagram,
  ].filter(Boolean))
    text("- " + q)
  title("Last-minute revision")
  if (c.revision?.length) {
    for (const [i, row] of c.revision.entries()) {
      doc.fontSize(10)
      const h =
        Math.max(
          doc.font("bold").heightOfString(row.term, { width: 132 }),
          doc.font("body").heightOfString(row.recall, { width: 330 }),
        ) + 18
      room(h)
      const y = doc.y
      doc.rect(48, y, width, h).fill(i % 2 ? "#F6F8FC" : "#EAF0FF")
      doc
        .fillColor(blue)
        .font("bold")
        .text(row.term, 56, y + 7, { width: 132 })
      doc
        .fillColor(ink)
        .font("body")
        .text(row.recall, 205, y + 7, { width: 330 })
      doc.y = y + h
    }
  } else for (const point of c.revisionPoints || []) text("- " + point)
  doc.end()
}
