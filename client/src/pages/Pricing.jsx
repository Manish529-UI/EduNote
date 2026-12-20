import React, { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import StudyHeader from "../components/StudyHeader"
import { api, getCurrentUser } from "../services/api"
import { updateCredits } from "../redux/userSlice"
import { useDispatch } from "react-redux"
function Pricing() {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [message, setMessage] = useState("")
  const [pending, setPending] = useState("")
  useEffect(() => {
    if (!pending) return
    let stopped = false,
      timer
    let count = 0
    async function check() {
      if (stopped) return
      try {
        const status = await api.get("/api/credit/order/" + pending)
        if (stopped) return
        if (status.data.paid) {
          await getCurrentUser()
          if (!stopped) navigate("/payment-success", { replace: true })
          return
        }
      } catch {
        /* Retry only the read-only order lookup. */
      }
      if (!stopped && ++count < 12) timer = setTimeout(check, 5000)
      else if (!stopped)
        setMessage(
          "Still pending. Please check your library balance later. Keep order " +
            pending +
            " for support.",
        )
    }
    timer = setTimeout(check, 3000)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [pending, navigate])

  const [paying, setPaying] = useState(false)
  const [payingAmount, setPayingAmount] = useState(null)

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (document.getElementById("razorpay-script")) {
        resolve(Boolean(window.Razorpay))
        return
      }
      const script = document.createElement("script")
      script.id = "razorpay-script"
      script.src = "https://checkout.razorpay.com/v1/checkout.js"
      script.onload = () => resolve(Boolean(window.Razorpay))
      script.onerror = () => {
        script.remove()
        resolve(false)
      }
      document.body.appendChild(script)
    })
  }

  const handlePaying = async (amount) => {
    try {
      setMessage("")
      setPayingAmount(amount)
      setPaying(true)

      const loaded = await loadRazorpayScript()
      if (!loaded) {
        setMessage("Could not load Razorpay. Check your connection and try again.")
        setPaying(false)
        return
      }

      // 1. Create order on backend
      const { data } = await api.post("/api/credit/order", { amount })

      // 2. Open Razorpay checkout modal
      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "EduNote",
        description: `${data.credits} Credits`,
        order_id: data.orderId,
        handler: async (response) => {
          try {
            // 3. Verify payment on backend
            const verified = await api.post("/api/credit/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })

            // 4. Refresh user data and navigate
            if (verified.status === 202) {
              setPending(data.orderId)
              setMessage(
                "Capture pending. Your balance will refresh when Razorpay confirms the payment. Please do not pay again.",
              )
              return
            }
            dispatch(updateCredits(verified.data.credits))
            navigate("/payment-success")
          } catch {
            setPending(data.orderId)
            setMessage(
              "Confirmation pending. Check your balance before paying again. Order " + data.orderId,
            )
            getCurrentUser().catch(() => {})
          }
        },
        modal: {
          ondismiss: () => {
            setPaying(false)
          },
        },
        theme: {
          color: "#5059ee",
        },
      }

      const rzp = new window.Razorpay(options)
      rzp.on("payment.failed", () => {
        navigate("/payment-failed")
      })
      rzp.open()
    } catch {
      setPaying(false)
      setMessage("Could not open checkout. Please retry.")
    }
  }

  return (
    <>
      <StudyHeader showWarning={false} />
      <main className="workspace pricing">
        <div className="kicker">One-time top-ups</div>
        <h1>Buy Credits</h1>
        <p>Each new note costs 10 credits. Reopening notes and exporting PDFs is always free.</p>
        {message && <p role="status">{message}</p>}
        <div className="trio">
          {[
            ["Starter", 100, 50],
            ["Study pack", 200, 120],
            ["Pro Pass", 500, 300],
          ].map(([name, amount, credits], index) => (
            <section key={name}>
              <img width="86" height="86" src={"/covers/subject-" + index + ".webp"} alt="" />
              <h2>{name}</h2>
              <strong>₹{amount}</strong>
              <p>{credits} credits</p>
              <hr />
              <b>{credits / 10} complete notes</b>
              <p>Worked examples, diagrams, practice questions and revision tables</p>
              <button
                disabled={paying || !!pending}
                className="btn"
                onClick={() => handlePaying(amount)}
              >
                {payingAmount === amount && (pending || paying)
                  ? pending
                    ? "Verifying…"
                    : "Opening…"
                  : "Buy for ₹" + amount}
              </button>
            </section>
          ))}
        </div>
        <small>Checkout by Razorpay · No automatic renewals</small>
      </main>
    </>
  )
}
export default Pricing
