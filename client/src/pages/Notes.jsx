import { useState, useRef, useEffect, lazy, Suspense } from "react"
import StudyHeader from "../components/StudyHeader"
import TopicForm from "../components/TopicForm"
const FinalResult = lazy(() => import("../components/FinalResult"))

// Mount inside Suspense so the full note is present before measuring the scroll position.
function SavedNotice({ result }) {
  const saved = useRef(null)
  useEffect(() => {
    saved.current?.scrollIntoView({ block: "start" })
  }, [result])
  return (
    <p ref={saved} role="status" className="scroll-mt-14">
      {result.cached ? "From your library · No credits used" : "Saved to your library · 10 credits used"}
    </p>
  )
}

export default function Notes() {
  const [result, setResult] = useState(null)
  return (
    <>
      <StudyHeader />
      <main className="workspace notes">
        <TopicForm setResult={setResult} />
        {result && (
          <Suspense fallback={<p>Opening note…</p>}>
            <SavedNotice result={result} />
            <FinalResult
              key={result.noteId}
              noteId={result.noteId}
              result={result.data}
              topic={result.topic}
            />
          </Suspense>
        )}
      </main>
    </>
  )
}
