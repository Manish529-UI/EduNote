import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { MongoMemoryReplSet } from "mongodb-memory-server"
import mongoose from "mongoose"
import { createApp } from "../app.js"
import connectDb from "../utils/connectDb.js"
import { getToken } from "../utils/token.js"
import { googleUser } from "../middleware/isAuth.js"
import { parseNotes } from "../utils/promptBuilder.js"
import { saveNote } from "../controllers/generate.controller.js"
import User from "../models/user.model.js"
import Notes from "../models/notes.model.js"
import Order from "../models/order.model.js"
import { example, fakeStream } from "./fixture.js"

let mongo, server, base, user, token
const http = global.fetch
const path = "/api/notes/generate-notes"
const content = parseNotes(JSON.stringify(example))
const request = (route, body, extra = {}, method = body ? "POST" : "GET") =>
  http(base + route, {
    method,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...extra },
    body: JSON.stringify(body),
  })
before(async () => {
  Object.assign(process.env, {
    JWT_SECRET: "x".repeat(48),
    GROQ_API_KEY: "test",
    GEMINI_API_KEY: "test",
    RAZORPAY_KEY_ID: "test",
    RAZORPAY_KEY_SECRET: "test1",
    RAZORPAY_WEBHOOK_SECRET: "test2",
  })
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  await connectDb(mongo.getUri())
  server = createApp().listen(0, "127.0.0.1")
  await new Promise((resolve) => server.once("listening", resolve))
  base = "http://127.0.0.1:" + server.address().port
  const registration = await request("/api/auth/register", {
    name: "Student",
    email: "student@example.com",
    password: "test-study-pass",
  })
  assert.equal(registration.status, 201)
  ;({ user, token } = await registration.json())
})
after(async () => {
  global.fetch = http
  server?.close()
  await mongoose.disconnect()
  await mongo?.stop()
})
test("health, readiness, stale cookies, ETag and scoped profile", async () => {
  for (const route of ["/readyz", "/healthz"]) assert.equal((await request(route)).status, 200)
  const path = "/api/user/currentuser"
  assert.equal((await request(path, undefined, { Authorization: "" })).status, 401)
  const r = await request(path, undefined, { Cookie: "token=stale" })
  const data = await r.json()
  assert.equal(data.credits, 50)
  assert.equal(data.notes, undefined)
  assert.equal(data.password, undefined)
  assert.match(r.headers.get("cache-control"), /private/)
  assert.equal(
    (
      await request(path, undefined, {
        "if-none-match": r.headers.get("etag"),
        "cache-control": "max-age=0",
      })
    ).status,
    304,
  )
})
test("parallel first Google logins share a wallet, password conflict never auto-links", async () => {
  const identity = { firebaseUid: "test-uid", name: "Learner", email: "google@example.com" }
  const [a, b] = await Promise.all([googleUser(identity), googleUser(identity)])
  assert.equal(String(a._id), String(b._id))
  assert.equal(a.credits, 50)
  assert.equal(await googleUser({ ...identity, firebaseUid: "another", email: user.email }), null)
})
test("reject malformed chart, diagram and missing sections", () => {
  for (const patch of [
    { chart: { ...example.chart, data: [] } },
    { diagram: { type: "flowchart", labels: ["foo", "bar", "<img>"] } },
    { examples: [] },
    { steps: [] },
  ])
    assert.throws(() => parseNotes(JSON.stringify({ ...example, ...patch })))
})
test("invalid Groq falls back to Gemini with real stream events, repeat is free, library and PDF are private", async () => {
  let calls = 0
  global.fetch = async (url) => {
    calls++
    return url.includes("groq") ? fakeStream(true, {}) : fakeStream(false)
  }
  const r = await request(path, { topic: "Binary search" }, { Accept: "application/x-ndjson" })
  const events = (await r.text())
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s))
  const last = events.at(-1)
  assert.ok(events.some((e) => e.type === "definition"))
  assert.equal(last.creditsLeft, 40, JSON.stringify(last))
  const repeat = await (await request(path, { topic: " Binary  search " })).json()
  assert.equal(repeat.noteId, last.noteId)
  assert.equal(repeat.cached, true)
  assert.equal(calls, 2)
  const route = "/api/notes/" + last.noteId
  const saved = await (await request(route, { folder: "DSA", diagramSaved: true }, {}, "PATCH")).json()
  assert.equal(saved.folder, "DSA")
  assert.equal(saved.diagramSaved, true)
  const list = await (
    await request("/api/notes/getnotes?includeFolders=true&folder=DSA&saved=true")
  ).json()
  assert.deepEqual(list.folders, ["DSA"])
  assert.equal(list.items.length, 1)
  assert.equal(list.items[0].content, undefined)
  const other = {
    Authorization: "Bearer " + getToken((await User.findOne({ firebaseUid: "test-uid" }))._id),
  }
  assert.equal((await request(route, undefined, other)).status, 404)
  assert.equal((await request(route, { folder: "X" }, other, "PATCH")).status, 404)
  const pdfRoute = "/api/pdf/generate-pdf"
  assert.equal((await request(pdfRoute, { noteId: last.noteId }, other)).status, 404)
  const pdf = Buffer.from(await (await request(pdfRoute, { noteId: last.noteId })).arrayBuffer())
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF")
  assert.match(pdf.subarray(-30).toString(), /%%EOF/)
})
test("provider failure and failed note persistence both preserve balance", async () => {
  global.fetch = async () => new Response("", { status: 429 })
  assert.equal((await request(path, { topic: "Different" })).status, 502)
  await assert.rejects(saveNote({ user: user._id, cacheKey: "fail" }, { topic: "" }, content))
  assert.equal((await User.findById(user._id)).credits, 40)
})
test("concurrent identical requests debit once, last 10 credits spend only once, cache works at zero", async () => {
  const key = { user: user._id, cacheKey: "same" }
  const same = await Promise.all([1, 2, 3].map(() => saveNote(key, { topic: "same" }, content)))
  assert.equal(new Set(same.map((x) => String(x.noteId))).size, 1)
  assert.equal((await User.findById(user._id)).credits, 30)
  await User.findByIdAndUpdate(user._id, { credits: 10 })
  const jobs = await Promise.allSettled(
    [1, 2, 3, 4].map((i) => saveNote({ ...key, cacheKey: "other" + i }, { topic: "Other" }, content)),
  )
  assert.equal(jobs.filter((r) => r.status === "fulfilled").length, 1)
  assert.equal((await User.findById(user._id)).credits, 0)
  assert.equal(await Notes.countDocuments({ user: user._id }), 3)
  assert.equal((await request(path, { topic: "Brand new" })).status, 402)
  assert.equal((await (await request(path, { topic: "Binary search" })).json()).creditsLeft, 0)
})
test("captured order binds owner and plan, simultaneous verify and webhooks grant once", async () => {
  const payment = {
    id: "pay_12345",
    order_id: "order_12345",
    amount: 10000,
    currency: "INR",
    captured: true,
    status: "captured",
  }
  global.fetch = async (url) =>
    Response.json(
      url.endsWith("/orders") ? { id: payment.order_id, amount: 10000, currency: "INR" } : payment,
    )
  assert.equal((await request("/api/credit/order", { amount: 100 })).status, 200)
  const sign = (key, body) => createHmac("sha256", key).update(body).digest("hex")
  const callback = {
    amount: 500,
    razorpay_order_id: payment.order_id,
    razorpay_payment_id: payment.id,
    razorpay_signature: sign("test1", payment.order_id + "|" + payment.id),
  }
  const verify = "/api/credit/verify"
  const other = {
    Authorization: "Bearer " + getToken((await User.findOne({ firebaseUid: "test-uid" }))._id),
  }
  assert.equal((await request(verify, callback, other)).status, 400)
  const webhook = "/api/credit/webhook"
  const event = { event: "payment.captured", payload: { payment: { entity: payment } } }
  const headers = { "x-razorpay-signature": sign("test2", JSON.stringify(event)) }
  assert.equal((await request(webhook, event)).status, 400)
  payment.amount = 50000
  assert.equal((await request(verify, callback)).status, 400)
  payment.amount = 10000
  payment.status = "authorized"
  assert.equal((await request(verify, callback)).status, 202)
  payment.status = "captured"
  const responses = await Promise.all([
    request(verify, callback),
    request(webhook, event, headers),
    request(webhook, event, headers),
  ])
  assert.deepEqual(
    responses.map((r) => r.status),
    [200, 204, 204],
  )
  assert.equal((await User.findById(user._id)).credits, 50)
  assert.equal(await Order.countDocuments({ paidAt: { $ne: null } }), 1)
  assert.equal((await (await request("/api/credit/order/" + payment.order_id)).json()).paid, true)
  assert.equal((await request("/api/credit/order/" + payment.order_id, undefined, other)).status, 404)
})

