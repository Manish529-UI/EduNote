import mongoose from "mongoose"
import Order from "../models/order.model.js"
import User from "../models/user.model.js"
import Notes from "../models/notes.model.js"
let initialized = false
export function ready() {
  return initialized && mongoose.connection.readyState === 1
}
export default async function connectDb(url = process.env.MONGODB_URL) {
  await mongoose.connect(url, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    socketTimeoutMS: 15000,
    maxPoolSize: 15,
  })
  const hello = await mongoose.connection.db.admin().command({ hello: 1 })
  if (!hello.setName && hello.msg !== "isdbgrid")
    throw new Error("MongoDB replica set or sharded cluster required")
  await Promise.all([User.init(), Notes.init(), Order.init()])
  initialized = true
}
