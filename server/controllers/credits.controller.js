import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import mongoose from "mongoose"
import User from "../models/user.model.js"
import Order from "../models/order.model.js"

const plans = new Map([
  [100, 50],
  [200, 120],
  [500, 300],
])
const validId = (value, prefix) =>
  typeof value === "string" && value.startsWith(prefix + "_") && /^[a-z]+_[a-zA-Z0-9]{1,64}$/.test(value)
export function signed(body, signature, secret) {
  if (!secret || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false
  return timingSafeEqual(
    createHmac("sha256", secret).update(body).digest(),
    Buffer.from(signature, "hex"),
  )
}

async function razorpay(path, body) {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: key } = process.env
  if (!id || !key) throw new Error("Payment configuration")
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(id + ":" + key).toString("base64"),
    },
    signal: AbortSignal.timeout(9000),
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error("Razorpay unavailable")
  return response.json()
}

export async function createCreditsOrder(req, res) {
  const price = req.body?.amount
  const credits = plans.get(price)
  if (!credits) return res.status(400).json({ message: "Invalid credit plan" })
  const amount = price * 100,
    currency = "INR"
  const order = await razorpay("orders", { amount, currency, receipt: randomUUID() })
  if (!validId(order.id, "order") || order.amount !== amount || order.currency !== currency)
    return res.status(502).json({ message: "Order mismatch" })
  await Order.create({ user: req.userId, orderId: order.id, amount, currency, credits })
  res.json({ orderId: order.id, amount, currency, keyId: process.env.RAZORPAY_KEY_ID, credits })
}

export async function settle(order, payment) {
  if (
    !validId(payment?.id, "pay") ||
    payment.order_id !== order.orderId ||
    payment.amount !== order.amount ||
    payment.currency !== order.currency ||
    payment.status !== "captured" ||
    payment.captured !== true
  )
    throw Object.assign(new Error("Payment mismatch"), { status: 400 })
  return mongoose.connection.transaction(async (session) => {
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, paidAt: null },
      { $set: { paymentId: payment.id, paidAt: new Date() } },
      { session, returnDocument: "after" },
    )
    if (!claimed) {
      const replay = await Order.exists({ _id: order._id, paymentId: payment.id }).session(session)
      if (!replay) throw Object.assign(new Error("Order already settled"), { status: 409 })
      return (await User.findById(order.user).session(session).select("credits")).credits
    }
    const user = await User.findByIdAndUpdate(
      claimed.user,
      { $inc: { credits: claimed.credits }, $set: { isCreditAvailable: true } },
      { returnDocument: "after", session },
    )
      .select("credits")
      .orFail()
    return user.credits
  })
}

export async function verifyPayment(req, res) {
  const { razorpay_order_id: id, razorpay_payment_id: pid, razorpay_signature: sig } = req.body || {}
  if (!validId(id, "order") || !validId(pid, "pay")) return res.sendStatus(400)
  const order = await Order.findOne({ orderId: id, user: req.userId }).lean()
  if (!order || !signed(order.orderId + "|" + pid, sig, process.env.RAZORPAY_KEY_SECRET))
    return res.sendStatus(400)
  const payment = await razorpay("payments/" + pid)
  if (payment.id !== pid) return res.sendStatus(400)
  if (payment.status === "authorized") return res.status(202).json({ pending: true })
  res.json({ success: true, credits: await settle(order, payment) })
}

export async function webhook(req, res) {
  if (
    !Buffer.isBuffer(req.body) ||
    !signed(req.body, req.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET)
  )
    return res.sendStatus(400)
  const body = JSON.parse(req.body.toString("utf8"))
  if (body.event !== "payment.captured") return res.sendStatus(204)
  const payment = body.payload?.payment?.entity
  if (!validId(payment?.order_id, "order")) return res.sendStatus(400)
  const order = await Order.findOne({ orderId: payment.order_id }).lean()
  if (!order) return res.sendStatus(204)
  await settle(order, payment)
  res.sendStatus(204)
}

export async function orderStatus(req, res) {
  if (!validId(req.params.id, "order")) return res.sendStatus(400)
  const order = await Order.findOne({ user: req.userId, orderId: req.params.id }).select("paidAt").lean()
  if (!order) return res.sendStatus(404)
  res.json({ paid: Boolean(order.paidAt) })
}