test("Firebase SDK boundary validates Google provider, verified email and expiry", async (t) => {
  const { initializeApp } = await import("firebase-admin/app")
  const { getAuth } = await import("firebase-admin/auth")
  process.env.FIREBASE_PROJECT_ID = "demo-edunote"
  const auth = getAuth(initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID }))
  const claims = {
    uid: "verified-uid",
    email: "signed@example.com",
    email_verified: true,
    firebase: { sign_in_provider: "google.com" },
  }
  const encode = (o) => Buffer.from(JSON.stringify(o)).toString("base64url")
  const bearer = [encode({ alg: "RS256" }), encode({ sub: "verified-uid" }), "dummy"].join(".")
  t.mock.method(auth, "verifyIdToken", async (value) => {
    assert.equal(value, bearer)
    if (claims.expired) throw Object.assign(new Error("Expired"), { code: "auth/id-token-expired" })
    return claims
  })
  const current = () =>
    request("/api/user/currentuser", undefined, { Authorization: "Bearer " + bearer })
  assert.equal((await (await current()).json()).credits, 50)
  claims.email_verified = false
  assert.equal((await current()).status, 401)
  claims.email_verified = true
  claims.firebase.sign_in_provider = "password"
  assert.equal((await current()).status, 401)
  claims.expired = true
  assert.equal((await current()).status, 401)
})

