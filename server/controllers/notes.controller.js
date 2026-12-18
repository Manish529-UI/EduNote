import Notes from "../models/notes.model.js"
import { z } from "zod"
const objectId = z.string().regex(/^[a-f0-9]{24}$/i)
const summary = "topic classLevel examType createdAt folder diagramSaved includeDiagram"
export async function getMyNotes(req, res) {
  const query = { user: req.userId }
  if (req.query.before) {
    if (!objectId.safeParse(req.query.before).success) return res.sendStatus(400)
    query._id = { $lt: req.query.before }
  }
  if (req.query.folder) {
    if (typeof req.query.folder !== "string" || req.query.folder.length > 64) return res.sendStatus(400)
    query.folder = req.query.folder
  }
  if (req.query.saved === "true") query.diagramSaved = true
  const page = Notes.find(query).select(summary).sort({ _id: -1 }).limit(40).lean()
  if (req.query.includeFolders !== "true") return res.json(await page)
  const [items, folders] = await Promise.all([
    page,
    Notes.distinct("folder", { user: req.userId, folder: { $gt: "" } }),
  ])
  res.json({ items, folders })
}
export async function getSingleNotes(req, res) {
  if (!objectId.safeParse(req.params.id).success) return res.sendStatus(400)
  const note = await Notes.findOne({ _id: req.params.id, user: req.userId })
    .select(summary + " content")
    .lean()
  if (!note) return res.sendStatus(404)
  res.json(note)
}
export async function organize(req, res) {
  const patch = z
    .strictObject({ folder: z.string().trim().max(64).optional(), diagramSaved: z.boolean().optional() })
    .safeParse(req.body)
  if (!patch.success || !Object.keys(patch.data).length || !objectId.safeParse(req.params.id).success)
    return res.sendStatus(400)
  const filter = { _id: req.params.id, user: req.userId }
  if (patch.data.diagramSaved) filter["content.diagram.data"] = { $type: "string", $ne: "" }
  const note = await Notes.findOneAndUpdate(filter, { $set: patch.data }, { returnDocument: "after" })
    .select(summary)
    .lean()
  if (!note) return res.sendStatus(404)
  res.json(note)
}
