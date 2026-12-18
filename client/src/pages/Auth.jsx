import Access, { Password } from "../components/Access"
import { FcGoogle } from "react-icons/fc"
import React, { useState, useEffect } from "react"
import { useSearchParams, useNavigate } from "react-router-dom"
import { api, warmLogin, googleEnabled, signInGoogle, startPasswordSession } from "../services/api"

function Auth() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login"
  const [mode, setMode] = useState(initialMode) // 'login' | 'register' | 'forgot'

  const navigate = useNavigate()

  // Form states
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  // Password visibility
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Status states
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    if (googleEnabled) import("../services/firebase").catch(() => {})
  }, [])

  // Sync mode with URL search params
  useEffect(() => {
    const urlMode = searchParams.get("mode")
    if (urlMode === "register" || urlMode === "login" || urlMode === "forgot") {
      setMode(urlMode)
    }
  }, [searchParams])

  const switchMode = (newMode) => {
    setMode(newMode)
    setError("")
    setSuccess("")
    setSearchParams({ mode: newMode })
  }

  // Password strength calculation
  const calculateStrength = (pass) => {
    let score = 0
    if (pass.length >= 8) score += 1
    if (/[A-Z]/.test(pass)) score += 1
    if (/[0-9]/.test(pass)) score += 1
    if (/[^A-Za-z0-9]/.test(pass)) score += 1
    return score
  }

  const strength = calculateStrength(password)
  const strengthLabels = ["Too weak", "Weak", "Fair", "Good", "Strong"]
  const strengthColors = [
    "bg-gray-400",
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-emerald-500",
  ]

  const validateEmail = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())

  const handleRegister = async (e) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!name.trim()) {
      setError("Please enter your full name.")
      return
    }
    if (!validateEmail(email)) {
      setError("Please provide a valid email address.")
      return
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.")
      return
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please verify your confirm password.")
      return
    }

    setLoading(true)

    try {
      const response = await api.post(`/api/auth/register`, {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      })

      startPasswordSession(response.data)
      navigate("/", { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message || "Registration failed. Please try again."
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!validateEmail(email)) {
      setError("Please enter a valid email address.")
      return
    }
    if (!password) {
      setError("Please enter your password.")
      return
    }

    setLoading(true)

    try {
      const response = await api.post(`/api/auth/login`, {
        email: email.trim().toLowerCase(),
        password,
      })

      startPasswordSession(response.data)
      navigate("/", { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message || "Could not reach EduNote. Please retry."
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async (e) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!validateEmail(email)) {
      setError("Please enter a valid email address.")
      return
    }

    setLoading(true)

    try {
      const response = await api.post(`/api/auth/forgot-password`, { email: email.trim().toLowerCase() })

      setSuccess(
        response.data.message ||
          "If an account with that email exists, password reset instructions have been sent.",
      )
    } catch (err) {
      const msg = err.response?.data?.message || "Error processing your request. Please try again."
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const login = mode === "login",
    registering = mode === "register"
  return (
    <Access title={login ? "Welcome back" : registering ? "Create your account" : "Forgot password?"}>
      <p>
        {login
          ? "Sign in to open your study library."
          : registering
            ? "Start with 50 free credits for five full notes."
            : "Enter your account email to request a reset."}
      </p>
      {error && <p role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
      {googleEnabled && mode !== "forgot" && (
        <>
          <button
            className="outline"
            disabled={loading}
            onPointerEnter={warmLogin}
            onFocus={warmLogin}
            onClick={async () => {
              setLoading(true)
              setError("")
              try {
                await signInGoogle()
                navigate("/", { replace: true })
              } catch (e) {
                setError(
                  e.response?.data?.message ||
                    "Google sign-in did not finish. Please retry or use your password.",
                )
              } finally {
                setLoading(false)
              }
            }}
          >
            <FcGoogle size={20} />
            Continue with Google
          </button>
          <div className="divider">or</div>
        </>
      )}
      <form
        onFocus={warmLogin}
        onSubmit={login ? handleLogin : registering ? handleRegister : handleForgotPassword}
      >
        {registering && (
          <label>
            Full name
            <input
              id="reg-name"
              autoComplete="name"
              placeholder="Your name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {mode !== "forgot" && (
          <Password
            label="Password"
            existing={login}
            value={password}
            update={setPassword}
            visible={showPassword}
            toggle={setShowPassword}
          />
        )}
        {registering && (
          <>
            {password && (
              <small>
                <span className={strengthColors[strength]} />
                Password strength · {strengthLabels[strength]}
              </small>
            )}
            <Password
              label="Confirm password"
              value={confirmPassword}
              update={setConfirmPassword}
              visible={showConfirmPassword}
              toggle={setShowConfirmPassword}
            />
          </>
        )}
        {login && (
          <button className="textlink self-end" type="button" onClick={() => switchMode("forgot")}>
            Forgot password?
          </button>
        )}
        <button type="submit" className="btn" disabled={loading}>
          {loading
            ? "Please wait…"
            : login
              ? "Sign in"
              : registering
                ? "Create account"
                : "Request reset"}
        </button>
      </form>
      <p className="text-center">
        {login ? "New to EduNote? " : registering ? "Already registered? " : ""}
        <button className="textlink" onClick={() => switchMode(login ? "register" : "login")}>
          {login ? "Create account" : "Back to sign in"}
        </button>
      </p>
    </Access>
  )
}
export default Auth
