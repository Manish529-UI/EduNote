import React, { useEffect } from "react"
import Access from "../components/Access"
import { FiCheckCircle } from "react-icons/fi"

import { useNavigate } from "react-router-dom"
function PaymentSuccess() {
  const navigate = useNavigate()
  useEffect(() => {
    const t = setTimeout(() => {
      navigate("/notes")
    }, 5000)

    return () => clearTimeout(t)
  }, [navigate])
  return (
    <Access title="Credits added">
      <FiCheckCircle />
      <p>Payment successful. Returning to your notes in a few seconds.</p>
      <button className="btn" onClick={() => navigate("/notes")}>
        Create notes
      </button>
    </Access>
  )
}
export default PaymentSuccess
