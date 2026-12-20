import { Link } from "react-router-dom"
import { FiBook, FiArrowUpRight } from "react-icons/fi"
import { useEffect, useCallback, useState, lazy, Suspense } from "react"
import { api } from "../services/api"
import StudyHeader from "../components/StudyHeader"
const FinalResult = lazy(() => import("../components/FinalResult"))
export default function History() {
  const [notes, setNotes] = useState([])
  const [note, setNote] = useState(null)
  const [folder, setFolder] = useState("")
  const [filter, setFilter] = useState("")
  const [saved, setSaved] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [busy, setBusy] = useState(true)
  const [more, setMore] = useState(false)
  const [error, setError] = useState("")
  const [folders, setFolders] = useState([])
  const load = useCallback(
    async (before, signal) => {
      try {
        setBusy(true)
        setError("")
        const { data } = await api.get("/api/notes/getnotes", {
          params: { before, folder: filter, saved, includeFolders: true },
          signal,
        })
        if (signal?.aborted) return
        setNotes((prev) => (before ? [...prev, ...data.items] : data.items))
        setFolders(data.folders)
        setMore(data.items.length === 40)
      } catch {
        if (!signal?.aborted) setError("Unable to load your notes.")
      } finally {
        if (!signal?.aborted) setBusy(false)
      }
    },
    [filter, saved],
  )
  useEffect(() => {
    if (note) return
    const controller = new AbortController()
    load(undefined, controller.signal)
    return () => controller.abort()
  }, [load, note])
  async function open(id) {
    setBusy(true)
    setError("")
    setFeedback("")
    try {
      const { data } = await api.get("/api/notes/" + id)
      setNote(data)
      setFolder(data.folder || "")
    } catch {
      setError("Unable to open note. Please retry.")
    } finally {
      setBusy(false)
    }
  }
  async function save(patch) {
    setBusy(true)
    setError("")
    setFeedback("")
    try {
      const { data } = await api.patch("/api/notes/" + note._id, patch)
      setNotes((list) => list.map((n) => (n._id === note._id ? data : n)))
      setNote({ ...note, ...data })
      setFeedback(
        patch.folder !== undefined
          ? data.folder
            ? "Saved in " + data.folder
            : "Folder removed"
          : data.diagramSaved
            ? "Diagram added to saved diagrams"
            : "Diagram removed from saved diagrams",
      )
      if (patch.folder !== undefined) {
        setFilter("")
        setFolder(data.folder)
        if (data.folder) setFolders((old) => [...new Set([...old, data.folder])])
      }
    } catch {
      setError("Could not save changes.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <StudyHeader />
      <main className="workspace history">
        <div className="kicker">Study archive</div>
        <div className="row">
          <h1>Your library</h1>
          <Link to="/notes" className="btn">
            + New note
          </Link>
        </div>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {busy && <p role="status">Loading…</p>}
        {note ? (
          <>
            <fieldset disabled={busy} className="flex flex-wrap items-center gap-3">
              <button className="text-indigo-700" onClick={() => setNote(null)}>
                ← All notes
              </button>
              <input
                className="border rounded-lg p-2"
                aria-label="Folder name"
                list="folders"
                maxLength={64}
                placeholder="New or existing folder"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
              />
              <datalist id="folders">
                {folders.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </datalist>
              <button
                className="bg-slate-900 text-white p-2 rounded-lg"
                onClick={() => save({ folder })}
              >
                {folder.trim() ? "Save folder" : "Remove folder"}
              </button>
              {note.content?.diagram?.data && (
                <button
                  className="text-indigo-700"
                  aria-pressed={!!note.diagramSaved}
                  onClick={() => save({ diagramSaved: !note.diagramSaved })}
                >
                  {note.diagramSaved ? "★ Diagram saved" : "☆ Save diagram"}
                </button>
              )}
            </fieldset>
            {feedback && <p role="status">{feedback}</p>}
            <Suspense fallback={<p>Opening…</p>}>
              <FinalResult result={note.content} topic={note.topic} noteId={note._id} />
            </Suspense>
          </>
        ) : (
          <>
            <div className="flex gap-4 flex-wrap mb-5">
              <select
                disabled={busy}
                aria-label="Filter folder"
                className="p-2 border rounded-lg max-w-full"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">All folders</option>
                {folders.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <label className="self-center">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={saved}
                  onChange={(e) => setSaved(e.target.checked)}
                />{" "}
                Saved diagrams
              </label>
            </div>
            {!busy && !notes.length && (
              <div className="empty">
                <FiBook />
                <h2>{filter || saved ? "No matching notes" : "Your first page awaits"}</h2>
                {filter || saved ? (
                  <button
                    className="textlink"
                    onClick={() => {
                      setSaved(false)
                      setFilter("")
                    }}
                  >
                    Clear filters
                  </button>
                ) : (
                  <Link className="textlink" to="/notes">
                    Create your first note
                  </Link>
                )}
              </div>
            )}
            {notes.map((n) => (
              <button key={n._id} disabled={busy} onClick={() => open(n._id)} className="entry">
                <FiBook />
                <div>
                  <strong>
                    {n.diagramSaved ? "★ " : ""}
                    {n.topic}
                  </strong>
                  <span className="block text-sm text-slate-600">
                    {[n.folder, n.classLevel, n.examType, new Date(n.createdAt).toLocaleDateString()]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                <FiArrowUpRight />
              </button>
            ))}
            {more && (
              <button disabled={busy} className="text-indigo-700" onClick={() => load(notes.at(-1)._id)}>
                Load older notes
              </button>
            )}
          </>
        )}
      </main>
    </>
  )
}
