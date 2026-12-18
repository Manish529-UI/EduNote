import Access, { Password } from "../components/Access"
import React, { useState } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { api } from "../services/api"

function ResetPassword() {
  const { token } = useParams()
  const navigate = useNavigate()

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  // Password strength logic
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
    "bg-gray-300",
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-emerald-500",
  ]

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.")
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setLoading(true)

    try {
      const response = await api.post(`/api/auth/reset-password`, {
        token,
        password,
        confirmPassword,
      })

      setSuccess(response.data.message || "Password reset successful! Redirecting to login...")
      setTimeout(() => {
        navigate("/auth")
      }, 2500)
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to reset password. The link may have expired."
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Access title="Reset password">
      <p>Choose a new password for your account.</p>
      {error && <p role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
      <form onSubmit={handleSubmit}>
        <Password
          label="New password"
          value={password}
          update={setPassword}
          visible={showPassword}
          toggle={setShowPassword}
        />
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
        <button className="btn" disabled={loading || !!success}>
          {loading ? "Updating…" : "Reset password"}
        </button>
      </form>
      <Link className="textlink" to="/auth">
        Back to sign in
      </Link>
    </Access>
  )
}
export default ResetPassword
