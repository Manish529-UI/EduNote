import { afterAll, beforeEach, expect, it, vi } from "vitest"
const sdk = vi.hoisted(() => ({
  auth: { authStateReady: vi.fn(), currentUser: { getIdToken: vi.fn() } },
  logout: vi.fn(),
  popup: vi.fn(),
}))
vi.mock("./firebase", () => sdk)
function storage() {
  const data = new Map()
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  }
}
vi.stubGlobal("sessionStorage", storage())
vi.stubGlobal("localStorage", storage())
const { api, getCurrentUser, signOut, hasSession } = await import("./api")
const token = sdk.auth.currentUser.getIdToken
const fail = (config, status) => Promise.reject({ config, response: { status } })
beforeEach(async () => {
  await signOut()
  vi.clearAllMocks()
  sessionStorage.setItem("provider", "google")
  let current = "initial"
  token.mockImplementation(async (force) => {
    if (force) current = "new"
    return current
  })
})
afterAll(() => vi.unstubAllGlobals())

it("skips anonymous startup and never passes a token to password login", async () => {
  await signOut()
  const adapter = vi.fn(async (config) => ({ config }))
  api.defaults.adapter = adapter
  await getCurrentUser()
  expect(adapter).not.toHaveBeenCalled()
  sessionStorage.setItem("provider", "google")
  await api.post("/api/auth/login", {})
  expect(adapter.mock.calls[0][0].headers.Authorization).toBeUndefined()
})
it("coalesces profile calls, attaches Firebase token, refreshes once on 401", async () => {
  const received = []
  api.defaults.adapter = async (config) => {
    received.push(config.headers.Authorization)
    if (received.length === 1) return fail(config, 401)
    return { config, data: { _id: "one", credits: 50 } }
  }
  await Promise.all([getCurrentUser(), getCurrentUser()])
  expect(received).toEqual(["Bearer initial", "Bearer new"])
  expect(token.mock.calls.filter(([force]) => force)).toHaveLength(1)
})
it("stops after the second 401 and clears the session", async () => {
  const adapter = vi.fn((config) => fail(config, 401))
  api.defaults.adapter = adapter
  await expect(api.get("/api/user/currentuser")).rejects.toBeTruthy()
  expect(adapter).toHaveBeenCalledTimes(2)
  expect(hasSession()).toBe(false)
  expect(sdk.logout).toHaveBeenCalledOnce()
})
it("does not retry uncertain writes or send auth outside the API", async () => {
  const adapter = vi.fn((config) => fail(config, 503))
  api.defaults.adapter = adapter
  await expect(api.post("/api/credit/order", { amount: 100 })).rejects.toBeTruthy()
  await expect(api.get("https://example.com/")).rejects.toThrow("Invalid API path")
  expect(adapter).toHaveBeenCalledOnce()
  expect(hasSession()).toBe(true)
})
