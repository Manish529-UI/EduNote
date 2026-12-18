import axios from "axios"
import store from "../redux/store"
import { setUserData } from "../redux/userSlice"

export const googleEnabled = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID &&
  import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
)
export const api = axios.create({
  baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000",
  timeout: 16000,
  allowAbsoluteUrls: false,
})
const firebase = () => import("./firebase")
let warmed = false
export function warmLogin() {
  if (warmed) return
  warmed = true
  fetch(new URL("/healthz", api.defaults.baseURL), {
    signal: AbortSignal.timeout(50000),
    cache: "no-store",
  }).catch(() => {})
  if (googleEnabled) firebase().catch(() => {})
}
const isGoogle = () => sessionStorage.getItem("provider") === "google"
const jwt = () => sessionStorage.getItem("token")
if (!jwt() && !isGoogle() && localStorage.getItem("token")) {
  sessionStorage.setItem("token", localStorage.getItem("token"))
  localStorage.removeItem("token")
}
export const hasSession = () => Boolean(jwt() || isGoogle())
let epoch = 0,
  refresh,
  current
function clear() {
  epoch++
  refresh = current = undefined
  sessionStorage.removeItem("provider")
  sessionStorage.removeItem("token")
  localStorage.removeItem("token")
  store.dispatch(setUserData(null))
}
export async function signOut() {
  const google = isGoogle()
  clear()
  if (google) await (await firebase()).logout()
}
export function startPasswordSession({ token, user }) {
  clear()
  sessionStorage.setItem("token", token)
  store.dispatch(setUserData(user))
}
export async function signInGoogle() {
  const sdk = await firebase()
  await sdk.popup()
  clear()
  sessionStorage.setItem("provider", "google")
  try {
    await getCurrentUser()
  } catch (error) {
    await signOut()
    throw error
  }
}

async function idToken(force = false) {
  const { auth } = await firebase()
  await auth.authStateReady()
  if (!auth.currentUser) {
    clear()
    throw new Error("Please sign in again")
  }
  try {
    if (!force) return await auth.currentUser.getIdToken()
    refresh ??= auth.currentUser.getIdToken(true).finally(() => {
      refresh = undefined
    })
    return await refresh
  } catch (e) {
    if (["auth/user-disabled", "auth/user-token-expired", "auth/invalid-user-token"].includes(e.code))
      await signOut()
    throw e
  }
}
api.interceptors.request.use(async (config) => {
  if (!config.url.startsWith("/api/")) throw new Error("Invalid API path")
  if (config.url.startsWith("/api/auth/")) {
    config.timeout = 55000
    return config
  }
  config.epoch ??= epoch
  const token = isGoogle() ? await idToken() : jwt()
  if (!token || config.epoch !== epoch) throw new Error("Session changed")
  config.headers.Authorization = "Bearer " + token
  return config
})
api.interceptors.response.use(
  (response) => {
    if (response.config.epoch != null && response.config.epoch !== epoch)
      throw new Error("Session changed")
    return response
  },
  async (error) => {
    const { config, response } = error
    if (!config || config.epoch !== epoch) throw error
    if (response?.status === 401) {
      if (isGoogle() && !config.refreshed) {
        config.refreshed = true
        await idToken(true)
        return api(config)
      }
      await signOut()
    }
    if (
      config.method === "get" &&
      !config.retried &&
      !axios.isCancel(error) &&
      (!response || [502, 503, 504].includes(response.status))
    ) {
      config.retried = true
      config.timeout = 40000
      await new Promise((resolve) => setTimeout(resolve, response?.status === 503 ? 2000 : 500))
      return api(config)
    }
    if (response?.data instanceof ReadableStream) {
      response.data = await new Response(response.data).json().catch(() => ({}))
    }
    throw error
  },
)

export function getCurrentUser() {
  if (!hasSession()) return Promise.resolve()
  if (!current) {
    const version = epoch
    const before = store.getState().user.userData
    current = api
      .get("/api/user/currentuser")
      .then(({ data }) => {
        if (version === epoch && before === store.getState().user.userData)
          store.dispatch(setUserData(data))
        return data
      })
      .finally(() => {
        if (version === epoch) current = undefined
      })
  }
  return current
}
export async function generateNotes(payload, onEvent, signal) {
  const result = await api.post("/api/notes/generate-notes", payload, {
    headers: { Accept: "application/x-ndjson" },
    timeout: 90000,
    adapter: "fetch",
    responseType: "stream",
    signal,
  })
  if (!result.headers["content-type"]?.includes("ndjson")) return new Response(result.data).json()
  let buffer = "",
    done
  const reader = result.data.pipeThrough(new TextDecoderStream()).getReader()
  while (true) {
    const item = await reader.read()
    if (item.done) break
    buffer += item.value
    const lines = buffer.split("\n")
    buffer = lines.pop()
    for (const line of lines) {
      if (!line.trim()) continue
      const event = JSON.parse(line)
      if (event.type === "error") throw Object.assign(new Error(event.message), { status: event.status })
      if (event.type === "done") done = event
      else onEvent(event)
    }
  }
  if (!done || epoch !== result.config.epoch) throw new Error("Stream interrupted. Check your library.")
  return done
}
export async function downloadPdf(noteId) {
  const { data } = await api.post(
    "/api/pdf/generate-pdf",
    { noteId },
    { responseType: "blob", timeout: 30000 },
  )
  const link = document.createElement("a")
  link.href = URL.createObjectURL(data)
  link.download = "EduNote.pdf"
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
