import React, { useEffect } from "react"
import Access from "../components/Access"
import { FaTimesCircle } from "react-icons/fa"

import { useNavigate } from "react-router-dom"
function PaymentFailed() {
  const navigate = useNavigate()
  useEffect(() => {
    const t = setTimeout(() => {
      navigate("/")
    }, 5000)

    return () => clearTimeout(t)
  }, [navigate])
  return (
    <Access title="Payment failed">
      <FaTimesCircle />
      <p>Payment could not be completed. Returning home in a few seconds.</p>
      <button className="btn" onClick={() => navigate("/pricing")}>
        Back to top-ups
      </button>
    </Access>
  )
}
export default PaymentFailed
