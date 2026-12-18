import express from "express"
import cors from "cors"
import { rateLimit } from "express-rate-limit"
import { ready } from "./utils/connectDb.js"
import authRouter from "./routes/auth.route.js"
import userRouter from "./routes/user.route.js"
import notesRouter from "./routes/genrate.route.js"
import pdfRouter from "./routes/pdf.route.js"
import creditRouter from "./routes/credits.route.js"
import { webhook } from "./controllers/credits.controller.js"

export function createApp() {
  const app = express()
  app.disable("x-powered-by")
  app.set("trust proxy", process.env.NODE_ENV === "production" ? 1 : false)
  const origins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
  app.use(
    cors({
      origin: origins,
      methods: ["GET", "POST", "PATCH", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      maxAge: 600,
    }),
  )
  app.get(["/", "/healthz"], (req, res) => res.json({ ok: true }))
  app.get("/readyz", (req, res) =>
    res
      .status(ready() ? 200 : 503)
      .set("Cache-Control", "no-store")
      .json({ ready: ready() }),
  )
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store")
    if (!ready())
      return res
        .status(503)
        .set("Retry-After", "2")
        .json({ message: "Database starting. Try again shortly." })
    next()
  })
  app.post("/api/credit/webhook", express.raw({ type: "application/json", limit: "128kb" }), webhook)
  app.use(express.json({ limit: "16kb" }))
  app.use("/api/auth", authRouter)
  app.use("/api/user", userRouter)
  app.use("/api/notes", notesRouter)
  app.use("/api/pdf", rateLimit({ windowMs: 60000, limit: 30 }), pdfRouter)
  app.use("/api/credit", rateLimit({ windowMs: 60000, limit: 30 }), creditRouter)
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    const status = err instanceof SyntaxError ? 400 : err.status || 500
    console.error({ route: req.route?.path, status, error: err.name })
    res
      .status(status)
      .json({ message: status < 500 ? "Invalid request" : "Service temporarily unavailable" })
  })
  return app
}
