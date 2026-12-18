import "dotenv/config"
import { createApp } from "./app.js"
import connectDb from "./utils/connectDb.js"
import mongoose from "mongoose"

if (!process.env.MONGODB_URL || (process.env.JWT_SECRET?.length || 0) < 32)
  throw new Error("Set MONGODB_URL and a strong JWT_SECRET (32+ characters)")
if (
  process.env.NODE_ENV === "production" &&
  (process.env.FIREBASE_AUTH_EMULATOR_HOST ||
    !process.env.CLIENT_URL ||
    (process.env.RAZORPAY_KEY_ID &&
      (!process.env.RAZORPAY_KEY_SECRET || !process.env.RAZORPAY_WEBHOOK_SECRET)))
)
  throw new Error("Check CLIENT_URL, live authentication and Razorpay secret configuration")
const server = createApp().listen(process.env.PORT || 5000)
server.requestTimeout = 20000
server.headersTimeout = 15000
server.setTimeout(95000)
connectDb().catch((error) => {
  console.error("Database startup failed. Check topology and indexes.", error.name)
  process.exit(1)
})
process.once("SIGTERM", () => {
  server.close(() => mongoose.disconnect())
  setTimeout(() => process.exit(1), 95000).unref()
})
