import ClickFeedback from "./components/ClickFeedback"
import { lazy, Suspense, useEffect, useState } from "react"
import { Navigate, Route, Routes, useLocation } from "react-router-dom"
import { useSelector } from "react-redux"
import { getCurrentUser, hasSession, signOut } from "./services/api"
const Home = lazy(() => import("./pages/Home"))
const Auth = lazy(() => import("./pages/Auth"))
const ResetPassword = lazy(() => import("./pages/ResetPassword"))
const History = lazy(() => import("./pages/History"))
const Notes = lazy(() => import("./pages/Notes"))
const Pricing = lazy(() => import("./pages/Pricing"))
const Success = lazy(() => import("./pages/PaymentSuccess"))
const Failure = lazy(() => import("./pages/PaymentFailed"))

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [pathname])
  const user = useSelector((state) => state.user.userData)
  const [error, setError] = useState(false)
  useEffect(() => {
    const sync = () =>
      getCurrentUser()
        .then(() => setError(false))
        .catch(() => setError(true))
    sync()
    window.addEventListener("focus", sync)
    return () => window.removeEventListener("focus", sync)
  }, [])
  const loading = <div className="notice">Opening EduNote…</div>
  const guard = (page) =>
    user ? (
      page
    ) : !hasSession() ? (
      <Navigate to="/auth" replace />
    ) : error ? (
      <div role="alert" className="notice">
        Connection interrupted. <button onClick={() => location.reload()}>Retry</button> ·{" "}
        <button onClick={() => signOut().finally(() => location.reload())}>Sign out</button>
      </div>
    ) : (
      loading
    )
  return (
    <>
      <ClickFeedback />
      <Suspense fallback={loading}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={user ? <Navigate to="/" replace /> : <Auth />} />
          <Route path="/login" element={<Navigate to="/auth?mode=login" replace />} />
          <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/history" element={guard(<History />)} />
          <Route path="/notes" element={guard(<Notes />)} />
          <Route path="/pricing" element={guard(<Pricing />)} />
          <Route path="/payment-success" element={guard(<Success />)} />
          <Route path="/payment-failed" element={guard(<Failure />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  )
}
