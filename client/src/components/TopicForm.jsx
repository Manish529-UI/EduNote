import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { generateNotes, getCurrentUser } from "../services/api"
import { updateCredits } from "../redux/userSlice"

const topics = ["Atomic structure", "Photosynthesis", "Quadratic equations"]

export default function TopicForm({ setResult }) {
  const user = useSelector((state) => state.user.userData)
  const key = "draft-" + user._id
  const [form, setForm] = useState(
    () =>
      JSON.parse(sessionStorage.getItem(key) || "null") || { topic: "", classLevel: "", examType: "" },
  )
  const subject = Math.max(0, topics.indexOf(form.topic))
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [definition, setDefinition] = useState("")
  const dialog = useRef(null)
  const active = useRef(null)
  const dispatch = useDispatch()
  useEffect(() => () => active.current?.abort(), [])
  function change({ name, value }) {
    const next = { ...form, [name]: value }
    setForm(next)
    sessionStorage.setItem(key, JSON.stringify(next))
  }
  async function submit(event) {
    event.preventDefault()
    if (active.current || !form.topic.trim()) return
    active.current = new AbortController()
    const { signal } = active.current
    setError("")
    setDefinition("")
    setStatus("Checking your library…")
    try {
      const result = await generateNotes(
        form,
        (event) => {
          if (event.type === "provider") {
            setStatus("Writing your study guide with " + event.name + "…")
            setDefinition("")
          }
          if (event.type === "definition") {
            setDefinition(event.text)
            setStatus("Preparing examples, diagrams and revision…")
          }
        },
        signal,
      )
      if (signal.aborted) return
      setResult({ ...result, topic: form.topic })
      dispatch(updateCredits(result.creditsLeft))
      sessionStorage.removeItem(key)
      if (!result.cached && result.creditsLeft < 10) dialog.current.showModal()
    } catch (e) {
      if (signal.aborted) return
      if ((e.status || e.response?.status) === 402) dialog.current.showModal()
      else setError(e.response?.data?.message || e.message || "Please try again")
      getCurrentUser().catch(() => {})
    } finally {
      active.current = null
      setStatus("")
      setDefinition("")
    }
  }
  return (
    <>
      <div className="kicker">New study guide</div>
      <form onSubmit={submit} className="editor">
        <img alt="" key={subject} src={"/covers/subject-" + subject + ".webp"} />
        <h1>Create exam notes</h1>
        <p className="text-slate-600 mt-2 mb-5 text-sm">
          Each new guide costs 10 credits. Saved guides open for free.
        </p>
        <fieldset disabled={Boolean(status)} className="grid sm:grid-cols-2 gap-4 sheet">
          {[
            ["topic", "Topic", "Binary search", 180],
            ["classLevel", "Class or level", "Class 12", 80],
            ["examType", "Exam", "CBSE", 80],
          ].map(([field, label, placeholder, max]) => (
            <label key={field} className={field === "topic" ? "sm:col-span-2" : ""}>
              {label}
              {field !== "topic" && <small> · Optional</small>}
              <input
                className="block w-full mt-1.5 rounded-lg border border-slate-300 p-3"
                required={field === "topic"}
                name={field}
                placeholder={placeholder}
                maxLength={max}
                value={form[field]}
                onChange={(e) => change(e.target)}
              />
            </label>
          ))}
          <div className="suggestions sm:col-span-2">
            <span>Try a topic</span>
            {topics.map((topic) => (
              <button
                type="button"
                key={topic}
                aria-pressed={form.topic === topic}
                onClick={() => change({ name: "topic", value: topic })}
              >
                {topic}
              </button>
            ))}
          </div>
          <button className="sm:col-span-2 btn" disabled={!form.topic.trim()}>
            {status || "Generate notes"}
          </button>
        </fieldset>
        {status && <div className="progress" role="status" aria-label="Generating notes" />}
        {definition && (
          <p aria-live="polite" className="mt-5 text-slate-700">
            {definition}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-red-700">
            {error}
          </p>
        )}
      </form>
      <dialog
        ref={dialog}
        aria-labelledby="balance-title"
        className="m-auto max-w-sm p-6 rounded-2xl backdrop:bg-slate-950/60"
      >
        <h2 id="balance-title" className="font-semibold text-xl">
          You’ve used your credits
        </h2>
        <p className="my-4">
          Continue with the same full notes, examples and visuals. Your library and exports stay
          available.
        </p>
        <Link to="/pricing" className="btn">
          Top-up / Pro Pass
        </Link>
        <button className="mt-4 w-full" onClick={() => dialog.current.close()}>
          Back to my notes
        </button>
      </dialog>
    </>
  )
}
