import { rateLimit } from "express-rate-limit"
import express from "express"
import isAuth from "../middleware/isAuth.js"
import { generateNotes } from "../controllers/generate.controller.js"
import { getMyNotes, getSingleNotes, organize } from "../controllers/notes.controller.js"

const notesRouter = express.Router()

notesRouter.post(
  "/generate-notes",
  isAuth,
  rateLimit({ windowMs: 60000, limit: 10, keyGenerator: (req) => String(req.userId) }),
  generateNotes,
)
notesRouter.get("/getnotes", isAuth, getMyNotes)
notesRouter.get("/:id", isAuth, getSingleNotes)
notesRouter.patch("/:id", isAuth, organize)

export default notesRouter