test("password reset is single use and invalidates existing JWTs", async () => {
  const { createHash, randomBytes } = await import("node:crypto")
  const reset = randomBytes(32).toString("hex")
  await User.findByIdAndUpdate(user._id, {
    resetPasswordToken: createHash("sha256").update(reset).digest("hex"),
    resetPasswordExpires: new Date(Date.now() + 60000),
  })
  const resetOnce = () =>
    request("/api/auth/reset-password", { token: reset, password: "new-study-pass" })
  const results = await Promise.all([resetOnce(), resetOnce()])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400])
  assert.equal((await request("/api/user/currentuser")).status, 401)
  assert.equal(
    (await request("/api/auth/login", { email: user.email, password: "new-study-pass" })).status,
    200,
  )
})

test("complete notes survive concise recall, short steps, JSON fences and comparison labels", () => {
  const data = structuredClone(example)
  data.revision[0].recall = "n"
  data.steps[0] = "Set lo = 0"
  data.diagram.labels[0] = "low <= high?"
  data.chart.data[0].value = "3"
  data.examples[0].solution = [data.examples[0].solution]
  const parsed = parseNotes("```json\n" + JSON.stringify(data) + "\n```")
  assert.equal(parsed.charts[0].data[0].value, 3)
  assert.match(parsed.diagram.data, /less or equal/)
})
test("retry unsupported JSON options on 400 within one provider", async () => {
  const { generateContent } = await import("../services/gemini.services.js")
  let calls = 0
  global.fetch = async (url, options) => {
    calls++
    return JSON.parse(options.body).response_format
      ? new Response("", { status: 400 })
      : fakeStream(true)
  }
  const result = await generateContent(
    { topic: "Binary search" },
    () => {},
    new AbortController().signal,
  )
  assert.equal(calls, 2)
  assert.equal(result.notes, content.notes)
})

test("recover from Groq 404 then Gemini 503 or timeout without relaxing checks", async () => {
  const { generateContent } = await import("../services/gemini.services.js")
  for (const failure of ["503", "timeout"]) {
    const calls = []
    global.fetch = async (url, options) => {
      const body = JSON.parse(options.body)
      calls.push(body.model || url.split("/models/")[1].split(":")[0])
      if (url.includes("groq")) return new Response("", { status: 404 })
      if (calls.length === 3) {
        if (failure === "timeout") throw new DOMException("timeout", "TimeoutError")
        return new Response("", { status: 503 })
      }
      assert.ok(body.generationConfig.responseJsonSchema)
      return fakeStream(false)
    }
    const result = await generateContent(
      { topic: "Binary search" },
      () => {},
      new AbortController().signal,
    )
    assert.deepEqual(calls, [
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
    ])
    assert.equal(result.notes, content.notes)
  }
})
