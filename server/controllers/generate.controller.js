import { createHash } from "node:crypto"
import mongoose from "mongoose"
import { z } from "zod"
import Notes from "../models/notes.model.js"
import User from "../models/user.model.js"
import { generateContent } from "../services/gemini.services.js"

const cost = 10
const inputSchema = z.object({
  topic: z.string().trim().min(1).max(180),
  classLevel: z.string().trim().max(80).default(""),
  examType: z.string().trim().max(80).default(""),
})
export const cacheKey = (input) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        "exam-v1",
        ...[input.topic, input.classLevel, input.examType].map((s) =>
          s.normalize("NFC").trim().replace(/\s+/g, " "),
        ),
      ]),
    )
    .digest("hex")

const response = (note, creditsLeft, cached) => ({
  noteId: note._id,
  data: note.content,
  creditsLeft,
  cached,
})
export async function saveNote(key, input, content) {
  return mongoose.connection.transaction(async (session) => {
    const cached = await Notes.findOne(key).session(session).lean()
    if (cached) return response(cached, (await User.findById(key.user).session(session)).credits, true)
    const user = await User.findOneAndUpdate(
      { _id: key.user, credits: { $gte: cost } },
      [
        {
          $set: {
            credits: { $subtract: ["$credits", cost] },
            isCreditAvailable: { $gte: ["$credits", 2 * cost] },
          },
        },
      ],
      { updatePipeline: true, returnDocument: "after", session },
    ).select("credits")
    if (!user) throw Object.assign(new Error("Balance changed"), { status: 402 })
    const [note] = await Notes.create(
      [{ ...key, ...input, content, includeChart: true, includeDiagram: true }],
      { session },
    )
    return response(note, user.credits, false)
  })
}

export async function generateNotes(req, res) {
  const parsed = inputSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: "Check topic, class and exam length" })
  const input = parsed.data
  const key = { user: req.userId, cacheKey: cacheKey(input) }
  const cached = await Notes.findOne(key).select("content").lean()
  if (cached) return res.json(response(cached, req.user.credits, true))
  if (req.user.credits < cost)
    return res
      .status(402)
      .json({ message: "Top up to generate a new note", creditsLeft: req.user.credits })
  const stream = req.get("accept")?.includes("application/x-ndjson")
  const abort = new AbortController()
  res.on("close", () => abort.abort())
  const emit = (event) => {
    if (stream && !res.destroyed) res.write(JSON.stringify(event) + "\n")
  }
  if (stream) {
    res.set({
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    })
    res.flushHeaders()
  }
  const timer = stream && setInterval(() => emit({ type: "heartbeat" }), 10000)
  try {
    const content = await generateContent(input, emit, abort.signal)
    abort.signal.throwIfAborted()
    const result = await saveNote(key, input, content)
    if (!stream) return res.json(result)
    emit({ type: "done", ...result })
    res.end()
  } catch (e) {
    if (res.destroyed) return
    const status = e.status || 500
    const error = {
      type: "error",
      status,
      message:
        status === 402
          ? "Top up to continue"
          : status === 502
            ? "Could not validate a complete note. No credits spent. Try again."
            : "Check your library before retrying.",
    }
    if (!stream) return res.status(status).json(error)
    emit(error)
    res.end()
  } finally {
    clearInterval(timer)
  }
}
