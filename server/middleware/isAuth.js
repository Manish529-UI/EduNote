import jwt from "jsonwebtoken"
import User from "../models/user.model.js"
const fields = "name email credits createdAt tokenVersion"

export async function googleIdentity(token) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  if (!projectId) throw Object.assign(new Error("Google login is not configured"), { status: 503 })
  const { initializeApp, getApps } = await import("firebase-admin/app")
  const { getAuth } = await import("firebase-admin/auth")
  const auth = getAuth(getApps()[0] || initializeApp({ projectId }))
  const claims = await auth.verifyIdToken(token)
  if (!claims.email_verified || !claims.email || claims.firebase?.sign_in_provider !== "google.com")
    throw new Error("Verified Google account required")
  return {
    firebaseUid: claims.uid,
    email: claims.email.trim().toLowerCase(),
    name: claims.name?.trim() || claims.email,
  }
}

export async function googleUser(identity) {
  const key = { firebaseUid: identity.firebaseUid }
  const existing = await User.findOne(key).select(fields).lean()
  if (existing) return existing
  try {
    const user = await User.create(identity)
    return user.toObject()
  } catch (e) {
    if (e.code !== 11000) throw e
    // Multiple tabs can finish the first sign-in concurrently.
    return User.findOne(key).select(fields).lean()
  }
}

export default async function isAuth(req, res, next) {
  const token = /^Bearer (\S+)$/i.exec(req.get("authorization") || "")?.[1]
  const deny = () => res.status(401).json({ message: "Sign in again to continue" })
  if (!token) return deny()
  let identity, legacy
  try {
    const alg = jwt.decode(token, { complete: true })?.header.alg
    if (alg === "RS256") identity = await googleIdentity(token)
    else if (alg === "HS256")
      legacy = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] })
    else return deny()
  } catch (error) {
    if (error.status === 503 || ["app/network-error", "auth/internal-error"].includes(error.code))
      return res.status(503).json({ message: "Google sign-in temporarily unavailable" })
    return deny()
  }
  if (identity) {
    req.user = await googleUser(identity)
    if (!req.user)
      return res
        .status(409)
        .json({ message: "This email already has an account. Sign in with your password." })
  } else {
    if (!/^[a-f\d]{24}$/i.test(legacy?.userId)) return deny()
    req.user = await User.findById(legacy.userId).select(fields).lean()
    if (!req.user || (req.user.tokenVersion ?? 0) !== (legacy.version ?? 0)) return deny()
  }
  req.userId = req.user._id
  next()
}
